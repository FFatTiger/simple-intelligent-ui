import { useRef } from "react";
import { playbackTime, type ResolvedCardMotion } from "./motion.js";
import { prefersReducedMotion, useBeforePaint, useMotion } from "./theme.js";
import { ease, glyph, transfer, type Shape } from "./particle-shapes.js";

// Only collect labels and values the renderer has already committed. In
// particular, never draw input values, URLs, formula sources or hidden panels.
const textTargets = [
  ".hc-head .qt", ".qs", ".hc-stat-value", ".hc-item-title", ".hc-item-value",
  ".hc-label > span:first-child", ".hc-checker > span:first-child", ".hc-step-label",
  ".hc-progress-label", ".hc-share-title", ".hc-share-name",
  ".hc-bars-title", ".hc-bars-name", ".hc-bars-value", ".hc-trend-title", ".hc-tl-title",
  ".hc-callout-title", ".hc-callout-text", ".hc-tablist [role=tab]", ".hc-stepper [role=tab]",
  ".hc-md p", ".hc-md li", ".hc-md :is(h1,h2,h3,h4)", ".hc-table :is(td,th):first-child",
  ".hc-elements > :is(p,strong)", ".hc-slide-content > .hc-between > strong", ".hc-face > span:first-child",
  ".hc-elements > .hc-md", ".hc-label", ".hc-elements > section > strong", ".hc-study > .hc-between strong",
  ".hc-stepper .hc-tablist button > span", ".hc-md > :is(b,strong,span)", ".hc-table td:first-child > span",
].join(",");
const graphicTargets = ".hc-share-donut, .hc-bars-fill, .hc-progress-track, .hc-meter, .hc-cover, .hc-preview";
const targets = `${textTargets},${graphicTargets}`;
const maxConcurrent = 4;


type Sprite = {
  element: HTMLElement;
  bounds: Range | HTMLElement;
  canvas: HTMLCanvasElement;
  pen: CanvasRenderingContext2D;
  source: Shape;
  shape: Shape;
  start: number;
  duration: number;
  motion: ResolvedCardMotion;
  hide?: Animation;
  width: number;
  height: number;
  label?: string;
};

// A compact matrix folds out into the actual mask. Point count is bounded
// independently of the card height and the length of the assistant message.
function matrix(size: number): Shape {
  const step = Math.min(3.2, Math.max(1.8, size / 7));
  const dots = Array.from({ length: 35 }, (_, i) => ({
    x: (Math.floor(i / 5) - 3) * step, y: (i % 5 - 2) * step,
  }));
  return { dots, radius: step * 0.33, width: 7 * step };
}

// Use only the bounds of a chart or media tile. No curve sampling, pixel
// extraction from images, or additional resource loads are needed.
function graphic(element: HTMLElement, width: number, height: number, density: number): Shape {
  const dots = [];
  if (element.matches(".hc-share-donut")) {
    const segments = Math.ceil(90 * density);
    for (let i = 0; i < segments; i++) {
      const angle = i * 2 * Math.PI / segments;
      for (let j = -1; j < 2; j++) {
        const r = Math.min(width, height) * 0.409 + j * 3;
        dots.push({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });
      }
    }
  } else {
    const columns = Math.ceil(Math.min(95, width / 3.4) * density);
    const rows = Math.min(9, Math.max(1, Math.floor(height / 3)));
    for (let x = 0; x < columns; x++) for (let y = 0; y < rows; y++) {
      dots.push({ x: ((x + 0.5) / columns - 0.5) * width, y: (y - (rows - 1) / 2) * 3 });
    }
  }
  return { dots, radius: 1.06, width };
}

// The scatter path is deterministic, so retiming a preview never changes its seed.
export function scatter(shape: Shape, intensity: number): Shape {
  return {
    ...shape,
    dots: shape.dots.map(({ x, y }, i) => {
      const angle = i * 2.39996, radius = (3 + i % 8) * intensity;
      return { x: x + Math.cos(angle) * radius, y: y + Math.sin(angle) * radius };
    }),
  };
}

function sprite(element: HTMLElement, start: number, duration: number, motion: ResolvedCardMotion): Sprite | undefined {
  const { particles, intensity } = motion;
  const style = getComputedStyle(element);
  if (style.visibility !== "visible" || style.filter !== "none" || !element.getClientRects().length) return;
  const size = Math.min(54, Math.max(10, parseFloat(style.fontSize)));
  let bounds: Range | HTMLElement = element;
  let label: string | undefined;
  const image = element.matches(".hc-cover, .hc-preview");
  const graphicOnly = element.matches(graphicTargets);
  if (!graphicOnly) {
    // A single-line leaf has a measurable baseline. Never hide sibling runs,
    // rich Markdown, clipped labels, or captions containing inline controls.
    const text = element.firstChild;
    if (text?.nodeType !== Node.TEXT_NODE || element.childNodes.length !== 1) return;
    const raw = text.textContent ?? "";
    label = raw.trim();
    if (!label || label.length > 100 || /[{}<>]|https?:|www\.|[\r\n]/i.test(label)) return;
    bounds = document.createRange();
    bounds.setStart(text, raw.indexOf(label));
    bounds.setEnd(text, raw.indexOf(label) + label.length);
    if (bounds.getClientRects().length !== 1) return;
  }
  const box = bounds.getBoundingClientRect();
  if (box.width < 4 || box.height < 2 || box.width > 800 || box.height > 520) return;
  if (label && (box.width > 420 || box.width > element.getBoundingClientRect().width + 2)) return;
  const w = image ? Math.min(box.width * 0.65, 88) : box.width;
  const h = image ? Math.min(box.height * 0.6, 40) : box.height;
  const width = Math.ceil(w + 60), height = Math.ceil(h + 56);
  const canvas = document.createElement("canvas");
  const pen = canvas.getContext("2d");
  if (!pen) return;
  const shape = label ? glyph(label, size, style.fontFamily, style.letterSpacing, w, style.fontWeight, particles.density)
    : graphic(element, w, h, particles.density);
  shape.radius *= particles.size;
  if (!shape.dots.length) return;
  canvas.className = "hc-stream-dots";
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.ceil(width * dpr);
  canvas.height = Math.ceil(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  pen.scale(dpr, dpr);
  pen.translate(width / 2, height / 2);
  const source = matrix(size);
  source.radius *= particles.size;
  return { element, bounds, canvas, pen, start, shape,
    motion, duration, source: particles.mode === "scatter" ? scatter(shape, intensity) : source, width, height, label };
}

function attach(layer: HTMLDivElement, card: HTMLElement) {
  const live: Sprite[] = [];
  const seen = new WeakSet<HTMLElement>();
  let frame = 0;
  let count = 0;
  let current: ResolvedCardMotion | undefined;
  let initial = true;
  function release(s: Sprite) {
    s.hide?.cancel();
    s.canvas.remove();
  }
  function paint(now: number) {
    frame = 0;
    const box = layer.getBoundingClientRect();
    const rgb = getComputedStyle(card).color.match(/[\d.]+/g)?.map(Number);
    const ink = rgb && rgb[0] * 0.21 + rgb[1] * 0.72 + rgb[2] * 0.07 > 135 ? "#fff" : "#000";
    for (let i = live.length - 1; i >= 0; i--) {
      const s = live[i];
      const { particles, intensity } = s.motion;
      const t = (now - s.start) / s.duration;
      const rect = s.bounds.getBoundingClientRect();
      if (t >= 1 || !box.width || !rect.width || !s.element.isConnected || document.hidden ||
          (s.label && s.element.textContent?.trim() !== s.label)) {
        release(s);
        live.splice(i, 1);
        continue;
      }
      if (t < 0) continue;
      const x = rect.left - box.left + rect.width / 2;
      const y = rect.top - box.top + rect.height / 2;
      const pen = s.pen;
      s.canvas.style.transform = `translate(${x - s.width / 2}px,${y - s.height / 2}px)`;
      pen.clearRect(-s.width / 2, -s.height / 2, s.width, s.height);
      pen.fillStyle = ink;
      // Canvas ignores invalid colors, preserving the theme ink fallback.
      if (particles.color !== "auto") pen.fillStyle = particles.color;
      const alpha = ease(t / 0.14) * (1 - ease((t - 0.61) / 0.36));
      if (particles.mode === "scatter") {
        transfer(pen, s.shape, s.source, (t - 0.04) / 0.85, 0, alpha);
      } else {
        transfer(pen, s.source, s.shape, (t - 0.06) / 0.56, -s.shape.width * Math.min(0.45, 0.37 * intensity), alpha);
      }
    }
    if (live.length) frame = requestAnimationFrame(paint);
  }
  function enabled(element: HTMLElement, { parts, particles }: ResolvedCardMotion) {
    const slot = element.closest<HTMLElement>('[data-siu-part="stat"], [data-siu-part="item"], [data-siu-part="chart"]')?.dataset.siuPart;
    return slot === "stat" || slot === "item" || slot === "chart" ? parts[slot].particles : particles.enabled;
  }
  function collect(node: Element) {
    const motion = current;
    if (!motion || document.hidden || node === layer || layer.contains(node) || count >= 100) return;
    const rate = motion.speed * motion.particles.speed;
    const duration = playbackTime(motion.particles.duration, rate);
    const add = (element: HTMLElement) => {
      if (seen.has(element) || live.length >= maxConcurrent || count >= 100) return;
      seen.add(element);
      if (element.closest(".hc") !== card || !element.closest(".hc-elements, .hc-head, .qs")) return;
      if (element.closest('[hidden], [inert], [aria-hidden="true"]:not(.hc-progress-track), [contenteditable], a, code, pre, textarea, select, .hc-input-wrap, .hc-slide:not(:first-child)')) return;
      if (!element.matches(graphicTargets) && element.querySelector(textTargets)) return;
      if (!enabled(element, motion)) return;
      const delay = Math.min(duration * 0.15, playbackTime(Math.min(100, live.length * 38), rate));
      let s: Sprite | undefined;
      try { s = sprite(element, performance.now() + delay, duration, motion); } catch { return; }
      if (!s) return;
      // The DOM remains the source of truth. A self-expiring animation lets
      // the original ink take over even if the browser suspends the canvas.
      const ink = element.matches(".hc-share-donut") ? element.querySelector("svg") : element;
      if (ink && typeof ink.animate === "function" && !element.matches(".hc-cover, .hc-preview")) {
        s.hide = ink.animate([
          { filter: "opacity(0)", offset: 0 }, { filter: "opacity(0.04)", offset: 0.52 },
          { filter: "opacity(1)", offset: 0.96 }, { filter: "opacity(1)" },
        ], { duration, delay, fill: "backwards" });
      }
      layer.append(s.canvas);
      live.push(s);
      count++;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    if (node instanceof HTMLElement && node.matches(targets)) add(node);
    for (const item of node.querySelectorAll<HTMLElement>(targets)) {
      if (live.length >= maxConcurrent) break;
      add(item);
    }
  }
  const observer = new MutationObserver(changes => {
    for (const change of changes) {
      for (const added of change.addedNodes) {
        const target = added instanceof Element ? added : added.parentElement;
        if (target && card.contains(target)) collect(target);
      }
    }
  });
  function stop() {
    observer.disconnect();
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    live.forEach(release);
    live.length = 0;
    current = undefined;
    delete layer.dataset.particles;
  }
  function update(motion: ResolvedCardMotion) {
    const { particles, parts } = motion;
    const first = initial;
    initial = false;
    if (!particles.duration || !(particles.enabled || parts.stat.particles || parts.item.particles || parts.chart.particles)
        || prefersReducedMotion() || !layer.getClientRects().length) return stop();
    // Changing settings never re-collects existing text. New mutations use the
    // latest settings while active dots finish with their original timing.
    if (!current) {
      layer.dataset.particles = "";
      observer.observe(card, { subtree: true, childList: true });
    }
    current = motion;
    for (let i = live.length - 1; i >= 0; i--) {
      if (!enabled(live[i].element, motion)) release(live.splice(i, 1)[0]);
    }
    if (first) collect(card);
  }
  return { update, stop };
}

export function StreamDots() {
  const ref = useRef<HTMLDivElement>(null);
  const stream = useRef<ReturnType<typeof attach> | null>(null);
  const motion = useMotion();
  const { speed, intensity, particles: p, parts } = motion;
  useBeforePaint(() => {
    const layer = ref.current;
    const card = layer?.parentElement;
    if (!layer || !card || typeof MutationObserver === "undefined" || typeof requestAnimationFrame === "undefined") return;
    const session = stream.current = attach(layer, card);
    return () => { session.stop(); stream.current = null; };
  }, []);
  useBeforePaint(() => {
    stream.current?.update(motion);
    // Streaming parents often allocate fresh option objects for every token.
  }, [speed, intensity, p.enabled, p.color, p.mode, p.speed, p.density, p.size, p.duration,
    parts.stat.particles, parts.item.particles, parts.chart.particles]);
  return <div ref={ref} className="hc-stream-sheen" aria-hidden="true" />;
}
