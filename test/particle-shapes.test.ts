import { expect, it, vi } from "vitest";
import { ease, glyph, transfer, type Shape } from "../src/react/particle-shapes.js";

const packet: Shape = { dots: [{ x: -1, y: -1 }, { x: 1, y: 1 }], radius: 0.8, width: 4 };
const target: Shape = { dots: [{ x: 4, y: 3 }, { x: 6, y: 3 }, { x: 8, y: 3 }], radius: 1, width: 6 };

function context() {
  const arc = vi.fn(), fill = vi.fn();
  const ctx = { arc, fill, moveTo() {}, beginPath() {} } as unknown as CanvasRenderingContext2D;
  return { ctx, arc, fill };
}

it("reorders dots from the input packet and lands exactly on the new label", () => {
  const { ctx, arc } = context();
  transfer(ctx, packet, target, 0, -10, 1);
  expect(arc.mock.calls.map(args => args.slice(0, 2))).toEqual([[-11, -1], [-11, -1], [-9, 1]]);
  arc.mockClear();
  transfer(ctx, packet, target, 1, -10, 1);
  expect(arc).toHaveBeenCalledTimes(target.dots.length);
  target.dots.forEach(({ x, y }, i) => {
    expect(arc.mock.calls[i][0]).toBeCloseTo(x);
    expect(arc.mock.calls[i][1]).toBeCloseTo(y);
    expect(arc.mock.calls[i][2]).toBeCloseTo(target.radius);
  });
});

it("merges surplus dots into a smaller result without a second emission pass", () => {
  const { ctx, arc, fill } = context();
  transfer(ctx, target, packet, 1, 0, 0.6);
  expect(arc).toHaveBeenCalledTimes(3);
  expect(arc.mock.calls.map(args => args[0])).toEqual([-1, -1, 1]);
  expect(fill).toHaveBeenCalledTimes(1);
  expect(ctx.globalAlpha).toBe(0.6);
});

it("skips empty or transparent masks and clamps the easing interval", () => {
  const { ctx, arc, fill } = context();
  transfer(ctx, { ...packet, dots: [] }, target, 0.5, 0, 1);
  transfer(ctx, packet, { ...target, dots: [] }, 0.5, 0, 1);
  transfer(ctx, packet, target, 0.5, 0, 0);
  expect(arc).not.toHaveBeenCalled();
  expect(fill).not.toHaveBeenCalled();
  expect([ease(-1), ease(0.5), ease(1.2)]).toEqual([0, 0.5, 1]);
});

it("keeps text intact if a browser cannot create a 2D mask", () => {
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => null }) });
  try { expect(glyph("example", 18, "sans-serif", "0px", 80).dots).toEqual([]); }
  finally { vi.unstubAllGlobals(); }
});
