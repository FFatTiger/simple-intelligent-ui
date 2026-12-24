import { existsSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";
import {
  MERMAID_LIMITS,
  MermaidEngineError,
  createMermaidEngine,
  type MermaidLoader,
} from "../src/react/mermaid/engine.js";
import { preloadMermaid as preloadFromCore } from "../src/index.js";
import { preloadMermaid as preloadFromReact } from "../src/react/index.js";
import { preloadMermaid as preloadFromMermaid } from "../src/react/mermaid/index.js";
import { acquireMermaidEngine, preloadMermaid } from "../src/react/mermaid/pool.js";
import { validateDiagramSource, validateHostId } from "../src/react/mermaid/engine-limits.js";
import { buildMermaidConfig } from "../src/react/mermaid/engine-theme.js";

const WT_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const PLAYWRIGHT_PATH = process.env.PLAYWRIGHT_CORE_PATH || resolve(WT_ROOT, "node_modules/playwright-core/index.mjs");
const CHROME_PATH =
  process.env.CHROME_PATH ||
  ["/usr/bin/google-chrome", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].find(existsSync) ||
  "/usr/bin/google-chrome";
const MERMAID_DIST_PATH = process.env.MERMAID_DIST || resolve(WT_ROOT, "node_modules/mermaid/dist/mermaid.min.js");
const LIBRARY_PATH = resolve(WT_ROOT, "demo/diagrams/library.ts");

const HAS_E2E_ENV =
  existsSync(PLAYWRIGHT_PATH) &&
  existsSync(CHROME_PATH) &&
  existsSync(MERMAID_DIST_PATH) &&
  existsSync(LIBRARY_PATH);

describe("mermaid engine SSR and validation", () => {
  it("supports SSR import and engine creation without invoking loader", async () => {
    let loaded = 0;
    const loader: MermaidLoader = async () => {
      loaded++;
      return "";
    };
    const engine = createMermaidEngine(loader);
    expect(loaded).toBe(0);

    await expect(engine.render("flowchart TD\nA-->B", { dark: false, id: "ssr-1" })).rejects.toMatchObject({
      code: "unavailable",
    });
    expect(loaded).toBe(0);
    engine.dispose();
  });

  it("validates host diagram ids strictly", () => {
    expect(validateHostId("diagram-1")).toBe("diagram-1");
    expect(validateHostId("Card_A2")).toBe("Card_A2");
    for (const bad of ["", "1bad", "has space", "a.b", "a:b", "a<script>", "x".repeat(65)]) {
      expect(() => validateHostId(bad)).toThrowError(MermaidEngineError);
      try {
        validateHostId(bad);
      } catch (e) {
        expect((e as MermaidEngineError).code).toBe("invalid");
      }
    }
  });

  it("strips sandbox-unsupported directives and links while preserving safe frontmatter and blocking unsafe syntax", () => {
    const safeWithCommentAndTitle = `---
title: Logistics Dispatch
---
%% Regular comment explaining flow
flowchart TD
    A[Dispatch] --> B[Courier]`;
    expect(validateDiagramSource(safeWithCommentAndTitle)).toBe(safeWithCommentAndTitle);

    const strippedCases: Array<[string, string]> = [
      [
        '%%{init: {"securityLevel":"loose","theme":"forest"}}%%\nflowchart TD\nA-->B',
        "flowchart TD\nA-->B",
      ],
      [
        '%%{\n  init: {\n    "theme": "dark"\n  }\n}%%\nflowchart TD\nA-->B',
        "flowchart TD\nA-->B",
      ],
      ["%%{wrap}%%\nflowchart TD\nA-->B", "flowchart TD\nA-->B"],
      ["---\nconfig:\n  securityLevel: loose\n  theme: dark\n---\nflowchart TD\nA-->B", "flowchart TD\nA-->B"],
      [
        "---\ntitle: Baking Steps\nconfig:\n  theme: dark\n  flowchart:\n    curve: linear\ndisplayMode: compact\n---\nflowchart TD\nA-->B",
        "---\ntitle: Baking Steps\ndisplayMode: compact\n---\nflowchart TD\nA-->B",
      ],
      ["---\ntheme: dark\n---\nflowchart TD\nA-->B", "flowchart TD\nA-->B"],
      ['flowchart TD\nA[Hi]\nclick A "https://example.com"\nA-->B', "flowchart TD\nA[Hi]\nA-->B"],
      ["flowchart TD\nA[Hi]\nclick A call handleClick(1)\nA-->B", "flowchart TD\nA[Hi]\nA-->B"],
      ['flowchart TD\nA[Hi]\nclick A href "https://example.com" _blank', "flowchart TD\nA[Hi]\n"],
      [
        'flowchart TD\nA[Hi]; click A "https://example.com" "tip;1"; A-->B',
        "flowchart TD\nA[Hi]; A-->B",
      ],
      [
        'flowchart TD\nclick A "https://example.com"; A-->B',
        "flowchart TD\nA-->B",
      ],
      [
        "sequenceDiagram\nparticipant A\nparticipant B\nlink A: Docs @ https://example.com\nlinks B: {\"Wiki\": \"https://example.org\"}\nA->>B: Hello",
        "sequenceDiagram\nparticipant A\nparticipant B\nA->>B: Hello",
      ],
      [
        'classDiagram\nclass Book\nlink Book "https://example.com/book" "Read more"\nBook : +String title',
        "classDiagram\nclass Book\nBook : +String title",
      ],
    ];

    for (const [input, expected] of strippedCases) {
      expect(validateDiagramSource(input)).toBe(expected);
    }

    // Source containing only stripped directives becomes empty -> invalid
    expect(() => validateDiagramSource('%%{init: {"theme":"dark"}}%%')).toThrowError(MermaidEngineError);
    try {
      validateDiagramSource('%%{init: {"theme":"dark"}}%%');
    } catch (e) {
      expect((e as MermaidEngineError).code).toBe("invalid");
    }

    const blockedCases = [
      'flowchart TD\nA[Hi]\nclick A "javascript:alert(1)"',
      "sequenceDiagram\nparticipant A\nlink A: Bad @ javascript:alert(1)",
      "%%{init: unclosed\nflowchart TD\nA-->B",
      'flowchart TD\nA@{ img: "https://evil.example/x.png", label: "x" }',
      'flowchart TD\nA@{ icon: "https://evil.example/x.svg", label: "x" }',
      'flowchart TD\nA["<script>alert(1)</script>"]',
      'flowchart TD\nA["<img src=x onerror=alert(1)>"]',
      'flowchart TD\nA["java\tscript:alert(1)"]',
      'flowchart TD\nA["vbscript:msgbox(1)"]',
      'flowchart TD\nA["data:text/html,<svg>"]',
    ];

    for (const src of blockedCases) {
      let caught: unknown;
      try {
        validateDiagramSource(src);
      } catch (e) {
        caught = e;
      }
      expect(caught).toBeInstanceOf(MermaidEngineError);
      expect((caught as MermaidEngineError).code).toBe("blocked");
    }
  });

  it("enforces source limits and never leaks source content in error messages", () => {
    const secret = "SECRET_LEAK_CANARY_98765";
    const tooLong = `flowchart TD\nA[${secret}${"x".repeat(MERMAID_LIMITS.maxSourceChars)}]`;
    const tooManyLines = `flowchart TD\n%% ${secret}\n${"A-->B\n".repeat(MERMAID_LIMITS.maxLines)}`;
    const tooLongLine = `flowchart TD\nA["${secret}${"y".repeat(MERMAID_LIMITS.maxLineLength)}"]`;

    for (const src of [tooLong, tooManyLines, tooLongLine]) {
      let caught: MermaidEngineError | undefined;
      try {
        validateDiagramSource(src);
      } catch (e) {
        caught = e as MermaidEngineError;
      }
      expect(caught).toBeInstanceOf(MermaidEngineError);
      expect(caught!.code).toBe("limit");
      expect(caught!.message).not.toContain(secret);
    }

    let emptyErr: MermaidEngineError | undefined;
    try {
      validateDiagramSource(`%% ${secret}\n   \n`);
    } catch (e) {
      emptyErr = e as MermaidEngineError;
    }
    expect(emptyErr?.code).toBe("invalid");
    expect(emptyErr?.message).not.toContain(secret);
  });

  it("locks Mermaid config to strict security mode with SIU light/dark themes", () => {
    const light = buildMermaidConfig(false);
    const dark = buildMermaidConfig(true);
    for (const cfg of [light, dark]) {
      expect(cfg.securityLevel).toBe("strict");
      expect(cfg.startOnLoad).toBe(false);
      expect(cfg.htmlLabels).toBe(false);
      expect(cfg.suppressErrorRendering).toBe(true);
      expect(cfg.theme).toBe("base");
    }
    expect((light.themeVariables as Record<string, unknown>).darkMode).toBe(false);
    expect((dark.themeVariables as Record<string, unknown>).darkMode).toBe(true);
  });

  it("exports preloadMermaid from core, react, and mermaid entries and deduplicates/retries cleanly", async () => {
    expect(preloadFromCore).toBe(preloadMermaid);
    expect(preloadFromReact).toBe(preloadMermaid);
    expect(preloadFromMermaid).toBe(preloadMermaid);

    let calls = 0;
    let releaseLoader!: (code: string) => void;
    const loader: MermaidLoader = () => {
      calls++;
      return new Promise<string>((resolve) => {
        releaseLoader = resolve;
      });
    };

    const p1 = preloadMermaid(loader);
    const p2 = preloadMermaid(loader);
    expect(p1).toBe(p2);
    await Promise.resolve();
    expect(calls).toBe(1);

    releaseLoader("/* fake mermaid */");
    await Promise.all([p1, p2]);

    // Subsequent calls reuse the loaded source without downloading again.
    await preloadMermaid(loader);
    expect(calls).toBe(1);

    // Failure never rejects to the caller and allows a subsequent retry to succeed.
    let flakyCalls = 0;
    const flakyLoader: MermaidLoader = async () => {
      flakyCalls++;
      if (flakyCalls === 1) throw new Error("network down");
      return "/* recovered mermaid */";
    };

    await expect(preloadMermaid(flakyLoader)).resolves.toBeUndefined();
    expect(flakyCalls).toBe(1);

    await expect(preloadMermaid(flakyLoader)).resolves.toBeUndefined();
    expect(flakyCalls).toBe(2);

    // Once succeeded, further preloads do not re-download.
    await preloadMermaid(flakyLoader);
    expect(flakyCalls).toBe(2);

    // Clean up pooled engine for these test loaders.
    const handle = acquireMermaidEngine(loader);
    handle.engine.dispose();
    handle.release();
    const flakyHandle = acquireMermaidEngine(flakyLoader);
    flakyHandle.engine.dispose();
    flakyHandle.release();
  });
});

describe.skipIf(!HAS_E2E_ENV)("mermaid engine real Chrome isolation & rendering", () => {
  it("renders all 43 library diagrams (zh light & en dark), prefixes, concurrency, security & cleanup", async () => {
    const mermaidJs = readFileSync(MERMAID_DIST_PATH, "utf8");
    const esbuildPath = resolve(WT_ROOT, "node_modules/esbuild/lib/main.js");
    const esbuild = (await import(pathToFileURL(esbuildPath).href)) as {
      build(opts: Record<string, unknown>): Promise<{ outputFiles: Array<{ text: string }> }>;
    };
    const bundled = await esbuild.build({
      entryPoints: [resolve(WT_ROOT, "src/react/mermaid/engine.ts")],
      bundle: true,
      format: "esm",
      write: false,
    });
    const engineCode = bundled.outputFiles[0]!.text;

    const sanitizeBundled = await esbuild.build({
      entryPoints: [resolve(WT_ROOT, "src/react/mermaid/engine-sanitize.ts")],
      bundle: true,
      format: "esm",
      write: false,
    });
    const sanitizeCode = sanitizeBundled.outputFiles[0]!.text;

    const poolBundled = await esbuild.build({
      entryPoints: [resolve(WT_ROOT, "src/react/mermaid/pool.ts")],
      bundle: true,
      format: "esm",
      write: false,
    });
    const poolCode = poolBundled.outputFiles[0]!.text;

    const { library } = (await import(pathToFileURL(LIBRARY_PATH).href)) as {
      library: ReadonlyArray<{
        id: string;
        family: string;
        source: string;
        sourceEn?: string;
      }>;
    };

    const pw = (await import(pathToFileURL(PLAYWRIGHT_PATH).href)) as {
      chromium: { launch(opts: Record<string, unknown>): Promise<any> };
    };
    const server = createServer((_req, res) => {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end('<!doctype html><html><body><div id="mount-a"></div><div id="mount-b"></div></body></html>');
    });
    await new Promise<void>((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
    const { port } = server.address() as AddressInfo;
    const browser = await pw.chromium.launch({ executablePath: CHROME_PATH, headless: true });

    try {
      const page = await browser.newPage();
      const consoleErrors: string[] = [];
      const externalRequests: string[] = [];

      await page.goto(`http://127.0.0.1:${port}/`);
      page.on("console", (msg: any) => {
        if (msg.type() === "error") consoleErrors.push(msg.text());
      });
      page.on("pageerror", (err: any) => {
        consoleErrors.push(String(err));
      });
      page.on("request", (req: any) => {
        const url: string = req.url();
        if (!url.startsWith("about:") && !url.startsWith("blob:") && !url.startsWith("data:")) {
          externalRequests.push(url);
        }
      });
      await page.addScriptTag({
        type: "module",
        content: `${engineCode}\nwindow.__createMermaidEngine = createMermaidEngine;\nwindow.__hostSentinel = { untouched: true };\nwindow.mermaid = window.__hostSentinel;`,
      });
      await page.addScriptTag({
        type: "module",
        content: `${sanitizeCode}\nwindow.__sanitizeSvgToElement = sanitizeSvgToElement;`,
      });
      await page.addScriptTag({
        type: "module",
        content: `${poolCode}\nwindow.__preloadMermaid = preloadMermaid;\nwindow.__acquireMermaidEngine = acquireMermaidEngine;`,
      });

      // 1. Verify all 43 library items (both zh light and en dark) + iframe reuse + loader called once
      const libReport = await page.evaluate(
        async ({
          mermaidJs,
          items,
        }: {
          mermaidJs: string;
          items: ReadonlyArray<{ id: string; family: string; source: string; sourceEn?: string }>;
        }) => {
          const w = window as any;
          let loadCalls = 0;
          const engine = w.__createMermaidEngine(async () => {
            loadCalls++;
            return mermaidJs;
          });

          const results: Array<{
            id: string;
            lang: string;
            ok: boolean;
            expectedFamily: string;
            actualFamily?: string;
            textCount?: number;
            shapes?: number;
            foCount?: number;
            unsafeTags?: number;
            eventAttrs?: number;
            brokenRefs?: number;
            hasViewBox?: boolean;
            texts?: string[];
            errCode?: string;
          }> = [];

          let sandboxAttrs: string | null = null;
          let maxIframes = 0;

          for (const item of items) {
            for (const lang of ["zh", "en"] as const) {
              const src = lang === "zh" ? item.source : (item.sourceEn ?? item.source);
              const hostId = `${item.id.replace(/[^A-Za-z0-9_-]/g, "-")}-${lang}`;
              try {
                const res = await engine.render(src, { dark: lang === "en", id: hostId });
                const iframes = document.querySelectorAll("iframe");
                maxIframes = Math.max(maxIframes, iframes.length);
                if (iframes[0] && !sandboxAttrs) {
                  sandboxAttrs = iframes[0].getAttribute("sandbox");
                }

                const mount = document.getElementById("mount-a")!;
                mount.replaceChildren(res.svg);

                const texts = [...res.svg.querySelectorAll("text")]
                  .map((t) => t.textContent?.trim() ?? "")
                  .filter(Boolean);
                const shapes = res.svg.querySelectorAll("path,rect,circle,ellipse,polygon,polyline,line").length;
                const foCount = res.svg.querySelectorAll("foreignObject").length;
                const unsafeTags = res.svg.querySelectorAll("script,a,img,image,iframe,object,embed").length;
                let eventAttrs = 0;
                let brokenRefs = 0;
                const ids = new Set([...res.svg.querySelectorAll("[id]")].map((e) => e.id));
                for (const el of res.svg.querySelectorAll("*")) {
                  for (const attr of el.attributes) {
                    if (attr.name.toLowerCase().startsWith("on")) eventAttrs++;
                    const m = attr.value.match(/url\(#([^)]+)\)/);
                    if (m && !ids.has(m[1]!)) brokenRefs++;
                  }
                }

                results.push({
                  id: item.id,
                  lang,
                  ok: true,
                  expectedFamily: item.family,
                  actualFamily: res.family,
                  textCount: texts.length,
                  shapes,
                  foCount,
                  unsafeTags,
                  eventAttrs,
                  brokenRefs,
                  hasViewBox: !!res.svg.getAttribute("viewBox"),
                  texts,
                });
              } catch (e: any) {
                results.push({
                  id: item.id,
                  lang,
                  ok: false,
                  expectedFamily: item.family,
                  errCode: e?.code,
                });
              }
            }
          }

          const iframesBeforeDispose = document.querySelectorAll("iframe").length;
          engine.dispose();
          const iframesAfterDispose = document.querySelectorAll("iframe").length;

          return {
            loadCalls,
            sandboxAttrs,
            maxIframes,
            iframesBeforeDispose,
            iframesAfterDispose,
            hostMermaidUntouched: w.mermaid === w.__hostSentinel && w.mermaid.untouched === true,
            results,
          };
        },
        { mermaidJs, items: library },
      );

      expect(libReport.loadCalls).toBe(1);

      // Schedules are laid out for a card, and dates on the axis stay apart.
      const schedule = await page.evaluate(async (mermaidJs: string) => {
        const engine = (window as any).__createMermaidEngine(async () => mermaidJs);
        const { svg } = await engine.render("gantt\n  title Plan\n  dateFormat YYYY-MM-DD\n  section A\n  First :a1, 2026-01-01, 5d\n  Second :after a1, 4d", { dark: false, id: "schedule" });
        document.getElementById("mount-b")!.replaceChildren(svg);
        const dates = [...svg.querySelectorAll(".grid .tick text")].map((t: any) => t.getBoundingClientRect());
        const report = { width: svg.viewBox.baseVal.width, dates: dates.length, apart: dates.every((r, i) => !i || r.left > dates[i - 1]!.right) };
        engine.dispose();
        return report;
      }, mermaidJs);
      expect(schedule).toMatchObject({ width: 480, apart: true });
      expect(schedule.dates).toBeGreaterThan(2);

      expect(libReport.sandboxAttrs).toBe("allow-scripts");
      expect(libReport.maxIframes).toBe(1);
      expect(libReport.iframesBeforeDispose).toBe(1);
      expect(libReport.iframesAfterDispose).toBe(0);
      expect(libReport.hostMermaidUntouched).toBe(true);
      expect(libReport.results).toHaveLength(86);

      for (const r of libReport.results) {
        expect(r.ok, `${r.id} (${r.lang}) failed with ${r.errCode}`).toBe(true);
        expect(r.actualFamily).toBe(r.expectedFamily);
        expect(r.hasViewBox).toBe(true);
        expect(r.textCount).toBeGreaterThan(0);
        expect(r.shapes).toBeGreaterThan(0);
        expect(r.foCount).toBe(0);
        expect(r.unsafeTags).toBe(0);
        expect(r.eventAttrs).toBe(0);
        expect(r.brokenRefs).toBe(0);
      }

      // Verify journey & eventmodeling preserved all expected text labels
      const journeyZh = libReport.results.find((r: any) => r.id === "journey" && r.lang === "zh")!;
      expect(journeyZh.texts!.join(" ")).toContain("新员工首周入职体验");
      expect(journeyZh.texts!.join(" ")).toContain("开通代码库与内网权限");
      expect(journeyZh.texts!.join(" ")).toContain("完成首个需求评审");
      const emZh = libReport.results.find((r: any) => r.id === "eventmodeling" && r.lang === "zh")!;
      expect(emZh.texts).toEqual(
        expect.arrayContaining(["SubmitForm", "CreateTicket", "TicketCreated", "TicketBoard"]),
      );

      // 2. Streaming prefixes + non-coffee business examples + concurrent multi-diagram ID isolation + abort + dispose
      const runtimeChecks = await page.evaluate(async (mermaidJs: string) => {
        const w = window as any;
        const engine = w.__createMermaidEngine(async () => mermaidJs);

        // Non-coffee logistics prefix streaming
        const logistics = [
          "flowchart TD",
          "    Ingress[运单接入] --> Validate{面单校验}",
          "    Validate -->|通过| Dispatch[分配干线车辆]",
          "    Validate -->|异常| Hold[进入异常人工池]",
        ];
        const prefixResults: Array<{ step: number; ok: boolean; code?: string; id?: string; textCount?: number }> = [];
        for (let i = 1; i <= logistics.length; i++) {
          const prefix = logistics.slice(0, i).join("\n");
          try {
            const r = await engine.render(prefix, { dark: false, id: "stream-logistics" });
            prefixResults.push({
              step: i,
              ok: true,
              id: r.svg.id,
              textCount: r.svg.querySelectorAll("text").length,
            });
          } catch (e: any) {
            prefixResults.push({ step: i, ok: false, code: e?.code });
          }
        }

        // Invalid partial line prefix must reject with 'invalid' and zero source leak
        const secretToken = "NON_COFFEE_SECRET_42";
        let partialErr: { code?: string; message?: string } = {};
        try {
          await engine.render(`sequenceDiagram\n    participant ${secretToken}\n    ${secretToken}->>`, {
            dark: true,
            id: "partial-seq",
          });
        } catch (e: any) {
          partialErr = { code: e?.code, message: e?.message };
        }

        // Concurrent rendering of two diagrams with distinct IDs
        const [left, right] = await Promise.all([
          engine.render(
            "sequenceDiagram\nparticipant Client\nparticipant Auth\nClient->>Auth: POST /oauth/token\nAuth-->>Client: JWT",
            { dark: false, id: "card-left" },
          ),
          engine.render(
            "flowchart LR\nA@{ icon: \"fa:user\", label: \"SRE\" } --> B[Alertmanager]",
            { dark: true, id: "card-right" },
          ),
        ]);

        const mountA = document.getElementById("mount-a")!;
        const mountB = document.getElementById("mount-b")!;
        mountA.replaceChildren(left.svg);
        mountB.replaceChildren(right.svg);

        // Check zero duplicate IDs across both mounted SVGs
        const allIds = [...document.querySelectorAll("#mount-a [id], #mount-b [id]")].map((e) => e.id);
        const uniqueIds = new Set(allIds);

        // Check all style rules are scoped to #siu-m-card-left / #siu-m-card-right
        const leftStyle = left.svg.querySelector("style")?.textContent ?? "";
        const rightStyle = right.svg.querySelector("style")?.textContent ?? "";

        // Abort mid-flight test
        const ac = new AbortController();
        const abortedPromise = engine.render("flowchart TD\nX-->Y", {
          dark: false,
          id: "abort-test",
          signal: ac.signal,
        });
        ac.abort();
        let abortOutcome: { name?: string; code?: string } = {};
        try {
          await abortedPromise;
        } catch (e: any) {
          abortOutcome = { name: e?.name, code: e?.code };
        }

        // Subsequent render still works after an aborted render
        const recovered = await engine.render("pie\n\"Compute\" : 60\n\"Storage\" : 40", {
          dark: false,
          id: "after-abort",
        });

        // Built-in icon fallback nested SVG check on card-right
        const nestedIconSvgCount = right.svg.querySelectorAll("svg").length;

        // Dispose while a render is queued rejects cleanly
        const pendingBeforeDispose = engine.render("flowchart TD\nP-->Q", {
          dark: false,
          id: "dispose-race",
        });
        engine.dispose();
        let disposeRaceErr: { code?: string } = {};
        try {
          await pendingBeforeDispose;
        } catch (e: any) {
          disposeRaceErr = { code: e?.code };
        }

        let afterDisposeErr: { code?: string } = {};
        try {
          await engine.render("flowchart TD\nA-->B", { dark: false, id: "after-dispose" });
        } catch (e: any) {
          afterDisposeErr = { code: e?.code };
        }

        return {
          prefixResults,
          partialErr,
          secretLeaked: (partialErr.message ?? "").includes(secretToken),
          leftId: left.svg.id,
          rightId: right.svg.id,
          allIdCount: allIds.length,
          uniqueIdCount: uniqueIds.size,
          leftStyleScoped: !/(?:^|\})[^}]*(?:^|\s)(?:body|html|:root)\b/i.test(leftStyle) && leftStyle.includes("#siu-m-card-left"),
          rightStyleScoped: !/(?:^|\})[^}]*(?:^|\s)(?:body|html|:root)\b/i.test(rightStyle) && rightStyle.includes("#siu-m-card-right"),
          abortOutcome,
          recoveredFamily: recovered.family,
          nestedIconSvgCount,
          disposeRaceErr,
          afterDisposeErr,
          iframesLeft: document.querySelectorAll("iframe").length,
        };
      }, mermaidJs);

      expect(runtimeChecks.prefixResults.every((p: any) => p.ok && p.id === "siu-m-stream-logistics")).toBe(true);
      expect(runtimeChecks.prefixResults[3]!.textCount).toBeGreaterThan(runtimeChecks.prefixResults[0]!.textCount!);
      expect(runtimeChecks.partialErr.code).toBe("invalid");
      expect(runtimeChecks.secretLeaked).toBe(false);
      expect(runtimeChecks.leftId).toBe("siu-m-card-left");
      expect(runtimeChecks.rightId).toBe("siu-m-card-right");
      expect(runtimeChecks.allIdCount).toBe(runtimeChecks.uniqueIdCount);
      expect(runtimeChecks.leftStyleScoped).toBe(true);
      expect(runtimeChecks.rightStyleScoped).toBe(true);
      expect(runtimeChecks.abortOutcome).toEqual({ name: "AbortError", code: "unavailable" });
      expect(runtimeChecks.recoveredFamily).toBe("pie");
      expect(runtimeChecks.nestedIconSvgCount).toBeGreaterThan(0);
      expect(runtimeChecks.disposeRaceErr.code).toBe("unavailable");
      expect(runtimeChecks.afterDisposeErr.code).toBe("unavailable");
      expect(runtimeChecks.iframesLeft).toBe(0);

      // 3. Sanitizer defense-in-depth against hostile raw SVG markup
      const hostileCheck = await page.evaluate(() => {
        const hostileSvg = `<svg xmlns="http://www.w3.org/2000/svg" id="raw1" viewBox="0 0 200 100" onload="window.__xss=1">
          <style>
            @import url("https://evil.example/a.css");
            body { background: url("https://evil.example/bg.png"); }
            #raw1 .box { fill: #3b76c4; background-image: url(https://evil.example/leak); color: expression(alert(1)); }
            #raw1 ~ div { display: none; }
            #raw1+p { fill: red; }
            ~ section { display: none; }
          </style>
          <script>window.__xss = 2;</script>
          <a href="javascript:alert(1)"><rect class="box" x="10" y="10" width="80" height="40" onclick="window.__xss=3" style="fill: #3b76c4; background: url(https://evil.example/x)"/></a>
          <image href="https://evil.example/track.png" width="10" height="10"/>
          <use href="https://evil.example/icon.svg#x"/>
          <path d="M0 0 L10 10" stroke="url(#missing)" fill="url(https://evil.example/grad)"/>
          <foreignObject x="10" y="10" width="80" height="40">
            <div xmlns="http://www.w3.org/1999/xhtml">SafeText&nbsp;A<img src="https://evil.example/i.png" onerror="window.__xss=4"><br>LineTwo<script>window.__xss=5</script></div>
          </foreignObject>
        </svg>`;

        const clean = (window as any).__sanitizeSvgToElement(hostileSvg, document, {
          hostId: "hostile-test",
          rawRenderId: "raw1",
          family: "flowchart-v2",
          dark: false,
        });
        document.getElementById("mount-a")!.replaceChildren(clean);
        const css = clean.querySelector("style")?.textContent ?? "";
        const rect = clean.querySelector("rect");
        const path = clean.querySelector("path");
        const texts = [...clean.querySelectorAll("tspan")].map((t) => t.textContent);
        return {
          xss: (window as any).__xss ?? null,
          scripts: clean.querySelectorAll("script").length,
          anchors: clean.querySelectorAll("a").length,
          images: clean.querySelectorAll("img,image").length,
          uses: clean.querySelectorAll("use").length,
          foreignObjects: clean.querySelectorAll("foreignObject").length,
          onloadAttr: clean.getAttribute("onload"),
          onclickAttr: rect?.getAttribute("onclick"),
          rectStyle: rect?.getAttribute("style"),
          pathStroke: path?.getAttribute("stroke"),
          pathFill: path?.getAttribute("fill"),
          cssHasEvil: /evil\.example|@import|expression|\bbody\b/i.test(css),
          cssHasSafeFill: css.includes("#siu-m-hostile-test .box{fill:#3b76c4}"),
          cssHasSibling: /[~+]/.test(css),
          texts,
        };
      });

      expect(hostileCheck.xss).toBeNull();
      expect(hostileCheck.scripts).toBe(0);
      expect(hostileCheck.anchors).toBe(0);
      expect(hostileCheck.images).toBe(0);
      expect(hostileCheck.uses).toBe(0);
      expect(hostileCheck.foreignObjects).toBe(0);
      expect(hostileCheck.onloadAttr).toBeNull();
      expect(hostileCheck.onclickAttr).toBeNull();
      expect(hostileCheck.rectStyle).toBe("fill:#3b76c4");
      expect(hostileCheck.pathStroke).toBeNull();
      expect(hostileCheck.pathFill).toBeNull();
      expect(hostileCheck.cssHasEvil).toBe(false);
      expect(hostileCheck.cssHasSafeFill).toBe(true);
      // Sibling/adjacent combinators right after the root id would reach host siblings of the SVG.
      expect(hostileCheck.cssHasSibling).toBe(false);
      expect(hostileCheck.texts).toEqual(["SafeText\u00a0A", "LineTwo"]);

      // 3b. Root <svg> cannot be moved or clipped; cursor is not an allowed property (image-set bypass).
      const rootCssCheck = await page.evaluate(() => {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" id="raw2" width="100" height="50" transform="translate(500 500)" overflow="visible" style="transform: scale(9); overflow: visible; fill: #123456">
          <style>#raw2 .n { cursor: image-set("https://evil.example/c.png" 1x); cursor: pointer; fill: #abcdef; }</style>
          <rect class="n" x="1" y="1" width="10" height="10"/>
        </svg>`;
        const clean = (window as any).__sanitizeSvgToElement(svg, document, {
          hostId: "root-css",
          rawRenderId: "raw2",
          family: "flowchart-v2",
          dark: false,
        });
        const css = clean.querySelector("style")?.textContent ?? "";
        return {
          rootTransformAttr: clean.hasAttribute("transform"),
          rootOverflowAttr: clean.hasAttribute("overflow"),
          rootStyle: clean.getAttribute("style") ?? "",
          css,
        };
      });
      expect(rootCssCheck.rootTransformAttr).toBe(false);
      expect(rootCssCheck.rootOverflowAttr).toBe(false);
      expect(rootCssCheck.rootStyle).not.toMatch(/transform|overflow/);
      expect(rootCssCheck.rootStyle).toContain("fill");
      expect(rootCssCheck.css).not.toMatch(/cursor|image-set/);
      expect(rootCssCheck.css).toContain("#siu-m-root-css .n");

      // 4. Stripped directives/frontmatter config/click/links still render cleanly in Chrome
      const strippedRender = await page.evaluate(async (mermaidJs: string) => {
        const w = window as any;
        const engine = w.__createMermaidEngine(async () => mermaidJs);
        const samples = [
          {
            id: "strip-init",
            source: '%%{init: {"theme":"forest","securityLevel":"loose"}}%%\nflowchart TD\nA[Order] --> B[Pack]',
          },
          {
            id: "strip-frontmatter",
            source: "---\ntitle: Delivery\nconfig:\n  theme: dark\n---\nflowchart TD\nA[Warehouse] --> B[Doorstep]",
          },
          {
            id: "strip-click",
            source: 'flowchart TD\nA[Catalog] --> B[Cart]\nclick A "https://example.com" _blank\nclick B call openCart()',
          },
          {
            id: "strip-links",
            source: 'sequenceDiagram\nparticipant Buyer\nparticipant Shop\nlink Buyer: Help @ https://example.com/help\nlinks Shop: {"FAQ": "https://example.com/faq"}\nBuyer->>Shop: Place order',
          },
        ];
        const out: Array<{ id: string; family: string; anchors: number; textCount: number }> = [];
        for (const s of samples) {
          const r = await engine.render(s.source, { dark: false, id: s.id });
          out.push({
            id: s.id,
            family: r.family,
            anchors: r.svg.querySelectorAll("a").length,
            textCount: r.svg.querySelectorAll("text").length,
          });
        }
        let blockedCode: string | undefined;
        try {
          await engine.render('flowchart TD\nA["<script>alert(1)</script>"]', { dark: false, id: "still-blocked" });
        } catch (e: any) {
          blockedCode = e?.code;
        }
        engine.dispose();
        return { out, blockedCode };
      }, mermaidJs);

      expect(strippedRender.blockedCode).toBe("blocked");
      expect(strippedRender.out).toHaveLength(4);
      for (const item of strippedRender.out) {
        expect(item.anchors).toBe(0);
        expect(item.textCount).toBeGreaterThan(0);
      }

      // 4b. Render all templates from references/mermaid.md and references/mermaid-zh.md in Chrome
      const refTemplates = [
        ["en", readFileSync(resolve(WT_ROOT, "skills/simple-intelligent-ui/references/mermaid.md"), "utf8")],
        ["zh", readFileSync(resolve(WT_ROOT, "skills/simple-intelligent-ui/references/mermaid-zh.md"), "utf8")],
      ].flatMap(([lang, md]) =>
        Array.from(md.matchAll(/```mermaid\n([\s\S]*?)```/g), (m, i) => ({
          id: `ref-${lang}-${i}`,
          dark: lang === "en",
          source: m[1]!.trim(),
        })),
      );
      expect(refTemplates.length).toBeGreaterThanOrEqual(40);
      const refRender = await page.evaluate(
        async ({
          mermaidJs,
          templates,
        }: {
          mermaidJs: string;
          templates: ReadonlyArray<{ id: string; dark: boolean; source: string }>;
        }) => {
          const w = window as any;
          const engine = w.__createMermaidEngine(async () => mermaidJs);
          const out: Array<{ id: string; ok: boolean; family?: string; textCount?: number; err?: string }> = [];
          for (const t of templates) {
            try {
              const r = await engine.render(t.source, { dark: t.dark, id: t.id });
              out.push({
                id: t.id,
                ok: true,
                family: r.family,
                textCount: r.svg.querySelectorAll("text").length,
              });
            } catch (e: any) {
              out.push({ id: t.id, ok: false, err: `${e?.code ?? "err"}:${e?.message ?? e}` });
            }
          }
          engine.dispose();
          return out;
        },
        { mermaidJs, templates: refTemplates },
      );
      for (const item of refRender) {
        expect(item.ok, `${item.id} failed: ${item.err}`).toBe(true);
        expect(item.textCount ?? 0, `${item.id} missing text`).toBeGreaterThan(0);
      }

      // 5. Loader failure recovery
      const loaderRecovery = await page.evaluate(async (mermaidJs: string) => {
        const w = window as any;
        let shouldFail = true;
        const engine = w.__createMermaidEngine(async () => {
          if (shouldFail) throw new Error("fetch failed");
          return mermaidJs;
        });
        let firstCode: string | undefined;
        try {
          await engine.render("flowchart TD\nA-->B", { dark: false, id: "recover-1" });
        } catch (e: any) {
          firstCode = e?.code;
        }
        shouldFail = false;
        const second = await engine.render("flowchart TD\nA-->B", { dark: false, id: "recover-1" });
        engine.dispose();
        return { firstCode, secondFamily: second.family };
      }, mermaidJs);

      expect(loaderRecovery).toEqual({ firstCode: "unavailable", secondFamily: "flowchart-v2" });

      // 6. preloadMermaid warms up source + sandboxed iframe once, reuses it on render, and recovers from failure
      const preloadCheck = await page.evaluate(async (mermaidJs: string) => {
        const w = window as any;
        let unhandled = 0;
        const onUnhandled = () => {
          unhandled++;
        };
        window.addEventListener("unhandledrejection", onUnhandled);
        try {
          let loadCalls = 0;
          const loader = async () => {
            loadCalls++;
            return mermaidJs;
          };
          const p1 = w.__preloadMermaid(loader);
          const p2 = w.__preloadMermaid(loader);
          await Promise.all([p1, p2]);
          const iframesAfterPreload = document.querySelectorAll("iframe").length;
          const firstIframe = document.querySelector("iframe");

          // Second sequential preload does not re-download or recreate iframe.
          await w.__preloadMermaid(loader);
          const sameIframeAfterRepeat = document.querySelector("iframe") === firstIframe;

          // Subsequent pooled render reuses the preloaded source & sandbox iframe.
          const handle = w.__acquireMermaidEngine(loader);
          const res = await handle.engine.render("flowchart TD\nA[Start] --> B[End]", {
            dark: false,
            id: "preloaded-render",
          });
          const sameIframeOnRender = document.querySelector("iframe") === firstIframe;
          handle.release();

          // Release does not immediately tear down a preloaded engine after 16ms.
          await new Promise((r) => setTimeout(r, 40));
          const iframesAfterRelease = document.querySelectorAll("iframe").length;
          handle.engine.dispose();

          // Failure is swallowed without unhandledrejection and retries cleanly on later render.
          let flakyCalls = 0;
          const flakyLoader = async () => {
            flakyCalls++;
            if (flakyCalls === 1) throw new Error("transient load failure");
            return mermaidJs;
          };
          await w.__preloadMermaid(flakyLoader);
          const iframesAfterFail = document.querySelectorAll("iframe").length;

          const retryHandle = w.__acquireMermaidEngine(flakyLoader);
          const retryRes = await retryHandle.engine.render("flowchart TD\nX --> Y", {
            dark: false,
            id: "preloaded-retry",
          });
          retryHandle.engine.dispose();
          retryHandle.release();

          return {
            loadCalls,
            iframesAfterPreload,
            sameIframeAfterRepeat,
            sameIframeOnRender,
            iframesAfterRelease,
            renderedFamily: res.family,
            flakyCalls,
            iframesAfterFail,
            retryFamily: retryRes.family,
            unhandled,
          };
        } finally {
          window.removeEventListener("unhandledrejection", onUnhandled);
        }
      }, mermaidJs);

      expect(preloadCheck).toEqual({
        loadCalls: 1,
        iframesAfterPreload: 1,
        sameIframeAfterRepeat: true,
        sameIframeOnRender: true,
        iframesAfterRelease: 1,
        renderedFamily: "flowchart-v2",
        flakyCalls: 2,
        iframesAfterFail: 0,
        retryFamily: "flowchart-v2",
        unhandled: 0,
      });
      expect(consoleErrors).toEqual([]);
      expect(externalRequests).toEqual([]);
    } finally {
      await browser.close();
      await new Promise<void>((resolveClose) => server.close(() => resolveClose()));
    }
  }, 60_000);
});
