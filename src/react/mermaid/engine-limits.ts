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
const DANGEROUS_SCHEME_RE = /(?:javascript|vbscript)\s*:|data\s*:\s*text\s*\/\s*html/i;
const DANGEROUS_HTML_TAG_RE =
  /<\s*\/?\s*(?:script|iframe|frame|frameset|object|embed|applet|foreignobject|link|meta|base|style|svg|img|image|audio|video|source|form|input|button|textarea|select)\b/i;
const INLINE_EVENT_ATTR_RE = /<[^>]*\bon[a-z]{2,24}\s*=/i;
const CLICK_DIRECTIVE_RE = /(?:^|[;\n])\s*click\s+[^\s;]+\s+(?:call\b|href\b|["'])/i;
const SEQUENCE_LINK_RE =
  /^\s*links?\s+[A-Za-z0-9_.-]+\s*:\s*(?:\{|[^\n@]*@\s*(?:https?:|\/\/|javascript:|vbscript:|data:))/im;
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

function validateFrontmatter(source: string): void {
  const match = FRONTMATTER_RE.exec(source);
  if (!match) return;
  const body = match[1] ?? "";
  for (const rawLine of body.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    // Disallow indented nested config blocks or list items under frontmatter.
    if (/^\s/.test(rawLine) || trimmed.startsWith("-")) {
      throw new MermaidEngineError("blocked", "Diagram configuration frontmatter is blocked");
    }
    const keyMatch = /^([A-Za-z_][A-Za-z0-9_-]*)\s*:(.*)$/.exec(trimmed);
    if (!keyMatch) {
      throw new MermaidEngineError("blocked", "Unsupported diagram frontmatter syntax");
    }
    const key = keyMatch[1]!.toLowerCase();
    const rest = keyMatch[2]!.trim();
    if (!ALLOWED_FRONTMATTER_KEYS.has(key) || rest === "" || rest === "|" || rest === ">") {
      throw new MermaidEngineError("blocked", "Diagram configuration directive is blocked");
    }
  }
}

/**
 * Validate source bounds, syntax-level non-emptiness, and security policies
 * before sending the diagram string as inert data into the sandboxed iframe.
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

  // Check directives and frontmatter before stripping comments.
  if (DIRECTIVE_RE.test(normalized)) {
    throw new MermaidEngineError("blocked", "Mermaid configuration directives are blocked");
  }
  validateFrontmatter(normalized);

  // Strip ASCII control chars for scheme checks to prevent tab/newline obfuscation.
  const schemeScan = normalized.replace(/[\u0000-\u001F\u007F]/g, "");
  if (
    DANGEROUS_SCHEME_RE.test(schemeScan) ||
    DANGEROUS_HTML_TAG_RE.test(normalized) ||
    INLINE_EVENT_ATTR_RE.test(normalized) ||
    CLICK_DIRECTIVE_RE.test(normalized) ||
    SEQUENCE_LINK_RE.test(normalized) ||
    IMAGE_SHAPE_RE.test(normalized) ||
    EXTERNAL_ICON_RE.test(normalized)
  ) {
    throw new MermaidEngineError("blocked", "Unsafe or external resource syntax is blocked");
  }

  const withoutFrontmatter = normalized.replace(FRONTMATTER_RE, "");
  const effective = stripOrdinaryComments(withoutFrontmatter).trim();
  if (!effective) {
    throw new MermaidEngineError("invalid", "Diagram source is empty");
  }

  return normalized;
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
