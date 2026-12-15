import { renderToStaticMarkup as render } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { parseReply } from "../src/index.js";
import * as expression from "../src/expression.js";
import * as sampling from "../src/sampling.js";
import {
  CardThemeProvider, CardView, InlineCardMessage, resolveCardMotion,
  type CardMotion, type CardMotionPreset, type ResolvedCardMotion,
} from "../src/react/index.js";
import { playbackTime, resolveMotionLayers } from "../src/react/motion.js";
import { springFrames } from "../src/react/stream-motion.js";
import { scatter } from "../src/react/StreamDots.js";

const presets: CardMotionPreset[] = ["none", "minimal", "smooth", "signature"];
const families = ["growth", "particles", "reveal", "charts", "interactions"] as const;
const flags = (options: CardMotion) => families.map(key => resolveCardMotion(options)[key].enabled);
const preview = '<card title="Intro"><stat label="A" value="2"/><item title="B"/><trend labels="Mon|Tue|Wed" values="1|5|2"/>';
const card = preview + '<button>OK</button></card>';

it("exposes four complete presets and raw, unscaled parameters from the React entry", () => {
  const defaults: ResolvedCardMotion = resolveCardMotion();
  expect(defaults).toEqual(resolveCardMotion({ preset: "signature" }));
  expect(presets.map(preset => flags({ preset }))).toEqual([
    [false, false, false, false, false], [false, false, true, false, true],
    [true, false, true, true, true], [true, true, true, true, true],
  ]);
  expect(resolveCardMotion({ preset: "minimal" }).reveal).toMatchObject({ duration: 140, distance: 0, opacity: 0.8 });
  expect(resolveCardMotion({ preset: "signature", speed: 3, intensity: 0.4 })).toMatchObject({
    speed: 3, intensity: 0.4, growth: { stiffness: 115, damping: 21.6, duration: 900 },
    particles: { color: "auto", size: 1, density: 1, speed: 1, mode: "assemble", duration: 780 },
    reveal: { duration: 420, distance: 10, opacity: 0, delay: 0 },
    charts: { duration: 1260, delay: 180, direction: "left-to-right" },
    interactions: { duration: 180, pressScale: 0.97 },
  });
});

it("enables all five families by default and allows individual opt-outs", () => {
  expect(flags({})).toEqual([true, true, true, true, true]);
  expect(flags({ particles: false })).toEqual([true, false, true, true, true]);
  const html = render(<InlineCardMessage text={preview} streaming />);
  expect(html).toContain('data-siu-motion="signature"');
  expect(html).toContain('--_siu-draw-time:1260ms');
});

it.each(families)("changes only %s via booleans or nested enabled", key => {
  for (const enabled of [true, false]) {
    const preset = enabled ? "minimal" : "signature";
    const expected = flags({ preset });
    expected[families.indexOf(key)] = enabled;
    expect(flags({ preset, [key]: enabled })).toEqual(expected);
    expect(flags({ preset, [key]: { enabled } })).toEqual(expected);
  }
});

it("merges nested options before deriving part switches and honors a preset reset", () => {
  const base: CardMotion = { preset: "signature", speed: 2, particles: { size: 2, density: 1.5 },
    parts: { stat: { particles: false }, chart: { reveal: false } } };
  const nested: CardMotion = { particles: false, parts: { stat: { reveal: false }, item: { particles: true } } };
  const result = resolveMotionLayers([base, undefined, nested, { particles: { color: "red", size: undefined },
    parts: { item: { particles: undefined } } }]).motion;
  expect(result.particles).toMatchObject({ enabled: false, size: 2, density: 1.5, color: "red" });
  expect(result.parts).toMatchObject({
    stat: { particles: false, reveal: false }, item: { particles: true, reveal: true }, chart: { reveal: false },
  });
  expect(resolveMotionLayers([base, nested, { particles: true }]).motion.particles).toMatchObject({ enabled: true, size: 2 });
  expect(resolveMotionLayers([base, nested, { preset: "smooth" }]).motion).toEqual(resolveCardMotion({ preset: "smooth" }));
  expect(resolveCardMotion(base).particles.enabled).toBe(true);
});

it("keeps none and zero intensity authoritative over local switches", () => {
  const enable = { growth: true, particles: true, reveal: true, charts: true, interactions: true,
    parts: { stat: { reveal: true }, item: { particles: true }, chart: { reveal: true }, button: { interactions: true } } };
  for (const parent of [{ preset: "none" }, { preset: "signature", intensity: 0 }] as const) {
    const { motion } = resolveMotionLayers([parent, enable]);
    expect(families.every(key => !motion[key].enabled)).toBe(true);
    expect(Object.values(motion.parts).flatMap(Object.values).every(enabled => !enabled)).toBe(true);
  }
  expect(resolveMotionLayers([{ preset: "none" }, { preset: "smooth" }]).motion).toEqual(resolveCardMotion({ preset: "smooth" }));
});

it("bounds extreme values and falls back consistently for malformed host options", () => {
  const bad = resolveCardMotion({
    speed: -10, intensity: 20, easing: "ease;display:none", growth: { stiffness: Infinity, damping: -5 },
    particles: { duration: NaN, size: 99, speed: 0, density: -999, color: "red;display:none" },
    reveal: { distance: -1e9, opacity: 2, duration: 1e30, delay: 1e30 }, charts: { duration: -100, delay: NaN },
    interactions: { pressScale: -1, duration: Infinity },
  });
  expect(bad).toMatchObject({ speed: 0.25, intensity: 2, easing: resolveCardMotion().easing,
    growth: { stiffness: 115, damping: 4 }, particles: { duration: 780, size: 3, speed: 0.25, density: 0.25, color: "auto" },
    reveal: { distance: -48, opacity: 1, duration: 3000, delay: 1500 }, charts: { duration: 0, delay: 180 },
    interactions: { pressScale: 0.8, duration: 180 },
  });
  expect(playbackTime(3000, 0.25 * 0.25)).toBe(6000);
  expect(resolveCardMotion({ speed: NaN, intensity: Infinity, preset: "bogus" } as unknown as CardMotion)).toEqual(resolveCardMotion());
  expect(resolveCardMotion({ easing: "cubic-bezier(.3,0,.7,1)" }).easing).toBe("cubic-bezier(.3,0,.7,1)");
  expect(resolveCardMotion({ easing: "cubic-bezier(3,0,7,1)" }).easing).toBe(resolveCardMotion().easing);
});

it("applies the provider, message, card index and part layers independently without changing the host theme", () => {
  const html = render(<CardThemeProvider value={{ motion: { preset: "signature", speed: 2, reveal: { duration: 600 } } }}>
    <CardThemeProvider value={{ motion: { parts: { stat: { reveal: false } } }, styles: { root: { "--siu-track": "red" } } }}>
      <InlineCardMessage text={`Text ${card} More ${card} End ${card}`} motion={{ reveal: { delay: 70 }, easing: "linear" }}
        motionByCard={{ 1: { preset: "minimal" }, 2: { interactions: false, parts: { button: { interactions: true } } } }} />
    </CardThemeProvider>
  </CardThemeProvider>);
  const cards = html.split(/<div class="hc" /).slice(1);
  expect(cards).toHaveLength(3);
  expect(cards.every(s => s.includes("--siu-track:red"))).toBe(true);
  expect(cards[0]).toContain('data-siu-motion="signature"');
  expect(cards[0]).toContain("--_siu-enter-time:300ms");
  expect(cards[0]).toContain("--_siu-enter-delay:35ms");
  expect(cards[0]).toContain("--_siu-easing:linear");
  expect(cards[0]).toMatch(/class="hc-stat"[^>]*--_siu-enter:none/);
  expect(cards[1]).toContain('data-siu-motion="minimal"');
  expect(cards[1]).toContain("--_siu-enter-time:140ms");
  expect(cards[1]).not.toMatch(/--_siu-enter:none|--_siu-easing:linear/);
  expect(cards[2]).toContain('data-siu-ui="off"');
  expect(cards[2]).not.toContain('data-siu-buttons="off"');
  expect(render(<InlineCardMessage text={card} motionByCard={[{ preset: "none" }]} />)).toContain('data-siu-motion="none"');
});

it("wires per-part, timing and direction overrides on CardView independently from form state", () => {
  const segment = parseReply(card).segments[0];
  if (segment.type !== "card") throw Error();
  const html = render(<CardView skeleton card={segment.card} motion={{ speed: 2, intensity: 0.5,
    reveal: { enabled: false, distance: -10 }, charts: { direction: "right-to-left", duration: 900, delay: 40 },
    interactions: { duration: 800, pressScale: 0.9 }, parts: { item: { reveal: true }, button: { interactions: false } },
  }} />);
  for (const token of ["--_siu-enter:none", "--_siu-enter-distance:-5px", "--_siu-draw-start:inset(0 0 0 100%)",
    "--_siu-draw-time:450ms", "--_siu-draw-delay:20ms", "--_siu-ui-time:400ms", "--_siu-press:0.95",
    'data-siu-buttons="off"', 'aria-busy="true"']) expect(html).toContain(token);
  expect(html).toMatch(/class="hc-item"[^>]*--_siu-enter:initial/);
  expect(html).not.toMatch(/data-drawing|<canvas|data-particles|data-siu-ui="off"/);
});

it.each(presets)("never evaluates or acts during a %s preview, including an earlier closed card", preset => {
  const text = '<card><slider name="x" label="X"/><calc name="y" value="{x*2}"/><when test="{x>1}">Future</when>' +
    '<trend x="x" from="0" to="100"><series value="{x*x}"/></trend><button>OK</button>';
  const sample = vi.spyOn(sampling, "sample"), evaluate = vi.spyOn(expression, "evaluateAst"), action = vi.fn();
  try {
    for (const prefix of [text, text + "</card>", text + "</card>" + preview]) {
      const html = render(<InlineCardMessage streaming text={prefix} motion={{ preset }} onAction={action} />);
      expect(html).not.toMatch(/Future|data-computed="true"|<canvas|data-drawing/);
    }
    expect(sample).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
    const html = render(<InlineCardMessage text={text + "</card>"} motion={{ preset }} onAction={action} />);
    expect(sample).toHaveBeenCalledOnce();
    expect(action).not.toHaveBeenCalled();
    expect(html).not.toMatch(/aria-busy|data-drawing|data-stream-reveal|hc-stream-sheen|<canvas/);
  } finally { vi.restoreAllMocks(); }
});

it("does not read an untrusted motion policy from tags or a card record", () => {
  const html = render(<InlineCardMessage text={'<card motion="none" preset="none"><item title="Test"/></card>'} />);
  expect(html).not.toMatch(/data-siu-motion="none"/);
  const untrusted = { body: { elements: [] }, motion: { preset: "minimal" }, config: { formulas: false as const, motion: { preset: "none" } } };
  expect(render(<CardView card={untrusted} />)).toContain('data-siu-motion="signature"');
});

it("keeps the signature spring bounded and lands at natural height for every tuning extreme", () => {
  const base = resolveCardMotion().growth;
  const frames = springFrames(40, 600, base).map(parseFloat);
  expect(frames.every((n, i) => !i || n >= frames[i - 1])).toBe(true);
  for (const stiffness of [20, 500]) for (const damping of [4, 80]) {
    const tuned = springFrames(600, 40, { ...base, stiffness, damping }).map(parseFloat);
    expect(tuned[0]).toBe(600);
    expect(tuned.at(-1)).toBeCloseTo(40);
    expect(tuned.every(n => Number.isFinite(n) && n >= 0 && n <= 1200)).toBe(true);
    expect(tuned[15]).not.toBe(springFrames(600, 40, base).map(parseFloat)[15]);
  }
});

it("scatters a bounded copy of the shape without modifying the original", () => {
  const source = { dots: [{ x: 1, y: 3 }, { x: 4, y: 6 }], radius: 1, width: 8 };
  expect(scatter(source, 0)).toEqual(source);
  const moved = scatter(source, 2);
  expect(moved.dots[0]).toEqual({ x: 7, y: 3 });
  expect(moved).toEqual(scatter(source, 2));
  expect(source.dots[0].x).toBe(1);
});
