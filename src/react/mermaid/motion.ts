import { playbackTime, type ResolvedCardMotion } from "../motion.js";
import { ease, glyph, transfer, type Shape } from "../particle-shapes.js";
import {
  analyzeMatch,
  extractKeys,
  isCoreFamily,
  reconcileSvg,
  type ElementRole,
  type KeyEntry,
} from "./motion-reconcile.js";

export interface MermaidMotionOptions {
  family: string;
  animate: boolean;
  motion: ResolvedCardMotion;
}

export interface MermaidMotionHandle {
  update(svg: SVGSVGElement, options: MermaidMotionOptions): void;
  dispose(): void;
}

const MAX_ANIMATED_MOVES = 120;
const MAX_ENTRANCES = 96;
const MAX_ACTIVE_SPRITES = 12;
const MAX_SPRITES_PER_UPDATE = 12;
const MAX_TOTAL_SPRITES = 120;
const MAX_GLYPH_CACHE = 64;

type Point = { x: number; y: number };
type Measured = { points: Point[]; scale: number };
type MoveTween = { apply: (t: number) => void };

interface SavedStyle {
  hasStyleAttr: boolean;
  strokeDasharray: string;
  strokeDashoffset: string;
  markerEnd: string;
  opacityAttr: string | null;
}

interface Sprite {
  targetEl: SVGTextContentElement;
  shape: Shape;
  source: Shape;
  scale: number;
  angle: number;
  opacityAttr: string | null;
}

interface Entrance {
  el: SVGGraphicsElement;
  role: ElementRole;
  start: number;
  revealMs: number;
  drawMs: number;
  particleMs: number;
  baseOpacity: number;
  length: number;
  dashPattern: DashPattern | null;
  sprites: Sprite[];
  saved: SavedStyle;
  mode: "assemble" | "scatter";
  intensity: number;
  particleColor: string;
}

type DashPattern =
  | { kind: "solid-margin"; drawn: number }
  | { kind: "dashed"; pairs: number[] };

function cubicBezier(x1: number, y1: number, x2: number, y2: number): (t: number) => number {
  const sampleX = (u: number) => ((1 - 3 * x2 + 3 * x1) * u + (3 * x2 - 6 * x1)) * u * u + 3 * x1 * u;
  const sampleDX = (u: number) => (3 * (1 - 3 * x2 + 3 * x1) * u + 2 * (3 * x2 - 6 * x1)) * u + 3 * x1;
  const sampleY = (u: number) => ((1 - 3 * y2 + 3 * y1) * u + (3 * y2 - 6 * y1)) * u * u + 3 * y1 * u;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let u = x;
    for (let i = 0; i < 6; i++) {
      const err = sampleX(u) - x;
      const dx = sampleDX(u);
      if (Math.abs(err) < 1e-5) break;
      if (Math.abs(dx) < 1e-6) break;
      u -= err / dx;
    }
    if (u < 0 || u > 1 || Number.isNaN(u)) {
      let lo = 0;
      let hi = 1;
      u = x;
      for (let i = 0; i < 12; i++) {
        const val = sampleX(u);
        if (Math.abs(val - x) < 1e-5) break;
        if (val < x) lo = u;
        else hi = u;
        u = (lo + hi) * 0.5;
      }
    }
    return sampleY(Math.min(1, Math.max(0, u)));
  };
}

function makeEasing(spec: string): (t: number) => number {
  if (spec === "linear") return t => t;
  if (spec === "ease") return cubicBezier(0.25, 0.1, 0.25, 1);
  if (spec === "ease-in") return cubicBezier(0.42, 0, 1, 1);
  if (spec === "ease-out") return cubicBezier(0, 0, 0.58, 1);
  if (spec === "ease-in-out") return cubicBezier(0.42, 0, 0.58, 1);
  const match = /^cubic-bezier\(([^()]+)\)$/.exec(spec);
  if (match) {
    const nums = match[1].split(",").map(v => Number(v.trim()));
    if (nums.length === 4 && nums.every(Number.isFinite)) {
      return cubicBezier(nums[0], nums[1], nums[2], nums[3]);
    }
  }
  return t => 1 - (1 - t) ** 3;
}

function matrix(size: number, sizeScale: number): Shape {
  const step = Math.min(3.2, Math.max(1.8, size / 7));
  const dots = Array.from({ length: 35 }, (_, i) => ({
    x: (Math.floor(i / 5) - 3) * step,
    y: ((i % 5) - 2) * step,
  }));
  return { dots, radius: step * 0.33 * sizeScale, width: 7 * step };
}

function scatter(shape: Shape, intensity: number): Shape {
  return {
    ...shape,
    dots: shape.dots.map(({ x, y }, i) => {
      const angle = i * 2.39996;
      const radius = (3 + (i % 8)) * intensity;
      return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
    }),
  };
}

function parseRgb(value: string): [number, number, number, number] | null {
  const m = /^rgba?\(([^)]+)\)$/i.exec(value.trim());
  if (!m) return null;
  const parts = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  if (parts.length < 3 || parts.slice(0, 3).some(Number.isNaN)) return null;
  return [parts[0], parts[1], parts[2], parts[3] ?? 1];
}

// Match SIU's StreamDots luminance threshold so particles stay crisp in light and dark themes.
function luminanceInk(container: HTMLElement, textEl: Element): string {
  if (typeof getComputedStyle === "function") {
    const fillRgb = parseRgb(getComputedStyle(textEl).fill ?? "");
    if (fillRgb && fillRgb[3] > 0.05) {
      return fillRgb[0] * 0.21 + fillRgb[1] * 0.72 + fillRgb[2] * 0.07 > 135 ? "#fff" : "#000";
    }
    const colorRgb = parseRgb(getComputedStyle(container).color ?? "");
    if (colorRgb) {
      return colorRgb[0] * 0.21 + colorRgb[1] * 0.72 + colorRgb[2] * 0.07 > 135 ? "#fff" : "#000";
    }
  }
  return "#000";
}

function snapshotState(el: SVGGraphicsElement): SavedStyle {
  return {
    hasStyleAttr: el.hasAttribute("style"),
    strokeDasharray: el.style?.strokeDasharray ?? "",
    strokeDashoffset: el.style?.strokeDashoffset ?? "",
    markerEnd: el.style?.markerEnd ?? "",
    opacityAttr: el.getAttribute("opacity"),
  };
}

function restoreStyle(el: SVGGraphicsElement, saved: SavedStyle): void {
  if (saved.opacityAttr !== null) el.setAttribute("opacity", saved.opacityAttr);
  else el.removeAttribute("opacity");

  if (el.style) {
    if (saved.strokeDasharray) el.style.strokeDasharray = saved.strokeDasharray;
    else el.style.removeProperty("stroke-dasharray");
    if (saved.strokeDashoffset) el.style.strokeDashoffset = saved.strokeDashoffset;
    else el.style.removeProperty("stroke-dashoffset");
    if (saved.markerEnd) el.style.markerEnd = saved.markerEnd;
    else el.style.removeProperty("marker-end");
    if (!saved.hasStyleAttr && !el.style.length) {
      el.removeAttribute("style");
    }
  }
}

function restoreSprites(sprites: readonly Sprite[]): void {
  for (const s of sprites) {
    if (s.opacityAttr !== null) s.targetEl.setAttribute("opacity", s.opacityAttr);
    else s.targetEl.removeAttribute("opacity");
  }
}

function parseDashPattern(el: SVGGraphicsElement, savedDash: string): DashPattern | null {
  let raw = savedDash;
  if (!raw && typeof getComputedStyle === "function") {
    raw = getComputedStyle(el).strokeDasharray;
  }
  if (!raw || raw === "none") return null;
  const nums = raw
    .split(/[\s,]+/)
    .map(Number)
    .filter(n => Number.isFinite(n) && n >= 0);
  if (nums.length < 2 || nums.every(n => n === 0)) return null;

  // Mermaid 12 emits "0 0 <drawnLen> <marginGap>" for solid edges with arrow margin.
  if (nums.length === 4 && nums[0] === 0 && nums[1] === 0 && nums[2] > 0) {
    return { kind: "solid-margin", drawn: nums[2] };
  }

  let start = 0;
  if (nums.length >= 4 && nums[0] === 0 && nums[1] === 0) start = 2;
  const body = nums.slice(start);
  const pairs: number[] = [];
  for (let i = 0; i + 1 < body.length; i += 2) {
    if (body[i] > 0 || body[i + 1] > 0) {
      pairs.push(body[i], body[i + 1]);
    }
  }
  if (!pairs.length) return null;
  // Detect Mermaid's repeated "2 2 ... 4" dotted pattern and reduce to repeating [dash, gap].
  if (pairs.length >= 4 && pairs[0] === pairs[2] && pairs[1] === pairs[3]) {
    return { kind: "dashed", pairs: [pairs[0], pairs[1]] };
  }
  return { kind: "dashed", pairs };
}

function buildDasharray(visible: number, total: number, pattern: DashPattern | null): string {
  const pad = Math.ceil(total + 12);
  if (!pattern) {
    return `${visible} ${pad}`;
  }
  if (pattern.kind === "solid-margin") {
    const capped = Math.min(visible, pattern.drawn);
    return `0 0 ${capped} ${pad}`;
  }
  const parts: string[] = [];
  let cursor = 0;
  let idx = 0;
  const pairs = pattern.pairs;
  while (cursor < visible && parts.length < 400) {
    const dash = pairs[idx % pairs.length];
    const gap = pairs[(idx + 1) % pairs.length];
    const rem = visible - cursor;
    if (rem <= dash) {
      parts.push(`${rem}`);
      cursor += rem;
      break;
    }
    parts.push(`${dash} ${gap}`);
    cursor += dash + gap;
    idx += 2;
  }
  if (!parts.length) return `0 ${pad}`;
  return `${parts.join(" ")} ${pad}`;
}

function transformPoint(matrix: DOMMatrix, x: number, y: number): Point {
  if (typeof DOMPoint === "function") {
    const p = new DOMPoint(x, y).matrixTransform(matrix);
    return { x: p.x, y: p.y };
  }
  return {
    x: matrix.a * x + matrix.c * y + matrix.e,
    y: matrix.b * x + matrix.d * y + matrix.f,
  };
}

function measureElement(el: SVGGraphicsElement, role: ElementRole): Measured | null {
  if (typeof el.getCTM !== "function") return null;
  const ctm = el.getCTM();
  if (!ctm) return null;
  const scale = Math.hypot(ctm.a, ctm.b) || 1;

  if (el.localName === "line") {
    const rawX1 = el.getAttribute("x1") ?? "";
    const rawY1 = el.getAttribute("y1") ?? "";
    const rawX2 = el.getAttribute("x2") ?? "";
    const rawY2 = el.getAttribute("y2") ?? "";
    if (!/%/.test(rawX1 + rawY1 + rawX2 + rawY2)) {
      const line = el as SVGLineElement;
      const x1 = line.x1?.baseVal?.value ?? Number(rawX1 || 0);
      const y1 = line.y1?.baseVal?.value ?? Number(rawY1 || 0);
      const x2 = line.x2?.baseVal?.value ?? Number(rawX2 || 0);
      const y2 = line.y2?.baseVal?.value ?? Number(rawY2 || 0);
      if (Number.isFinite(x1) && Number.isFinite(y1) && Number.isFinite(x2) && Number.isFinite(y2)) {
        return {
          points: [transformPoint(ctm, x1, y1), transformPoint(ctm, x2, y2)],
          scale,
        };
      }
    }
  }

  if (el.localName === "path" && role === "edge") {
    const path = el as SVGPathElement;
    if (typeof path.getTotalLength === "function" && typeof path.getPointAtLength === "function") {
      const length = path.getTotalLength();
      if (length > 0) {
        const steps = length < 60 ? 8 : length < 240 ? 20 : 32;
        const points: Point[] = [];
        for (let i = 0; i <= steps; i++) {
          const p = path.getPointAtLength((length * i) / steps);
          points.push(transformPoint(ctm, p.x, p.y));
        }
        return { points, scale };
      }
    }
  }

  if (typeof el.getBBox === "function") {
    try {
      const box = el.getBBox();
      return {
        points: [transformPoint(ctm, box.x + box.width / 2, box.y + box.height / 2)],
        scale,
      };
    } catch {
      return null;
    }
  }
  return null;
}

function createMove(
  el: SVGGraphicsElement,
  old: Measured,
  role: ElementRole,
  root: SVGSVGElement
): MoveTween | undefined {
  const target = measureElement(el, role);
  if (!target || target.points.length !== old.points.length || target.scale <= 0) return undefined;

  const scale = old.scale / target.scale;
  const unchanged =
    Math.abs(scale - 1) < 0.0005 &&
    old.points.every((p, i) => Math.hypot(p.x - target.points[i].x, p.y - target.points[i].y) < 0.08);
  if (unchanged) return undefined;

  const parent = el.parentElement as SVGGraphicsElement | null;
  const parentCtm = (typeof parent?.getCTM === "function" ? parent.getCTM() : null) ?? root.getCTM?.();
  if (!parentCtm) return undefined;
  const det = parentCtm.a * parentCtm.d - parentCtm.b * parentCtm.c;
  if (!Number.isFinite(det) || Math.abs(det) < 1e-8) return undefined;
  const inverse = parentCtm.inverse();

  const from = old.points.map(p => transformPoint(inverse, p.x, p.y));
  const to = target.points.map(p => transformPoint(inverse, p.x, p.y));
  if (
    from.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
    to.some(p => !Number.isFinite(p.x) || !Number.isFinite(p.y))
  ) {
    return undefined;
  }
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;

  if (el.localName === "path" && role === "edge" && from.length > 2) {
    const targetD = el.getAttribute("d") ?? "";
    return {
      apply: t => {
        if (t >= 1) {
          el.setAttribute("d", targetD);
          return;
        }
        el.setAttribute(
          "d",
          "M" + from.map((p, i) => `${mix(p.x, to[i].x, t)},${mix(p.y, to[i].y, t)}`).join("L")
        );
      },
    };
  }

  if (el.localName === "line" && from.length === 2) {
    const orig = {
      x1: el.getAttribute("x1") ?? "0",
      y1: el.getAttribute("y1") ?? "0",
      x2: el.getAttribute("x2") ?? "0",
      y2: el.getAttribute("y2") ?? "0",
    };
    return {
      apply: t => {
        if (t >= 1) {
          el.setAttribute("x1", orig.x1);
          el.setAttribute("y1", orig.y1);
          el.setAttribute("x2", orig.x2);
          el.setAttribute("y2", orig.y2);
          return;
        }
        el.setAttribute("x1", String(mix(from[0].x, to[0].x, t)));
        el.setAttribute("y1", String(mix(from[0].y, to[0].y, t)));
        el.setAttribute("x2", String(mix(from[1].x, to[1].x, t)));
        el.setAttribute("y2", String(mix(from[1].y, to[1].y, t)));
      },
    };
  }

  const baseTransform = el.getAttribute("transform");
  const dx = from[0].x - scale * to[0].x;
  const dy = from[0].y - scale * to[0].y;
  return {
    apply: t => {
      if (t < 1) {
        const prefix = `translate(${dx * (1 - t)} ${dy * (1 - t)}) scale(${mix(scale, 1, t)})`;
        el.setAttribute("transform", baseTransform ? `${prefix} ${baseTransform}` : prefix);
      } else if (baseTransform !== null) {
        el.setAttribute("transform", baseTransform);
      } else {
        el.removeAttribute("transform");
      }
    },
  };
}

function collectTextTargets(rootEl: Element): SVGTextContentElement[] {
  const targets: SVGTextContentElement[] = [];
  const texts =
    rootEl.localName === "text"
      ? [rootEl as SVGTextElement]
      : Array.from(rootEl.querySelectorAll<SVGTextElement>("text"));

  for (const textEl of texts) {
    if (textEl.closest(".tick, .ticks, .sequenceNumber")) continue;
    if (typeof getComputedStyle === "function") {
      const cs = getComputedStyle(textEl);
      if (cs.display === "none" || cs.visibility === "hidden" || cs.opacity === "0") continue;
    }
    const outerRows = Array.from(textEl.querySelectorAll<SVGTSpanElement>(".text-outer-tspan")).filter(
      sp => (sp.textContent?.trim().length ?? 0) > 0
    );
    if (outerRows.length > 0) {
      targets.push(...outerRows);
      continue;
    }
    const directSpans = Array.from(textEl.children).filter(
      (c): c is SVGTSpanElement => c.localName === "tspan" && (c.textContent?.trim().length ?? 0) > 0
    );
    if (directSpans.length > 1) {
      targets.push(...directSpans);
      continue;
    }
    if ((textEl.textContent?.trim().length ?? 0) > 0) {
      targets.push(textEl);
    }
  }
  return targets;
}

function hasValidSvg(svg: SVGSVGElement): boolean {
  if (!svg || typeof svg.querySelectorAll !== "function") return false;
  if (svg.hasAttribute("viewBox")) {
    const vb = svg.viewBox?.baseVal;
    if (vb && (vb.width <= 0 || vb.height <= 0)) return false;
  }
  return svg.childElementCount > 0;
}

export function mountMermaidMotion(container: HTMLElement): MermaidMotionHandle {
  const reduced =
    typeof window !== "undefined" && typeof window.matchMedia === "function"
      ? window.matchMedia("(prefers-reduced-motion: reduce)")
      : null;

  const canvas = document.createElement("canvas");
  canvas.style.position = "absolute";
  canvas.style.inset = "0";
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.pointerEvents = "none";
  canvas.setAttribute("aria-hidden", "true");

  let ctx: CanvasRenderingContext2D | null = null;
  try {
    ctx = canvas.getContext("2d");
  } catch {
    ctx = null;
  }

  const raf =
    typeof requestAnimationFrame === "function"
      ? requestAnimationFrame
      : (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 16) as unknown as number;
  const caf =
    typeof cancelAnimationFrame === "function"
      ? cancelAnimationFrame
      : (id: number) => clearTimeout(id);

  let root: SVGSVGElement | undefined;
  let currentFamily = "";
  let currentKeys = new Map<Element, KeyEntry>();
  let entrances = new Map<SVGGraphicsElement, Entrance>();
  let moves: MoveTween[] = [];
  let layoutMs = 230;
  let moveEase: (t: number) => number = makeEasing("");
  let updated = 0;
  let frame = 0;
  let disposed = false;
  let totalSprites = 0;
  const glyphCache = new Map<string, Shape>();

  function getCachedGlyph(
    text: string,
    size: number,
    family: string,
    limit: number,
    weight: string,
    density: number
  ): Shape {
    const key = `${text}|${Math.round(size * 2)}|${family}|${weight}|${density.toFixed(2)}`;
    const hit = glyphCache.get(key);
    if (hit) return hit;
    const shape = glyph(text, size, family, "0px", limit, weight, density);
    if (glyphCache.size >= MAX_GLYPH_CACHE) {
      const oldest = glyphCache.keys().next().value;
      if (oldest !== undefined) glyphCache.delete(oldest);
    }
    glyphCache.set(key, shape);
    return shape;
  }

  function buildSprites(
    el: Element,
    motion: ResolvedCardMotion,
    budget: { remainingUpdate: number; activeCount: number }
  ): Sprite[] {
    if (!ctx || budget.remainingUpdate <= 0 || budget.activeCount >= MAX_ACTIVE_SPRITES || totalSprites >= MAX_TOTAL_SPRITES) {
      return [];
    }
    const targets = collectTextTargets(el);
    const sprites: Sprite[] = [];
    for (const targetEl of targets) {
      if (budget.remainingUpdate <= 0 || budget.activeCount >= MAX_ACTIVE_SPRITES || totalSprites >= MAX_TOTAL_SPRITES) {
        break;
      }
      const text = targetEl.textContent?.trim() ?? "";
      if (!text || text.length > 60 || /[\r\n]/.test(text)) continue;
      if (typeof targetEl.getBoundingClientRect !== "function" || typeof getComputedStyle !== "function") continue;
      const rect = targetEl.getBoundingClientRect();
      if (rect.width < 3 || rect.height < 3 || rect.width > 480 || rect.height > 120) continue;

      const ctm = typeof targetEl.getScreenCTM === "function" ? targetEl.getScreenCTM() : null;
      const scale = ctm ? Math.hypot(ctm.a, ctm.b) : 1;
      if (!scale || !Number.isFinite(scale)) continue;
      const angle = ctm ? Math.atan2(ctm.b, ctm.a) : 0;

      const style = getComputedStyle(targetEl);
      const fontSize = Math.min(54, Math.max(8, parseFloat(style.fontSize || "14") * scale));
      const computedLen =
        typeof targetEl.getComputedTextLength === "function"
          ? targetEl.getComputedTextLength() * scale
          : rect.width;
      const widthLimit = Math.min(480, Math.ceil(Math.max(computedLen, Math.abs(angle) > 0.05 ? 12 : rect.width)) + 2);
      if (widthLimit < 3) continue;

      let baseShape: Shape;
      try {
        baseShape = getCachedGlyph(
          text,
          fontSize,
          style.fontFamily || "sans-serif",
          widthLimit,
          style.fontWeight || "500",
          motion.particles.density
        );
      } catch {
        continue;
      }
      if (!baseShape.dots.length) continue;

      const shape: Shape = {
        dots: baseShape.dots,
        width: baseShape.width,
        radius: baseShape.radius * motion.particles.size,
      };
      const source =
        motion.particles.mode === "scatter"
          ? scatter(shape, motion.intensity)
          : matrix(fontSize, motion.particles.size);

      sprites.push({
        targetEl,
        shape,
        source,
        scale,
        angle,
        opacityAttr: targetEl.getAttribute("opacity"),
      });
      budget.remainingUpdate--;
      budget.activeCount++;
      totalSprites++;
    }
    return sprites;
  }

  function clearAnimations(restore: boolean) {
    caf(frame);
    frame = 0;
    if (restore) {
      for (const m of moves) m.apply(1);
      for (const ent of entrances.values()) {
        restoreStyle(ent.el, ent.saved);
        restoreSprites(ent.sprites);
      }
    }
    moves = [];
    entrances.clear();
    canvas.remove();
  }

  function draw(now: number) {
    if (disposed) return;

    if (moves.length) {
      const progress = layoutMs > 0 ? Math.min(1, Math.max(0, (now - updated) / layoutMs)) : 1;
      const eased = progress >= 1 ? 1 : moveEase(progress);
      for (const m of moves) m.apply(eased);
      if (progress >= 1) moves = [];
    }

    let drewDots = false;
    const hidden = typeof document !== "undefined" && document.hidden;
    const containerRect =
      ctx && entrances.size > 0 && typeof container.getBoundingClientRect === "function"
        ? container.getBoundingClientRect()
        : null;

    for (const [el, ent] of entrances) {
      if (!el.isConnected) {
        entrances.delete(el);
        continue;
      }
      const age = now - ent.start;
      const maxDuration = Math.max(ent.revealMs, ent.drawMs, ent.sprites.length ? ent.particleMs : 0);

      if (age >= maxDuration) {
        restoreStyle(el, ent.saved);
        restoreSprites(ent.sprites);
        entrances.delete(el);
        continue;
      }

      if (ent.revealMs > 0) {
        if (age <= 0) {
          el.setAttribute("opacity", String(ent.baseOpacity));
        } else if (age < ent.revealMs) {
          const op = ent.baseOpacity + (1 - ent.baseOpacity) * ease(age / ent.revealMs);
          el.setAttribute("opacity", String(op));
        } else {
          if (ent.saved.opacityAttr !== null) el.setAttribute("opacity", ent.saved.opacityAttr);
          else el.removeAttribute("opacity");
        }
      }

      if (ent.length > 0 && ent.drawMs > 0 && el.style) {
        if (age <= 0) {
          el.style.strokeDasharray = `0 ${Math.ceil(ent.length + 12)}`;
          el.style.strokeDashoffset = "0";
          el.style.markerEnd = "none";
        } else if (age < ent.drawMs) {
          const visible = ent.length * ease(age / ent.drawMs);
          el.style.strokeDasharray = buildDasharray(visible, ent.length, ent.dashPattern);
          el.style.strokeDashoffset = "0";
          el.style.markerEnd = "none";
        } else {
          if (ent.saved.strokeDasharray) el.style.strokeDasharray = ent.saved.strokeDasharray;
          else el.style.removeProperty("stroke-dasharray");
          if (ent.saved.strokeDashoffset) el.style.strokeDashoffset = ent.saved.strokeDashoffset;
          else el.style.removeProperty("stroke-dashoffset");
          if (ent.saved.markerEnd) el.style.markerEnd = ent.saved.markerEnd;
          else el.style.removeProperty("marker-end");
          if (!ent.saved.hasStyleAttr && !el.style.length) {
            el.removeAttribute("style");
          }
        }
      }

      if (ent.sprites.length > 0 && ent.particleMs > 0) {
        const t = age / ent.particleMs;
        for (const s of ent.sprites) {
          if (t >= 1) {
            if (s.opacityAttr !== null) s.targetEl.setAttribute("opacity", s.opacityAttr);
            else s.targetEl.removeAttribute("opacity");
            continue;
          }
          if (t <= 0) {
            s.targetEl.setAttribute("opacity", "0");
            continue;
          }
          if (ent.mode === "scatter") {
            s.targetEl.setAttribute("opacity", String(ease(t / 0.45)));
          } else {
            s.targetEl.setAttribute("opacity", String(ease((t - 0.62) / 0.34)));
          }

          if (!ctx || hidden || !containerRect) continue;
          const cw = container.clientWidth || containerRect.width;
          const ch = container.clientHeight || containerRect.height;
          if (cw <= 0 || ch <= 0) continue;

          const lRect = s.targetEl.getBoundingClientRect();
          if (lRect.width <= 0 || lRect.height <= 0) continue;

          if (!drewDots) {
            const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
            const w = Math.ceil(cw * dpr);
            const h = Math.ceil(ch * dpr);
            if (canvas.width !== w) canvas.width = w;
            if (canvas.height !== h) canvas.height = h;
            if (canvas.parentNode !== container) container.append(canvas);
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            drewDots = true;
          }

          const fallbackInk = luminanceInk(container, s.targetEl);
          ctx.fillStyle = fallbackInk;
          if (ent.particleColor !== "auto") ctx.fillStyle = ent.particleColor;

          const ctm = typeof s.targetEl.getScreenCTM === "function" ? s.targetEl.getScreenCTM() : null;
          const curScale = ctm ? Math.hypot(ctm.a, ctm.b) : s.scale;
          const ratio = s.scale > 0 && curScale > 0 ? curScale / s.scale : 1;
          const angle = ctm ? Math.atan2(ctm.b, ctm.a) : s.angle;
          const originLeft = containerRect.left + (container.clientLeft || 0);
          const originTop = containerRect.top + (container.clientTop || 0);
          const cx = lRect.left - originLeft + lRect.width / 2;
          const cy = lRect.top - originTop + lRect.height / 2;
          const alpha = ease(t / 0.14) * (1 - ease((t - 0.62) / 0.35));

          ctx.save();
          ctx.translate(cx, cy);
          if (Math.abs(angle) > 0.02) ctx.rotate(angle);
          if (Math.abs(ratio - 1) > 0.001) ctx.scale(ratio, ratio);
          if (ent.mode === "scatter") {
            transfer(ctx, s.shape, s.source, (t - 0.04) / 0.85, 0, alpha);
          } else {
            transfer(
              ctx,
              s.source,
              s.shape,
              (t - 0.05) / 0.59,
              -s.shape.width * Math.min(0.45, 0.36 * ent.intensity),
              alpha
            );
          }
          ctx.restore();
        }
      }
    }

    if (!drewDots && canvas.parentNode) {
      canvas.remove();
    }
    frame = entrances.size > 0 || moves.length > 0 ? raf(draw) : 0;
  }

  function finish() {
    if (disposed) return;
    caf(frame);
    frame = 0;
    for (const m of moves) m.apply(1);
    moves = [];
    for (const ent of entrances.values()) {
      restoreStyle(ent.el, ent.saved);
      restoreSprites(ent.sprites);
    }
    entrances.clear();
    canvas.remove();
  }

  const onReducedChange = () => {
    if (reduced?.matches) finish();
  };
  if (reduced) {
    if (typeof reduced.addEventListener === "function") {
      reduced.addEventListener("change", onReducedChange);
    } else if (typeof reduced.addListener === "function") {
      reduced.addListener(onReducedChange);
    }
  }

  return {
    update(svg: SVGSVGElement, options: MermaidMotionOptions) {
      if (disposed || !hasValidSvg(svg)) return;

      const { family, animate, motion } = options;
      const active =
        animate &&
        motion.preset !== "none" &&
        motion.intensity > 0 &&
        !(reduced?.matches ?? false);

      if (!active) {
        clearAnimations(false);
        if (root !== svg) {
          root = svg;
          container.replaceChildren(root);
        }
        currentFamily = family;
        currentKeys = extractKeys(root, family);
        totalSprites = 0;
        return;
      }

      if (root === svg) {
        return;
      }

      const inChartSlot =
        typeof container.closest === "function" && !!container.closest('[data-siu-part="chart"]');
      const revealOn =
        motion.reveal.duration > 0 &&
        (inChartSlot ? motion.parts.chart.reveal : motion.reveal.enabled && motion.parts.chart.reveal);
      const particlesOn =
        motion.particles.duration > 0 &&
        (inChartSlot ? motion.parts.chart.particles : motion.particles.enabled && motion.parts.chart.particles);
      const drawOn = motion.charts.enabled && motion.charts.duration > 0;
      const moveOn = motion.growth.enabled && motion.growth.duration > 0;

      layoutMs = moveOn ? playbackTime(Math.max(120, Math.min(360, motion.growth.duration * 0.3)), motion.speed) : 0;
      const revealMs = revealOn ? playbackTime(Math.min(420, motion.reveal.duration), motion.speed) : 0;
      const drawMs = drawOn ? playbackTime(Math.max(160, Math.min(540, motion.charts.duration * 0.35)), motion.speed) : 0;
      const particleMs = particlesOn
        ? playbackTime(motion.particles.duration, motion.speed * motion.particles.speed)
        : 0;
      const baseOpacity =
        motion.intensity === 1
          ? motion.reveal.opacity
          : Math.max(0, 1 - motion.intensity * (1 - motion.reveal.opacity));
      const revealDelayMs = revealOn ? playbackTime(Math.min(250, motion.reveal.delay), motion.speed) : 0;
      moveEase = makeEasing(motion.easing);

      caf(frame);
      frame = 0;
      moves = [];

      const nextKeys = extractKeys(svg, family);
      const sameFamily = !!root && currentFamily === family;
      const matchInfo = sameFamily ? analyzeMatch(currentKeys, nextKeys) : { beforeCount: 0, afterCount: 0, matchedCount: 0 };
      const isDiagramSwitch =
        !root ||
        !sameFamily ||
        (matchInfo.beforeCount > 0 && matchInfo.afterCount > 0 && matchInfo.matchedCount === 0);

      const isUnstableNonCore =
        !isDiagramSwitch &&
        !isCoreFamily(family) &&
        matchInfo.beforeCount >= 4 &&
        matchInfo.matchedCount / Math.max(1, matchInfo.afterCount) < 0.25;

      if (isDiagramSwitch || isUnstableNonCore) {
        clearAnimations(false);
        root = svg;
        container.replaceChildren(root);
        currentFamily = family;
        currentKeys = nextKeys;
        if (isDiagramSwitch) totalSprites = 0;

        if (isUnstableNonCore) {
          if (revealOn && revealMs > 0) {
            const settleMs = Math.min(220, revealMs);
            const saved = snapshotState(root);
            entrances.set(root, {
              el: root,
              role: "unit",
              start: performance.now(),
              revealMs: settleMs,
              drawMs: 0,
              particleMs: 0,
              baseOpacity: Math.max(0.45, baseOpacity),
              length: 0,
              dashPattern: null,
              sprites: [],
              saved,
              mode: motion.particles.mode,
              intensity: motion.intensity,
              particleColor: motion.particles.color,
            });
            updated = performance.now();
            draw(updated);
          }
          return;
        }

        // Fresh diagram mount: animate elements within performance budget
        const now = performance.now();
        updated = now;
        const budget = { remainingUpdate: MAX_SPRITES_PER_UPDATE, activeCount: 0 };
        const enteredSet = new Set<Element>();
        for (const [el, entry] of nextKeys) {
          if (entrances.size >= MAX_ENTRANCES) break;
          if (entry.role === "structural" || entry.role === "ignore") continue;
          const gfx = el as SVGGraphicsElement;
          let anc: Element | null = gfx.parentElement;
          let hasEnteredParent = false;
          while (anc && anc !== root) {
            if (enteredSet.has(anc)) {
              hasEnteredParent = true;
              break;
            }
            anc = anc.parentElement;
          }
          if (hasEnteredParent) continue;

          const isEdge = entry.role === "edge";
          const length =
            isEdge && typeof (gfx as unknown as SVGGeometryElement).getTotalLength === "function"
              ? (() => {
                  try {
                    return (gfx as unknown as SVGGeometryElement).getTotalLength();
                  } catch {
                    return 0;
                  }
                })()
              : 0;
          const saved = snapshotState(gfx);
          const dashPattern = length > 0 && drawMs > 0 ? parseDashPattern(gfx, saved.strokeDasharray) : null;
          const sprites =
            !isEdge && particleMs > 0 ? buildSprites(gfx, motion, budget) : [];

          if (revealMs > 0 || (length > 0 && drawMs > 0) || sprites.length > 0) {
            enteredSet.add(gfx);
            entrances.set(gfx, {
              el: gfx,
              role: entry.role,
              start: now + revealDelayMs,
              revealMs,
              drawMs: length > 0 ? drawMs : 0,
              particleMs: sprites.length > 0 ? particleMs : 0,
              baseOpacity,
              length,
              dashPattern,
              sprites,
              saved,
              mode: motion.particles.mode,
              intensity: motion.intensity,
              particleColor: motion.particles.color,
            });
          }
        }
        draw(now);
        return;
      }

      // Incremental update on the same diagram
      const liveRoot = root!;
      const previous = new Map<SVGGraphicsElement, Measured>();
      const measuredAncestors = new Set<Element>();
      if (moveOn && layoutMs > 0) {
        for (const [el, entry] of currentKeys) {
          if (previous.size >= MAX_ANIMATED_MOVES) break;
          if (entry.role === "structural" || entry.role === "ignore") continue;
          let anc: Element | null = el.parentElement;
          let skip = false;
          while (anc && anc !== liveRoot) {
            if (measuredAncestors.has(anc)) {
              skip = true;
              break;
            }
            anc = anc.parentElement;
          }
          if (skip) continue;
          const m = measureElement(el as SVGGraphicsElement, entry.role);
          if (m) {
            previous.set(el as SVGGraphicsElement, m);
            measuredAncestors.add(el);
          }
        }
      }

      const oldKeys = currentKeys;
      const previousEntrances = new Map(entrances);
      reconcileSvg(liveRoot, svg, oldKeys, nextKeys, {
        onBeforeRemove: removed => {
          previousEntrances.delete(removed as SVGGraphicsElement);
        },
      });
      // Re-index keys onto the live root elements after reconcile moved new children into root
      const liveKeys = extractKeys(liveRoot, family);
      currentKeys = liveKeys;

      const activeEntrances = new Map<SVGGraphicsElement, Entrance>();
      let activeSpriteCount = 0;
      for (const [el, running] of previousEntrances) {
        if (!el.isConnected) continue;
        // Refresh target style/opacity/length from patched DOM
        running.saved = snapshotState(el);
        if (running.role === "edge" && typeof (el as unknown as SVGGeometryElement).getTotalLength === "function") {
          try {
            running.length = (el as unknown as SVGGeometryElement).getTotalLength();
            running.dashPattern =
              running.length > 0 && running.drawMs > 0
                ? parseDashPattern(el, running.saved.strokeDasharray)
                : null;
          } catch {
            // Keep prior length if geometry unavailable
          }
        }
        for (const s of running.sprites) {
          if (s.targetEl.isConnected) {
            s.opacityAttr = s.targetEl.getAttribute("opacity");
          }
        }
        running.mode = motion.particles.mode;
        running.intensity = motion.intensity;
        running.particleColor = motion.particles.color;
        activeEntrances.set(el, running);
        activeSpriteCount += running.sprites.length;
      }

      const pendingNew: Array<{ gfx: SVGGraphicsElement; role: ElementRole }> = [];
      const movedAncestors = new Set<Element>();
      for (const [el, entry] of liveKeys) {
        if (entry.role === "structural" || entry.role === "ignore") continue;
        const gfx = el as SVGGraphicsElement;
        const existed = oldKeys.has(gfx);
        if (existed) {
          const old = previous.get(gfx);
          if (old) {
            let anc: Element | null = gfx.parentElement;
            let hasMovedParent = false;
            while (anc && anc !== liveRoot) {
              if (movedAncestors.has(anc)) {
                hasMovedParent = true;
                break;
              }
              anc = anc.parentElement;
            }
            if (!hasMovedParent && moves.length < MAX_ANIMATED_MOVES) {
              const tween = createMove(gfx, old, entry.role, liveRoot);
              if (tween) {
                moves.push(tween);
                movedAncestors.add(gfx);
              }
            }
          }
        } else if (!previousEntrances.has(gfx)) {
          pendingNew.push({ gfx, role: entry.role });
        }
      }

      const now = performance.now();
      updated = now;
      const moveLead = moves.length > 0 && layoutMs > 0 ? layoutMs * 0.65 : 0;
      const budget = { remainingUpdate: MAX_SPRITES_PER_UPDATE, activeCount: activeSpriteCount };
      const newlyEntered = new Set<Element>();

      for (const { gfx, role } of pendingNew) {
        if (activeEntrances.size >= MAX_ENTRANCES) break;
        let anc: Element | null = gfx.parentElement;
        let skip = false;
        while (anc && anc !== liveRoot) {
          if (newlyEntered.has(anc)) {
            skip = true;
            break;
          }
          anc = anc.parentElement;
        }
        if (skip) continue;

        const isEdge = role === "edge";
        const length =
          isEdge && typeof (gfx as unknown as SVGGeometryElement).getTotalLength === "function"
            ? (() => {
                try {
                  return (gfx as unknown as SVGGeometryElement).getTotalLength();
                } catch {
                  return 0;
                }
              })()
            : 0;
        const saved = snapshotState(gfx);
        const dashPattern = length > 0 && drawMs > 0 ? parseDashPattern(gfx, saved.strokeDasharray) : null;
        const sprites =
          !isEdge && particleMs > 0 ? buildSprites(gfx, motion, budget) : [];

        if (revealMs > 0 || (length > 0 && drawMs > 0) || sprites.length > 0) {
          newlyEntered.add(gfx);
          activeEntrances.set(gfx, {
            el: gfx,
            role,
            start: now + moveLead + revealDelayMs,
            revealMs,
            drawMs: length > 0 ? drawMs : 0,
            particleMs: sprites.length > 0 ? particleMs : 0,
            baseOpacity,
            length,
            dashPattern,
            sprites,
            saved,
            mode: motion.particles.mode,
            intensity: motion.intensity,
            particleColor: motion.particles.color,
          });
        }
      }

      entrances = activeEntrances;
      draw(now);
    },

    dispose() {
      if (disposed) return;
      disposed = true;
      if (reduced) {
        if (typeof reduced.removeEventListener === "function") {
          reduced.removeEventListener("change", onReducedChange);
        } else if (typeof reduced.removeListener === "function") {
          reduced.removeListener(onReducedChange);
        }
      }
      clearAnimations(false);
      glyphCache.clear();
      currentKeys.clear();
      root?.remove();
      root = undefined;
    },
  };
}
