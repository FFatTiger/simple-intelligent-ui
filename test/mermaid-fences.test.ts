import { parseReply } from "../src/inline-cards.js";
import { describe, expect, it, vi } from "vitest";
import { hasMermaidFence, splitMermaidMarkdown } from "../src/react/mermaid/fences.js";
import {
  createMermaidScheduler,
  MAX_MERMAID_SOURCE_CHARS,
  type MermaidSchedulerSnapshot,
} from "../src/react/mermaid/scheduler.js";

function makeFakeSvg(label = "ok") {
  return { tagName: "svg", label } as unknown as SVGSVGElement;
}

describe("mermaid code fences", () => {
  it("extracts standard backtick and tilde mermaid fences while preserving surrounding text and ordinary code blocks", () => {
    const md = [
      "Intro paragraph.",
      "",
      "```ts",
      "const x = 1;",
      "```",
      "",
      "```mermaid",
      "flowchart TD",
      "A --> B",
      "```",
      "",
      "Middle text.",
      "",
      "~~~MERMAID",
      "sequenceDiagram",
      "Alice->>Bob: Hi",
      "~~~",
      "",
      "Outro.",
    ].join("\n");

    const res = splitMermaidMarkdown(md);
    expect(res.hasMermaid).toBe(true);
    expect(res.pending).toBe(false);
    expect(res.segments).toEqual([
      { kind: "text", text: "Intro paragraph.\n\n```ts\nconst x = 1;\n```" },
      { kind: "mermaid", source: "flowchart TD\nA --> B", closed: true },
      { kind: "text", text: "Middle text." },
      { kind: "mermaid", source: "sequenceDiagram\nAlice->>Bob: Hi", closed: true },
      { kind: "text", text: "Outro." },
    ]);
  });

  it("only unindented mermaid fences are diagrams; indented ones stay ordinary code", () => {
    const md = [
      "````markdown",
      "```mermaid",
      "flowchart LR",
      "A --> B",
      "```",
      "````",
      "",
      "    ```mermaid",
      "    flowchart LR",
      "    C --> D",
      "    ```",
      "",
      "  ````mermaid",
      "  flowchart TD",
      "  ```",
      "  A --> B",
      "  ````",
      "",
      "```mermaid",
      "flowchart TD",
      "X --> Y",
      "```",
    ].join("\n");

    const res = splitMermaidMarkdown(md);
    expect(res.hasMermaid).toBe(true);
    const diagrams = res.segments.filter((s) => s.kind === "mermaid");
    expect(diagrams).toEqual([{ kind: "mermaid", source: "flowchart TD\nX --> Y", closed: true }]);
    const texts = res.segments.filter((s) => s.kind === "text").map((s) => s.text).join("\n");
    expect(texts).toContain("````markdown");
    expect(texts).toContain("    C --> D");
    expect(texts).toContain("  A --> B");
  });

  it("keeps an indented mermaid fence inside a list item as one list, not a diagram", () => {
    const md = "1. Step\n   ```mermaid\n   graph TD\n   A-->B\n   ```\n2. next";
    for (const streaming of [false, true]) {
      const res = splitMermaidMarkdown(md, { streaming });
      expect(res.hasMermaid).toBe(false);
      expect(res.segments).toEqual([{ kind: "text", text: md }]);
    }
  });

  it("does not extract backtick fences whose info string contains backticks or non-mermaid language names", () => {
    const md = [
      "```mermaid `bad`",
      "A --> B",
      "```",
      "",
      "```mermaidjs",
      "const x = 1;",
      "```",
    ].join("\n");
    expect(hasMermaidFence(md)).toBe(false);
    expect(splitMermaidMarkdown(md).segments).toEqual([{ kind: "text", text: md }]);
  });

  it("holds back incomplete opening and closing fences while streaming and finalizes at EOF", () => {
    const base = "Before\n\n";
    for (const partialOpen of ["`", "``", "```", "```m", "```mer", "```mermaid"]) {
      const res = splitMermaidMarkdown(base + partialOpen, { streaming: true });
      expect(res.pending).toBe(true);
      expect(res.hasMermaid).toBe(false);
      expect(res.segments).toEqual([{ kind: "text", text: "Before" }]);
    }

    // Non-mermaid language releases immediately once distinct from mermaid
    const py = splitMermaidMarkdown("Before\n\n```python", { streaming: true });
    expect(py.pending).toBe(false);
    expect(py.hasMermaid).toBe(false);
    expect(py.segments).toEqual([{ kind: "text", text: "Before\n\n```python" }]);

    // Streaming unclosed mermaid body preserves newline on completed lines and suppresses partial closing backticks
    const streamBody = "Before\n\n```mermaid\nflowchart TD\nA --> B\n";
    expect(splitMermaidMarkdown(streamBody + "``", { streaming: true })).toEqual({
      hasMermaid: true,
      pending: true,
      segments: [
        { kind: "text", text: "Before" },
        { kind: "mermaid", source: "flowchart TD\nA --> B\n", closed: false },
      ],
    });

    // At EOF (streaming=false), unclosed mermaid block finalizes cleanly
    expect(splitMermaidMarkdown("Before\n\n```mermaid\nflowchart TD\nA --> B", { streaming: false })).toEqual({
      hasMermaid: true,
      pending: false,
      segments: [
        { kind: "text", text: "Before" },
        { kind: "mermaid", source: "flowchart TD\nA --> B", closed: false },
      ],
    });
    // At EOF, partial opener without newline returns as text
    expect(splitMermaidMarkdown("Before\n\n```m", { streaming: false })).toEqual({
      hasMermaid: false,
      pending: false,
      segments: [{ kind: "text", text: "Before\n\n```m" }],
    });
  });
});

describe("mermaid render scheduler", () => {
  it("renders line-incrementally during streaming and never pre-renders incomplete lines", async () => {
    const calls: string[] = [];
    const snapshots: MermaidSchedulerSnapshot[] = [];
    const scheduler = createMermaidScheduler({
      id: "siuMmd1",
      render: async (src) => {
        calls.push(src);
        return { svg: makeFakeSvg(src), family: "flowchart" };
      },
      onUpdate: (s) => snapshots.push(s),
    });

    scheduler.update({ source: "flowchart TD", dark: false, streaming: true });
    expect(calls).toEqual([]);

    scheduler.update({ source: "flowchart TD\nA -->", dark: false, streaming: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toEqual(["flowchart TD"]);

    scheduler.update({ source: "flowchart TD\nA --> B\nB -->", dark: false, streaming: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toEqual(["flowchart TD", "flowchart TD\nA --> B"]);

    scheduler.update({ source: "flowchart TD\nA --> B\nB --> C", dark: false, streaming: false });
    await Promise.resolve();
    await Promise.resolve();
    expect(calls).toEqual([
      "flowchart TD",
      "flowchart TD\nA --> B",
      "flowchart TD\nA --> B\nB --> C",
    ]);
    expect(snapshots.at(-1)?.settled).toBe(true);
    expect(snapshots.at(-1)?.status).toBe("ready");
    scheduler.dispose();
  });

  it("enforces single-flight execution, coalesces intermediate updates, and deduplicates repeats", async () => {
    const resolvers: Array<() => void> = [];
    const calls: string[] = [];
    const scheduler = createMermaidScheduler({
      id: "siuMmd2",
      render: (src) => {
        calls.push(src);
        return new Promise((resolve) => {
          resolvers.push(() => resolve({ svg: makeFakeSvg(src), family: "flowchart" }));
        });
      },
      onUpdate: () => {},
    });

    scheduler.update({ source: "flowchart TD\nA-->B\n", dark: false, streaming: true });
    scheduler.update({ source: "flowchart TD\nA-->B\nB-->C\n", dark: false, streaming: true });
    scheduler.update({ source: "flowchart TD\nA-->B\nB-->C\nC-->D\n", dark: false, streaming: true });

    expect(calls).toEqual(["flowchart TD\nA-->B"]);
    resolvers.shift()!();
    await Promise.resolve();
    await Promise.resolve();

    expect(calls).toEqual(["flowchart TD\nA-->B", "flowchart TD\nA-->B\nB-->C\nC-->D"]);
    resolvers.shift()!();
    await Promise.resolve();
    await Promise.resolve();

    // Duplicate same source + dark should not trigger another render
    scheduler.update({ source: "flowchart TD\nA-->B\nB-->C\nC-->D", dark: false, streaming: false });
    expect(calls).toHaveLength(2);
    expect(scheduler.getSnapshot().settled).toBe(true);
    scheduler.dispose();
  });

  it("keeps previous valid frame on incomplete syntax while streaming, then fails safely at EOF without stale SVG", async () => {
    const scheduler = createMermaidScheduler({
      id: "siuMmd3",
      render: async (src) => {
        if (src.includes("subgraph") && !src.includes("end")) {
          const err = new Error("Syntax error near subgraph line 3") as Error & { code: string };
          err.code = "invalid";
          throw err;
        }
        return { svg: makeFakeSvg("valid"), family: "flowchart" };
      },
      onUpdate: () => {},
    });

    scheduler.update({ source: "flowchart TD\nA-->B\n", dark: false, streaming: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getSnapshot().status).toBe("ready");
    expect(scheduler.getSnapshot().svg).not.toBeNull();

    // Unclosed subgraph fails with invalid; streaming keeps previous valid SVG
    scheduler.update({ source: "flowchart TD\nA-->B\nsubgraph S\n", dark: false, streaming: true });
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getSnapshot().status).toBe("ready");
    expect(scheduler.getSnapshot().svg).not.toBeNull();

    // EOF arrives with still-broken syntax -> clears stale SVG and marks failed
    scheduler.update({ source: "flowchart TD\nA-->B\nsubgraph S\n", dark: false, streaming: false });
    expect(scheduler.getSnapshot().status).toBe("failed");
    expect(scheduler.getSnapshot().svg).toBeNull();
    expect(scheduler.getSnapshot().errorCode).toBe("invalid");
    scheduler.dispose();
  });

  it("clears stale SVG on diagram switch or rollback and ignores stale async results", async () => {
    const deferred: Record<string, (val: { svg: SVGSVGElement; family: string }) => void> = {};
    const abortedSignals: boolean[] = [];
    const scheduler = createMermaidScheduler({
      id: "siuMmd4",
      render: (src, opts) => {
        opts.signal?.addEventListener("abort", () => abortedSignals.push(true));
        return new Promise((resolve) => {
          deferred[src] = resolve;
        });
      },
      onUpdate: () => {},
    });

    scheduler.update({ source: "flowchart TD\nA-->B\nB-->C", dark: false, streaming: false });
    const firstSvg = makeFakeSvg("first");
    deferred["flowchart TD\nA-->B\nB-->C"]!({ svg: firstSvg, family: "flowchart" });
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getSnapshot().svg).toBe(firstSvg);

    // Switch diagram -> old SVG must disappear immediately
    scheduler.update({ source: "sequenceDiagram\nA->>B: hi", dark: false, streaming: false });
    expect(scheduler.getSnapshot().status).toBe("rendering");
    expect(scheduler.getSnapshot().svg).toBeNull();

    // Rollback/change before second finishes
    scheduler.update({ source: "sequenceDiagram\nA->>B: hello", dark: false, streaming: false });
    expect(abortedSignals.length).toBeGreaterThanOrEqual(1);

    // Resolving the aborted older promise must NOT overwrite state
    deferred["sequenceDiagram\nA->>B: hi"]!({ svg: makeFakeSvg("stale"), family: "sequence" });
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getSnapshot().svg).toBeNull();

    const finalSvg = makeFakeSvg("final");
    deferred["sequenceDiagram\nA->>B: hello"]!({ svg: finalSvg, family: "sequence" });
    await Promise.resolve();
    await Promise.resolve();
    expect(scheduler.getSnapshot().svg).toBe(finalSvg);
    scheduler.dispose();
  });

  it("rejects oversized source immediately without invoking render and handles empty input", () => {
    const render = vi.fn();
    const scheduler = createMermaidScheduler({
      id: "siuMmd5",
      render,
      onUpdate: () => {},
    });

    scheduler.update({ source: "   \n  ", dark: false, streaming: false });
    expect(scheduler.getSnapshot().status).toBe("empty");
    expect(render).not.toHaveBeenCalled();

    scheduler.update({
      source: "flowchart TD\n" + "A-->B\n".repeat(Math.ceil(MAX_MERMAID_SOURCE_CHARS / 5)),
      dark: false,
      streaming: false,
    });
    expect(scheduler.getSnapshot().status).toBe("failed");
    expect(scheduler.getSnapshot().errorCode).toBe("limit");
    expect(render).not.toHaveBeenCalled();
    scheduler.dispose();
  });
});


describe("streamed Markdown delivered by the card parser", () => {
  for (const inCard of [false, true]) {
    it(`delivers each complete diagram line immediately ${inCard ? "inside" : "outside"} a card`, () => {
      const opening = (inCard ? '<card title="Schedule">\n' : 'Schedule\n\n') + '```mermaid\n';
      const lines = ["flowchart TD", "  Lot[批次 W-904]", "  Lot --> Litho[光刻曝光]", "  Litho --> Etch[干法刻蚀]"];
      let body = "";
      for (const line of lines) {
        body += line + "\n";
        for (const partial of ["", "  ", "  Next -->"]) {
          const { segments, pending } = parseReply(opening + body + partial, { streaming: true });
          expect(pending).toBe(false);
          const part = segments[0]!;
          const md = part.type === "card" ? part.card.body.elements[0] : undefined;
          const content = part.type === "text" ? part.text : md?.tag === "markdown" ? md.content : "";
          if (typeof content !== "string") throw Error("expected Markdown text");
          const block = splitMermaidMarkdown(content, { streaming: true }).segments.at(-1);
          expect(block?.kind).toBe("mermaid");
          if (block?.kind !== "mermaid") throw Error("expected a Mermaid fence");
          expect(block.source.slice(0, block.source.lastIndexOf("\n") + 1)).toBe(body);
        }
      }
    });
  }

  it("preserves unclosed braces and pipes inside a streaming Mermaid fence within a card", () => {
    const partial = `<card title="Order Model">\n\`\`\`mermaid\nclassDiagram\nclass Order {\n+String id\n`;
    const { segments, pending } = parseReply(partial, { streaming: true });
    expect(pending).toBe(false);
    expect(segments[0]?.type).toBe("card");
    if (segments[0]?.type !== "card") throw Error("expected card");
    const md = segments[0].card.body.elements[0];
    expect(md?.tag).toBe("markdown");
    if (md?.tag !== "markdown" || typeof md.content !== "string") throw Error("expected markdown");
    expect(md.content).toContain("class Order {\n+String id\n");
  });
});
