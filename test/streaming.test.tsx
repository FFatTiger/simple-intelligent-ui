import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH, SCENE_GROUPS, playbackOffsets } from "../demo/examples.js";
import { cardSegmentCanActivate, parseReply, prepareCardActions, validateCard } from "../src/index.js";
import { InlineCardMessage } from "../src/react/index.js";
import * as sampling from "../src/sampling.js";
import * as expression from "../src/expression.js";

function preview(text: string) {
  const segment = parseReply(text, { streaming: true }).segments.find(s => s.type === "card");
  if (!segment) throw Error("Expected a card");
  expect(cardSegmentCanActivate(segment)).toBe(false);
  return segment.card.body.elements;
}
const render = (text: string, streaming = true) => renderToStaticMarkup(<InlineCardMessage text={text} streaming={streaming} />);
const example = (id: string) => DEMO_EXAMPLES_ZH.find(e => e.id === id)!.reply;

it.each([
  ["compare", "carousel", "晨光拼配"], ["walkthrough", "steps", "客户端发起连接"], ["logs", "tabs", "09:00"],
  ["care", "checklist", "清空接水盘"], ["questions", "select_static", "你想练习什么"], ["study", "flashcards", "301"],
])("renders real %s content before 35 percent", (id, tag, visible) => {
  const source = example(id);
  const text = source.slice(0, Math.floor(source.length * 0.35));
  expect(preview(text)[0]?.tag).toBe(tag);
  const html = render(text);
  expect(html).toContain(visible);
  expect(html).toContain('data-streaming="true"');
  expect(html).toContain('class="hc-stream-sheen" aria-hidden="true"');
  expect(html).not.toMatch(/hc-skeleton-body|hc-streaming-tail|hc-slide-skeleton/);
});

it.each([
  ["checklist", '<toggle name="first" label="First"/>', '<toggle name="next" label="Next"/>', "checklist", "elements"],
  ['stats layout="grid"', '<stat label="A" value="1"/>', '<stat label="B" value="2"/>', "stats", "elements"],
  ['bars mode="range"', '<part label="A" min="0" max="3"/>', '<part label="B" min="-2" max="2"/>', "range_bars", "items"],
  ["flashcards", '<flash front="A" back="1"/>', '<flash front="B" back="2"/>', "flashcards", "cards"],
  ["carousel", '<slide title="A" cover="https://a.com/"/>', '<slide title="B" cover="https://b.com/"/>', "carousel", "slides"],
  ["tabs", '<tab label="A">first</tab>', '<tab label="B">second</tab>', "tabs", "tabs"],
  ["steps", '<step title="A">first</step>', '<step title="B">second</step>', "steps", "steps"],
])("grows %s one child at a time without relaxing validation", (parent, a, b, tag, key) => {
  const first = `<card><${parent}>${a}`;
  const partial = preview(first);
  expect(partial[0]).toMatchObject({ tag, [key]: [{}] });
  expect(validateCard({ body: { elements: partial } }).ok).toBe(false);
  expect(preview(first + b.slice(0, -1))).toHaveLength(1);
  expect(preview(first + b)[0]).toMatchObject({ tag, [key]: [{}, {}] });
  const close = `</${parent.split(" ")[0]}>`;
  expect(parseReply(first + close, { streaming: true }).issues.length).toBeGreaterThan(0);
  expect(parseReply(first + b + close + "</card>").issues).toEqual([]);
});

it("retains slide metadata, hides unfinished buttons and refuses incomplete or unsafe covers", () => {
  const start = '<card><carousel><slide title="A" cover="';
  for (const tail of ['https://a.com/', 'https://a.com/"', 'http://a.com/">', 'https://user@a.com/">']) {
    expect(preview(start + tail)).toEqual([]);
    expect(render(start + tail)).not.toContain("<img");
  }
  const open = start + 'https://a.com/" rating="4.5" points="one|two">';
  const first = preview(open);
  expect(first).toEqual([{ tag: "carousel", slides: [{ title: "A", cover: "https://a.com/", rating: 4.5, points: ["one", "two"] }] }]);
  for (const tail of ['<button action="x">Go', '<button>Go</button>', '<button>Go\n<button>escape</button>']) {
    expect(preview(open + tail)).toEqual(first);
  }
  expect(preview(open + "<button>Go</button></slide>")).toMatchObject([{ tag: "carousel", slides: [{ button: { text: "Go" } }] }]);
  expect(preview('<card><button action="x">no')).toEqual([]);
});

it.each([["tabs", "tab", "label"], ["steps", "step", "title"]])("streams display-only rows inside an unfinished %s pane", (outer, inner, attr) => {
  const open = `<card><${outer}><${inner} ${attr}="A">`;
  const row = '<item title="09:00"/>';
  expect(preview(open + '<item title="09:00">')).toEqual([]);
  expect(preview(open + row + '<item title="09:02"/><item tit')).toMatchObject([
    { [outer]: [{ elements: [{ title: "09:00" }, { title: "09:02" }] }] },
  ]);
  expect(preview(open + row + `</${inner}><${inner} ${attr}="B">` + row)).toMatchObject([
    { [outer]: [{ elements: [{}] }, { elements: [{}] }] },
  ]);
  for (const bad of ['<input name="bad"/>', '<button>bad</button>', '<checklist><toggle name="bad" label="bad"/></checklist>']) {
    expect(JSON.stringify(preview(open + row + bad))).not.toMatch(/bad|"button"|"input"|"checker"/);
  }
  for (const suffix of ['\n![hidden](https://a.com', '\n| hidden |', ' {hidden +', '<item title="hidden']) {
    expect(JSON.stringify(preview(open + row + suffix))).not.toContain("hidden");
  }
});

it("waits for a newline or the closing collage tag before issuing an image URL", () => {
  const start = '<card><collage>\n![A](https://a.com/)';
  const next = '![B](https://b.com/long-path)';
  expect(preview(start)).toEqual([]);
  for (let i = 0; i <= next.length; i++) {
    const text = start + "\n" + next.slice(0, i);
    expect(preview(text)).toEqual([{ tag: "img", src: "https://a.com/", alt: "A" }]);
    expect(render(text)).not.toContain("b.com");
  }
  for (const end of ["\n", "</collage>"]) {
    expect(preview(start + "\n" + next + end)).toMatchObject([{ tag: "collage", images: [{ alt: "A" }, { alt: "B" }] }]);
  }
});

it.each(["<card paged>", "<card><form paged>"])("keeps %s fields read-only and direct until submit is valid", prefix => {
  const question = '<input name="q" label="First"/>';
  for (const tail of ['<button submit>Save', '<button submit>Save</button>', '<input type="password" name="secret"/>', `<form>${question}</form>`]) {
    const text = prefix + question + tail;
    expect(preview(text)).toMatchObject([{ tag: "input", name: "q" }]);
    const html = render(text);
    expect(html).toContain("disabled");
    expect(html).not.toContain("Save");
  }
});

it.each(["zh", "en"] as const)("advances over deferred conditions before a trend in %s", lang => {
  const scenes = lang === "zh" ? DEMO_EXAMPLES_ZH : DEMO_EXAMPLES;
  const text = scenes.find(e => e.id === "computed-trend")!.reply;
  const steps = playbackOffsets(text, lang).map(end => text.slice(0, end));
  const stats = steps.findIndex(s => s.includes("</stats>"));
  const plot = steps.findIndex(s => render(s).includes("hc-pending-curve"));
  expect(stats).toBeGreaterThan(0);
  expect(plot).toBeGreaterThan(stats);
  expect(plot - stats).toBeLessThanOrEqual(10);
  expect(steps[plot]).not.toContain("</card>");
  expect(render(steps[plot])).toContain('class="hc-trend-guides" aria-hidden="true"');
  expect(render(steps[plot])).not.toContain("hc-trend-svg");
  expect(steps.at(-1)).toBe(text);
});

it("groups paths and point markers for a shared horizontal reveal, leaving gridlines fixed", () => {
  const text = '<card><trend labels="A|B|C" values="3|5|4" />';
  const html = render(text);
  expect(html).toMatch(/hc-trend-gridline.*<g class="hc-trend-data">.*<path .*<circle /);
  expect(html.slice(html.indexOf('class="hc-trend-data"'))).not.toContain("hc-trend-gridline");
  expect(render(text + '</card>', false)).not.toContain('data-drawing');
});

it("keeps computed trend guides through a closed card until the reply ends", () => {
  const text = '<card title="Cost"><slider name="x" label="X"/><trend x="x" title="Curve" from="0" to="100"><series value="{x*x}"/></trend>';
  const closed = text + '</card>\nTrailing text';
  const sample = vi.spyOn(sampling, "sample"), evaluate = vi.spyOn(expression, "evaluateAst");
  try {
    for (const prefix of [text, closed, closed + ' still streaming']) {
      const html = render(prefix);
      expect(html).toContain("hc-trend-guides");
      expect(html).toContain("Curve");
      expect(html).not.toMatch(/hc-trend-svg|hc-empty/);
    }
    const off = renderToStaticMarkup(<InlineCardMessage text={closed} formulas={false} />);
    expect(off).not.toMatch(/hc-trend-guides|hc-trend-svg/);
    expect(sample).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
    const complete = render(closed, false);
    expect(complete).not.toContain("hc-trend-guides");
    expect(complete).toContain("hc-trend-svg");
    expect(sample).toHaveBeenCalledOnce();
  } finally { vi.restoreAllMocks(); }
});

it("keeps the chart title and never evaluates even a closed card in a streaming reply", () => {
  const text = '<card title="Cost"><slider name="x" label="X"/><when test="{x < 0}">hidden branch</when><trend x="x" title="Curve" from="0" to="100">';
  const done = text + '<series value="{x*x}"/></trend></card>';
  const sample = vi.spyOn(sampling, "sample"), evaluate = vi.spyOn(expression, "evaluateAst");
  try {
    expect(render('<card title="Cost">')).toContain("hc-stream-sheen");
    for (const prefix of [text, text + '<series value="{x*', text + '<series value="{x*x}"/></trend>']) {
      const html = render(prefix);
      expect(html).toContain("hc-stream-sheen");
      expect(html).not.toMatch(/hc-chart-skeleton|hc-trend-svg/);
      expect(html).toContain("Curve");
      expect(html).not.toContain("hidden branch");
    }
    const reply = done + '<card title="Next">';
    preview(reply);
    expect(render(reply)).not.toContain("hidden branch");
    expect(sample).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
    const html = render(done, false);
    expect(html).toContain("hc-trend-svg");
    expect(html).not.toMatch(/data-streaming|hc-stream-sheen|hc-streaming-tail|hc-chart-skeleton|hc-skeleton-body/);
    expect(sample).toHaveBeenCalledOnce();
  } finally { vi.restoreAllMocks(); }
});

it.each([
  '<card><carousel>' + ' '.repeat(102400),
  '<card><flashcards>' + '<flash front="A" back="B"/>'.repeat(200),
  '<card><tabs><tab label="A"><stats><stats><stat label="N" value="1"/>',
])("bounds a streaming prefix by bytes, nodes and depth", text => {
  expect(parseReply(text, { streaming: true }).issues).toContainEqual(expect.objectContaining({ code: "limit_exceeded" }));
});

it("covers each scene once and keeps the final parse and actions independent of playback", () => {
  const ids = SCENE_GROUPS.flatMap(g => g.scenes.map(([id]) => id));
  expect(ids.sort()).toEqual(DEMO_EXAMPLES_ZH.map(e => e.id).sort());
  for (const lang of ["zh", "en"] as const) for (const { id, reply } of lang === "zh" ? DEMO_EXAMPLES_ZH : DEMO_EXAMPLES) {
    const offsets = playbackOffsets(reply, lang);
    expect(offsets.at(-1)).toBe(reply.length);
    expect(offsets.every((pos, i) => pos > (offsets[i - 1] ?? 0))).toBe(true);
    const final = parseReply(reply);
    for (const offset of offsets.slice(0, -1)) {
      const segments = parseReply(reply.slice(0, offset), { streaming: true }).segments;
      for (const segment of segments) if (segment.type === "card") expect(cardSegmentCanActivate(segment)).toBe(false);
    }
    if (id === "malformed") continue;
    const closed = parseReply(reply, { streaming: true });
    expect(closed).toEqual(final);
    const actions = (parsed: typeof final) => parsed.segments.flatMap(s => s.type === "card" ? prepareCardActions(s.card).actions : []);
    expect(actions(closed)).toEqual(actions(final));
  }
});

it("keeps only an ambient overlay during streaming, even when the title is the only content", () => {
  const text = '<card title="Welcome">';
  for (const prefix of [text, text + '<item title="First"/>']) {
    const html = render(prefix);
    expect(html).toContain('aria-busy="true"');
    expect(html.match(/hc-stream-sheen/g)).toHaveLength(1);
    expect(html).not.toMatch(/hc-streaming-tail|hc-skeleton-body|hc-chart-skeleton|hc-slide-skeleton/);
    expect(render(prefix + "</card>")).not.toMatch(/data-streaming|hc-stream-sheen|aria-busy/);
  }
});

it("puts accessible carousel arrows beside the track, leaving only the count below", () => {
  const source = example("compare");
  const html = render(source, false);
  expect(html).toContain('class="hc-carousel-stage"');
  expect(html).toMatch(/hc-carousel-prev" type="button" aria-label="Previous image" disabled=""/);
  expect(html).toContain('hc-carousel-next" type="button" aria-label="Next image">');
  expect(html).toContain('<div class="hc-img-nav"><span aria-live="polite">1/4</span></div>');
  const prefix = render(source.slice(0, source.indexOf("</carousel>")));
  expect(prefix.match(/hc-carousel-arrow [^>]+disabled=""/g)).toHaveLength(2);
});
