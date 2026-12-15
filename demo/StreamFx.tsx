import { useLayoutEffect, useRef } from "react";

type Scene = "live-calc" | "computed-trend";
type Point = { x: number; y: number };
type Shape = { dots: Point[]; radius: number; width: number };

function ease(n: number) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}

// Sample a glyph on a regular lattice. Traversing the columns in order gives
// each dot a short, predictable route into the next glyph.
function glyph(text: string, size: number, family: string, spacing: string, limit: number): Shape {
  const mask = document.createElement("canvas");
  const pen = mask.getContext("2d", { willReadFrequently: true });
  if (!pen) return { dots: [], radius: 0, width: 0 };
  const font = `600 ${size}px ${family}`;
  pen.font = font;
  pen.letterSpacing = spacing;
  const width = Math.min(limit, Math.ceil(pen.measureText(text).width));
  const height = Math.ceil(size * 1.4);
  mask.width = (width + 4) * 2;
  mask.height = height * 2;
  pen.scale(2, 2);
  pen.font = font;
  pen.letterSpacing = spacing;
  pen.textAlign = "center";
  const center = width / 2 + 2;
  const metrics = pen.measureText("0");
  pen.fillText(text, center, height / 2 + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2, width);
  const data = pen.getImageData(0, 0, mask.width, mask.height).data;
  const step = Math.max(1.32, size / 15);
  const dots: Point[] = [];
  for (let x = step / 2; x < width + 4; x += step) {
    for (let y = Math.max(0, height / 2 - 7 * step); y < height && y < height / 2 + 8 * step; y += step) {
      if (data[(Math.floor(y * 2) * mask.width + Math.floor(x * 2)) * 4 + 3] >= 80) {
        dots.push({ x: x - center, y: y - height / 2 });
      }
    }
  }
  return { dots, width, radius: step * (size < 30 ? 0.41 : 0.378) };
}

// The leading dots arrive first, then the trailing dots catch up. Extra points
// merge onto their neighbours when a short expression needs fewer dots.
function transfer(ctx: CanvasRenderingContext2D, from: Shape, to: Shape, progress: number, dx: number, alpha: number) {
  const a = from.dots, b = to.dots;
  if (!a.length || !b.length || alpha <= 0) return;
  const n = Math.max(a.length, b.length);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const u = i / n;
    const p = a[Math.floor(u * a.length)], q = b[Math.floor(u * b.length)];
    const t = ease((progress - (1 - u) * 0.28 - (i % 5) * 0.045) / 0.54);
    const bend = Math.sin(Math.PI * t);
    const x = (p.x + dx) * (1 - t) + q.x * t;
    const y = p.y * (1 - t) + q.y * t + bend * ((i % 7) - 3) * to.radius * 2.4;
    const r = (from.radius * (1 - t) + to.radius * t) * (1 - 0.25 * bend);
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, 2 * Math.PI);
  }
  ctx.fill();
}

/** The two built-in demos have authored operation cues. Only a closed card
 * supplies result digits. No expressions, intermediate results or parser state
 * are evaluated here. Edits to the example opt out in Playground. */
export function StreamFxLayer({ scene }: { scene: Scene }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!host || !canvas || !ctx) return;
    const temperature = scene === "live-calc";
    const shapes = new Map<string, Shape>();
    let raf = 0;
    let start = 0;
    let closed = 0;
    let lastInput = 0;
    let playing = host.getAttribute("aria-busy") === "true";
    const restore = () => {
      delete host.dataset.computing;
      host.style.removeProperty("--solution-alpha");
      canvas.hidden = true;
      playing = false;
    };
    const tick = (now: number) => {
      raf = 0;
      const busy = host.getAttribute("aria-busy") === "true";
      const readings = Array.from(host.querySelectorAll<HTMLElement>(".hc-reading"));
      const rows = Array.from(host.querySelectorAll<HTMLElement>(".hc-stat-main"));
      const interactive = !playing && lastInput > 0;
      if (document.hidden || (!busy && !start && !interactive)) return restore();
      if (!busy && !closed) closed = now;
      const endTime = interactive ? now - lastInput : now - closed;
      if (!busy && endTime > (interactive ? 420 : 890)) return restore();
      if (!readings.length || (!temperature && !rows.length)) {
        if (busy) raf = requestAnimationFrame(tick);
        else restore();
        return;
      }
      if (!start) start = now;
      const elapsed = now - start;
      const parent = host.getBoundingClientRect();
      const reading = readings[0].getBoundingClientRect();
      const rowBox = rows[0]?.getBoundingClientRect();
      const anchor = temperature ? reading : rowBox;
      const h = Math.ceil(anchor.height + 10);
      const w = Math.round(parent.width);
      const dpr = Math.min(2, devicePixelRatio || 1);
      if (!w || !h) return restore();
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
      }
      const mid = anchor.y + anchor.height / 2 - parent.y;
      canvas.style.transform = `translateY(${mid - h / 2}px)`;
      canvas.hidden = false;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w + 1, h + 1);
      ctx.fillStyle = document.documentElement.classList.contains("dark") ? "#fff" : "#000";
      const inputs = readings.map(el => el.firstChild?.textContent?.trim() ?? "");
      const style = getComputedStyle(temperature ? readings[0] : rows[0].querySelector(".hc-stat-value")!);
      const size = parseFloat(style.fontSize);
      const stamp = (text: string, scale = 1, limit = 180) => {
        // Leave a full column of air around decimal points in the operation cues.
        const spacing = scale === 1 ? style.letterSpacing : `${size * 0.038}px`;
        const key = `${text}/${scale}/${size}/${limit}`;
        let shape = shapes.get(key);
        if (!shape) {
          shape = glyph(text, size * scale, style.fontFamily, spacing, limit);
          if (shapes.size >= 32) shapes.clear();
          shapes.set(key, shape);
        }
        return shape;
      };
      const fade = busy ? 0 : ease((endTime - 525) / 315);
      if (!interactive) {
        if (!host.hasAttribute("data-computing")) host.dataset.computing = "";
        if (!busy) host.style.setProperty("--solution-alpha", String(fade));
      }
      for (let i = 0; i < (temperature ? 1 : rows.length); i++) {
        const box = rows[i]?.getBoundingClientRect();
        const value = busy ? null : rows[i]?.querySelector<HTMLElement>(".hc-stat-value");
        const final = value?.getBoundingClientRect();
        const rightColumn = parent.width - (reading.left - parent.left + reading.width / 2);
        const center = temperature ? rightColumn : box.x - parent.x + box.width / 2;
        const top = temperature ? h / 2 : h / 2 + box.top + box.height / 2 - parent.top - mid;
        const origin = (readings[0].querySelector("small")?.getBoundingClientRect().right ?? reading.right) - parent.left;
        const target = final ? final.x - parent.x + final.width / 2 : center;
        const radius = Math.min(size * 0.54, (center - origin) * 0.32);
        ctx.save();
        if (interactive) {
          // Keep the result immediately readable during scrubbing. The impulse
          // moves only through the gap and coalesces just beside the new value.
          if (final) {
            const symbol = stamp("=", 0.66);
            const end = temperature ? final.x - parent.x - symbol.width / 2 - 6 : final.right - parent.x + 5 + symbol.width / 2;
            const travel = temperature ? Math.min(0, origin + 5 - end) : Math.max(0, box.right - parent.x - end - 7);
            const q = endTime / 420;
            ctx.translate(end, top);
            transfer(ctx, symbol, symbol, q * 1.5, travel, 0.82 * ease(q * 5) * (1 - ease((q - 0.55) / 0.45)));
          }
        } else {
          const limit = Math.floor((temperature ? reading.width : box.width) * 0.92);
          const labels = temperature ? ["×1.8", "+32"]
            : [`${inputs[0]}×${i ? "0.03" : "0.12"}`, `+${inputs[1]}${i ? "" : "×0.01"}`];
          const first = stamp(labels[0], temperature ? 0.86 : 0.96, limit);
          const second = stamp(labels[1], temperature ? 0.86 : 0.96, limit);
          const eq = stamp("=", 0.88);
          const t = elapsed - i * 160;
          const speed = temperature ? 1 : 1.52;
          const phase = t / speed;
          const result = value?.textContent;
          const ready = !!result && /^[¥\d.,-]+$/.test(result);
          if (!busy && !ready) {
            ctx.restore();
            return restore();
          }
          const solve = ready ? ease(endTime / 470) : 0;
          const dx = temperature ? origin + radius - center : -(box.width - eq.width) / 2;
          ctx.translate(center + (target - center) * solve, top);
          const alpha = ease(t / 230) * 0.95 * (1 - fade);
          if (ready) {
            const answer = stamp(result, 1, final!.width);
            transfer(ctx, eq, answer, endTime / 480, 0, alpha);
          } else if (phase < 1050) {
            transfer(ctx, eq, first, phase / 690, dx, alpha);
          } else if (phase < 2060) {
            transfer(ctx, first, second, (phase - 1050) / 490, 0, alpha);
          } else {
            transfer(ctx, second, eq, (phase - 2060) / 490, 0, alpha);
          }
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    const input = (event: Event) => {
      if (!(event.target instanceof HTMLInputElement) || event.target.type !== "range") return;
      const now = performance.now();
      if (lastInput && now - lastInput < 325) return;
      restore();
      lastInput = now;
      if (!raf) raf = requestAnimationFrame(tick);
    };
    host.addEventListener("input", input, true);
    if (playing) raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      host.removeEventListener("input", input, true);
      restore();
    };
  }, [scene]);

  return <canvas ref={canvasRef} className="d-fx-canvas" hidden aria-hidden="true" />;
}
