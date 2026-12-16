import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GALLERY, DIAGRAM_EXAMPLES, DIAGRAM_GALLERY_IDS, DIAGRAM_GROUPS, isDiagramsHash } from "../demo/gallery.js";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH } from "../demo/examples.js";
import { LifecycleDemo } from "../demo/LifecycleDemo.js";
import { classifyCard, parseReply, prepareCardActions, validateCard } from "../src/index.js";
import { MERMAID_GUIDE_EN, MERMAID_GUIDE_ZH } from "../src/prompt/index.js";
import { InlineCardMessage } from "../src/react/index.js";
import { validateDiagramSource } from "../src/react/mermaid/engine-limits.js";
import { prepareSankey } from "../src/react/mermaid/sankey.js";

function extractMermaidBlocks(src: string): string[] {
  const blocks: string[] = [];
  const re = /```mermaid\r?\n([\s\S]*?)\r?\n```/g;
  for (let m = re.exec(src); m; m = re.exec(src)) {
    blocks.push(m[1]!.trim());
  }
  return blocks;
}

/**
 * Extracts the canonical opening keyword for each diagram family listed in the
 * bulleted family overview of src/prompt/mermaid.ts (ignoring parenthetical
 * aliases and C4 sub-variants after slashes).
 */
function extractDocumentedFamilies(guide: string): string[] {
  const lines = guide.split(/\r?\n/).filter((line) => /^- \*\*/.test(line));
  const families: string[] = [];
  for (const line of lines) {
    // Drop parenthetical aliases such as `(graph LR, flowchart-elk TD)` or `（兼容 ...）`
    const noParens = line
      .replace(/\([^)]*\)/g, "")
      .replace(/（[^）]*）/g, "")
      // Collapse C4 slash-separated variants to the primary C4Context keyword
      .replace(/`C4Context`(?:\s*\/\s*`C4[A-Za-z]+`)+/g, "`C4Context`");
    for (const match of noParens.matchAll(/`([^`]+)`/g)) {
      const keyword = match[1]!.trim().split(/\s+/)[0]!;
      families.push(keyword);
    }
  }
  return families;
}

it("keeps both galleries and replies aligned", () => {
  expect(new Set(GALLERY.map(g => g.id)).size).toBe(27 + DIAGRAM_GALLERY_IDS.length);
  expect(DEMO_EXAMPLES.map(e => e.id)).toEqual(DEMO_EXAMPLES_ZH.map(e => e.id));
  expect(DEMO_EXAMPLES).toHaveLength(21);
});

for (const lang of ["en", "zh"] as const) {
  const examples = lang === "en" ? DEMO_EXAMPLES : DEMO_EXAMPLES_ZH;
  const inputs = [
    ...examples.filter(e => e.id !== "malformed").map(e => ({ id: e.id, src: e.reply })),
    ...GALLERY.map(g => ({ id: `gallery-${g.id}`, src: g.src[lang] })),
  ];
  it.each(inputs)(`${lang} $id has a usable card`, ({ id, src }) => {
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const cards = parsed.segments.filter(s => s.type === "card");
    const records = cards.map(({ card }) => ({ ...prepareCardActions(card), status: "open" as const }));
    const isDiagramTile = id.startsWith("gallery-diagram-");
    const bareMermaid =
      id === "mermaid-flow" ||
      id === "mermaid-sequence" ||
      (isDiagramTile && !src.trimStart().startsWith("<card"));
    if (bareMermaid) {
      expect(records).toHaveLength(0);
    } else {
      expect(records.length).toBeGreaterThan(0);
      for (const { card } of records) expect(validateCard(card)).toMatchObject({ ok: true });
    }
    const html = renderToStaticMarkup(<InlineCardMessage text={src} records={records} />);
    expect(html).toContain("hc-elements");
    if (bareMermaid || id === "mermaid-card" || isDiagramTile) {
      expect(html).toContain("siu-mmd");
    }
    if (id === "mermaid-card") expect(records[0].actions.map(a => a.id)).toEqual(["act-1", "act-2", "act-3"]);
    if (id === "care") expect(classifyCard(records[0].card)).toBe("live");
    if (id === "compare") expect(records[0].actions.map(a => a.id)).toEqual(["act-1", "act-2", "act-3"]);
    if (id === "photos") expect(html).toContain("+2");
    if (id === "questions") expect(html).toContain("1/3");
  });
}

describe("demo Diagrams gallery coverage and Mermaid validity", () => {
  const pkgRoot = resolve(import.meta.dirname, "..");
  let mermaidApi: {
    initialize: (config: Record<string, unknown>) => void;
    parse: (text: string) => Promise<unknown>;
  };
  let restoreDomPurify: (() => void) | undefined;

  beforeAll(async () => {
    const dpMod = await import(
      pathToFileURL(resolve(pkgRoot, "node_modules/dompurify/dist/purify.es.mjs")).href
    );
    const dp = dpMod.default as unknown as Record<string, unknown>;
    const saved = {
      addHook: dp.addHook,
      removeAllHooks: dp.removeAllHooks,
      sanitize: dp.sanitize,
    };
    if (typeof dp.addHook !== "function") {
      dp.addHook = () => {};
      dp.removeAllHooks = () => {};
      dp.sanitize = (input: unknown) => String(input);
      restoreDomPurify = () => {
        for (const [k, v] of Object.entries(saved)) {
          if (v === undefined) delete dp[k];
          else dp[k] = v;
        }
      };
    }

    const mod = await import(
      pathToFileURL(resolve(pkgRoot, "node_modules/mermaid/dist/mermaid.core.mjs")).href
    );
    mermaidApi = mod.default as typeof mermaidApi;
    mermaidApi.initialize({
      startOnLoad: false,
      suppressErrorRendering: true,
      securityLevel: "strict",
    });
  });

  afterAll(() => {
    restoreDomPurify?.();
  });

  it("covers every diagram family listed in src/prompt/mermaid.ts across all 4 purpose groups", () => {
    const documentedEn = extractDocumentedFamilies(MERMAID_GUIDE_EN);
    const documentedZh = extractDocumentedFamilies(MERMAID_GUIDE_ZH);
    expect(documentedZh).toEqual(documentedEn);
    expect(documentedEn.length).toBeGreaterThanOrEqual(30);

    const covered = DIAGRAM_EXAMPLES.map((item) => item.family);
    expect(new Set(covered).size).toBe(covered.length);
    expect(covered).toEqual(documentedEn);

    // Every purpose group has examples
    for (const group of DIAGRAM_GROUPS) {
      expect(DIAGRAM_EXAMPLES.some((item) => item.group === group.id)).toBe(true);
    }

    // Demonstrates both bare mermaid fences and <card>-wrapped diagrams
    const bareCount = DIAGRAM_EXAMPLES.filter((item) => !item.src.en.trimStart().startsWith("<card")).length;
    const cardCount = DIAGRAM_EXAMPLES.length - bareCount;
    expect(bareCount).toBeGreaterThan(0);
    expect(cardCount).toBeGreaterThan(0);
  });

  const cases = DIAGRAM_EXAMPLES.flatMap((item) =>
    (["en", "zh"] as const).map((lang) => [item.id, lang, item.family, item.src[lang]] as const),
  );

  it.each(cases)(
    "%s (%s, %s) passes validateDiagramSource and mermaid.parse",
    async (_id, _lang, family, fullSrc) => {
      const blocks = extractMermaidBlocks(fullSrc);
      expect(blocks).toHaveLength(1);
      const source = blocks[0]!;
      expect(source.split(/\s+/)[0]).toBe(family);
      const validated = validateDiagramSource(source);
      expect(validated).toBe(source);
      const prepared = prepareSankey(validated);
      const parsed = await mermaidApi.parse(prepared.source);
      expect(parsed).toBeTruthy();
      if (parsed && typeof parsed === "object" && "diagramType" in parsed) {
        expect(parsed.diagramType).toBeTruthy();
        expect(parsed.diagramType).not.toBe("error");
      }
    },
  );

  const sceneCases = (["en", "zh"] as const).flatMap((lang) =>
    (lang === "en" ? DEMO_EXAMPLES : DEMO_EXAMPLES_ZH)
      .filter((e) => e.id.startsWith("mermaid-"))
      .map((e) => [e.id, lang, e.reply] as const),
  );

  it.each(sceneCases)(
    "homepage scene %s (%s) passes validateDiagramSource and mermaid.parse",
    async (_id, _lang, reply) => {
      const blocks = extractMermaidBlocks(reply);
      expect(blocks).toHaveLength(1);
      const source = blocks[0]!;
      expect(validateDiagramSource(source)).toBe(source);
      const parsed = await mermaidApi.parse(source);
      expect(parsed).toBeTruthy();
    },
  );
});

it("renders the interactive lifecycle demo in both languages", () => {
  for (const lang of ["en", "zh"] as const) {
    const html = renderToStaticMarkup(<LifecycleDemo lang={lang} />);
    expect(html).toContain("hc-elements");
    expect(html).toContain("editable");
    expect(html).toContain("d-lc-json");
  }
});

it("recognizes #diagrams hash while leaving other anchors untouched", () => {
  expect(isDiagramsHash("#diagrams")).toBe(true);
  expect(isDiagramsHash("#DIAGRAMS")).toBe(true);
  expect(isDiagramsHash("diagrams")).toBe(true);
  expect(isDiagramsHash("#gallery")).toBe(false);
  expect(isDiagramsHash("#lifecycle")).toBe(false);
  expect(isDiagramsHash("#top")).toBe(false);
  expect(isDiagramsHash("")).toBe(false);
});

const WT_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PLAYWRIGHT_PATH =
  process.env.PLAYWRIGHT_CORE_PATH ||
  resolve(WT_ROOT, "node_modules/playwright-core/index.mjs");
const CHROME_PATH =
  process.env.CHROME_PATH ||
  [
    "/usr/bin/google-chrome",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ].find(existsSync) ||
  "/usr/bin/google-chrome";
const MERMAID_DIST_PATH =
  process.env.MERMAID_DIST ||
  resolve(WT_ROOT, "node_modules/mermaid/dist/mermaid.min.js");
const HAS_E2E_ENV =
  existsSync(PLAYWRIGHT_PATH) &&
  existsSync(CHROME_PATH) &&
  existsSync(MERMAID_DIST_PATH);

describe.skipIf(!HAS_E2E_ENV)("demo #diagrams direct navigation in Chrome", () => {
  it("scrolls to the gallery, selects the Diagrams category, and preserves existing anchors", async () => {
    const mermaidJs = readFileSync(MERMAID_DIST_PATH, "utf8");
    const stylesCss = `${readFileSync(resolve(WT_ROOT, "styles.css"), "utf8")}\n${readFileSync(resolve(WT_ROOT, "demo/demo.css"), "utf8")}`;
    const bundledTarget = resolve(WT_ROOT, "src/react/mermaid/bundled.ts");
    const esbuildPath = resolve(WT_ROOT, "node_modules/esbuild/lib/main.js");
    const esbuild = (await import(pathToFileURL(esbuildPath).href)) as {
      build(opts: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
    };

    const bundled = await esbuild.build({
      stdin: {
        contents: `
          import React from "react";
          import { createRoot } from "react-dom/client";
          import { App } from "./demo/App.tsx";
          createRoot(document.getElementById("root")).render(<App />);
        `,
        resolveDir: WT_ROOT,
        loader: "tsx",
      },
      bundle: true,
      format: "esm",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      plugins: [
        {
          name: "inject-mermaid",
          setup(build: { onLoad: (opts: { filter: RegExp }, cb: (args: { path: string }) => unknown) => void }) {
            build.onLoad({ filter: /bundled\.ts$/ }, (args) => {
              if (resolve(args.path) !== bundledTarget) return null;
              return { contents: "export default window.__MERMAID_JS || '';", loader: "js" };
            });
          },
        },
      ],
      write: false,
    });
    const appCode = bundled.outputFiles[0]!.text;

    const pw = (await import(pathToFileURL(PLAYWRIGHT_PATH).href)) as {
      chromium: { launch(opts: Record<string, unknown>): Promise<any> };
    };
    const server = createServer((req, res) => {
      if (req.url === "/app.js") {
        res.writeHead(200, { "content-type": "text/javascript; charset=utf-8" });
        res.end(appCode);
        return;
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        `<!doctype html><html><head><meta charset="utf-8"><style>${stylesCss}</style></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>`,
      );
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const { port } = server.address() as AddressInfo;
    const browser = await pw.chromium.launch({ executablePath: CHROME_PATH, headless: true });

    try {
      const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
      await page.addInitScript((js: string) => {
        (window as any).__MERMAID_JS = js;
      }, mermaidJs);

      // 1. Cold load at /#diagrams scrolls to #gallery, selects Diagrams, and renders the first diagram tile.
      await page.goto(`http://127.0.0.1:${port}/#diagrams`);
      await page.waitForSelector("#gallery .d-subfilters");
      await page.waitForSelector('#gallery .siu-mmd-stage > svg');

      const directState = await page.evaluate(() => {
        const gallery = document.getElementById("gallery")!;
        const pressedFilter = gallery.querySelector('.d-filters button[aria-pressed="true"]')?.textContent?.trim();
        const tileId = gallery.querySelector(".d-tile")?.getAttribute("data-gallery-id");
        const top = gallery.getBoundingClientRect().top;
        return { pressedFilter, tileId, scrolledToGallery: top >= -40 && top <= 120 };
      });
      expect(directState.pressedFilter).toMatch(/Diagrams|图示/);
      expect(directState.tileId).toMatch(/^diagram-/);
      expect(directState.scrolledToGallery).toBe(true);

      // 2. Existing #lifecycle anchor still scrolls to #lifecycle and keeps Gallery on All (fresh load).
      await page.goto("about:blank");
      await page.goto(`http://127.0.0.1:${port}/#lifecycle`);
      await page.waitForSelector("#lifecycle");
      const lifecycleState = await page.evaluate(() => {
        const lifecycle = document.getElementById("lifecycle")!;
        const gallery = document.getElementById("gallery")!;
        const pressedFilter = gallery.querySelector('.d-filters button[aria-pressed="true"]')?.textContent?.trim();
        const top = lifecycle.getBoundingClientRect().top;
        return {
          pressedFilter,
          hasSubfilters: Boolean(gallery.querySelector(".d-subfilters")),
          scrolledToLifecycle: top >= -40 && top <= 120,
        };
      });
      expect(lifecycleState.pressedFilter).toMatch(/^All|^全部/);
      expect(lifecycleState.hasSubfilters).toBe(false);
      expect(lifecycleState.scrolledToLifecycle).toBe(true);

      // 3. Navigating to #diagrams via hashchange selects Diagrams and scrolls to #gallery.
      await page.evaluate(() => {
        location.hash = "#diagrams";
      });
      await page.waitForSelector("#gallery .d-subfilters");
      const afterHashChange = await page.evaluate(() => {
        const gallery = document.getElementById("gallery")!;
        const pressedFilter = gallery.querySelector('.d-filters button[aria-pressed="true"]')?.textContent?.trim();
        const tileId = gallery.querySelector(".d-tile")?.getAttribute("data-gallery-id");
        const top = gallery.getBoundingClientRect().top;
        return { pressedFilter, tileId, scrolledToGallery: top >= -40 && top <= 120 };
      });
      expect(afterHashChange.pressedFilter).toMatch(/Diagrams|图示/);
      expect(afterHashChange.tileId).toMatch(/^diagram-/);
      expect(afterHashChange.scrolledToGallery).toBe(true);
    } finally {
      await browser.close();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, 45_000);
});
