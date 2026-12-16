// Record animated WebP demos of Mermaid streaming and the diagram viewer.
// Usage (after `npm run demo:build`):
//   PLAYWRIGHT_CORE_PATH=/path/to/playwright-core/index.mjs node scripts/record-mermaid-webp.mjs
// Optional flags:
//   --url <http://127.0.0.1:31467>   Use an already-running demo server
//   --out-dir <docs/media>           Output directory for mermaid-{light,dark}.webp
//   --shots-dir <.shots/467>         Also export keyframe PNGs (mid-growth, complete, viewer diagram & code)
//   --quality <82>                   libwebp_anim quality (0-100)
//   --fps <12>                       Capture cadence during motion phases

import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DEFAULT_PORT = 31467;
const VIEWPORT = { width: 960, height: 759 };
const DEVICE_SCALE = 2;
const OUTPUT_WIDTH = 1170;
const OUTPUT_HEIGHT = 925;
const MAX_BYTES = 600 * 1024;

function parseArgs(argv) {
  const opts = {
    url: "",
    outDir: resolve(ROOT, "docs/media"),
    shotsDir: "",
    quality: 94,
    lossless: true,
    fps: 12,
    port: DEFAULT_PORT,
    themes: ["light", "dark"],
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--url" && argv[i + 1]) opts.url = argv[++i];
    else if (arg === "--out-dir" && argv[i + 1]) opts.outDir = resolve(argv[++i]);
    else if (arg === "--shots-dir" && argv[i + 1]) opts.shotsDir = resolve(argv[++i]);
    else if (arg === "--quality" && argv[i + 1]) {
      opts.quality = Number(argv[++i]);
      opts.lossless = false;
    }
    else if (arg === "--lossy") opts.lossless = false;
    else if (arg === "--fps" && argv[i + 1]) opts.fps = Number(argv[++i]);
    else if (arg === "--port" && argv[i + 1]) opts.port = Number(argv[++i]);
    else if (arg === "--themes" && argv[i + 1]) opts.themes = argv[++i].split(",").filter(Boolean);
  }
  return opts;
}

function resolveFfmpeg() {
  if (process.env.FFMPEG_PATH && existsSync(process.env.FFMPEG_PATH)) {
    return process.env.FFMPEG_PATH;
  }
  if (existsSync("/opt/homebrew/bin/ffmpeg")) return "/opt/homebrew/bin/ffmpeg";
  return "ffmpeg";
}

function resolveChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const macChrome = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  if (existsSync(macChrome)) return macChrome;
  return undefined;
}

async function loadPlaywright() {
  const envPath = process.env.PLAYWRIGHT_CORE_PATH;
  if (envPath) {
    return import(pathToFileURL(resolve(envPath)).href);
  }
  return import("playwright-core");
}

async function waitForHttp(url, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error(`Timed out waiting for demo server at ${url}`);
}

async function startPreviewServer(port) {
  const distIndex = resolve(ROOT, "demo/dist/index.html");
  if (!existsSync(distIndex)) {
    throw new Error("demo/dist is missing; run `npm run demo:build` first.");
  }
  const child = spawn(
    process.platform === "win32" ? "npx.cmd" : "npx",
    ["vite", "preview", "--config", "demo/vite.config.ts", "--host", "127.0.0.1", "--port", String(port), "--strictPort"],
    { cwd: ROOT, stdio: "ignore" },
  );
  const url = `http://127.0.0.1:${port}`;
  try {
    await waitForHttp(url);
  } catch (err) {
    child.kill("SIGTERM");
    throw err;
  }
  return {
    url,
    stop() {
      if (!child.killed) {
        child.kill("SIGTERM");
      }
    },
  };
}

function inspectWebp(filePath) {
  const b = readFileSync(filePath);
  let off = 12;
  let width = 0;
  let height = 0;
  let frames = 0;
  let totalMs = 0;
  let loop = -1;
  while (off + 8 <= b.length) {
    const id = b.toString("ascii", off, off + 4);
    const sz = b.readUInt32LE(off + 4);
    if (id === "VP8X") {
      width = 1 + (b[off + 12] | (b[off + 13] << 8) | (b[off + 14] << 16));
      height = 1 + (b[off + 15] | (b[off + 16] << 8) | (b[off + 17] << 16));
    } else if (id === "ANIM") {
      loop = b.readUInt16LE(off + 12);
    } else if (id === "ANMF") {
      frames++;
      totalMs += b[off + 20] | (b[off + 21] << 8) | (b[off + 22] << 16);
    }
    off += 8 + sz + (sz & 1);
  }
  return { bytes: b.length, width, height, frames, totalMs, loop };
}

function encodeWebp(ffmpeg, framesDir, entries, outputPath, { lossless, quality }) {
  const listPath = join(framesDir, "frames.txt");
  const lines = [];
  for (const entry of entries) {
    const sec = Math.max(0.04, entry.durationMs / 1000).toFixed(3);
    lines.push(`file '${entry.file.replace(/'/g, "'\\''")}'`);
    lines.push(`duration ${sec}`);
  }
  if (entries.length > 0) {
    const last = entries[entries.length - 1];
    lines.push(`file '${last.file.replace(/'/g, "'\\''")}'`);
  }
  writeFileSync(listPath, `${lines.join("\n")}\n`, "utf8");

  const codecArgs = lossless
    ? ["-lossless", "1", "-quality", "80", "-compression_level", "6"]
    : ["-lossless", "0", "-preset", "text", "-quality", String(quality), "-compression_level", "6"];

  const args = [
    "-y",
    "-f", "concat",
    "-safe", "0",
    "-i", listPath,
    "-vf", `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:flags=lanczos`,
    "-fps_mode", "vfr",
    "-c:v", "libwebp_anim",
    "-loop", "0",
    ...codecArgs,
    outputPath,
  ];
  const res = spawnSync(ffmpeg, args, { stdio: "pipe", encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed (${res.status}):\n${res.stderr}`);
  }
}

function scalePng(ffmpeg, inputPng, outputPng) {
  const res = spawnSync(
    ffmpeg,
    ["-y", "-i", inputPng, "-vf", `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:flags=lanczos`, outputPng],
    { stdio: "pipe", encoding: "utf8" },
  );
  if (res.status !== 0) {
    copyFileSync(inputPng, outputPng);
  }
}

const FRAME_CSS = `
  html, body {
    overflow: hidden !important;
    scrollbar-width: none !important;
  }
  ::-webkit-scrollbar { display: none !important; }
  .d-bar, .d-hero, .d-banner-nav, .d-fold, #gallery, #lifecycle, #host, #start, footer {
    display: none !important;
  }
  .d-wrap {
    max-width: none !important;
    padding-inline: 22px !important;
  }
  .d-play {
    max-width: none !important;
    width: 100% !important;
    margin: 22px auto !important;
  }
  .siu-mmd-stage > svg {
    width: auto !important;
    height: auto !important;
    max-width: 100% !important;
    max-height: 538px !important;
  }
`;

async function recordTheme(browser, baseUrl, theme, workDir, opts, ffmpeg) {
  const framesDir = join(workDir, theme);
  mkdirSync(framesDir, { recursive: true });

  const ctx = await browser.newContext({
    viewport: VIEWPORT,
    deviceScaleFactor: DEVICE_SCALE,
    colorScheme: theme,
    reducedMotion: "no-preference",
  });
  const page = await ctx.newPage();

  const frameIntervalMs = Math.round(1000 / opts.fps);
  const entries = [];
  let seq = 0;
  let growingShotFile = "";
  let completeShotFile = "";
  let viewerDiagramShotFile = "";
  let viewerCodeShotFile = "";

  async function snap(durationMs) {
    const file = join(framesDir, `frame-${String(++seq).padStart(4, "0")}.png`);
    await page.screenshot({ path: file, type: "png", animations: "allow" });
    const entry = { file, durationMs };
    entries.push(entry);
    return entry;
  }

  async function captureMotion(durationMs, onFrame) {
    const start = Date.now();
    let prevTime = start;
    let captured = 0;
    while (true) {
      const now = Date.now();
      const entry = await snap(frameIntervalMs);
      const after = Date.now();
      if (captured > 0 && entries.length >= 2) {
        entries[entries.length - 2].durationMs = Math.max(40, now - prevTime);
      }
      prevTime = now;
      captured++;
      if (onFrame) await onFrame(entry, after - start);
      if (after - start >= durationMs) break;
      const sleepMs = Math.max(0, frameIntervalMs - (after - now));
      if (sleepMs > 0) await page.waitForTimeout(sleepMs);
    }
  }

  try {
    // 1. Warm up Mermaid runtime & sandboxed iframe on the exact example so streaming starts immediately.
    await page.goto(`${baseUrl}/?lang=en&theme=${theme}&example=mermaid-flow&still=1`, {
      waitUntil: "networkidle",
    });
    await page.waitForSelector('.siu-mmd[data-state="ready"] .siu-mmd-entry.is-interactive svg', {
      timeout: 20_000,
    });
    // Allow requestIdleCallback / preloadMermaid() to pin the pooled sandbox iframe.
    await page.waitForTimeout(500);

    // 2. Apply clean stage framing (chat conversation + modal viewer only).
    await page.addStyleTag({ content: FRAME_CSS });
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(100);

    // 3. Trigger replay via the active dot button so the reply streams from offset 0.
    await page.evaluate(() => {
      const btn = document.querySelector('.d-dot-btn[data-active="true"]');
      if (!(btn instanceof HTMLElement)) {
        throw new Error("Active replay dot button not found");
      }
      btn.click();
    });

    // 4. Record streaming until the reply finishes and the final flowchart settles.
    const streamStart = Date.now();
    let prevTick = streamStart;
    let settledAt = 0;
    const maxStreamMs = 15_000;

    while (Date.now() - streamStart < maxStreamMs) {
      const tick = Date.now();
      const entry = await snap(frameIntervalMs);
      const after = Date.now();
      if (entries.length >= 2) {
        entries[entries.length - 2].durationMs = Math.max(40, tick - prevTick);
      }
      prevTick = tick;

      const state = await page.evaluate(() => {
        const play = document.querySelector(".d-play");
        const streaming = play?.getAttribute("data-streaming") === "true";
        const interactive = Boolean(document.querySelector(".siu-mmd-entry.is-interactive"));
        const nodes = document.querySelectorAll(".siu-mmd-stage svg .node").length;
        return { streaming, interactive, nodes };
      });

      // Pick a clear mid-growth frame (~halfway through the 7-node flowchart while still streaming).
      if (state.streaming && state.nodes >= 4 && state.nodes <= 5) {
        growingShotFile = entry.file;
      }

      if (!state.streaming && state.interactive) {
        if (!settledAt) settledAt = after;
        // Let the final node/edge growth animation settle cleanly.
        if (after - settledAt >= 450) break;
      }

      const sleepMs = Math.max(0, frameIntervalMs - (after - tick));
      if (sleepMs > 0) await page.waitForTimeout(sleepMs);
    }

    // Pause cleanly on the completed chat reply & flowchart.
    completeShotFile = entries[entries.length - 1].file;
    entries[entries.length - 1].durationMs = 1100;

    // 5. Move cursor onto the diagram and click to open the viewer.
    const diagramTrigger = page.locator(".siu-mmd-entry.is-interactive").first();
    const box = await diagramTrigger.boundingBox();
    if (!box) throw new Error("Could not locate rendered diagram to open viewer");
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.waitForTimeout(120);
    await snap(180);

    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.45);
    await page.waitForSelector(".siu-mmd-viewer .siu-mmd-viewer-stage svg", { timeout: 5000 });
    await captureMotion(320);
    viewerDiagramShotFile = entries[entries.length - 1].file;
    entries[entries.length - 1].durationMs = 1000;

    // 6. Switch to "Code" tab.
    const codeTab = page.locator('.siu-mmd-viewer button[role="tab"]', { hasText: "Code" });
    await codeTab.hover();
    await page.waitForTimeout(100);
    await snap(140);

    await codeTab.click();
    await page.waitForSelector(".siu-mmd-viewer-code:not([hidden])", { timeout: 5000 });
    await captureMotion(220);
    viewerCodeShotFile = entries[entries.length - 1].file;
    entries[entries.length - 1].durationMs = 1500;

    // 7. Switch back to "Diagram" tab.
    const diagramTab = page.locator('.siu-mmd-viewer button[role="tab"]', { hasText: "Diagram" });
    await diagramTab.hover();
    await page.waitForTimeout(100);
    await snap(140);

    await diagramTab.click();
    await page.waitForSelector(".siu-mmd-viewer-diagram:not([hidden])", { timeout: 5000 });
    await captureMotion(220);
    entries[entries.length - 1].durationMs = 1000;

    // 8. Close the viewer and hold briefly before looping.
    const closeBtn = page.locator(".siu-mmd-vbtn-close");
    await closeBtn.hover();
    await page.waitForTimeout(100);
    await snap(140);

    await closeBtn.click();
    await page.waitForSelector(".siu-mmd-viewer", { state: "detached", timeout: 5000 });
    await page.mouse.move(10, 10);
    await captureMotion(220);
    entries[entries.length - 1].durationMs = 1100;

    // 9. Encode animated WebP (try lossless first for crisp UI text & dark surfaces;
    //    fall back to high-quality lossy if lossless exceeds MAX_BYTES).
    mkdirSync(opts.outDir, { recursive: true });
    const outPath = join(opts.outDir, `mermaid-${theme}.webp`);
    let modeLabel = "lossless";
    let meta;
    if (opts.lossless) {
      encodeWebp(ffmpeg, framesDir, entries, outPath, { lossless: true, quality: 80 });
      meta = inspectWebp(outPath);
    }
    if (!meta || meta.bytes > MAX_BYTES) {
      let quality = opts.quality;
      while (quality >= 40) {
        modeLabel = `q=${quality}`;
        encodeWebp(ffmpeg, framesDir, entries, outPath, { lossless: false, quality });
        meta = inspectWebp(outPath);
        if (meta.bytes <= MAX_BYTES || quality === 40) break;
        quality -= 4;
      }
    }

    if (opts.shotsDir && theme === "light") {
      mkdirSync(opts.shotsDir, { recursive: true });
      if (growingShotFile) {
        scalePng(ffmpeg, growingShotFile, join(opts.shotsDir, "mermaid-growing.png"));
      }
      if (completeShotFile) {
        scalePng(ffmpeg, completeShotFile, join(opts.shotsDir, "mermaid-complete.png"));
      }
      if (viewerDiagramShotFile) {
        scalePng(ffmpeg, viewerDiagramShotFile, join(opts.shotsDir, "mermaid-viewer-diagram.png"));
      }
      if (viewerCodeShotFile) {
        scalePng(ffmpeg, viewerCodeShotFile, join(opts.shotsDir, "mermaid-viewer-code.png"));
      }
    }

    console.log(
      `[mermaid-${theme}.webp] ${meta.width}x${meta.height}, ${(meta.bytes / 1024).toFixed(1)} KB, ` +
      `${meta.frames} frames, ${(meta.totalMs / 1000).toFixed(2)}s, loop=${meta.loop}, ${modeLabel}`,
    );
  } finally {
    await ctx.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const ffmpeg = resolveFfmpeg();
  const playwright = await loadPlaywright();
  const executablePath = resolveChrome();

  const server = opts.url ? null : await startPreviewServer(opts.port);
  const baseUrl = (opts.url || server.url).replace(/\/+$/, "");
  const workDir = mkdtempSync(join(tmpdir(), "siu-mermaid-rec-"));

  let browser;
  try {
    browser = await playwright.chromium.launch({
      ...(executablePath ? { executablePath } : {}),
      headless: true,
    });
    for (const theme of opts.themes) {
      await recordTheme(browser, baseUrl, theme, workDir, opts, ffmpeg);
    }
  } finally {
    if (browser) await browser.close();
    if (server) server.stop();
    rmSync(workDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
