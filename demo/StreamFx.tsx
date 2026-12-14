import { useEffect, useRef, type RefObject } from "react";

export const FX_LIST = ["cyber-orbit", "quantum-embers", "cyber-scan", "holo-grid", "prism"] as const;
export type StreamFx = (typeof FX_LIST)[number];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: [number, number, number];
  kind: "dot" | "spark" | "cross";
  drag: number;
}

interface Palette {
  primary: [number, number, number];
  secondary: [number, number, number];
  accent: [number, number, number];
  hot: [number, number, number];
  isDark: boolean;
}

const DARK_PALETTE: Palette = {
  primary: [34, 229, 255],    // electric cyan
  secondary: [167, 139, 250], // cyber violet
  accent: [244, 114, 182],    // neon magenta-coral
  hot: [245, 252, 255],       // ice-white core
  isDark: true,
};

const LIGHT_PALETTE: Palette = {
  primary: [8, 145, 178],     // deep optical cyan
  secondary: [99, 102, 241],  // electric indigo
  accent: [219, 39, 119],     // cyber magenta
  hot: [14, 116, 144],        // crisp sapphire core
  isDark: false,
};

const PAD = 26;

function rgba([r, g, b]: [number, number, number], a: number) {
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function pickColor(pal: Palette, r: number): [number, number, number] {
  if (r < 0.56) return pal.primary;
  if (r < 0.84) return pal.secondary;
  return pal.accent;
}

/** Map normalized parameter t in [0, 1) to exact (x, y) and unit tangent/normal on a rounded rectangle. */
function roundedRectPoint(t: number, x0: number, y0: number, w: number, h: number, radius: number) {
  const r = Math.min(radius, w / 2, h / 2);
  const topLen = Math.max(0, w - 2 * r);
  const sideLen = Math.max(0, h - 2 * r);
  const arcLen = (Math.PI / 2) * r;
  const total = 2 * topLen + 2 * sideLen + 4 * arcLen;
  let d = (((t % 1) + 1) % 1) * total;

  // 1. Top edge (left -> right)
  if (d < topLen) return { x: x0 + r + d, y: y0, tx: 1, ty: 0, nx: 0, ny: -1 };
  d -= topLen;
  // 2. Top-right arc (-PI/2 -> 0)
  if (d < arcLen) {
    const a = -Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
    return { x: x0 + w - r + Math.cos(a) * r, y: y0 + r + Math.sin(a) * r, tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
  }
  d -= arcLen;
  // 3. Right edge (top -> bottom)
  if (d < sideLen) return { x: x0 + w, y: y0 + r + d, tx: 0, ty: 1, nx: 1, ny: 0 };
  d -= sideLen;
  // 4. Bottom-right arc (0 -> PI/2)
  if (d < arcLen) {
    const a = (d / arcLen) * (Math.PI / 2);
    return { x: x0 + w - r + Math.cos(a) * r, y: y0 + h - r + Math.sin(a) * r, tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
  }
  d -= arcLen;
  // 5. Bottom edge (right -> left)
  if (d < topLen) return { x: x0 + w - r - d, y: y0 + h, tx: -1, ty: 0, nx: 0, ny: 1 };
  d -= topLen;
  // 6. Bottom-left arc (PI/2 -> PI)
  if (d < arcLen) {
    const a = Math.PI / 2 + (d / arcLen) * (Math.PI / 2);
    return { x: x0 + r + Math.cos(a) * r, y: y0 + h - r + Math.sin(a) * r, tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
  }
  d -= arcLen;
  // 7. Left edge (bottom -> top)
  if (d < sideLen) return { x: x0, y: y0 + h - r - d, tx: 0, ty: -1, nx: -1, ny: 0 };
  d -= sideLen;
  // 8. Top-left arc (PI -> 3PI/2)
  const a = Math.PI + Math.min(1, d / (arcLen || 1)) * (Math.PI / 2);
  return { x: x0 + r + Math.cos(a) * r, y: y0 + r + Math.sin(a) * r, tx: -Math.sin(a), ty: Math.cos(a), nx: Math.cos(a), ny: Math.sin(a) };
}

function roundedRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function drawCornerBrackets(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  pal: Palette,
  intensity: number,
) {
  const len = Math.min(14, w * 0.08, h * 0.14);
  const inset = -2.5;
  const x0 = x + inset, y0 = y + inset, x1 = x + w - inset, y1 = y + h - inset;
  const rr = Math.min(r + 2.5, 16);
  ctx.save();
  ctx.lineWidth = 1.25;
  ctx.lineCap = "round";
  ctx.strokeStyle = rgba(pal.primary, (pal.isDark ? 0.55 : 0.48) * intensity);

  // Top-left
  ctx.beginPath();
  ctx.moveTo(x0, y0 + rr + len);
  ctx.lineTo(x0, y0 + rr);
  ctx.quadraticCurveTo(x0, y0, x0 + rr, y0);
  ctx.lineTo(x0 + rr + len, y0);
  ctx.stroke();

  // Top-right
  ctx.strokeStyle = rgba(pal.secondary, (pal.isDark ? 0.5 : 0.44) * intensity);
  ctx.beginPath();
  ctx.moveTo(x1 - rr - len, y0);
  ctx.lineTo(x1 - rr, y0);
  ctx.quadraticCurveTo(x1, y0, x1, y0 + rr);
  ctx.lineTo(x1, y0 + rr + len);
  ctx.stroke();

  // Bottom-right
  ctx.strokeStyle = rgba(pal.primary, (pal.isDark ? 0.55 : 0.48) * intensity);
  ctx.beginPath();
  ctx.moveTo(x1, y1 - rr - len);
  ctx.lineTo(x1, y1 - rr);
  ctx.quadraticCurveTo(x1, y1, x1 - rr, y1);
  ctx.lineTo(x1 - rr - len, y1);
  ctx.stroke();

  // Bottom-left
  ctx.strokeStyle = rgba(pal.accent, (pal.isDark ? 0.44 : 0.38) * intensity);
  ctx.beginPath();
  ctx.moveTo(x0 + rr + len, y1);
  ctx.lineTo(x0 + rr, y1);
  ctx.quadraticCurveTo(x0, y1, x0, y1 - rr);
  ctx.lineTo(x0, y1 - rr - len);
  ctx.stroke();
  ctx.restore();
}

function drawParticle(ctx: CanvasRenderingContext2D, p: Particle, pal: Palette, master: number) {
  const ratio = p.life / p.maxLife;
  const fade = Math.sin(Math.min(1, ratio * 5) * (Math.PI / 2)) * Math.pow(1 - ratio, 1.35);
  const alpha = fade * master;
  if (alpha < 0.01) return;

  // Soft outer aura
  const haloR = p.size * (pal.isDark ? 3.8 : 2.9);
  const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, haloR);
  grad.addColorStop(0, rgba(p.color, alpha * (pal.isDark ? 0.52 : 0.34)));
  grad.addColorStop(0.5, rgba(p.color, alpha * (pal.isDark ? 0.16 : 0.11)));
  grad.addColorStop(1, rgba(p.color, 0));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(p.x, p.y, haloR, 0, Math.PI * 2);
  ctx.fill();

  if (p.kind === "spark") {
    const speed = Math.hypot(p.vx, p.vy);
    const len = Math.min(12, Math.max(3.5, speed * 0.095));
    const ux = speed > 0.1 ? p.vx / speed : 1;
    const uy = speed > 0.1 ? p.vy / speed : 0;
    ctx.strokeStyle = rgba(pal.isDark ? pal.hot : p.color, alpha * (pal.isDark ? 0.92 : 0.85));
    ctx.lineWidth = Math.max(0.9, p.size * 0.72);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x - ux * len, p.y - uy * len);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    return;
  }

  if (p.kind === "cross") {
    const arm = p.size * 2.4;
    ctx.strokeStyle = rgba(pal.isDark ? pal.hot : p.color, alpha * (pal.isDark ? 0.9 : 0.82));
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(p.x - arm, p.y);
    ctx.lineTo(p.x + arm, p.y);
    ctx.moveTo(p.x, p.y - arm);
    ctx.lineTo(p.x, p.y + arm);
    ctx.stroke();
  }

  // Crisp core
  ctx.fillStyle = rgba(pal.isDark ? pal.hot : p.color, alpha * (pal.isDark ? 0.95 : 0.9));
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size * 0.65, 0, Math.PI * 2);
  ctx.fill();
}

export function StreamFxLayer({
  replyRef,
  streaming,
  fx,
  sceneKey,
  reducedMotion,
}: {
  replyRef: RefObject<HTMLDivElement | null>;
  streaming: boolean;
  fx: StreamFx;
  sceneKey: string;
  reducedMotion: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const bloomRef = useRef<HTMLDivElement>(null);
  const veilRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ streaming, fx });
  stateRef.current = { streaming, fx };
  const kickRef = useRef<() => void>(() => {});

  useEffect(() => {
    if (streaming) kickRef.current();
  }, [streaming]);

  useEffect(() => {
    if (reducedMotion) return;
    const host = replyRef.current;
    const canvas = canvasRef.current;
    const bloom = bloomRef.current;
    const veil = veilRef.current;
    if (!host || !canvas || !bloom || !veil) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let intensity = 0;
    let seenCardStream = false;
    let prevCardH = 0;
    let prevW = 0;
    let prevH = 0;
    let prevDpr = 0;
    let emitAccum = 0;
    const particles: Particle[] = [];

    const kick = () => {
      if (raf) return;
      lastTime = performance.now();
      raf = requestAnimationFrame(frame);
    };
    kickRef.current = kick;

    const setPrismVisible = (visible: boolean, active: boolean, top: number, left: number, w: number, h: number, radius: string) => {
      for (const el of [bloom, veil]) {
        el.style.display = visible ? "block" : "none";
        if (visible) {
          el.style.top = `${top}px`;
          el.style.left = `${left}px`;
          el.style.width = `${w}px`;
          el.style.height = `${h}px`;
          el.style.borderRadius = radius;
          el.style.setProperty("--d-vr", radius);
          el.dataset.active = String(active);
        }
      }
    };

    const spawn = (p: Omit<Particle, "life">) => {
      if (particles.length >= 160) particles.shift();
      particles.push({ ...p, life: 0 });
    };

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;

      const { streaming: isStreaming, fx: mode } = stateRef.current;
      const card = host.querySelector<HTMLElement>(".hc");
      if (!card) {
        setPrismVisible(false, false, 0, 0, 0, 0, "14px");
        canvas.style.opacity = "0";
        if (isStreaming) raf = requestAnimationFrame(frame);
        return;
      }

      const hr = host.getBoundingClientRect();
      const cr = card.getBoundingClientRect();
      const top = cr.top - hr.top;
      const left = cr.left - hr.left;
      const w = cr.width;
      const h = cr.height;
      const radiusStr = getComputedStyle(card).borderRadius || "14px";
      const radius = parseFloat(radiusStr) || 14;
      const cardActive = isStreaming && card.getAttribute("data-streaming") === "true";
      if (cardActive) seenCardStream = true;

      const targetIntensity = cardActive ? 1 : 0;
      const rate = targetIntensity > intensity ? 4.8 : 2.8;
      intensity += (targetIntensity - intensity) * Math.min(1, dt * rate);
      if (intensity < 0.008 && targetIntensity === 0) intensity = 0;

      // Mode 5: Prism CSS overlay (kept pixel-locked directly via DOM style, zero React re-renders)
      if (mode === "prism") {
        canvas.style.display = "none";
        const visible = seenCardStream && (cardActive || intensity > 0.01);
        setPrismVisible(visible, cardActive, top, left, w, h, radiusStr);
        if (isStreaming || visible) raf = requestAnimationFrame(frame);
        return;
      }

      // Modes 1..4: High-craft Cyber Particle Canvas2D
      setPrismVisible(false, false, top, left, w, h, radiusStr);

      const cw = Math.max(1, Math.ceil(w + PAD * 2));
      const ch = Math.max(1, Math.ceil(h + PAD * 2));
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.style.display = "block";
      canvas.style.opacity = "1";
      canvas.style.top = `${top - PAD}px`;
      canvas.style.left = `${left - PAD}px`;
      canvas.style.width = `${cw}px`;
      canvas.style.height = `${ch}px`;
      if (cw !== prevW || ch !== prevH || dpr !== prevDpr) {
        prevW = cw;
        prevH = ch;
        prevDpr = dpr;
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const pal = document.documentElement.classList.contains("dark") ? DARK_PALETTE : LIGHT_PALETTE;
      const growDelta = prevCardH > 0 ? Math.max(0, h - prevCardH) : 0;
      prevCardH = h;

      // Emit subtle outward sparks along the expanding bottom border (tracking growth speed so they stay outside card text)
      if (cardActive && growDelta > 0.25 && (mode === "cyber-orbit" || mode === "quantum-embers")) {
        const burst = Math.min(4, Math.ceil(growDelta * 0.35));
        const edgeVel = Math.min(180, growDelta / dt);
        for (let i = 0; i < burst; i++) {
          const px = PAD + radius + Math.random() * Math.max(10, w - radius * 2);
          const py = PAD + h + 2 + Math.random() * 3;
          spawn({
            x: px,
            y: py,
            vx: (Math.random() - 0.5) * 32,
            vy: edgeVel * 0.55 + 16 + Math.random() * 24,
            size: 0.95 + Math.random() * 1.05,
            maxLife: 0.42 + Math.random() * 0.4,
            color: pickColor(pal, Math.random()),
            kind: Math.random() < 0.55 ? "spark" : "dot",
            drag: 0.92,
          });
        }
      }

      if (intensity > 0.01) {
        if (mode === "cyber-orbit") {
          // Subtle base cyber hairline rim
          ctx.save();
          roundedRectPath(ctx, PAD, PAD, w, h, radius);
          ctx.strokeStyle = rgba(pal.primary, (pal.isDark ? 0.16 : 0.18) * intensity);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.restore();

          // Precision corner HUD brackets
          drawCornerBrackets(ctx, PAD, PAD, w, h, radius, pal, intensity * 0.85);

          // Twin high-precision cyber comets gliding along the exact rounded border
          const t1 = (elapsed * 0.22) % 1;
          const t2 = (t1 + 0.5) % 1;
          const comets: Array<{ t: number; col: [number, number, number]; tail: number }> = [
            { t: t1, col: pal.primary, tail: 0.18 },
            { t: t2, col: pal.secondary, tail: 0.15 },
          ];
          ctx.save();
          if (pal.isDark) ctx.globalCompositeOperation = "lighter";
          for (const c of comets) {
            const segs = 36;
            for (let s = 0; s < segs; s++) {
              const frac0 = s / segs;
              const frac1 = (s + 1) / segs;
              const p0 = roundedRectPoint(c.t - frac0 * c.tail, PAD, PAD, w, h, radius);
              const p1 = roundedRectPoint(c.t - frac1 * c.tail, PAD, PAD, w, h, radius);
              const a = Math.pow(1 - frac0, 2.15) * (pal.isDark ? 0.9 : 0.82) * intensity;
              ctx.strokeStyle = rgba(c.col, a);
              ctx.lineWidth = 1.0 + (1 - frac0) * 1.45;
              ctx.lineCap = "round";
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
            // Bright comet head
            const head = roundedRectPoint(c.t, PAD, PAD, w, h, radius);
            const g = ctx.createRadialGradient(head.x, head.y, 0, head.x, head.y, 11);
            g.addColorStop(0, rgba(pal.hot, (pal.isDark ? 0.96 : 0.88) * intensity));
            g.addColorStop(0.35, rgba(c.col, (pal.isDark ? 0.56 : 0.45) * intensity));
            g.addColorStop(1, rgba(c.col, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(head.x, head.y, 11, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();

          // Shed tangential micro-sparks strictly outward off both comet heads
          if (cardActive) {
            emitAccum += dt * 44;
            while (emitAccum >= 1) {
              emitAccum -= 1;
              const which = Math.random() < 0.55 ? 0 : 1;
              const c = comets[which];
              const pt = roundedRectPoint(c.t - Math.random() * 0.025, PAD, PAD, w, h, radius);
              const outSpeed = 14 + Math.random() * 24;
              const backSpeed = 10 + Math.random() * 22;
              spawn({
                x: pt.x + pt.nx * (1 + Math.random() * 2.5),
                y: pt.y + pt.ny * (1 + Math.random() * 2.5),
                vx: pt.nx * outSpeed - pt.tx * backSpeed + (Math.random() - 0.5) * 6,
                vy: pt.ny * outSpeed - pt.ty * backSpeed + (Math.random() - 0.5) * 6,
                size: 0.85 + Math.random() * 1.25,
                maxLife: 0.45 + Math.random() * 0.55,
                color: Math.random() < 0.2 ? pal.accent : c.col,
                kind: Math.random() < 0.4 ? "spark" : Math.random() < 0.14 ? "cross" : "dot",
                drag: 0.93,
              });
            }
          }
        } else if (mode === "quantum-embers") {
          // Subtle ambient bottom & edge glow
          ctx.save();
          roundedRectPath(ctx, PAD, PAD, w, h, radius);
          ctx.strokeStyle = rgba(pal.secondary, (pal.isDark ? 0.18 : 0.2) * intensity);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.clip();
          const edgeGlow = ctx.createLinearGradient(0, PAD + h - 56, 0, PAD + h);
          edgeGlow.addColorStop(0, rgba(pal.primary, 0));
          edgeGlow.addColorStop(1, rgba(pal.primary, (pal.isDark ? 0.11 : 0.08) * intensity));
          ctx.fillStyle = edgeGlow;
          ctx.fillRect(PAD, PAD + h - 56, w, 56);
          ctx.restore();

          // Continuous quantum ember emission hugging outer perimeter & bottom rim (keeps interior legible)
          if (cardActive) {
            emitAccum += dt * 34;
            while (emitAccum >= 1) {
              emitAccum -= 1;
              const onBottom = Math.random() < 0.42;
              const pt = onBottom
                ? { x: PAD + radius + Math.random() * Math.max(10, w - radius * 2), y: PAD + h + (Math.random() - 0.3) * 6, nx: (Math.random() - 0.5) * 0.5, ny: 0.7 }
                : roundedRectPoint(Math.random(), PAD, PAD, w, h, radius);
              spawn({
                x: pt.x + pt.nx * (2 + Math.random() * 5),
                y: pt.y + pt.ny * (2 + Math.random() * 5),
                vx: pt.nx * (10 + Math.random() * 16) + (Math.random() - 0.5) * 8,
                vy: onBottom ? (4 + Math.random() * 14) : pt.ny * (9 + Math.random() * 15) - 6,
                size: 0.95 + Math.random() * 1.3,
                maxLife: 0.75 + Math.random() * 0.85,
                color: pickColor(pal, Math.random()),
                kind: Math.random() < 0.2 ? "cross" : "dot",
                drag: 0.96,
              });
            }
          }
        } else if (mode === "cyber-scan") {
          // Smooth downward optical laser scanline + volumetric mist + sparkling wake
          const phase = (elapsed * 0.34) % 1;
          const scanY = PAD + phase * h;
          const bandH = Math.min(72, h * 0.34);

          ctx.save();
          roundedRectPath(ctx, PAD, PAD, w, h, radius);
          ctx.strokeStyle = rgba(pal.primary, (pal.isDark ? 0.18 : 0.2) * intensity);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.clip();

          // Volumetric cyber mist trailing behind the beam
          const mist = ctx.createLinearGradient(0, scanY - bandH, 0, scanY + 6);
          mist.addColorStop(0, rgba(pal.secondary, 0));
          mist.addColorStop(0.55, rgba(pal.secondary, (pal.isDark ? 0.08 : 0.055) * intensity));
          mist.addColorStop(0.92, rgba(pal.primary, (pal.isDark ? 0.22 : 0.15) * intensity));
          mist.addColorStop(1, rgba(pal.primary, 0));
          ctx.fillStyle = mist;
          ctx.fillRect(PAD, scanY - bandH, w, bandH + 6);

          // Razor-sharp laser beam across card width
          const beam = ctx.createLinearGradient(PAD, 0, PAD + w, 0);
          beam.addColorStop(0, rgba(pal.secondary, 0));
          beam.addColorStop(0.14, rgba(pal.primary, (pal.isDark ? 0.72 : 0.58) * intensity));
          beam.addColorStop(0.5, rgba(pal.hot, (pal.isDark ? 0.95 : 0.78) * intensity));
          beam.addColorStop(0.86, rgba(pal.accent, (pal.isDark ? 0.68 : 0.52) * intensity));
          beam.addColorStop(1, rgba(pal.accent, 0));
          ctx.fillStyle = beam;
          ctx.fillRect(PAD, scanY - 1, w, 1.8);
          ctx.restore();

          // Emit crisp sparkling cyber-dust along the moving laser wavefront
          if (cardActive) {
            emitAccum += dt * 46;
            while (emitAccum >= 1) {
              emitAccum -= 1;
              const px = PAD + 14 + Math.random() * Math.max(10, w - 28);
              spawn({
                x: px,
                y: scanY + (Math.random() - 0.5) * 4,
                vx: (Math.random() - 0.5) * 24,
                vy: -(8 + Math.random() * 24),
                size: 0.85 + Math.random() * 1.25,
                maxLife: 0.45 + Math.random() * 0.6,
                color: pickColor(pal, Math.random()),
                kind: Math.random() < 0.28 ? "spark" : Math.random() < 0.15 ? "cross" : "dot",
                drag: 0.93,
              });
            }
          }
        } else if (mode === "holo-grid") {
          // Crisp perimeter holographic micro-dot matrix + traveling energy pulse (keeps inner text clear)
          ctx.save();
          roundedRectPath(ctx, PAD, PAD, w, h, radius);
          ctx.strokeStyle = rgba(pal.primary, (pal.isDark ? 0.28 : 0.26) * intensity);
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.clip();

          const pitch = 12;
          const waveY = ((elapsed * 125) % (h + 100)) - 50;
          const cols = Math.ceil(w / pitch);
          const rows = Math.ceil(h / pitch);

          // Soft ambient pulse wash behind the traveling matrix wave
          const waveWash = ctx.createLinearGradient(0, PAD + waveY - 38, 0, PAD + waveY + 38);
          waveWash.addColorStop(0, rgba(pal.primary, 0));
          waveWash.addColorStop(0.5, rgba(pal.primary, (pal.isDark ? 0.085 : 0.065) * intensity));
          waveWash.addColorStop(1, rgba(pal.primary, 0));
          ctx.fillStyle = waveWash;
          ctx.fillRect(PAD, PAD + waveY - 38, w, 76);

          for (let gy = 0; gy <= rows; gy++) {
            const py = PAD + gy * pitch + 6;
            const distFromWave = Math.abs(py - PAD - waveY);
            const waveBoost = Math.exp(-(distFromWave * distFromWave) / 1100);
            for (let gx = 0; gx <= cols; gx++) {
              const px = PAD + gx * pitch + 6;
              const edgeDist = Math.min(px - PAD, PAD + w - px, py - PAD, PAD + h - py);
              const edgeFactor = Math.max(0, 1 - edgeDist / 64);
              const bottomBoost = Math.max(0, 1 - (PAD + h - py) / 80) * 0.82;
              const mask = Math.max(edgeFactor, bottomBoost, waveBoost * 0.65);
              if (mask < 0.08) continue;

              const shimmer = 0.5 + 0.5 * Math.sin(elapsed * 4.5 + gx * 0.82 + gy * 0.68);
              const a = mask * (0.24 + waveBoost * 0.68 + shimmer * 0.2) * intensity * (pal.isDark ? 1 : 0.86);
              if (a < 0.03) continue;
              const col = waveBoost > 0.42 ? pal.primary : (gx + gy) % 5 === 0 ? pal.accent : pal.secondary;
              const dotR = 0.95 + waveBoost * 1.15;
              ctx.fillStyle = rgba(col, a);
              ctx.beginPath();
              ctx.arc(px, py, dotR, 0, Math.PI * 2);
              ctx.fill();

              // Crisp micro-crosshair flash on wave-energized nodes near the rim
              if (waveBoost > 0.62 && (gx + gy) % 3 === 0) {
                const arm = 3.2;
                ctx.strokeStyle = rgba(pal.isDark ? pal.hot : pal.primary, a * 0.72);
                ctx.lineWidth = 0.75;
                ctx.beginPath();
                ctx.moveTo(px - arm, py);
                ctx.lineTo(px + arm, py);
                ctx.moveTo(px, py - arm);
                ctx.lineTo(px, py + arm);
                ctx.stroke();
              }
            }
          }
          ctx.restore();

          drawCornerBrackets(ctx, PAD, PAD, w, h, radius, pal, intensity);

          // Twinkling cyber crosshair nodes along edges
          if (cardActive) {
            emitAccum += dt * 22;
            while (emitAccum >= 1) {
              emitAccum -= 1;
              const pt = roundedRectPoint(Math.random(), PAD, PAD, w, h, radius);
              spawn({
                x: pt.x + pt.nx * (2 + Math.random() * 6),
                y: pt.y + pt.ny * (2 + Math.random() * 6),
                vx: pt.nx * (6 + Math.random() * 12),
                vy: pt.ny * (6 + Math.random() * 12),
                size: 1.05 + Math.random() * 0.95,
                maxLife: 0.55 + Math.random() * 0.6,
                color: pickColor(pal, Math.random()),
                kind: Math.random() < 0.62 ? "cross" : "dot",
                drag: 0.94,
              });
            }
          }
        }
      }

      // Advance & render all live particles (plus delicate synaptic links in quantum-embers)
      ctx.save();
      if (pal.isDark) ctx.globalCompositeOperation = "lighter";

      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const damp = Math.pow(p.drag, dt * 60);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      if (mode === "quantum-embers" && particles.length > 1) {
        const linkDist = 42;
        ctx.lineWidth = 0.65;
        for (let i = 0; i < particles.length; i++) {
          const a = particles[i];
          const aFade = 1 - a.life / a.maxLife;
          for (let j = i + 1; j < particles.length; j++) {
            const b = particles[j];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dist < linkDist) {
              const bFade = 1 - b.life / b.maxLife;
              const alpha = (1 - dist / linkDist) * aFade * bFade * (pal.isDark ? 0.24 : 0.17);
              if (alpha > 0.015) {
                ctx.strokeStyle = rgba(pal.primary, alpha);
                ctx.beginPath();
                ctx.moveTo(a.x, a.y);
                ctx.lineTo(b.x, b.y);
                ctx.stroke();
              }
            }
          }
        }
      }

      for (let i = 0; i < particles.length; i++) {
        drawParticle(ctx, particles[i], pal, 1);
      }
      ctx.restore();

      if (isStreaming || intensity > 0.008 || particles.length > 0) {
        raf = requestAnimationFrame(frame);
      } else {
        canvas.style.display = "none";
      }
    };

    if (stateRef.current.streaming) kick();
    return () => {
      kickRef.current = () => {};
      if (raf) cancelAnimationFrame(raf);
      setPrismVisible(false, false, 0, 0, 0, 0, "14px");
      canvas.style.display = "none";
    };
  }, [replyRef, sceneKey, reducedMotion, fx]);

  if (reducedMotion) return null;

  return (
    <>
      <div ref={bloomRef} className="d-stream-bloom d-fx-prism" style={{ display: "none" }} aria-hidden="true" />
      <div ref={veilRef} className="d-stream-veil d-fx-prism" style={{ display: "none" }} aria-hidden="true">
        <span className="d-veil-inner" />
        <span className="d-veil-rim" />
      </div>
      <canvas ref={canvasRef} className="d-fx-canvas" style={{ display: "none" }} aria-hidden="true" />
    </>
  );
}
