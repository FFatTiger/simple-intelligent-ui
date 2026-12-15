export type MermaidMarkdownSegment =
  | { kind: "text"; text: string }
  | { kind: "mermaid"; source: string; closed: boolean };

export interface SplitMermaidResult {
  segments: MermaidMarkdownSegment[];
  hasMermaid: boolean;
  pending: boolean;
}

const OPEN_FENCE_RE = /^([ ]{0,3})(`{3,}|~{3,})(.*)$/;
const CLOSE_FENCE_RE = /^([ ]{0,3})(`{3,}|~{3,})[ \t]*$/;
const PARTIAL_FENCE_CHARS_RE = /^([ ]{0,3})(`+|~+)[ \t]*$/;

function stripIndent(line: string, indent: number): string {
  if (indent <= 0) return line;
  let removed = 0;
  while (removed < indent && removed < line.length && line[removed] === " ") {
    removed += 1;
  }
  return removed > 0 ? line.slice(removed) : line;
}

function isPotentialMermaidOpener(line: string): boolean {
  if (PARTIAL_FENCE_CHARS_RE.test(line)) return true;
  const match = OPEN_FENCE_RE.exec(line);
  if (!match) return false;
  const fenceChar = match[2]![0]!;
  const info = match[3]!;
  if (fenceChar === "`" && info.includes("`")) return false;
  const trimmed = info.trim();
  if (!trimmed) return true;
  const firstToken = trimmed.split(/\s+/)[0]!.toLowerCase();
  if (firstToken === "mermaid") return true;
  return trimmed === firstToken && "mermaid".startsWith(firstToken);
}

function pushTextSlice(
  segments: MermaidMarkdownSegment[],
  raw: string,
  afterDiagram: boolean,
  beforeDiagram: boolean,
): void {
  let text = raw;
  if (afterDiagram) text = text.replace(/^\n+/, "");
  if (beforeDiagram) text = text.replace(/\n+$/, "");
  if (!text || !text.trim()) return;
  const prev = segments[segments.length - 1];
  if (prev && prev.kind === "text") {
    prev.text += (afterDiagram ? "\n\n" : "") + text;
  } else {
    segments.push({ kind: "text", text });
  }
}

/**
 * Splits Markdown text into alternating plain-text and `mermaid` fenced-block segments.
 * Preserves non-mermaid fences (and nested mermaid fences inside non-mermaid fences),
 * holds back incomplete opening/closing fences while `streaming` is true, and finalizes
 * unclosed fences when `streaming` becomes false (EOF).
 */
export function splitMermaidMarkdown(
  input: string,
  options: { streaming?: boolean } = {},
): SplitMermaidResult {
  const streaming = Boolean(options.streaming);
  const src = input.replace(/\r\n?/g, "\n");
  if (!src) return { segments: [], hasMermaid: false, pending: false };
  if (!src.includes("`") && !src.includes("~")) {
    return { segments: [{ kind: "text", text: src }], hasMermaid: false, pending: false };
  }

  const segments: MermaidMarkdownSegment[] = [];
  let hasMermaid = false;
  let pending = false;

  let textStart = 0;
  let afterMermaid = false;
  let outerFence: { char: "`" | "~"; len: number } | null = null;
  let mermaidFence: {
    char: "`" | "~";
    len: number;
    indent: number;
    lines: string[];
    lastLineHadNewline: boolean;
  } | null = null;

  let pos = 0;
  const totalLen = src.length;

  while (pos < totalLen) {
    const nl = src.indexOf("\n", pos);
    const hasNewline = nl !== -1;
    const lineEnd = hasNewline ? nl : totalLen;
    const line = src.slice(pos, lineEnd);
    const nextPos = hasNewline ? nl + 1 : totalLen;

    if (mermaidFence) {
      const closeMatch = CLOSE_FENCE_RE.exec(line);
      if (
        closeMatch &&
        closeMatch[2]![0] === mermaidFence.char &&
        closeMatch[2]!.length >= mermaidFence.len
      ) {
        segments.push({
          kind: "mermaid",
          source: mermaidFence.lines.join("\n"),
          closed: true,
        });
        mermaidFence = null;
        afterMermaid = true;
        textStart = nextPos;
        pos = nextPos;
        continue;
      }

      if (streaming && !hasNewline) {
        const partialClose = PARTIAL_FENCE_CHARS_RE.exec(line);
        if (
          partialClose &&
          partialClose[2]![0] === mermaidFence.char &&
          partialClose[2]!.length < mermaidFence.len
        ) {
          pending = true;
          pos = nextPos;
          break;
        }
      }

      mermaidFence.lines.push(stripIndent(line, mermaidFence.indent));
      mermaidFence.lastLineHadNewline = hasNewline;
      pos = nextPos;
      continue;
    }

    if (outerFence) {
      const closeMatch = CLOSE_FENCE_RE.exec(line);
      if (
        closeMatch &&
        closeMatch[2]![0] === outerFence.char &&
        closeMatch[2]!.length >= outerFence.len
      ) {
        outerFence = null;
      }
      pos = nextPos;
      continue;
    }

    if (streaming && !hasNewline && isPotentialMermaidOpener(line)) {
      pushTextSlice(segments, src.slice(textStart, pos), afterMermaid, true);
      textStart = totalLen;
      pending = true;
      break;
    }

    const openMatch = OPEN_FENCE_RE.exec(line);
    if (openMatch) {
      const fenceChar = openMatch[2]![0] as "`" | "~";
      const fenceLen = openMatch[2]!.length;
      const info = openMatch[3]!;
      const validInfo = fenceChar === "~" || !info.includes("`");
      if (validInfo) {
        const langToken = info.trim().split(/\s+/)[0]?.toLowerCase() ?? "";
        if (langToken === "mermaid" && (hasNewline || !streaming)) {
          pushTextSlice(segments, src.slice(textStart, pos), afterMermaid, true);
          hasMermaid = true;
          mermaidFence = {
            char: fenceChar,
            len: fenceLen,
            indent: openMatch[1]!.length,
            lines: [],
            lastLineHadNewline: hasNewline,
          };
          textStart = nextPos;
          pos = nextPos;
          continue;
        }
        outerFence = { char: fenceChar, len: fenceLen };
      }
    }

    pos = nextPos;
  }

  if (mermaidFence) {
    let source = mermaidFence.lines.join("\n");
    if (streaming && mermaidFence.lastLineHadNewline && mermaidFence.lines.length > 0) {
      source += "\n";
    }
    segments.push({
      kind: "mermaid",
      source,
      closed: false,
    });
  } else if (textStart < totalLen) {
    pushTextSlice(segments, src.slice(textStart), afterMermaid, false);
  }

  return { segments, hasMermaid, pending };
}

export function hasMermaidFence(
  input: string,
  options: { streaming?: boolean } = {},
): boolean {
  return splitMermaidMarkdown(input, options).hasMermaid;
}
