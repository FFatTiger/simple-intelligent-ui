import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/react/mermaid/engine.js", () => ({
  createMermaidEngine: vi.fn(() => ({
    render: vi.fn(),
    dispose: vi.fn(),
  })),
}));

vi.mock("../src/react/mermaid/motion.js", () => ({
  mountMermaidMotion: vi.fn(() => ({
    update: vi.fn(),
    dispose: vi.fn(),
  })),
}));

import { CardThemeProvider, CardView, InlineCardMessage, ZH_CARD_MESSAGES, resolveMermaidLayers } from "../src/react/index.js";
import {
  MermaidDiagram,
  MermaidMarkdown,
  type MermaidLoader,
} from "../src/react/mermaid/index.js";

const unusedLoader: MermaidLoader = async () => {
  throw new Error("loadMermaid must not run during SSR or plain-text markdown");
};

describe("mermaid package exports and css", () => {
  it("exports ./mermaid and ./mermaid.css and marks mermaid.css in sideEffects and files", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8"));
    expect(pkg.exports["./mermaid"]).toEqual({
      types: "./dist/react/mermaid/index.d.ts",
      import: "./dist/react/mermaid/index.js",
    });
    expect(pkg.exports["./mermaid.css"]).toBe("./mermaid.css");
    expect(pkg.sideEffects).toContain("./mermaid.css");
    expect(pkg.files).toContain("mermaid.css");
    expect(pkg.dependencies).toBeUndefined();
  });

  it("ships optional standalone mermaid.css supporting light/dark, 320px mobile, and reduced-motion", () => {
    const css = readFileSync(new URL("../mermaid.css", import.meta.url), "utf8");
    expect(css).toContain(".siu-mmd");
    expect(css).toContain(".siu-mmd-stage");
    expect(css).toContain(".siu-mmd-viewer");
    expect(css).toContain('[data-theme="dark"]');
    expect(css).toContain("@media (max-width: 520px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });
});

describe("MermaidDiagram & MermaidMarkdown SSR and integration", () => {
  it("never calls loadMermaid during SSR and renders accessible bilingual markup", () => {
    const loader = vi.fn(unusedLoader);
    const zhHtml = renderToStaticMarkup(
      <MermaidDiagram
        source={"flowchart TD\nA-->B"}
        loadMermaid={loader}
        lang="zh"
        title="订单流转"
        dark={true}
      />,
    );
    expect(loader).not.toHaveBeenCalled();
    expect(zhHtml).toContain("订单流转");
    expect(zhHtml).toContain('data-theme="dark"');
    expect(zhHtml).toContain("正在生成图表");
    expect(zhHtml).toContain("源码");

    const enHtml = renderToStaticMarkup(
      <MermaidDiagram
        source={"flowchart TD\nA-->B"}
        loadMermaid={loader}
        lang="en"
        streaming={true}
      />,
    );
    expect(loader).not.toHaveBeenCalled();
    expect(enHtml).toContain('data-streaming="true"');
    expect(enHtml).toContain("Rendering diagram");
    expect(enHtml).toContain('disabled=""');
  });

  it("renders null for empty non-streaming source without touching loader", () => {
    const loader = vi.fn(unusedLoader);
    const html = renderToStaticMarkup(
      <MermaidDiagram source={"   \n  "} loadMermaid={loader} />,
    );
    expect(html).toBe("");
    expect(loader).not.toHaveBeenCalled();
  });

  it("preserves host fallback directly when there are no mermaid fences or inline=true", () => {
    const loader = vi.fn(unusedLoader);
    const fallback = vi.fn(({ text, className, inline }) =>
      inline ? (
        <span className={`host-inline ${className ?? ""}`}>{text}</span>
      ) : (
        <article className={`host-md ${className ?? ""}`}>{text}</article>
      ),
    );

    const plain = "Hello **world**\n\n```ts\nconst n = 1;\n```";
    const plainHtml = renderToStaticMarkup(
      <MermaidMarkdown
        text={plain}
        loadMermaid={loader}
        className="custom"
        fallback={fallback}
      />,
    );
    expect(plainHtml).toContain('<article class="host-md custom">');
    expect(plainHtml).toContain("const n = 1;");
    expect(plainHtml).not.toContain("siu-mmd");
    expect(fallback).toHaveBeenCalledTimes(1);

    const inlineHtml = renderToStaticMarkup(
      <MermaidMarkdown
        text={"```mermaid\nA-->B\n```"}
        inline={true}
        loadMermaid={loader}
        fallback={fallback}
      />,
    );
    expect(inlineHtml).toContain('class="host-inline ');
    expect(inlineHtml).not.toContain("siu-mmd");
    expect(loader).not.toHaveBeenCalled();
  });

  it("interleaves text, ordinary code fences, and multiple mermaid diagrams without leaking raw fences or untrusted HTML", () => {
    const reply = [
      "Before <script>alert(1)</script>",
      "",
      "```ts",
      "export const a = 1;",
      "```",
      "",
      "```mermaid",
      "flowchart TD",
      "A-->B",
      "```",
      "",
      "Between diagrams",
      "",
      "```mermaid",
      "sequenceDiagram",
      "Alice->>Bob: Hi",
      "```",
      "",
      "After text",
    ].join("\n");

    const html = renderToStaticMarkup(
      <MermaidMarkdown
        text={reply}
        loadMermaid={unusedLoader}
        lang="zh"
        fallback={({ text }) => <p className="host-p">{text}</p>}
      />,
    );

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("export const a = 1;");
    expect(html).toContain("Between diagrams");
    expect(html).toContain("After text");
    expect(html.match(/class="siu-mmd"/g)).toHaveLength(2);
  });

  it("never leaks incomplete streaming fences in MermaidMarkdown", () => {
    const html = renderToStaticMarkup(
      <MermaidMarkdown
        text={"Intro text\n\n```mer"}
        streaming={true}
        loadMermaid={unusedLoader}
      />,
    );
    expect(html).toContain("Intro text");
    expect(html).not.toContain("```mer");
  });

  it("integrates seamlessly with InlineCardMessage renderText and renderMarkdown", () => {
    const message = [
      "Summary outside card.",
      "",
      '<card title="Architecture" badge="Flow">',
      "Inside intro.",
      "",
      "```mermaid",
      "flowchart LR",
      "Client --> Server",
      "```",
      "</card>",
      "",
      "```mermaid",
      "sequenceDiagram",
      "Client->>Server: GET /health",
      "```",
    ].join("\n");

    const html = renderToStaticMarkup(
      <InlineCardMessage
        text={message}
        messages={ZH_CARD_MESSAGES}
        renderText={(t) => (
          <MermaidMarkdown
            text={t}
            loadMermaid={unusedLoader}
            lang="zh"
            fallback={({ text }) => <div className="outside-md">{text}</div>}
          />
        )}
        renderMarkdown={(props) => (
          <MermaidMarkdown
            {...props}
            loadMermaid={unusedLoader}
            lang="zh"
            fallback={({ text, className, inline }) =>
              inline ? (
                <span className={className}>{text}</span>
              ) : (
                <div className={className}>{text}</div>
              )
            }
          />
        )}
      />,
    );

    expect(html).toContain('class="outside-md">Summary outside card.');
    expect(html).toContain("Architecture");
    expect(html).toContain("Inside intro.");
    expect(html.match(/class="siu-mmd"/g)).toHaveLength(2);
  });
});


describe("default-on Mermaid integration and bare-fence cards", () => {
  it("syncs mermaid.css into styles.css and styles.layer.css for zero-config upgrades", () => {
    const mmdCss = readFileSync(new URL("../mermaid.css", import.meta.url), "utf8").trim();
    const mainCss = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    expect(mainCss).toContain(mmdCss);
    expect(mainCss).toContain(".hc > .hc-elements:first-child { margin-top: 0; }");
  });

  it("merges layered mermaid options across provider, message, and card", () => {
    const custom = async () => "x";
    expect(resolveMermaidLayers([undefined])).toEqual({ enabled: true, loadMermaid: undefined });
    expect(resolveMermaidLayers([false])).toEqual({ enabled: false, loadMermaid: undefined });
    expect(resolveMermaidLayers([false, true])).toEqual({ enabled: true, loadMermaid: undefined });
    expect(resolveMermaidLayers([{ loadMermaid: custom }, false])).toEqual({
      enabled: false,
      loadMermaid: custom,
    });
    expect(resolveMermaidLayers([{ enabled: false, loadMermaid: custom }, { enabled: true }])).toEqual({
      enabled: true,
      loadMermaid: custom,
    });
  });

  it("renders bare ```mermaid blocks as headerless SIU cards by default and preserves card indices", () => {
    const reply = [
      "Before text",
      "",
      "```mermaid",
      "flowchart TD",
      "  A --> B",
      "```",
      "",
      "Between text",
      "",
      '<card title="Confirm Window">',
      '<choice name="slot" label="Slot" options="Sat|Sun" />',
      '<button primary submit>Confirm</button>',
      "</card>",
    ].join("\n");

    const html = renderToStaticMarkup(<InlineCardMessage text={reply} />);
    expect(html).toContain("Before text");
    expect(html).toContain("Between text");
    // Bare mermaid renders inside a real .hc card without "Untitled" / .hc-head
    expect(html).toContain("siu-mmd");
    expect(html).not.toContain("Untitled");
    expect(html).not.toContain("无标题");
    // Two .hc cards: one headerless bare mermaid card + one titled Confirm Window card
    expect((html.match(/data-siu-part="root"/g) ?? []).length).toBe(2);
    expect((html.match(/class="hc-head"/g) ?? []).length).toBe(1);
    expect(html).toContain("Confirm Window");
  });

  it("renders Mermaid inside <card> by default even when host passes custom renderMarkdown", () => {
    const reply = '<card title="Flow">\n```mermaid\nflowchart TD\nA --> B\n```\n</card>';
    const html = renderToStaticMarkup(
      <InlineCardMessage
        text={reply}
        renderMarkdown={({ text }) => <div className="host-md">{text}</div>}
      />,
    );
    expect(html).toContain("Flow");
    expect(html).toContain("siu-mmd");
    expect(html).not.toContain("host-md");
  });

  it("fully disables Mermaid via mermaid={false} on InlineCardMessage, CardView, or CardThemeProvider", () => {
    const bare = "Intro\n\n```mermaid\nflowchart TD\nA --> B\n```";
    const wrapped = '<card title="Flow">\n```mermaid\nflowchart TD\nA --> B\n```\n</card>';

    const disabledBare = renderToStaticMarkup(<InlineCardMessage text={bare} mermaid={false} />);
    expect(disabledBare).not.toContain("siu-mmd");
    expect(disabledBare).not.toContain('data-siu-part="root"');
    expect(disabledBare).toContain("flowchart TD");

    const disabledProvider = renderToStaticMarkup(
      <CardThemeProvider value={{ mermaid: false }}>
        <InlineCardMessage
          text={wrapped}
          renderMarkdown={({ text }) => <div className="host-md">{text}</div>}
        />
      </CardThemeProvider>,
    );
    expect(disabledProvider).not.toContain("siu-mmd");
    expect(disabledProvider).toContain("host-md");

    const disabledCard = renderToStaticMarkup(
      <CardView
        card={{ header: { title: "Raw" }, body: { elements: [{ tag: "markdown", content: "```mermaid\nA-->B\n```" }] } }}
        mermaid={false}
      />,
    );
    expect(disabledCard).not.toContain("siu-mmd");
    expect(disabledCard).toContain("A--&gt;B");
  });
});
