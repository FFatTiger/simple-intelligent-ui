import { ease, glyph, transfer, type Shape } from '../../src/react/particle-shapes.js';

const seed: Shape = {
  width: 15, radius: .76,
  dots: Array.from({ length: 35 }, (_, i) => ({ x: (Math.floor(i / 5) - 3) * 2.3, y: (i % 5 - 2) * 2.3 })),
};
const layoutMs = 230;

// Mermaid regenerates both the SVG prefix and the class/actor counters. The
// decorated SVG still has business ids on edges, lifelines and participants.
function keys(svg: SVGSVGElement) {
  const result = new Map<Element, string>();
  const counts = new Map<string, number>();
  const edges = svg.querySelectorAll<SVGPathElement>('.edgePaths path');
  let relation = -1;
  for (const el of svg.querySelectorAll<SVGGraphicsElement>('[data-appear]')) {
    let id = el.dataset.id;
    let text = el.textContent;
    if (el.matches('.node')) id = el.id.slice(svg.id.length + 1).replace(/-\d+$/, '');
    if (el.matches('.edgeLabel')) relation++;
    if (el.matches('.edgeLabel,.edgeTerminals') && svg.matches('.classDiagram')) id = edges[relation]?.dataset.id;
    if (el.matches('.messageText,[data-et=message]')) {
      const line = el.matches('.messageText') ? el.nextElementSibling as SVGLineElement : el;
      id = `${line.dataset.id}/${line.dataset.from}/${line.dataset.to}`;
      text = line.previousElementSibling?.textContent ?? '';
    }
    if (el.parentElement?.matches('[data-et=control-structure]')) id = el.parentElement.dataset.id;
    const key = JSON.stringify([el.localName, el.getAttribute('class'), el.dataset.et, id, text]);
    const n = counts.get(key) ?? 0;
    counts.set(key, n + 1);
    result.set(el, `${key}:${n}`);
    // Participants arrive in reverse DOM order, each in an anonymous group.
    if (el.matches('.actor-line')) result.set(el.parentElement!, `actor:${id}`);
  }
  return result;
}

// Keep matching elements connected. Always take coordinates, marker references
// and defs from this prefix, including when an earlier move is still running.
function reconcile(root: SVGSVGElement, next: SVGSVGElement) {
  const before = keys(root), after = keys(next);
  function patch(live: Element, fresh: Element) {
    if (live.isEqualNode(fresh)) return;
    for (const name of live.getAttributeNames()) if (!fresh.hasAttribute(name)) live.removeAttribute(name);
    for (const attr of fresh.attributes) {
      if (live.getAttribute(attr.name) !== attr.value) live.setAttribute(attr.name, attr.value);
    }
    if (!fresh.childElementCount) {
      if (live.textContent !== fresh.textContent || live.childElementCount) live.textContent = fresh.textContent;
      return;
    }
    const children = [...live.children];
    const old = new Map(children.map((el, i) => [before.get(el) ?? el.localName + i, el]));
    const targets = [...fresh.children];
    targets.forEach((el, i) => {
      const match = old.get(after.get(el) ?? el.localName + i);
      if (match) patch(match, el);
      const at = live.children.item(i);
      if (at !== match) live.insertBefore(match ?? el, at);
    });
    while (live.childElementCount > targets.length) live.lastElementChild!.remove();
  }
  patch(root, next);
}

// Measure the displayed frame (including any interrupted tween) in viewport
// pixels. Equal-distance samples allow a straight edge to gain or lose bends.
function measure(el: SVGGraphicsElement) {
  const matrix = el.getCTM()!;
  const point = (x: number, y: number) => new DOMPoint(x, y).matrixTransform(matrix);
  let points: DOMPoint[];
  if (el instanceof SVGPathElement || el instanceof SVGLineElement) {
    const length = el.getTotalLength();
    const steps = el instanceof SVGLineElement ? 1 : 40;
    points = Array.from({ length: steps + 1 }, (_, i) => {
      const p = el.getPointAtLength(length * i / steps);
      return point(p.x, p.y);
    });
  } else {
    const box = el.getBBox();
    points = [point(box.x + box.width / 2, box.y + box.height / 2)];
  }
  return { points, scale: matrix.a };
}

type Move = (t: number) => void;
function move(el: SVGGraphicsElement, old: ReturnType<typeof measure>, inverse: DOMMatrix): Move | undefined {
  const target = measure(el);
  const scale = old.scale / target.scale;
  if (Math.abs(scale - 1) < .0001 && old.points.every((p, i) =>
    Math.hypot(p.x - target.points[i].x, p.y - target.points[i].y) < .05)) return;
  const from = old.points.map(p => p.matrixTransform(inverse));
  const to = target.points.map(p => p.matrixTransform(inverse));
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  if (el instanceof SVGPathElement) {
    const d = el.getAttribute('d')!;
    return t => el.setAttribute('d', t === 1 ? d : 'M' + from.map((p, i) =>
      `${mix(p.x, to[i].x, t)},${mix(p.y, to[i].y, t)}`).join('L'));
  }
  if (el instanceof SVGLineElement) {
    return t => from.forEach((p, i) => {
      el.setAttribute(`x${i + 1}`, String(mix(p.x, to[i].x, t)));
      el.setAttribute(`y${i + 1}`, String(mix(p.y, to[i].y, t)));
    });
  }
  const transform = el.getAttribute('transform');
  const dx = from[0].x - scale * to[0].x, dy = from[0].y - scale * to[0].y;
  return t => {
    if (t < 1) el.setAttribute('transform', `translate(${dx * (1-t)} ${dy * (1-t)}) scale(${mix(scale, 1, t)}) ${transform ?? ''}`);
    else if (transform) el.setAttribute('transform', transform);
    else el.removeAttribute('transform');
  };
}

function particles(label: SVGTextElement) {
  const style = getComputedStyle(label);
  const scale = label.getCTM()!.a;
  const width = Math.ceil(label.getBBox().width * scale);
  if (!width || !scale) return [];
  const shape = glyph(label.textContent!, parseFloat(style.fontSize) * scale, style.fontFamily, '0px', width + 1, style.fontWeight);
  return shape.dots.length ? [{ label, shape, scale }] : [];
}

type Entrance = { start: number; sprites: ReturnType<typeof particles>; length: number };

export function mountLiveDiagram(container: HTMLElement) {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const canvas = document.createElement('canvas');
  canvas.className = 'dg-dots';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  let root: SVGSVGElement | undefined;
  let entrances = new Map<SVGGraphicsElement, Entrance>();
  let moves: Move[] = [];
  let updated = 0, frame = 0, disposed = false;

  function draw(now: number) {
    const progress = Math.min(1, Math.max(0, (now - updated) / layoutMs));
    for (const apply of moves) apply(1 - (1 - progress) ** 3);
    if (progress === 1) moves = [];
    let dots = false;
    for (const [el, { start, sprites, length }] of entrances) {
      const age = now - start;
      const t = age / 560;
      if (age < 210) el.setAttribute('opacity', String(ease(age / 210)));
      else el.removeAttribute('opacity');
      if (length) {
        if (age < 360) {
          const visible = length * ease(age / 360);
          const dashed = el.matches('.actor-line,.messageLine1');
          const cycles = dashed ? Math.floor(visible / 9) : 0;
          const tail = visible - cycles * 9;
          el.style.strokeDasharray = '4 5 '.repeat(cycles) + `${dashed ? Math.min(4, tail) : tail} ${length}`;
          el.style.markerEnd = 'none';
        } else {
          el.style.removeProperty('stroke-dasharray');
          el.style.removeProperty('marker-end');
          if (!el.style.length) el.removeAttribute('style');
        }
      }
      for (const { label, shape, scale } of sprites) {
        if (t >= 1) { label.removeAttribute('opacity'); continue; }
        label.setAttribute('opacity', String(ease((t - .62) / .34)));
        if (!ctx || t <= 0) continue;
        if (!dots) {
          const dpr = Math.min(devicePixelRatio, 2);
          const w = Math.ceil(container.clientWidth * dpr), h = Math.ceil(container.clientHeight * dpr);
          if (canvas.width !== w) canvas.width = w;
          if (canvas.height !== h) canvas.height = h;
          if (!canvas.parentNode) container.append(canvas);
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, w, h);
          ctx.fillStyle = getComputedStyle(container).color;
          dots = true;
        }
        const { points: [center], scale: current } = measure(label);
        ctx.save();
        ctx.translate(center.x, center.y);
        ctx.scale(current / scale, current / scale);
        transfer(ctx, seed, shape, (t - .05) / .59, -shape.width * .36, ease(t / .14) * (1 - ease((t - .62) / .35)));
        ctx.restore();
      }
      if (age >= (sprites.length ? 560 : length ? 360 : 210)) entrances.delete(el);
    }
    if (!dots) canvas.remove();
    frame = entrances.size || moves.length ? requestAnimationFrame(draw) : 0;
  }

  function finish() {
    cancelAnimationFrame(frame);
    draw(Infinity);
  }
  reduced.addEventListener('change', finish);

  return {
    update(svg: string) {
      if (disposed) return;
      const template = document.createElement('template');
      template.innerHTML = svg;
      const next = template.content.querySelector('svg');
      if (!next || !(next.viewBox.baseVal.width > 0 && next.viewBox.baseVal.height > 0)) return;
      cancelAnimationFrame(frame);
      moves = [];
      const previous = new Map<SVGGraphicsElement, ReturnType<typeof measure>>();
      if (root && root.getAttribute('aria-label') === next.getAttribute('aria-label')) {
        if (!reduced.matches) for (const el of root.querySelectorAll<SVGGraphicsElement>('[data-appear]')) previous.set(el, measure(el));
        reconcile(root, next);
      } else {
        root = next;
        container.replaceChildren(root);
      }
      const active = new Map<SVGGraphicsElement, Entrance>();
      const matrix = root.getCTM();
      if (matrix?.a && !reduced.matches) {
        const inverse = matrix.inverse();
        for (const el of root.querySelectorAll<SVGGraphicsElement>('[data-appear]')) {
          const old = previous.get(el);
          if (old) {
            const apply = move(el, old, inverse);
            if (apply) moves.push(apply);
            const running = entrances.get(el);
            if (running) active.set(el, running);
          } else {
            const labels = el.matches('.messageText') ? [el as SVGTextElement] : [...el.querySelectorAll<SVGTextElement>('.dg-label,.dg-name')];
            const sprites = ctx ? labels.flatMap(particles) : [];
            const length = el instanceof SVGPathElement || el instanceof SVGLineElement ? el.getTotalLength() : 0;
            active.set(el, { start: 0, sprites, length });
          }
        }
      }
      entrances = active;
      updated = performance.now();
      for (const effect of entrances.values()) if (!effect.start) effect.start = updated + (moves.length ? layoutMs * .7 : 0);
      draw(updated);
    },
    dispose() {
      disposed = true;
      reduced.removeEventListener('change', finish);
      cancelAnimationFrame(frame);
      moves = [];
      entrances.clear();
      canvas.remove();
      root?.remove();
      root = undefined;
    },
  };
}
