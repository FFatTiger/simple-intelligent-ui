import { useEffect, useRef } from "react";

const above = 12;
const strip = 36;
const tau = Math.PI * 2;

function smooth(n: number) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}

// Keep a stable set of points. Their positions flow with the surface, so even at
// low frame rates there is no random per-frame grain or flashing.
function makeGrains() {
  let seed = 2147;
  const rand = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
  return Array.from({ length: 1600 }, (_, i) => ({
    x: (i * 0.61803398875) % 1,
    layer: i % 2,
    depth: rand() - 0.5,
    phase: rand() * tau,
    scatter: (rand() + rand() + rand() - 1.5) * (rand() ** 4 * 11 + 1.45),
    size: 0.32 + rand() ** 2 * 0.48,
  }));
}

/** One narrow strip on the growing edge, never a card-sized overlay. */
export function StreamFxLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    if (!canvas || !host || host.getAttribute("aria-busy") !== "true") return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const points = makeGrains();
    let frame = 0;
    let index = -1;
    let start = 0;
    let closing = 0;
    let height = 0;
    let drift = 0;
    let last = performance.now();

    const draw = (now: number) => {
      const dt = Math.max(0.001, Math.min(0.08, (now - last) / 1000));
      last = now;
      const cards = host.querySelectorAll<HTMLElement>(".hc");
      const active = Array.from(cards).findIndex(card => card.dataset.streaming === "true");
      // The final card can remount on close. Track its slot through the last resize.
      if (active >= 0 && (active !== index || closing)) {
        index = active;
        start = now;
        closing = height = drift = 0;
      } else if (active < 0 && index >= 0 && !closing) {
        closing = now;
      }
      const card = cards[index];
      if (!card || (closing && now - closing >= 860)) {
        canvas.hidden = true;
        index = -1;
        if (host.getAttribute("aria-busy") === "true") frame = requestAnimationFrame(draw);
        return;
      }

      const box = card.getBoundingClientRect();
      const parent = host.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = box.width;
      const width = Math.round(w * dpr);
      if (canvas.width !== width || canvas.height !== Math.round(strip * dpr)) {
        canvas.width = width;
        canvas.height = Math.round(strip * dpr);
        canvas.style.width = `${w}px`;
        canvas.style.height = `${strip}px`;
      }
      canvas.hidden = false;
      canvas.style.transform = `translate(${box.left - parent.left}px, ${box.bottom - parent.top - above}px)`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w + 1, strip + 1);
      const dark = document.documentElement.classList.contains("dark");
      ctx.fillStyle = dark ? "#fff" : "#000";

      // Height changes loosen the folds gently. On completion the grains settle
      // back into the edge while the card finishes expanding.
      const speed = height ? Math.min(1, Math.abs(box.height - height) / dt / 280) : 0;
      height = box.height;
      drift += (speed - drift) * (1 - Math.exp(-dt * 6));
      const time = (now - start) / 1000;
      const settle = closing ? smooth((now - closing) / 860) : 0;
      const opacity = smooth(time / 0.45) * (1 - settle) * (dark ? 0.90 : 0.75);
      const spread = (w < 440 ? 0.78 : 1) * (1 + drift * 0.36) * (1 - settle * 0.88);
      const count = Math.min(points.length, Math.round(w * 2.5));
      for (let i = 0; i < count; i++) {
        const p = points[i];
        const u = (p.x + time * (0.043 - 0.069 * p.layer + 0.018 * p.depth)) % 1;
        const x = u < 0 ? u + 1 : u;
        const taper = smooth(Math.min(x, 1 - x) * 6);
        // Two currents cross at the lip. Vary the thickness along each fold
        // so the points occasionally resolve into a hairline, then part again.
        const phase = x * tau * 1.65 - time * 1.33 + p.layer * 2.8;
        const wave = Math.sin(phase + 0.85 * p.depth);
        const fold = Math.sin(2.7 * tau * x + time * 0.73 + p.layer * 1.4);
        const thickness = 0.95 + 0.6 * Math.sin(phase + 0.72 * time);
        const depth = 1.1 + wave * 4.25 + fold * 2 + thickness * (p.scatter + 2.5 * p.depth);
        const y = depth * spread * taper;
        const feather = smooth((y + 10) / 6) * smooth((18 - y) / 12);
        ctx.globalAlpha = opacity * taper * feather * (0.52 + 0.22 * Math.sin(p.phase + time * 1.65));
        ctx.beginPath();
        ctx.arc(x * w, above + y, p.size, 0, tau);
        ctx.fill();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, []);

  return <canvas ref={canvasRef} className="d-fx-canvas" hidden aria-hidden="true" />;
}
