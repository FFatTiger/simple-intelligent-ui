import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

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

describe("MermaidViewer stylesheet structure", () => {
  const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");

  it("defines desktop dialog sizing, <640px full-screen 100dvh layout, 3-column zoom pill, and reduced-motion rules", () => {
    expect(css).toContain("width: min(960px, calc(100vw - 32px));");
    expect(css).toContain("height: min(80vh, calc(100dvh - 32px));");
    expect(css).toContain("@media (max-width: 639px)");
    expect(css).toContain("height: 100dvh;");
    expect(css).toContain("env(safe-area-inset-top, 0px)");
    expect(css).toContain(".siu-mmd-seg");
    expect(css).toContain(".siu-mmd-zoom-pill");
    expect(css).toContain("grid-template-columns: repeat(3, 56px);");
    expect(css).toContain(".siu-mmd-viewer-code");
    expect(css).toContain(".siu-mmd-copy-btn");
    expect(css).toMatch(/\.siu-mmd-viewer-actions\s*\{[^}]*margin-left:\s*auto;/);
    expect(css).not.toContain(".siu-mmd-vsep");
    expect(css).toContain("animation: none;");
  });
});

describe.skipIf(!HAS_E2E_ENV)("MermaidDiagram controls and redesigned MermaidViewer in Chrome", () => {
  it("supports default hidden controls, controls:true, click/keyboard open, Diagram/Code tabs, copy, zoom toggle, focus trap, and mobile full-screen", async () => {
    const mermaidJs = readFileSync(MERMAID_DIST_PATH, "utf8");
    const stylesCss = readFileSync(resolve(WT_ROOT, "styles.css"), "utf8");
    const esbuildPath = resolve(WT_ROOT, "node_modules/esbuild/lib/main.js");
    const esbuild = (await import(pathToFileURL(esbuildPath).href)) as {
      build(opts: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
    };

    const harnessSource = `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { MermaidDiagram } from "./src/react/mermaid/Diagram.tsx";
      import { InlineCardMessage } from "./src/react/InlineCardMessage.tsx";

      const loader = async () => window.__MERMAID_JS;
      const BIG_FLOW = [
        "flowchart LR",
        "  A[Intake Queue] --> B[Validate Payload]",
        "  B --> C[Enrich Metadata]",
        "  C --> D[Route Priority]",
        "  D --> E[Dispatch Worker]",
        "  E --> F[Persist Receipt]",
        "  F --> G[Notify Client]",
      ].join("\\n");

      function Harness() {
        return (
          <div id="harness" style={{ padding: 24, maxWidth: 680 }}>
            <section id="case-default">
              <MermaidDiagram source={BIG_FLOW} loadMermaid={loader} lang="zh" />
            </section>
            <section id="case-en-default">
              <MermaidDiagram source={BIG_FLOW} loadMermaid={loader} lang="en" />
            </section>
            <section id="case-controls">
              <MermaidDiagram source={BIG_FLOW} loadMermaid={loader} lang="en" title="Order Flow" controls={true} />
            </section>
            <section id="case-host-control">
              <MermaidDiagram
                source={BIG_FLOW}
                loadMermaid={loader}
                lang="zh"
                sourceControl={<button type="button" className="host-edit-btn">Edit</button>}
              />
            </section>
            <section id="case-failed">
              <MermaidDiagram source={"flowchart TD\\n  A --> --> -->"} loadMermaid={loader} lang="en" />
            </section>
            <section id="case-inline-default">
              <InlineCardMessage text={"Intro\\n\\n\`\`\`mermaid\\n" + BIG_FLOW + "\\n\`\`\`"} mermaid={{ loadMermaid: loader }} />
            </section>
            <section id="case-inline-controls">
              <InlineCardMessage text={"Intro\\n\\n\`\`\`mermaid\\n" + BIG_FLOW + "\\n\`\`\`"} mermaid={{ loadMermaid: loader, controls: true }} />
            </section>
          </div>
        );
      }

      createRoot(document.getElementById("root")).render(<Harness />);
    `;

    const bundled = await esbuild.build({
      stdin: {
        contents: harnessSource,
        resolveDir: WT_ROOT,
        loader: "tsx",
      },
      bundle: true,
      format: "esm",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      write: false,
    });
    const appCode = bundled.outputFiles[0]!.text;

    const pw = (await import(pathToFileURL(PLAYWRIGHT_PATH).href)) as {
      chromium: { launch(opts: Record<string, unknown>): Promise<any> };
    };

    const server = createServer((req, res) => {
      if (req.url === "/app.js") {
        res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
        res.end(appCode);
        return;
      }
      if (req.url === "/styles.css") {
        res.writeHead(200, { "content-type": "text/css; charset=utf-8" });
        res.end(stylesCss);
        return;
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div></body></html>',
      );
    });
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    const { port } = server.address() as AddressInfo;

    const browser = await pw.chromium.launch({ executablePath: CHROME_PATH, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      const consoleErrors: string[] = [];
      page.on("console", (m: any) => {
        if (m.type() === "error") consoleErrors.push(m.text());
      });
      page.on("pageerror", (err: any) => consoleErrors.push(String(err)));

      await page.addInitScript(() => {
        (window as any).__copiedText = "";
        Object.defineProperty(navigator, "clipboard", {
          configurable: true,
          value: {
            writeText: async (text: string) => {
              (window as any).__copiedText = text;
            },
          },
        });
      });

      await page.goto(`http://127.0.0.1:${port}/`);
      await page.evaluate((code: string) => {
        (window as any).__MERMAID_JS = code;
      }, mermaidJs);
      await page.addScriptTag({ type: "module", url: `http://127.0.0.1:${port}/app.js` });

      // Wait for all diagrams to finish rendering (ready or failed)
      await page.waitForFunction(() => {
        const readyIds = [
          "#case-default",
          "#case-en-default",
          "#case-controls",
          "#case-host-control",
          "#case-inline-default",
          "#case-inline-controls",
        ];
        const allReady = readyIds.every((sel) =>
          document.querySelector(`${sel} .siu-mmd-entry.is-interactive svg`),
        );
        const failedDone = Boolean(document.querySelector("#case-failed .siu-mmd-failed"));
        return allReady && failedDone;
      }, { timeout: 20_000 });

      // 1. Verify card controls behavior
      const cardChecks = await page.evaluate(() => {
        const defaultEntry = document.querySelector("#case-default .siu-mmd-entry.is-interactive")!;
        return {
          defaultBars: document.querySelectorAll("#case-default .siu-mmd-bar").length,
          defaultCursor: getComputedStyle(defaultEntry).cursor,
          controlsButtons: document.querySelectorAll("#case-controls .siu-mmd-bar button").length,
          hostBarButtons: document.querySelectorAll("#case-host-control .siu-mmd-bar button").length,
          hostHasCustom: Boolean(document.querySelector("#case-host-control .siu-mmd-bar .host-edit-btn")),
          failedHasSource: Boolean(document.querySelector("#case-failed .siu-mmd-src code")?.textContent?.includes("flowchart TD")),
          failedInteractive: Boolean(document.querySelector("#case-failed .siu-mmd-entry.is-interactive")),
          inlineDefaultBars: document.querySelectorAll("#case-inline-default .siu-mmd-bar").length,
          inlineControlsButtons: document.querySelectorAll("#case-inline-controls .siu-mmd-bar button").length,
        };
      });

      expect(cardChecks).toEqual({
        defaultBars: 0,
        defaultCursor: "zoom-in",
        controlsButtons: 2,
        hostBarButtons: 1,
        hostHasCustom: true,
        failedHasSource: true,
        failedInteractive: false,
        inlineDefaultBars: 0,
        inlineControlsButtons: 2,
      });

      // 2. Click default Chinese diagram to open viewer
      await page.click("#case-default .siu-mmd-entry.is-interactive");
      await page.waitForSelector('.siu-mmd-viewer[role="dialog"]');
      await page.evaluate(() => {
        for (const a of document.querySelectorAll(".siu-mmd-viewer, .siu-mmd-viewer *")) {
          for (const anim of a.getAnimations?.() ?? []) anim.finish();
        }
      });

      const zhViewerState = await page.evaluate(() => {
        const dialog = document.querySelector('.siu-mmd-viewer[role="dialog"]')!;
        const card = document.querySelector(".siu-mmd-viewer-card")!;
        const head = document.querySelector(".siu-mmd-viewer-head")!;
        const titleEl = document.querySelector(".siu-mmd-viewer-title");
        const actions = document.querySelector(".siu-mmd-viewer-actions")!;
        const seg = document.querySelector(".siu-mmd-seg")!;
        const closeBtn = document.querySelector(".siu-mmd-vbtn-close")!;
        const headRect = head.getBoundingClientRect();
        const actionsRect = actions.getBoundingClientRect();
        const tabs = Array.from(document.querySelectorAll('.siu-mmd-seg [role="tab"]')).map((el) => ({
          text: el.textContent,
          selected: el.getAttribute("aria-selected"),
          height: Math.round(el.getBoundingClientRect().height),
        }));
        const zoomBtns = Array.from(document.querySelectorAll(".siu-mmd-zoom-btn")).map((el) => ({
          text: el.textContent?.trim() ?? "",
          width: Math.round(el.getBoundingClientRect().width),
        }));
        return {
          titleText: titleEl?.textContent ?? null,
          dialogAriaLabel: dialog.getAttribute("aria-label"),
          actionsRightAligned:
            actionsRect.left > headRect.left + headRect.width / 2 &&
            Math.abs(headRect.right - actionsRect.right) <= 20,
          cardWidth: Math.round(card.getBoundingClientRect().width),
          cardHeight: Math.round(card.getBoundingClientRect().height),
          segHeight: Math.round(seg.getBoundingClientRect().height),
          closeHeight: Math.round(closeBtn.getBoundingClientRect().height),
          hasVsep: Boolean(document.querySelector(".siu-mmd-vsep")),
          tabs,
          zoomBtns,
          fitAttr: document.querySelector(".siu-mmd-viewport")?.getAttribute("data-fit"),
          codeHidden: (document.querySelector(".siu-mmd-viewer-code") as HTMLElement)?.hidden,
        };
      });

      expect(zhViewerState.titleText).toBeNull();
      expect(zhViewerState.dialogAriaLabel).toBe("图示");
      expect(zhViewerState.actionsRightAligned).toBe(true);
      expect(zhViewerState.cardWidth).toBeLessThanOrEqual(960);
      expect(zhViewerState.cardHeight).toBeLessThanOrEqual(720);
      expect(zhViewerState.segHeight).toBe(36);
      expect(zhViewerState.closeHeight).toBe(36);
      expect(zhViewerState.hasVsep).toBe(false);
      expect(zhViewerState.tabs).toEqual([
        { text: "图示", selected: "true", height: 36 },
        { text: "代码", selected: "false", height: 36 },
      ]);
      expect(zhViewerState.zoomBtns).toHaveLength(3);
      expect(zhViewerState.zoomBtns[0]!.width).toBe(zhViewerState.zoomBtns[1]!.width);
      expect(zhViewerState.zoomBtns[1]!.width).toBe(zhViewerState.zoomBtns[2]!.width);
      expect(zhViewerState.fitAttr).toBe("true");
      expect(zhViewerState.codeHidden).toBe(true);

      // 3. Percentage button toggles between Fit and 100%, and +/- adjusts zoom
      const initialPct = await page.textContent(".siu-mmd-zoom-pct");
      await page.click(".siu-mmd-zoom-pct");
      const afterToggleTo100 = await page.evaluate(() => ({
        pct: document.querySelector(".siu-mmd-zoom-pct")?.textContent,
        fit: document.querySelector(".siu-mmd-viewport")?.getAttribute("data-fit"),
      }));
      expect(afterToggleTo100).toEqual({ pct: "100%", fit: "false" });

      await page.click(".siu-mmd-zoom-pct");
      const afterToggleBackToFit = await page.evaluate(() => ({
        pct: document.querySelector(".siu-mmd-zoom-pct")?.textContent,
        fit: document.querySelector(".siu-mmd-viewport")?.getAttribute("data-fit"),
      }));
      expect(afterToggleBackToFit).toEqual({ pct: initialPct, fit: "true" });

      await page.click('.siu-mmd-zoom-btn[aria-label="放大"]');
      const afterZoomIn = await page.textContent(".siu-mmd-zoom-pct");
      expect(afterZoomIn).not.toBe(initialPct);

      // 4. Switch to Code tab, check monospace source, and click Copy
      await page.click('.siu-mmd-seg [role="tab"]:nth-child(2)');
      const codeCheck = await page.evaluate(() => {
        const pre = document.querySelector(".siu-mmd-viewer-pre") as HTMLElement;
        const copyBtn = document.querySelector(".siu-mmd-copy-btn") as HTMLElement;
        const diagramPanel = document.querySelector(".siu-mmd-viewer-diagram") as HTMLElement;
        return {
          diagramHidden: diagramPanel.hidden,
          codeHidden: (document.querySelector(".siu-mmd-viewer-code") as HTMLElement).hidden,
          sourceText: pre.textContent ?? "",
          fontFamily: getComputedStyle(pre).fontFamily,
          copyTextBefore: copyBtn.textContent?.trim(),
        };
      });
      expect(codeCheck.diagramHidden).toBe(true);
      expect(codeCheck.codeHidden).toBe(false);
      expect(codeCheck.sourceText).toContain("flowchart LR");
      expect(codeCheck.sourceText).toContain("Notify Client");
      expect(codeCheck.fontFamily).toMatch(/mono|Menlo|Monaco|Consolas/i);
      expect(codeCheck.copyTextBefore).toBe("复制");

      await page.click(".siu-mmd-copy-btn");
      const afterCopy = await page.evaluate(() => ({
        copiedText: (window as any).__copiedText,
        copyLabel: document.querySelector(".siu-mmd-copy-btn")?.textContent?.trim(),
        dataCopied: document.querySelector(".siu-mmd-copy-btn")?.getAttribute("data-copied"),
      }));
      expect(afterCopy.copiedText).toContain("flowchart LR");
      expect(afterCopy.copyLabel).toBe("已复制");
      expect(afterCopy.dataCopied).toBe("true");

      // 5. Focus trap stays inside visible viewer controls (never leaks outside or into hidden panel)
      for (let i = 0; i < 8; i++) {
        await page.keyboard.press("Tab");
        const focusInside = await page.evaluate(() => {
          const active = document.activeElement;
          const viewer = document.querySelector(".siu-mmd-viewer");
          return Boolean(active && viewer?.contains(active) && !active.closest("[hidden]"));
        });
        expect(focusInside).toBe(true);
      }

      // 6. Esc closes viewer and restores focus back to the trigger card entry
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".siu-mmd-viewer"));
      const restoredToDefault = await page.evaluate(
        () => document.activeElement === document.querySelector("#case-default .siu-mmd-entry"),
      );
      expect(restoredToDefault).toBe(true);

      // 7. Keyboard Enter and Space on card entry re-open viewer on Diagram tab by default
      await page.keyboard.press("Enter");
      await page.waitForSelector('.siu-mmd-viewer[role="dialog"]');
      const reopenedTab = await page.getAttribute('.siu-mmd-seg [role="tab"]:nth-child(1)', "aria-selected");
      expect(reopenedTab).toBe("true");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".siu-mmd-viewer"));

      await page.focus("#case-en-default .siu-mmd-entry");
      await page.keyboard.press("Space");
      await page.waitForSelector('.siu-mmd-viewer[role="dialog"]');
      const enDefaultState = await page.evaluate(() => ({
        title: document.querySelector(".siu-mmd-viewer-title")?.textContent ?? null,
        ariaLabel: document.querySelector('.siu-mmd-viewer[role="dialog"]')?.getAttribute("aria-label"),
      }));
      expect(enDefaultState).toEqual({ title: null, ariaLabel: "Diagram" });
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector(".siu-mmd-viewer"));

      // 8. English titled card via controls:true expand button
      await page.click('#case-controls .siu-mmd-bar button[aria-label="View diagram"]');
      await page.waitForSelector('.siu-mmd-viewer[role="dialog"]');
      const enTitleAndTabs = await page.evaluate(() => ({
        title: document.querySelector(".siu-mmd-viewer-title")?.textContent,
        ariaLabel: document.querySelector('.siu-mmd-viewer[role="dialog"]')?.getAttribute("aria-label"),
        tabs: Array.from(document.querySelectorAll('.siu-mmd-seg [role="tab"]')).map((el) => el.textContent),
      }));
      expect(enTitleAndTabs).toEqual({
        title: "Order Flow",
        ariaLabel: "Order Flow",
        tabs: ["Diagram", "Code"],
      });

      // 9. Mobile viewport (< 640px): full screen 100dvh, >= 44px header touch targets, single row
      await page.setViewportSize({ width: 390, height: 844 });
      const mobileMetrics = await page.evaluate(() => {
        const card = document.querySelector(".siu-mmd-viewer-card")!;
        const cardRect = card.getBoundingClientRect();
        const titleRect = document.querySelector(".siu-mmd-viewer-title")!.getBoundingClientRect();
        const closeRect = document.querySelector(".siu-mmd-vbtn-close")!.getBoundingClientRect();
        const tabHeights = Array.from(document.querySelectorAll('.siu-mmd-seg [role="tab"]')).map((el) =>
          Math.round(el.getBoundingClientRect().height),
        );
        return {
          width: Math.round(cardRect.width),
          height: Math.round(cardRect.height),
          borderRadius: getComputedStyle(card).borderRadius,
          closeHeight: Math.round(closeRect.height),
          closeWidth: Math.round(closeRect.width),
          tabHeights,
          sameRow: Math.abs(titleRect.top + titleRect.height / 2 - (closeRect.top + closeRect.height / 2)) < 4,
        };
      });
      expect(mobileMetrics).toEqual({
        width: 390,
        height: 844,
        borderRadius: "0px",
        closeHeight: 44,
        closeWidth: 44,
        tabHeights: [44, 44],
        sameRow: true,
      });

      // 10. Reduced motion disables viewer animations and transitions
      await page.setViewportSize({ width: 1440, height: 900 });
      const normalMotionAnim = await page.evaluate(
        () => getComputedStyle(document.querySelector(".siu-mmd-viewer-card")!).animationName,
      );
      expect(normalMotionAnim).toBe("siu-mmd-viewer-in");
      await page.emulateMedia({ reducedMotion: "reduce" });
      const reducedMotionStyles = await page.evaluate(() => ({
        cardAnim: getComputedStyle(document.querySelector(".siu-mmd-viewer-card")!).animationName,
        stageTrans: getComputedStyle(document.querySelector(".siu-mmd-viewer-stage")!).transitionDuration,
      }));
      expect(reducedMotionStyles).toEqual({ cardAnim: "none", stageTrans: "0s" });

      expect(consoleErrors).toEqual([]);
    } finally {
      await browser.close();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, 45_000);

  it("omits header title text when untitled while preserving dialog aria-label", async () => {
    const stylesCss = readFileSync(resolve(WT_ROOT, "styles.css"), "utf8");
    const esbuildPath = resolve(WT_ROOT, "node_modules/esbuild/lib/main.js");
    const esbuild = (await import(pathToFileURL(esbuildPath).href)) as {
      build(opts: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
    };

    const harnessSource = `
      import React, { useState } from "react";
      import { createRoot } from "react-dom/client";
      import { MermaidViewer } from "./src/react/mermaid/viewer.tsx";

      const sampleSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      sampleSvg.setAttribute("id", "sample-mmd");
      sampleSvg.setAttribute("viewBox", "0 0 320 180");
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("width", "320");
      rect.setAttribute("height", "180");
      sampleSvg.appendChild(rect);

      function Harness() {
        const [cfg, setCfg] = useState({ lang: "zh", title: undefined });
        window.__setViewerConfig = setCfg;
        return (
          <MermaidViewer
            svg={sampleSvg}
            source={"flowchart LR\\n  A --> B"}
            title={cfg.title}
            dark={false}
            lang={cfg.lang}
            trigger={null}
            onClose={() => {}}
          />
        );
      }

      createRoot(document.getElementById("root")).render(<Harness />);
    `;

    const bundled = await esbuild.build({
      stdin: { contents: harnessSource, resolveDir: WT_ROOT, loader: "tsx" },
      bundle: true,
      format: "esm",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
      write: false,
    });
    const appCode = bundled.outputFiles[0]!.text;

    const pw = (await import(pathToFileURL(PLAYWRIGHT_PATH).href)) as {
      chromium: { launch(opts: Record<string, unknown>): Promise<any> };
    };

    const server = createServer((req, res) => {
      if (req.url === "/app.js") {
        res.writeHead(200, { "content-type": "application/javascript; charset=utf-8" });
        res.end(appCode);
        return;
      }
      if (req.url === "/styles.css") {
        res.writeHead(200, { "content-type": "text/css; charset=utf-8" });
        res.end(stylesCss);
        return;
      }
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="/styles.css"></head><body><div id="root"></div></body></html>',
      );
    });
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    const { port } = server.address() as AddressInfo;

    const browser = await pw.chromium.launch({ executablePath: CHROME_PATH, headless: true });
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      await page.goto(`http://127.0.0.1:${port}/`);
      await page.addScriptTag({ type: "module", url: `http://127.0.0.1:${port}/app.js` });
      await page.waitForSelector('.siu-mmd-viewer[role="dialog"]');

      const readHeaderState = () =>
        page.evaluate(() => {
          const dialog = document.querySelector('.siu-mmd-viewer[role="dialog"]')!;
          const head = document.querySelector(".siu-mmd-viewer-head")!;
          const titleEl = document.querySelector(".siu-mmd-viewer-title");
          const actions = document.querySelector(".siu-mmd-viewer-actions")!;
          const headRect = head.getBoundingClientRect();
          const actionsRect = actions.getBoundingClientRect();
          return {
            hasTitleEl: Boolean(titleEl),
            titleText: titleEl?.textContent ?? "",
            headText: head.textContent?.trim() ?? "",
            dialogAriaLabel: dialog.getAttribute("aria-label"),
            tablistAriaLabel: document.querySelector('.siu-mmd-seg[role="tablist"]')?.getAttribute("aria-label"),
            actionsRightAligned:
              actionsRect.left > headRect.left + headRect.width / 3 &&
              Math.abs(headRect.right - actionsRect.right) <= 20,
          };
        });

      // Untitled ZH: no title element in header (only tab labels), dialog still named "图示"
      expect(await readHeaderState()).toEqual({
        hasTitleEl: false,
        titleText: "",
        headText: "图示代码",
        dialogAriaLabel: "图示",
        tablistAriaLabel: "图示",
        actionsRightAligned: true,
      });

      // Mobile untitled ZH: actions stay right-aligned with left side blank
      await page.setViewportSize({ width: 390, height: 844 });
      expect((await readHeaderState()).actionsRightAligned).toBe(true);
      await page.setViewportSize({ width: 1440, height: 900 });

      // Untitled EN: no title element in header, dialog still named "Diagram"
      await page.evaluate(() => (window as any).__setViewerConfig({ lang: "en", title: undefined }));
      await page.waitForFunction(
        () => document.querySelector('.siu-mmd-viewer[role="dialog"]')?.getAttribute("aria-label") === "Diagram",
      );
      expect(await readHeaderState()).toEqual({
        hasTitleEl: false,
        titleText: "",
        headText: "DiagramCode",
        dialogAriaLabel: "Diagram",
        tablistAriaLabel: "Diagram",
        actionsRightAligned: true,
      });

      // Whitespace-only title is also treated as untitled
      await page.evaluate(() => (window as any).__setViewerConfig({ lang: "en", title: "   " }));
      expect(await readHeaderState()).toEqual({
        hasTitleEl: false,
        titleText: "",
        headText: "DiagramCode",
        dialogAriaLabel: "Diagram",
        tablistAriaLabel: "Diagram",
        actionsRightAligned: true,
      });

      // Explicit title appears on the left and is used as dialog aria-label
      await page.evaluate(() => (window as any).__setViewerConfig({ lang: "en", title: "Release Pipeline" }));
      await page.waitForFunction(() => document.querySelector(".siu-mmd-viewer-title")?.textContent === "Release Pipeline");
      expect(await readHeaderState()).toEqual({
        hasTitleEl: true,
        titleText: "Release Pipeline",
        headText: "Release PipelineDiagramCode",
        dialogAriaLabel: "Release Pipeline",
        tablistAriaLabel: "Release Pipeline",
        actionsRightAligned: true,
      });
    } finally {
      await browser.close();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, 30_000);

  it("shows an animated loading placeholder while the engine is not ready and stops motion under prefers-reduced-motion", async () => {
    const mermaidJs = readFileSync(MERMAID_DIST_PATH, "utf8");
    const stylesCss = readFileSync(resolve(WT_ROOT, "styles.css"), "utf8");
    const esbuildPath = resolve(WT_ROOT, "node_modules/esbuild/lib/main.js");
    const esbuild = (await import(pathToFileURL(esbuildPath).href)) as {
      build(opts: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
    };

    const harnessSource = `
      import React from "react";
      import { createRoot } from "react-dom/client";
      import { MermaidDiagram } from "./src/react/mermaid/Diagram.tsx";

      let resolveLoader;
      window.__resolveMermaidLoader = () => resolveLoader(window.__MERMAID_JS);
      const deferredLoader = () => new Promise((resolve) => { resolveLoader = resolve; });

      createRoot(document.getElementById("root")).render(
        <div style={{ padding: 24, maxWidth: 640 }}>
          <MermaidDiagram source={"flowchart LR\\n  A[Request] --> B[Response]"} loadMermaid={deferredLoader} lang="zh" />
        </div>,
      );
    `;

    const bundled = await esbuild.build({
      stdin: { contents: harnessSource, resolveDir: WT_ROOT, loader: "tsx" },
      bundle: true,
      format: "esm",
      jsx: "automatic",
      define: { "process.env.NODE_ENV": '"production"' },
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
      await page.goto(`http://127.0.0.1:${port}/`);
      await page.waitForSelector('.siu-mmd-placeholder[data-loading="true"]');

      const normalState = await page.evaluate(() => {
        const ph = document.querySelector(".siu-mmd-placeholder")!;
        const spinner = document.querySelector(".siu-mmd-spinner")!;
        const afterStyle = getComputedStyle(ph, "::after");
        const phStyle = getComputedStyle(ph);
        const spinStyle = getComputedStyle(spinner);
        return {
          hasSkeleton: Boolean(document.querySelector(".siu-mmd-skeleton")),
          skeletonNodes: document.querySelectorAll(".siu-mmd-skel-node").length,
          borderLeftWidth: phStyle.borderLeftWidth,
          shimmerAnim: afterStyle.animationName,
          spinnerAnim: spinStyle.animationName,
          label: ph.textContent?.trim() ?? "",
        };
      });

      expect(normalState.hasSkeleton).toBe(true);
      expect(normalState.skeletonNodes).toBe(3);
      expect(normalState.borderLeftWidth).toBe("0px");
      expect(normalState.shimmerAnim).toBe("siu-mmd-shimmer");
      expect(normalState.spinnerAnim).toBe("siu-mmd-spin");
      expect(normalState.label).toContain("正在生成图表");

      await page.emulateMedia({ reducedMotion: "reduce" });
      const reducedState = await page.evaluate(() => {
        const ph = document.querySelector(".siu-mmd-placeholder")!;
        const spinner = document.querySelector(".siu-mmd-spinner")!;
        return {
          shimmerDisplay: getComputedStyle(ph, "::after").display,
          shimmerAnim: getComputedStyle(ph, "::after").animationName,
          spinnerAnim: getComputedStyle(spinner).animationName,
        };
      });
      expect(reducedState.shimmerDisplay).toBe("none");
      expect(reducedState.shimmerAnim).toBe("none");
      expect(reducedState.spinnerAnim).toBe("none");

      // Once engine resolves, placeholder is replaced by the rendered SVG.
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.evaluate(() => (window as any).__resolveMermaidLoader());
      await page.waitForSelector(".siu-mmd-stage > svg");
      expect(await page.locator(".siu-mmd-placeholder").count()).toBe(0);
    } finally {
      await browser.close();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, 30_000);
});
