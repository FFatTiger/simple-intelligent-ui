type Point = { x: number; y: number };
export type Shape = { dots: Point[]; radius: number; width: number };

export function ease(n: number) {
  const t = Math.min(1, Math.max(0, n));
  return t * t * (3 - 2 * t);
}

// Sample a glyph on a regular lattice. Traversing the columns in order gives
// each dot a short, predictable route into the next glyph.
export function glyph(text: string, size: number, family: string, spacing: string, limit: number, weight = "600", density = 1): Shape {
  const mask = document.createElement("canvas");
  const pen = mask.getContext("2d", { willReadFrequently: true });
  if (!pen) return { dots: [], radius: 0, width: 0 };
  const font = `${weight} ${size}px ${family}`;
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
  const base = Math.max(1.32, size / 15, Math.sqrt(width * size / 1800));
  const step = base / Math.sqrt(Math.min(2, Math.max(0.25, density)));
  const dots: Point[] = [];
  for (let x = step / 2; x < width + 4; x += step) {
    for (let y = Math.max(0, height / 2 - 7 * base); y < height && y < height / 2 + 8 * base; y += step) {
      if (data[(Math.floor(y * 2) * mask.width + Math.floor(x * 2)) * 4 + 3] >= 80) {
        dots.push({ x: x - center, y: y - height / 2 });
      }
    }
  }
  return { dots, width, radius: base * (size < 30 ? 0.41 : 0.378) };
}

// The leading dots arrive first, then the trailing dots catch up. Extra points
// merge onto their neighbours when a short expression needs fewer dots.
export function transfer(ctx: CanvasRenderingContext2D, from: Shape, to: Shape, progress: number, dx: number, alpha: number) {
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
