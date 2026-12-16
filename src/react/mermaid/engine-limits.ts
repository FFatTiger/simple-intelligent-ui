export type MermaidErrorCode = "invalid" | "blocked" | "limit" | "unavailable";

export class MermaidEngineError extends Error {
  readonly code: MermaidErrorCode;

  constructor(code: MermaidErrorCode, message: string, name = "MermaidEngineError") {
    super(message);
    this.name = name;
    this.code = code;
  }
}

export const MERMAID_LIMITS = {
  maxSourceChars: 32_768,
  maxLines: 600,
  maxLineLength: 2_048,
  maxEdges: 500,
  maxSvgBytes: 1_500_000,
  maxSvgElements: 4_000,
  maxSvgDepth: 48,
  maxStyleBytes: 64_000,
  maxStyleRules: 400,
  maxCssDeclarations: 2_500,
  bootTimeoutMs: 15_000,
  renderTimeoutMs: 10_000,
  idleTtlMs: 30_000,
} as const;

const SAFE_HOST_ID_RE = /^[A-Za-z][A-Za-z0-9_-]{0,63}$/;
const FRONTMATTER_RE = /^\s*---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/;
const ALLOWED_FRONTMATTER_KEYS = new Set(["title", "displaymode"]);

const DIRECTIVE_RE = /%%\{/;
const DIRECTIVE_LINE_RE = /^[ \t]*%%\{[\s\S]*?\}%%[ \t]*(?:\r?\n|$)/gm;
const DIRECTIVE_INLINE_RE = /%%\{[\s\S]*?\}%%/g;
const DANGEROUS_SCHEME_RE = /(?:javascript|vbscript)\s*:|data\s*:\s*text\s*\/\s*html/i;
const DANGEROUS_HTML_TAG_RE =
  /<\s*\/?\s*(?:script|iframe|frame|frameset|object|embed|applet|foreignobject|link|meta|base|style|svg|img|image|audio|video|source|form|input|button|textarea|select)\b/i;
const INLINE_EVENT_ATTR_RE = /<[^>]*\bon[a-z]{2,24}\s*=/i;
const CLICK_DIRECTIVE_RE = /(?:^|[;\n])\s*click\s+[^\s;]+\s+(?:call\b|href\b|["'])/i;
const CLICK_TAIL_SEG_RE =
  /;[ \t]*click[ \t]+[^\s;]+[ \t]+(?:call\b|href\b|(?:"[^"\r\n]*"|'[^'\r\n]*'))(?:[^;"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')*/gi;
const CLICK_LEAD_SEG_RE =
  /^[ \t]*click[ \t]+[^\s;]+[ \t]+(?:call\b|href\b|(?:"[^"\r\n]*"|'[^'\r\n]*'))(?:[^;"'\r\n]|"[^"\r\n]*"|'[^'\r\n]*')*;[ \t]*/gim;
const CLICK_LINE_RE =
  /^[ \t]*click[ \t]+[^\s;]+[ \t]+(?:call\b|href\b|["'])[^\r\n]*(?:\r?\n|$)/gim;
const SEQUENCE_LINK_RE =
  /^\s*links?\s+[^:\r\n]+:\s*(?:\{|[^\n@]*@\s*(?:https?:|\/\/|javascript:|vbscript:|data:))/im;
const SEQUENCE_LINK_LINE_RE =
  /^[ \t]*links?[ \t]+[^:\r\n]+:[ \t]*(?:\{[^\r\n]*|[^\r\n@]*@[ \t]*(?:https?:|\/\/)[^\r\n]*)(?:\r?\n|$)/gim;
const CLASS_LINK_LINE_RE =
  /^[ \t]*link[ \t]+[A-Za-z0-9_.-]+[ \t]+["'](?:https?:|\/\/)[^"'\r\n]*["'][^\r\n]*(?:\r?\n|$)/gim;
const IMAGE_SHAPE_RE = /@\{[^}]*\bimg\s*:/i;
const EXTERNAL_ICON_RE = /@\{[^}]*\bicon\s*:\s*["']\s*(?:https?:|data:|blob:|\/\/)/i;

/** Validate host-supplied diagram identifier. Must be stable, CSS-safe, and bounded. */
export function validateHostId(id: unknown): string {
  if (typeof id !== "string" || !SAFE_HOST_ID_RE.test(id)) {
    throw new MermaidEngineError("invalid", "Invalid diagram identifier");
  }
  return id;
}

function stripOrdinaryComments(source: string): string {
  return source.replace(/^\s*%%(?!\{)[^\r\n]*/gm, "");
}

function stripDirectives(source: string): string {
  return source.replace(DIRECTIVE_LINE_RE, "").replace(DIRECTIVE_INLINE_RE, "");
}

function stripDisallowedFrontmatter(source: string): string {
  const match = FRONTMATTER_RE.exec(source);
  if (!match) return source;
  const body = match[1] ?? "";
  const keptLines: string[] = [];
  let skippingBlock = false;

  for (const rawLine of body.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      if (!skippingBlock) keptLines.push(rawLine);
      continue;
    }
    if (/^\s/.test(rawLine) || trimmed.startsWith("-")) {
      continue;
    }
    if (trimmed.startsWith("#")) {
      if (!skippingBlock) keptLines.push(rawLine);
      continue;
    }
    const keyMatch = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:(.*)$/.exec(trimmed);
    if (!keyMatch) {
      skippingBlock = true;
      continue;
    }
    const key = keyMatch[1]!.toLowerCase();
    const rest = keyMatch[2]!.trim();
    if (
      ALLOWED_FRONTMATTER_KEYS.has(key) &&
      rest !== "" &&
      rest !== "|" &&
      rest !== ">" &&
      rest !== "|-" &&
      rest !== ">-"
    ) {
      skippingBlock = false;
      keptLines.push(rawLine);
    } else {
      skippingBlock = true;
    }
  }

  const hasAllowedKey = keptLines.some((line) => {
    const t = line.trim();
    return t !== "" && !t.startsWith("#");
  });
  const restOfSource = source.slice(match[0].length);
  if (!hasAllowedKey) {
    return restOfSource;
  }

  while (keptLines.length > 0 && keptLines[0]!.trim() === "") keptLines.shift();
  while (keptLines.length > 0 && keptLines[keptLines.length - 1]!.trim() === "") keptLines.pop();
  const eol = match[0].includes("\r\n") ? "\r\n" : "\n";
  return `---${eol}${keptLines.join(eol)}${eol}---${eol}${restOfSource}`;
}

function stripInteractiveDirectives(source: string): string {
  return source
    .replace(CLICK_TAIL_SEG_RE, "")
    .replace(CLICK_LEAD_SEG_RE, "")
    .replace(CLICK_LINE_RE, "")
    .replace(SEQUENCE_LINK_LINE_RE, "")
    .replace(CLASS_LINK_LINE_RE, "");
}

/**
 * Validate source bounds, syntax-level non-emptiness, and security policies,
 * and strip sandbox-unsupported directives (`%%{...}%%`, frontmatter config,
 * `click`/`links` interactions) before sending the diagram string as inert
 * data into the sandboxed iframe.
 * Never includes source text in any thrown error message.
 */
export function validateDiagramSource(source: unknown): string {
  if (typeof source !== "string") {
    throw new MermaidEngineError("invalid", "Diagram source must be a string");
  }

  const normalized = source.startsWith("\uFEFF") ? source.slice(1) : source;
  if (normalized.length > MERMAID_LIMITS.maxSourceChars) {
    throw new MermaidEngineError("limit", "Diagram source exceeds maximum character limit");
  }

  const lines = normalized.split(/\r?\n/);
  if (lines.length > MERMAID_LIMITS.maxLines) {
    throw new MermaidEngineError("limit", "Diagram source exceeds maximum line count");
  }
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.length > MERMAID_LIMITS.maxLineLength) {
      throw new MermaidEngineError("limit", "Diagram source contains an excessively long line");
    }
  }

  // Block dangerous schemes, raw HTML tags, inline events, and external images/icons up front.
  // Strip ASCII control chars for scheme checks to prevent tab/newline obfuscation.
  const schemeScan = normalized.replace(/[\u0000-\u001F\u007F]/g, "");
  if (
    DANGEROUS_SCHEME_RE.test(schemeScan) ||
    DANGEROUS_HTML_TAG_RE.test(normalized) ||
    INLINE_EVENT_ATTR_RE.test(normalized) ||
    IMAGE_SHAPE_RE.test(normalized) ||
    EXTERNAL_ICON_RE.test(normalized)
  ) {
    throw new MermaidEngineError("blocked", "Unsafe or external resource syntax is blocked");
  }

  // Strip harmless sandbox-unsupported configuration and interaction directives so diagrams still render.
  const cleaned = stripInteractiveDirectives(
    stripDisallowedFrontmatter(stripDirectives(normalized)),
  );

  // Defense in depth: reject malformed/unclosed directives or surviving interactive syntax.
  if (
    DIRECTIVE_RE.test(cleaned) ||
    CLICK_DIRECTIVE_RE.test(cleaned) ||
    SEQUENCE_LINK_RE.test(cleaned)
  ) {
    throw new MermaidEngineError("blocked", "Mermaid configuration or interaction directive is blocked");
  }

  const withoutFrontmatter = cleaned.replace(FRONTMATTER_RE, "");
  const effective = stripOrdinaryComments(withoutFrontmatter).trim();
  if (!effective) {
    throw new MermaidEngineError("invalid", "Diagram source is empty");
  }

  return cleaned;
}

const SAFE_ERROR_MESSAGES: Record<MermaidErrorCode, string> = {
  invalid: "Invalid Mermaid diagram syntax",
  blocked: "Diagram contains blocked directives or unsafe content",
  limit: "Diagram exceeds rendering limits",
  unavailable: "Mermaid rendering engine is unavailable",
};

/** Ensure no diagram source text ever leaks into rejected Error instances. */
export function toSafeEngineError(err: unknown, fallbackCode: MermaidErrorCode = "unavailable"): MermaidEngineError {
  if (err instanceof MermaidEngineError) return err;
  if (err && typeof err === "object") {
    const maybeCode = (err as { code?: unknown }).code;
    if (maybeCode === "invalid" || maybeCode === "blocked" || maybeCode === "limit" || maybeCode === "unavailable") {
      return new MermaidEngineError(maybeCode, SAFE_ERROR_MESSAGES[maybeCode]);
    }
  }
  return new MermaidEngineError(fallbackCode, SAFE_ERROR_MESSAGES[fallbackCode]);
}
