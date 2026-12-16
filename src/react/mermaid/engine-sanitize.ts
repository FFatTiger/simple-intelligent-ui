import {
  adaptDarkContrastColor,
  adaptFamilyInlineCssValue,
  adaptFamilyPresentationAttr,
  buildFamilyAppearanceCss,
} from "./engine-appearance.js";
import { MERMAID_LIMITS, MermaidEngineError } from "./engine-limits.js";

const SVG_NS = "http://www.w3.org/2000/svg";

const ALLOWED_SVG_TAGS = new Set([
  "svg",
  "g",
  "defs",
  "symbol",
  "use",
  "title",
  "desc",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "marker",
  "clippath",
  "mask",
  "pattern",
  "lineargradient",
  "radialgradient",
  "stop",
  "filter",
  "fedropshadow",
  "fegaussianblur",
  "feoffset",
  "feblend",
  "fecolormatrix",
  "femerge",
  "femergenode",
  "feflood",
  "fecomposite",
  "style",
]);

const URL_REF_ATTRS = new Set([
  "fill",
  "stroke",
  "filter",
  "clip-path",
  "mask",
  "marker-start",
  "marker-mid",
  "marker-end",
]);

const LOCAL_HREF_TAGS = new Set(["use", "lineargradient", "radialgradient", "pattern"]);

const ALLOWED_ATTRS = new Set([
  "viewbox",
  "preserveaspectratio",
  "width",
  "height",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "dx",
  "dy",
  "d",
  "points",
  "transform",
  "transform-origin",
  "class",
  "role",
  "aria-roledescription",
  "aria-label",
  "text-anchor",
  "dominant-baseline",
  "alignment-baseline",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "word-spacing",
  "text-decoration",
  "fill",
  "fill-opacity",
  "fill-rule",
  "clip-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "opacity",
  "visibility",
  "display",
  "overflow",
  "paint-order",
  "shape-rendering",
  "color",
  "filter",
  "clip-path",
  "mask",
  "marker-start",
  "marker-mid",
  "marker-end",
  "markerwidth",
  "markerheight",
  "markerunits",
  "refx",
  "refy",
  "orient",
  "gradientunits",
  "gradienttransform",
  "spreadmethod",
  "offset",
  "stop-color",
  "stop-opacity",
  "patternunits",
  "patterncontentunits",
  "patterntransform",
  "clippathunits",
  "maskunits",
  "maskcontentunits",
  "filterunits",
  "primitiveunits",
  "stddeviation",
  "flood-color",
  "flood-opacity",
  "in",
  "in2",
  "result",
  "mode",
  "type",
  "values",
  "operator",
  "k1",
  "k2",
  "k3",
  "k4",
  "name",
  "vector-effect",
]);

const ALLOWED_DATA_ATTRS = new Set([
  "data-look",
  "data-color-id",
  "data-edge",
  "data-et",
  "data-from",
  "data-id",
  "data-name",
  "data-points",
  "data-to",
  "data-type",
  "data-venn-sets",
  "data-state",
]);

// Map lowercase HTML/DOM attributes back to canonical SVG camelCase attribute names.
const CANONICAL_SVG_ATTRS: Record<string, string> = {
  viewbox: "viewBox",
  preserveaspectratio: "preserveAspectRatio",
  markerwidth: "markerWidth",
  markerheight: "markerHeight",
  markerunits: "markerUnits",
  refx: "refX",
  refy: "refY",
  gradientunits: "gradientUnits",
  gradienttransform: "gradientTransform",
  spreadmethod: "spreadMethod",
  patternunits: "patternUnits",
  patterncontentunits: "patternContentUnits",
  patterntransform: "patternTransform",
  clippathunits: "clipPathUnits",
  maskunits: "maskUnits",
  maskcontentunits: "maskContentUnits",
  filterunits: "filterUnits",
  primitiveunits: "primitiveUnits",
  stddeviation: "stdDeviation",
};

const CANONICAL_SVG_TAGS: Record<string, string> = {
  clippath: "clipPath",
  lineargradient: "linearGradient",
  radialgradient: "radialGradient",
  fedropshadow: "feDropShadow",
  fegaussianblur: "feGaussianBlur",
  feoffset: "feOffset",
  feblend: "feBlend",
  fecolormatrix: "feColorMatrix",
  femerge: "feMerge",
  femergenode: "feMergeNode",
  feflood: "feFlood",
  fecomposite: "feComposite",
};

const ALLOWED_CSS_PROPS = new Set([
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "color",
  "opacity",
  "filter",
  "paint-order",
  "shape-rendering",
  "mix-blend-mode",
  "display",
  "visibility",
  "overflow",
  "overflow-x",
  "overflow-y",
  "rx",
  "ry",
  "transform",
  "transform-origin",
  "scale",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "line-height",
  "text-anchor",
  "text-align",
  "text-decoration",
  "text-decoration-line",
  "text-decoration-color",
  "text-decoration-style",
  "text-decoration-thickness",
  "dominant-baseline",
  "alignment-baseline",
  "vertical-align",
  "white-space",
  "background-color",
  "border-color",
  "border-style",
  "border-width",
  "border-radius",
  "max-width",
  "width",
  "height",
  "pointer-events",
  "animation",
  "animation-name",
  "animation-duration",
  "animation-timing-function",
  "animation-iteration-count",
  "animation-direction",
  "animation-fill-mode",
  "animation-delay",
  "transition-duration",
  "box-shadow",
  "--mermaid-font-family",
]);

// The root <svg> is positioned and clipped by the host; letting the diagram move or clip it is not needed.
const ROOT_BLOCKED_PROPS = new Set(["transform", "overflow", "overflow-x", "overflow-y"]);

const URL_REF_CSS_PROPS = new Set([
  "fill",
  "stroke",
  "filter",
  "clip-path",
  "mask",
  "marker-start",
  "marker-mid",
  "marker-end",
]);

const UNSAFE_TEXT_RE = /(?:javascript|vbscript|expression|@import|-moz-binding|behavior\s*:)/i;
const SAFE_CLASS_TOKEN_RE = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const SAFE_DATA_VALUE_RE = /^[A-Za-z0-9_.,:\s-]{0,128}$/;
const LOCAL_URL_RE = /^\s*url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]+))\s*\)\s*$/i;
const LOCAL_HASH_RE = /^#([A-Za-z_][A-Za-z0-9_.:-]*)$/;
const KEYFRAME_NAME_RE = /^[A-Za-z_-][A-Za-z0-9_-]{0,63}$/;

export interface SanitizeSvgOptions {
  hostId: string;
  rawRenderId: string;
  family: string;
  dark: boolean;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sanitizeIdToken(raw: string): string {
  return raw.replace(/[^A-Za-z0-9_-]/g, "_");
}

function buildIdMap(root: Element, hostId: string, rawRenderId: string): { rootId: string; idMap: Map<string, string> } {
  const rootId = `siu-m-${hostId}`;
  const prefix = `${rootId}-`;
  const idMap = new Map<string, string>();
  const used = new Set<string>([rootId]);

  const walker = root.ownerDocument.createTreeWalker(root, 1 /* NodeFilter.SHOW_ELEMENT */);
  let node: Node | null = root;
  while (node) {
    const el = node as Element;
    const tag = el.localName.toLowerCase();
    if (el !== root && ALLOWED_SVG_TAGS.has(tag)) {
      const rawId = el.getAttribute("id");
      if (rawId && !idMap.has(rawId)) {
        if (rawId === rawRenderId) {
          idMap.set(rawId, rootId);
        } else {
          let stripped = rawId;
          if (rawRenderId && stripped.startsWith(`${rawRenderId}-`)) {
            stripped = stripped.slice(rawRenderId.length + 1);
          } else if (rawRenderId && stripped.startsWith(`${rawRenderId}_`)) {
            stripped = stripped.slice(rawRenderId.length + 1);
          }
          const base = `${prefix}${sanitizeIdToken(stripped) || "node"}`;
          let candidate = base;
          let counter = 2;
          while (used.has(candidate)) {
            candidate = `${base}-${counter++}`;
          }
          used.add(candidate);
          idMap.set(rawId, candidate);
        }
      }
    }
    node = walker.nextNode();
  }

  return { rootId, idMap };
}

function rewriteLocalUrl(value: string, idMap: Map<string, string>): string | null {
  const m = LOCAL_URL_RE.exec(value);
  if (!m) return null;
  const target = (m[1] ?? m[2] ?? m[3] ?? "").trim();
  const hashMatch = LOCAL_HASH_RE.exec(target);
  if (!hashMatch) return null;
  const rawTargetId = hashMatch[1]!;
  const mapped = idMap.get(rawTargetId);
  if (!mapped) return null;
  return `url(#${mapped})`;
}

function sanitizeCssValue(
  prop: string,
  rawValue: string,
  idMap: Map<string, string>,
  keyframeMap?: Map<string, string>,
  family = "",
  dark = false,
): string | null {
  let val = rawValue.trim();
  if (!val || val.length > 512) return null;
  if (val.includes("\\") || val.includes("<") || val.includes(">") || val.includes(";") || val.includes("{") || val.includes("}")) {
    return null;
  }
  if (UNSAFE_TEXT_RE.test(val)) return null;

  let important = false;
  if (/!\s*important\s*$/i.test(val)) {
    important = true;
    val = val.replace(/!\s*important\s*$/i, "").trim();
    if (!val) return null;
  }

  if (/url\s*\(/i.test(val)) {
    if (!URL_REF_CSS_PROPS.has(prop)) return null;
    const rewritten = rewriteLocalUrl(val, idMap);
    if (!rewritten) return null;
    return important ? `${rewritten} !important` : rewritten;
  }

  if (keyframeMap && keyframeMap.size > 0) {
    if (prop === "animation-name") {
      const mapped = keyframeMap.get(val);
      val = mapped ?? "none";
    } else if (prop === "animation") {
      val = val
        .split(/\s+/)
        .map((token) => keyframeMap.get(token) ?? token)
        .join(" ");
    }
  }

  val = adaptFamilyInlineCssValue(prop, val, family, dark);

  return important ? `${val} !important` : val;
}

function splitCssDeclarations(declText: string): Array<[string, string]> {
  const result: Array<[string, string]> = [];
  let start = 0;
  let parenDepth = 0;
  let quote: string | null = null;

  for (let i = 0; i <= declText.length; i++) {
    const ch = i < declText.length ? declText[i]! : ";";
    if (quote) {
      if (ch === "\\" && i + 1 < declText.length) {
        i++;
      } else if (ch === quote) {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === "(") parenDepth++;
    else if (ch === ")" && parenDepth > 0) parenDepth--;
    else if (ch === ";" && parenDepth === 0) {
      const part = declText.slice(start, i).trim();
      start = i + 1;
      if (!part) continue;
      const colonIdx = part.indexOf(":");
      if (colonIdx <= 0) continue;
      const prop = part.slice(0, colonIdx).trim().toLowerCase();
      const val = part.slice(colonIdx + 1).trim();
      if (prop && val) result.push([prop, val]);
    }
  }
  return result;
}

function sanitizeDeclarations(
  declText: string,
  idMap: Map<string, string>,
  keyframeMap?: Map<string, string>,
  counters?: { decls: number },
  appearance?: { dark: boolean; family: string; tag: string; insideMarker: boolean; classList: string; root: boolean },
): string {
  const out: string[] = [];
  for (const [prop, rawVal] of splitCssDeclarations(declText)) {
    if (counters) {
      counters.decls++;
      if (counters.decls > MERMAID_LIMITS.maxCssDeclarations) {
        throw new MermaidEngineError("limit", "Diagram stylesheet exceeds declaration limit");
      }
    }
    if (!ALLOWED_CSS_PROPS.has(prop)) continue;
    if (appearance?.root && ROOT_BLOCKED_PROPS.has(prop)) continue;
    let val = sanitizeCssValue(
      prop,
      rawVal,
      idMap,
      keyframeMap,
      appearance?.family ?? "",
      appearance?.dark ?? false,
    );
    if (!val) continue;
    if (appearance?.dark && (prop === "fill" || prop === "stroke")) {
      val = adaptDarkContrastColor(
        prop,
        val,
        true,
        appearance.tag,
        appearance.insideMarker,
        appearance.classList,
      );
    }
    out.push(`${prop}:${val}`);
  }
  return out.join(";");
}

function splitTopLevelSelectors(selectorText: string): string[] {
  const out: string[] = [];
  let start = 0;
  let paren = 0;
  let bracket = 0;
  let quote: string | null = null;

  for (let i = 0; i <= selectorText.length; i++) {
    const ch = i < selectorText.length ? selectorText[i]! : ",";
    if (quote) {
      if (ch === "\\" && i + 1 < selectorText.length) i++;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") paren++;
    else if (ch === ")" && paren > 0) paren--;
    else if (ch === "[") bracket++;
    else if (ch === "]" && bracket > 0) bracket--;
    else if (ch === "," && paren === 0 && bracket === 0) {
      const item = selectorText.slice(start, i).trim();
      if (item) out.push(item);
      start = i + 1;
    }
  }
  return out;
}

function scopeSingleSelector(
  rawSelector: string,
  rootId: string,
  rawRenderId: string,
  idMap: Map<string, string>,
): string | null {
  let sel = rawSelector.trim();
  if (!sel || sel.length > 256) return null;
  // Allow CSS child combinator `>` (e.g. `text.actor>tspan`) while blocking `<`, braces, semicolons, backslashes, `@`.
  if (/[<{};\\@]/.test(sel) || UNSAFE_TEXT_RE.test(sel)) return null;

  if (rawRenderId) {
    const rawIdRe = new RegExp(`#${escapeRegExp(rawRenderId)}(?![A-Za-z0-9_-])`, "g");
    sel = sel.replace(rawIdRe, `#${rootId}`);
  }

  sel = sel.replace(/#([A-Za-z_][A-Za-z0-9_.:-]*)/g, (full, idToken: string) => {
    if (idToken === rootId) return full;
    const mapped = idMap.get(idToken);
    return mapped ? `#${mapped}` : full;
  });

  // Rewrite Mermaid's `#root :root` rule so variables stay scoped to the SVG root.
  sel = sel.replace(new RegExp(`^#${escapeRegExp(rootId)}\\s+:root$`), `#${rootId}`);
  if (/^:root\b|^html\b|^body\b/i.test(sel)) return null;

  const rootPrefixRe = new RegExp(`^#${escapeRegExp(rootId)}(?=$|[\\s.>~+:\\[])`);
  if (!rootPrefixRe.test(sel)) {
    sel = `#${rootId} ${sel}`;
  }
  // `#root ~ div` / `#root + div` select the host's siblings of the SVG, not its contents.
  // Compound parts may contain parens or brackets, so skip those as units.
  const rootSiblingRe = new RegExp(
    `^#${escapeRegExp(rootId)}(?:\\([^)]*\\)|\\[[^\\]]*\\]|[^\\s>~+()\\[\\]])*\\s*[~+]`,
  );
  if (rootSiblingRe.test(sel)) return null;
  return sel;
}

function sanitizeStyleText(
  rawCss: string,
  rootId: string,
  rawRenderId: string,
  idMap: Map<string, string>,
): string {
  if (rawCss.length > MERMAID_LIMITS.maxStyleBytes) {
    throw new MermaidEngineError("limit", "Diagram stylesheet exceeds size limit");
  }

  // Remove CSS comments cleanly.
  const css = rawCss.replace(/\/\*[\s\S]*?\*\//g, "");
  const keyframeMap = new Map<string, string>();
  const keyframePrefix = `${rootId}-kf-`;

  // Collect @keyframes names first so animation declarations can rewrite them in a single pass.
  const blocks: Array<{ header: string; body: string }> = [];
  let pos = 0;
  let ruleCount = 0;
  while (pos < css.length) {
    while (pos < css.length && /\s/.test(css[pos]!)) pos++;
    if (pos >= css.length) break;

    const openIdx = css.indexOf("{", pos);
    if (openIdx === -1) break;
    const header = css.slice(pos, openIdx).trim();

    // Find matching closing brace, supporting nested @keyframes blocks.
    let depth = 1;
    let cursor = openIdx + 1;
    let quote: string | null = null;
    while (cursor < css.length && depth > 0) {
      const ch = css[cursor]!;
      if (quote) {
        if (ch === "\\" && cursor + 1 < css.length) cursor++;
        else if (ch === quote) quote = null;
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === "{") {
        depth++;
      } else if (ch === "}") {
        depth--;
      }
      cursor++;
    }

    if (depth !== 0) break;
    const body = css.slice(openIdx + 1, cursor - 1);
    pos = cursor;

    // Skip stray top-level at-rule statements separated by `;` before `{`.
    const semiIdx = header.indexOf(";");
    const cleanHeader = semiIdx !== -1 && header.trimStart().startsWith("@") ? header.slice(semiIdx + 1).trim() : header;
    if (!cleanHeader) continue;

    ruleCount++;
    if (ruleCount > MERMAID_LIMITS.maxStyleRules) {
      throw new MermaidEngineError("limit", "Diagram stylesheet exceeds rule count limit");
    }

    const kfMatch = /^@(?:-[a-z]+-)?keyframes\s+([A-Za-z_-][A-Za-z0-9_-]*)$/i.exec(cleanHeader);
    if (kfMatch) {
      const kfName = kfMatch[1]!;
      if (KEYFRAME_NAME_RE.test(kfName)) {
        keyframeMap.set(kfName, `${keyframePrefix}${kfName}`);
      }
    }
    blocks.push({ header: cleanHeader, body });
  }

  const counters = { decls: 0 };
  const output: string[] = [];

  for (const { header, body } of blocks) {
    if (header.startsWith("@")) {
      const kfMatch = /^@(?:-[a-z]+-)?keyframes\s+([A-Za-z_-][A-Za-z0-9_-]*)$/i.exec(header);
      if (!kfMatch) continue;
      const scopedKf = keyframeMap.get(kfMatch[1]!);
      if (!scopedKf) continue;

      const kfFrames: string[] = [];
      let fPos = 0;
      while (fPos < body.length) {
        const fOpen = body.indexOf("{", fPos);
        if (fOpen === -1) break;
        const fClose = body.indexOf("}", fOpen + 1);
        if (fClose === -1) break;
        const stopSel = body.slice(fPos, fOpen).trim();
        const stopDecls = sanitizeDeclarations(body.slice(fOpen + 1, fClose), idMap, keyframeMap, counters);
        if (/^(?:from|to|\d+(?:\.\d+)?%)(?:\s*,\s*(?:from|to|\d+(?:\.\d+)?%))*$/i.test(stopSel) && stopDecls) {
          kfFrames.push(`${stopSel}{${stopDecls}}`);
        }
        fPos = fClose + 1;
      }
      if (kfFrames.length > 0) {
        output.push(`@keyframes ${scopedKf}{${kfFrames.join("")}}`);
      }
      continue;
    }

    const safeDecls = sanitizeDeclarations(body, idMap, keyframeMap, counters);
    if (!safeDecls) continue;

    const scopedSelectors = splitTopLevelSelectors(header)
      .map((s) => scopeSingleSelector(s, rootId, rawRenderId, idMap))
      .filter((s): s is string => s !== null);

    if (scopedSelectors.length > 0) {
      output.push(`${scopedSelectors.join(",")}{${safeDecls}}`);
    }
  }

  return output.join("");
}

function extractPlainTextLines(el: Element): string[] {
  const lines: string[] = [];
  let current = "";

  const flush = () => {
    const trimmed = current.replace(/[ \t\r\n]+/g, " ").trim();
    if (trimmed) lines.push(trimmed);
    current = "";
  };

  const BLOCK_TAGS = new Set(["div", "p", "li", "tr", "h1", "h2", "h3", "h4", "h5", "h6"]);
  const SKIP_TAGS = new Set(["script", "style", "noscript", "template"]);

  const walk = (node: Node) => {
    if (node.nodeType === 3 /* TEXT_NODE */) {
      current += node.nodeValue ?? "";
      return;
    }
    if (node.nodeType !== 1 /* ELEMENT_NODE */) return;
    const childEl = node as Element;
    const tag = childEl.localName.toLowerCase();
    if (SKIP_TAGS.has(tag)) return;
    if (tag === "br") {
      flush();
      return;
    }
    const isBlock = BLOCK_TAGS.has(tag);
    if (isBlock && current.trim()) flush();
    for (let c = childEl.firstChild; c; c = c.nextSibling) {
      walk(c);
    }
    if (isBlock) flush();
  };

  walk(el);
  flush();
  return lines;
}

function parseNumberAttr(el: Element, name: string, fallback: number): number {
  const raw = el.getAttribute(name);
  if (!raw) return fallback;
  const num = Number.parseFloat(raw);
  return Number.isFinite(num) ? num : fallback;
}

function sanitizeClasses(rawClass: string): string {
  return rawClass
    .split(/\s+/)
    .filter((token) => SAFE_CLASS_TOKEN_RE.test(token))
    .join(" ");
}

function isLightColorFill(rawFill: string | null): boolean {
  if (!rawFill) return false;
  const f = rawFill.trim().toLowerCase();
  if (!f || f === "none" || f === "transparent" || f === "white" || f === "#ffffff" || f === "#fff") {
    return false;
  }
  const hex = /^#([0-9a-f]{6})$/i.exec(f);
  if (!hex) return false;
  const n = Number.parseInt(hex[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 140;
}

function buildTextFromForeignObject(
  fo: Element,
  hostDoc: Document,
  idMap: Map<string, string>,
  dark: boolean,
): SVGTextElement | null {
  const lines = extractPlainTextLines(fo);
  if (lines.length === 0) return null;

  const x = parseNumberAttr(fo, "x", 0);
  const y = parseNumberAttr(fo, "y", 0);
  const width = parseNumberAttr(fo, "width", 100);
  const height = parseNumberAttr(fo, "height", 24);
  const cx = x + width / 2;
  const cy = y + height / 2;

  const textEl = hostDoc.createElementNS(SVG_NS, "text") as SVGTextElement;
  textEl.setAttribute("x", String(cx));
  textEl.setAttribute("y", String(cy));
  textEl.setAttribute("text-anchor", "middle");
  textEl.setAttribute("dominant-baseline", "central");

  const innerWithClass = fo.querySelector("[class]");
  const rawClass = fo.getAttribute("class") || innerWithClass?.getAttribute("class") || "";
  const safeClass = sanitizeClasses(rawClass);
  if (safeClass) textEl.setAttribute("class", safeClass);

  // Preserve safe color / font-size / font-weight if explicitly set inside foreignObject.
  const styledNode = fo.querySelector("[style]");
  const rawStyle = styledNode?.getAttribute("style") || fo.getAttribute("style") || "";
  const safeStyleParts: string[] = [];
  let hasExplicitFill = false;
  if (rawStyle) {
    for (const [prop, val] of splitCssDeclarations(rawStyle)) {
      if (prop === "color") {
        const clean = sanitizeCssValue("fill", val, idMap);
        if (clean) {
          safeStyleParts.push(`fill:${clean}`);
          hasExplicitFill = true;
        }
      } else if (prop === "font-size" || prop === "font-weight" || prop === "font-family" || prop === "font-style") {
        const clean = sanitizeCssValue(prop, val, idMap);
        if (clean) safeStyleParts.push(`${prop}:${clean}`);
      }
    }
  }
  // If foreignObject sits over a pastel rect (e.g. eventmodeling boxes) in dark mode, keep dark ink.
  if (dark && !hasExplicitFill) {
    const siblingRect = fo.parentElement?.querySelector("rect");
    if (siblingRect && isLightColorFill(siblingRect.getAttribute("fill"))) {
      textEl.setAttribute("fill", "#18181a");
    }
  }
  if (safeStyleParts.length > 0) textEl.setAttribute("style", safeStyleParts.join(";"));

  const startOffsetEm = lines.length > 1 ? -((lines.length - 1) * 0.6) : 0;
  for (let i = 0; i < lines.length; i++) {
    const tspan = hostDoc.createElementNS(SVG_NS, "tspan");
    tspan.setAttribute("x", String(cx));
    tspan.setAttribute("dy", i === 0 ? `${startOffsetEm}em` : "1.2em");
    tspan.textContent = lines[i]!;
    textEl.appendChild(tspan);
  }
  return textEl;
}

function copySafeAttributes(
  srcEl: Element,
  dstEl: Element,
  tag: string,
  opts: {
    idMap: Map<string, string>;
    family: string;
    dark: boolean;
    insideMarker: boolean;
    isRoot: boolean;
    rootId: string;
  },
): void {
  const classList = srcEl.getAttribute("class") ?? "";
  for (let i = 0; i < srcEl.attributes.length; i++) {
    const attr = srcEl.attributes[i]!;
    const rawName = attr.name;
    const lowerName = rawName.toLowerCase();
    const rawVal = attr.value;

    // Never allow event handlers or XMLNS tampering.
    if (lowerName.startsWith("on") || lowerName === "xmlns" || lowerName.startsWith("xmlns:")) {
      continue;
    }
    if (UNSAFE_TEXT_RE.test(rawVal) || rawVal.includes("<") || rawVal.includes(">")) {
      continue;
    }

    if (lowerName === "id") {
      if (opts.isRoot) continue;
      const mapped = opts.idMap.get(rawVal);
      if (mapped) dstEl.setAttribute("id", mapped);
      continue;
    }

    if (lowerName === "style") {
      const sanitized = sanitizeDeclarations(rawVal, opts.idMap, undefined, undefined, {
        dark: opts.dark,
        family: opts.family,
        tag,
        insideMarker: opts.insideMarker,
        classList,
        root: opts.isRoot,
      });
      if (sanitized) dstEl.setAttribute("style", sanitized);
      continue;
    }

    if (lowerName === "class") {
      const safeClass = sanitizeClasses(rawVal);
      if (safeClass) dstEl.setAttribute("class", safeClass);
      continue;
    }

    if (lowerName === "href" || lowerName === "xlink:href") {
      if (!LOCAL_HREF_TAGS.has(tag)) continue;
      const hashMatch = LOCAL_HASH_RE.exec(rawVal.trim());
      if (!hashMatch) continue;
      const mapped = opts.idMap.get(hashMatch[1]!);
      if (!mapped) continue;
      dstEl.setAttribute("href", `#${mapped}`);
      continue;
    }

    if (lowerName === "xml:space") {
      if (rawVal === "preserve" || rawVal === "default") {
        dstEl.setAttribute("xml:space", rawVal);
      }
      continue;
    }

    if (ALLOWED_DATA_ATTRS.has(lowerName)) {
      if (SAFE_DATA_VALUE_RE.test(rawVal)) {
        dstEl.setAttribute(lowerName, rawVal);
      }
      continue;
    }

    if (!ALLOWED_ATTRS.has(lowerName)) continue;
    if (opts.isRoot && ROOT_BLOCKED_PROPS.has(lowerName)) continue;

    let finalVal = rawVal;
    if (URL_REF_ATTRS.has(lowerName) && /url\s*\(/i.test(rawVal)) {
      const rewritten = rewriteLocalUrl(rawVal, opts.idMap);
      if (!rewritten) continue;
      finalVal = rewritten;
    } else if (opts.dark && (lowerName === "fill" || lowerName === "stroke")) {
      finalVal = adaptDarkContrastColor(lowerName, finalVal, true, tag, opts.insideMarker, classList);
    }
    finalVal = adaptFamilyPresentationAttr(lowerName, finalVal, opts.family, opts.dark, classList);

    const canonicalName = CANONICAL_SVG_ATTRS[lowerName] ?? lowerName;
    dstEl.setAttribute(canonicalName, finalVal);
  }

  if (opts.isRoot) {
    dstEl.setAttribute("id", opts.rootId);
    if (!dstEl.getAttribute("viewBox")) {
      const w = Number.parseFloat(srcEl.getAttribute("width") ?? "");
      const h = Number.parseFloat(srcEl.getAttribute("height") ?? "");
      if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
        dstEl.setAttribute("viewBox", `0 0 ${w} ${h}`);
      }
    }
    if (!dstEl.getAttribute("role")) {
      dstEl.setAttribute("role", "graphics-document document");
    }
  }
}

function normalizeForeignObjectXml(rawSvg: string): string {
  return rawSvg.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject\s*>/gi, (block) =>
    block
      .replace(/<(br|hr|wbr)(\s[^>/]*)?>/gi, "<$1$2/>")
      .replace(/&nbsp;/gi, "&#160;"),
  );
}

function stripResourceBearingTags(rawMarkup: string): string {
  return rawMarkup
    .replace(/<script\b[^>]*>[\s\S]*?<\/\s*script\s*>/gi, "")
    .replace(/<\/?(?:iframe|frame|frameset|object|embed|link|meta|base|img|image|audio|video|source|track)\b[^>]*>/gi, "");
}

function parseSvgInertRoot(rawSvg: string): Element {
  const xmlDoc = new DOMParser().parseFromString(rawSvg, "image/svg+xml");
  if (xmlDoc.getElementsByTagName("parsererror").length === 0) {
    const root = xmlDoc.documentElement;
    if (root && root.localName.toLowerCase() === "svg" && root.namespaceURI === SVG_NS) {
      return root;
    }
  }

  // Retry strict XML parsing after self-closing void tags inside <foreignObject> (e.g. eventmodeling <br>).
  const normalizedXml = normalizeForeignObjectXml(rawSvg);
  if (normalizedXml !== rawSvg) {
    const retryDoc = new DOMParser().parseFromString(normalizedXml, "image/svg+xml");
    if (retryDoc.getElementsByTagName("parsererror").length === 0) {
      const root = retryDoc.documentElement;
      if (root && root.localName.toLowerCase() === "svg" && root.namespaceURI === SVG_NS) {
        return root;
      }
    }
  }

  // Final inert fallback: strip any active/resource-loading tags before parsing in a viewless document.
  const stripped = stripResourceBearingTags(rawSvg);
  const htmlDoc = new DOMParser().parseFromString(`<!doctype html><body>${stripped}</body>`, "text/html");
  if (htmlDoc.defaultView === null && htmlDoc.body.children.length === 1) {
    const root = htmlDoc.body.firstElementChild;
    if (root && root.localName.toLowerCase() === "svg" && root.namespaceURI === SVG_NS) {
      return root;
    }
  }

  throw new MermaidEngineError("invalid", "Malformed SVG output from renderer");
}

/**
 * Parse raw SVG from the sandboxed iframe in an inert document and
 * reconstruct a brand-new SVGSVGElement in `hostDoc` using strict whitelists.
 * Never attaches or adopts raw iframe nodes into the host document.
 */
export function sanitizeSvgToElement(
  rawSvg: string,
  hostDoc: Document,
  options: SanitizeSvgOptions,
): SVGSVGElement {
  if (typeof rawSvg !== "string" || !rawSvg) {
    throw new MermaidEngineError("invalid", "Empty SVG output from renderer");
  }
  if (rawSvg.length > MERMAID_LIMITS.maxSvgBytes) {
    throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum byte limit");
  }

  const srcRoot = parseSvgInertRoot(rawSvg);
  if (srcRoot.getAttribute("aria-roledescription") === "error") {
    throw new MermaidEngineError("invalid", "Invalid Mermaid diagram syntax");
  }

  const { rootId, idMap } = buildIdMap(srcRoot, options.hostId, options.rawRenderId);
  const state = { elementCount: 0 };

  const dstRoot = hostDoc.createElementNS(SVG_NS, "svg") as SVGSVGElement;
  copySafeAttributes(srcRoot, dstRoot, "svg", {
    idMap,
    family: options.family,
    dark: options.dark,
    insideMarker: false,
    isRoot: true,
    rootId,
  });

  function reconstructChildren(
    srcParent: Element,
    dstParent: Element,
    depth: number,
    insideMarker: boolean,
  ): void {
    if (depth > MERMAID_LIMITS.maxSvgDepth) {
      throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum nesting depth");
    }

    for (let child = srcParent.firstChild; child; child = child.nextSibling) {
      if (child.nodeType === 3 /* TEXT_NODE */) {
        const parentTag = dstParent.localName.toLowerCase();
        if (parentTag === "text" || parentTag === "tspan" || parentTag === "title" || parentTag === "desc") {
          dstParent.appendChild(hostDoc.createTextNode(child.nodeValue ?? ""));
        }
        continue;
      }

      if (child.nodeType !== 1 /* ELEMENT_NODE */) continue;

      const srcEl = child as Element;
      const tag = srcEl.localName.toLowerCase();

      // Handle <switch> (e.g. journey diagram emits foreignObject + text fallback).
      if (tag === "switch") {
        const fallbackText = Array.from(srcEl.children).find(
          (c) => c.localName.toLowerCase() === "text",
        );
        if (fallbackText) {
          reconstructElement(fallbackText, dstParent, depth, insideMarker);
        } else {
          const fo = Array.from(srcEl.children).find(
            (c) => c.localName.toLowerCase() === "foreignobject",
          );
          if (fo) {
            state.elementCount++;
            if (state.elementCount > MERMAID_LIMITS.maxSvgElements) {
              throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum element count");
            }
            const textNode = buildTextFromForeignObject(fo, hostDoc, idMap, options.dark);
            if (textNode) dstParent.appendChild(textNode);
          }
        }
        continue;
      }

      if (tag === "foreignobject") {
        state.elementCount++;
        if (state.elementCount > MERMAID_LIMITS.maxSvgElements) {
          throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum element count");
        }
        const textNode = buildTextFromForeignObject(srcEl, hostDoc, idMap, options.dark);
        if (textNode) dstParent.appendChild(textNode);
        continue;
      }

      reconstructElement(srcEl, dstParent, depth, insideMarker);
    }
  }

  function reconstructElement(
    srcEl: Element,
    dstParent: Element,
    depth: number,
    insideMarker: boolean,
  ): void {
    const tag = srcEl.localName.toLowerCase();

    // Unwrap clickable <a> wrapper safely without href/navigating attributes.
    if (tag === "a") {
      reconstructChildren(srcEl, dstParent, depth + 1, insideMarker);
      return;
    }

    if (!ALLOWED_SVG_TAGS.has(tag)) {
      return;
    }
    if (srcEl.namespaceURI && srcEl.namespaceURI !== SVG_NS) {
      return;
    }

    if (tag === "style") {
      // Only allow sanitized, root-scoped <style> directly under root <svg>.
      if (dstParent !== dstRoot) return;
      state.elementCount++;
      if (state.elementCount > MERMAID_LIMITS.maxSvgElements) {
        throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum element count");
      }
      const cleanCss = sanitizeStyleText(srcEl.textContent ?? "", rootId, options.rawRenderId, idMap);
      if (cleanCss) {
        const styleEl = hostDoc.createElementNS(SVG_NS, "style");
        styleEl.textContent = cleanCss;
        dstParent.appendChild(styleEl);
      }
      return;
    }

    state.elementCount++;
    if (state.elementCount > MERMAID_LIMITS.maxSvgElements) {
      throw new MermaidEngineError("limit", "Rendered SVG exceeds maximum element count");
    }

    const canonicalTag = CANONICAL_SVG_TAGS[tag] ?? tag;
    const dstEl = hostDoc.createElementNS(SVG_NS, canonicalTag);
    const nextInsideMarker = insideMarker || tag === "marker";

    copySafeAttributes(srcEl, dstEl, tag, {
      idMap,
      family: options.family,
      dark: options.dark,
      insideMarker: nextInsideMarker,
      isRoot: false,
      rootId,
    });

    if (tag === "use" && !dstEl.getAttribute("href")) {
      return;
    }

    reconstructChildren(srcEl, dstEl, depth + 1, nextInsideMarker);
    dstParent.appendChild(dstEl);
  }

  reconstructChildren(srcRoot, dstRoot, 1, false);

  const appearanceCss = buildFamilyAppearanceCss(rootId, options.family, options.dark);
  if (appearanceCss) {
    const existingStyle = Array.from(dstRoot.children).find((c) => c.localName.toLowerCase() === "style");
    if (existingStyle) {
      existingStyle.textContent = `${existingStyle.textContent ?? ""}${appearanceCss}`;
    } else {
      const styleEl = hostDoc.createElementNS(SVG_NS, "style");
      styleEl.textContent = appearanceCss;
      dstRoot.prepend(styleEl);
    }
  }

  return dstRoot;
}
