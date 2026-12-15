import { useLayoutEffect, useRef } from "react";
import type { ResolvedCardMotion } from "../src/react/index.js";
import { scatter } from "../src/react/StreamDots.js";
import { ease, glyph, transfer, type Shape } from "../src/react/particle-shapes.js";

type Scene = "live-calc" | "computed-trend";

/** The two built-in demos have authored operation cues. Only a closed card
 * supplies result digits. No expressions, intermediate results or parser state
 * are evaluated here. Edits to the example opt out in Playground. */
export function StreamFxLayer({ scene, motion }: { scene: Scene; motion: ResolvedCardMotion }) {
  const settings = useRef(motion);
  useLayoutEffect(() => { settings.current = motion; }, [motion]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    let ctx: CanvasRenderingContext2D | null | undefined;
    try { ctx = canvas?.getContext("2d"); } catch { return; }
    if (!host || !canvas || !ctx) return;
    const temperature = scene === "live-calc";
    const shapes = new Map<string, Shape>();
    const dispersed = new WeakMap<Shape, Shape>();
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
      try { paint(now); }
      catch { restore(); } // Pixel access can be denied even with a 2D context.
    };
    const paint = (now: number) => {
      raf = 0;
      const busy = host.getAttribute("aria-busy") === "true";
      const readings = Array.from(host.querySelectorAll<HTMLElement>(".hc-reading"));
      const rows = Array.from(host.querySelectorAll<HTMLElement>(".hc-stat-main"));
      const interactive = !playing && lastInput > 0;
      const { particles, intensity, speed: globalSpeed } = settings.current;
      if (interactive && !settings.current.interactions.enabled) return restore();
      const rate = globalSpeed * particles.speed * 780 / particles.duration;
      // The input stream is independent from motion. Never hold a real result
      // hostage to a slow demonstration, and let scrubbing bypass it immediately.
      const pace = Math.max(0.8, rate);
      if (document.hidden || (!busy && !start && !interactive)) return restore();
      if (!busy && !closed) closed = now;
      const endTime = (interactive ? now - lastInput : now - closed) * pace;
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
      if (particles.color !== "auto") ctx.fillStyle = particles.color;
      const inputs = readings.map(el => el.firstChild?.textContent?.trim() ?? "");
      const style = getComputedStyle(temperature ? readings[0] : rows[0].querySelector(".hc-stat-value")!);
      const size = parseFloat(style.fontSize);
      const stamp = (text: string, scale = 1, limit = 180) => {
        // Leave a full column of air around decimal points in the operation cues.
        const spacing = scale === 1 ? style.letterSpacing : `${size * 0.038}px`;
        const key = `${text}/${scale}/${size}/${limit}/${particles.size}/${particles.density}/${intensity}`;
        let shape = shapes.get(key);
        if (!shape) {
          shape = glyph(text, size * scale, style.fontFamily, spacing, limit, "600", particles.density);
          shape.radius *= particles.size;
          if (shapes.size >= 32) shapes.clear();
          shapes.set(key, shape);
        }
        return shape;
      };
      const morph = (from: Shape, to: Shape, progress: number, dx: number, alpha: number) => {
        if (particles.mode === "scatter") {
          let cloud = dispersed.get(to);
          if (!cloud) {
            cloud = scatter(to, intensity);
            dispersed.set(to, cloud);
          }
          if (progress < 0.5) transfer(ctx, from, cloud, progress * 2, dx * intensity, alpha);
          else transfer(ctx, cloud, to, progress * 2 - 1, 0, alpha);
        } else transfer(ctx, from, to, progress, dx * intensity, alpha);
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
            morph(symbol, symbol, q * 1.5, travel, 0.82 * ease(q * 5) * (1 - ease((q - 0.55) / 0.45)));
          }
        } else {
          const limit = Math.floor((temperature ? reading.width : box.width) * 0.92);
          const labels = temperature ? ["×1.8", "+32"]
            : [`${inputs[0]}×${i ? "0.03" : "0.12"}`, `+${inputs[1]}${i ? "" : "×0.01"}`];
          const first = stamp(labels[0], temperature ? 0.86 : 0.96, limit);
          const second = stamp(labels[1], temperature ? 0.86 : 0.96, limit);
          const eq = stamp("=", 0.88);
          const t = elapsed - i * 160;
          const speed = temperature ? 1 : 0.65;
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
            morph(eq, answer, endTime / 480, 0, alpha);
          } else if (phase < 1050) {
            morph(eq, first, phase * pace / 690, dx, alpha);
          } else if (phase < 2060) {
            morph(first, second, (phase - 1050) * pace / 490, 0, alpha);
          } else {
            morph(second, eq, (phase - 2060) * pace / 490, 0, alpha);
          }
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(tick);
    };
    const input = (event: Event) => {
      if (!(event.target instanceof HTMLInputElement) || event.target.type !== "range") return;
      if (!settings.current.interactions.enabled || !settings.current.interactions.duration) return restore();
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
