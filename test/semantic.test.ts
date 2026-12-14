import { expect, it } from "vitest";
import { cardPlainText, classifyCard, describeCardActions, MAX_CARD_BYTES, parseReply, prepareCardActions, validateCard, type Card, checkNumericFieldValue } from "../src/index.js";
import { sliderScale } from "../src/numeric-fields.js";
import { safeHttps } from "../src/semantic.js";
const parse = (body: string) => parseReply(`<card>${body}</card>`).segments.filter(s => s.type === "card")[0]!;
const slide = (title: string) => `<slide title="${title}" cover="https://example.org/cover.jpg"><button>Pick</button></slide>`;
const button = '<button submit>Send</button>';
const fields = '<input label="Name" name="n"/><rating label="Stars" name="r"/>';
const samples = [
  `<carousel>${slide("A")}${slide("B")}</carousel>`,
  '<tabs><tab label="A"><item title="fake > </card>"/></tab><tab label="B">second</tab></tabs>',
  '<checklist reset="false"><toggle label="A" name="a"/><toggle name="b" label="B" checked/></checklist>',
  '<stats><stat label="A" value="1"/><stat label="B" value="2"/></stats>',
  '<flashcards><flash front="a" back="b"/><flash front="c" back="d"/></flashcards>',
  '<collage>![a](https://a.com)\n![b](https://b.com)</collage>',
  `<form name="q" paged>${fields}${button}</form>`,
  '<bars mode="range"><part label="A" min="3" max="9"/><part label="B" min="4" max="7"/></bars>',
];
it.each(samples)("keeps every progressive prefix of %s read-only", body => {
  const complete = parse(body);
  expect(complete.issues).toEqual([]);
  expect(validateCard(complete.card)).toMatchObject({ ok: true });
  let started = false;
  for (let i = 0; i < body.length; ++i) {
    const segment = parseReply("<card>" + body.slice(0, i), { streaming: true }).segments[0];
    expect(segment, String(i)).toMatchObject({ streaming: true, closed: false, issues: [] });
    if (segment.type !== "card") throw Error();
    expect(segment.card.body.elements.some(e => e.tag === "button")).toBe(false);
    if (segment.card.body.elements.length) started = true;
    else expect(started, String(i)).toBe(false);
  }
  expect(started).toBe(true);
});
it("previews paged fields and withholds partial images and quoted fake card tags", () => {
  expect(parseReply(`<card paged>${fields}${button}`, { streaming: true }).segments[0]).toMatchObject({
    streaming: true, card: { body: { elements: [{ tag: "input" }, { tag: "rating" }] } },
  });
  for (const source of ['<card>![ok](https://a.com)\n![pending](https://a', '<card><slider label="foo > </card>" min="-']) {
    expect(parseReply(source, { streaming: true }).segments[0]).toMatchObject({ streaming: true, card: { body: { elements: [] } } });
  }
  expect(parseReply(`<card paged>${fields}${button}</card>`).issues).toEqual([]);
});
it.each([`<form paged>${fields}<button primary>S</button></form>`, `<tabs><tab label="1">${button}</tab><tab label="2">B</tab></tabs>`, '<flash front="f" back="b"/>', '<slide><button>bad</button></slide>', '<callout><button>x</button>trailing</callout>', '<rating label="A" name="r" default="4.2"/>', '<slider name="__proto__" label="a"/>', '<slider name="a" label="a" step="1e-1"/>', '<slider name="a" label="a" step="3"/>', '<rating name="a" label="A"/><input name="a"/>'])("blocks %s", body => expect(parse(body).interactionBroken).toBe(true));
it("uses integer indices and strict rating checks", () => {
  expect(sliderScale({ step: 0.1 })?.value(3)).toBe(0.3);
  for (const value of [0.11, 0.30000000000000004, "1", Infinity, null]) expect(checkNumericFieldValue({ tag: "slider", step: 0.1 }, value, { strict: true })).toBeTruthy();
  expect(checkNumericFieldValue({ tag: "rating", required: true }, "", { strict: true })).toBe("required");
  expect(checkNumericFieldValue({ tag: "rating", required: true }, "", { strict: false })).toBeUndefined();
});
it("assigns only reply buttons and preserves old numbering gaps", () => {
  const card = parse(`<callout title="C">Body<button url="http://bad">Bad</button></callout>${samples[0]}`).card;
  expect(prepareCardActions(card).actions.map(a => [a.id, a.itemTitle])).toEqual([["act-1", "A"], ["act-2", "B"]]);
  expect(describeCardActions(card).map(a => a.id)).toEqual(["act-2", "act-3"]);
  expect(classifyCard(card)).toBe("question");
  expect(cardPlainText(card)).not.toContain("https:");
});
it.each(["javascript:x", "data:image/png,x", "//foo", "http://foo", "https:///foo", "https://@foo", "https://user:p@foo", "https://foo\\bar", "https://x\ny", "https://foo bar"])("blocks URL %s", url => {
  expect(safeHttps(url)).toBe(false);
  const input = { body: { elements: [{ tag: "callout", content: "x", button: { tag: "button", text: "Open", behaviors: [{ type: "open_url", default_url: url }] } }] } };
  expect(validateCard(input)).toMatchObject({ ok: false, error: { path: "body.elements[0].button.behaviors[0].default_url" } });
});
it("checks exact byte and node budgets on JSON and inline cards", () => {
  const n = MAX_CARD_BYTES - Buffer.byteLength(JSON.stringify(parse("x").card)) + 1;
  for (const over of [0, 1]) {
    const body = "x".repeat(n + over);
    expect(parse(body).interactionBroken).toBe(!!over);
    expect(validateCard({ schema: "2.0", body: { elements: [{ tag: "markdown", content: body }] } }).ok).toBe(!over);
    const card: Card = { body: { elements: [...parse(samples[0]).card.body.elements, ...Array(195 + over).fill({ tag: "hr" })] } };
    expect(validateCard(card).ok).toBe(!over);
    expect(parse(samples[0] + '<item title="a"/>'.repeat(195 + over)).interactionBroken).toBe(!!over);
  }
});
it.each([1, 2, 6, 7, 30, 31])("enforces tab and checklist bounds for %i", n => {
  const nodes = Array.from({ length: n }, (_, i) => i);
  const tabs = parse(`<tabs>${nodes.map(i => `<tab label="${i}">ok</tab>`).join("")}</tabs>`);
  const list = parse(`<checklist>${nodes.map(i => `<toggle label="x" name="x${i}"/>`).join("")}</checklist>`);
  expect(tabs.issues.length === 0).toBe(n >= 2 && n <= 6);
  expect(list.issues.length === 0).toBe(n >= 2 && n <= 30);
});
it("keeps callout code literal and blocks button escape", () => {
  for (const source of ['`<button>b</button>`', '```xml\n<button>B</button>\n```', '\\<button>Example\\</button>', '|a|\n|---|\n|<button>B</button>|']) {
    expect(classifyCard(parse(`<callout>\n${source}\n</callout>`).card)).toBe("display");
  }
  expect(parseReply('<card><callout>Text\n<button>X</button>', { streaming: true }).segments[0]).toMatchObject({ card: { body: { elements: [{ tag: "callout", content: "Text" }] } } });
});
it("rejects cycles, nonfinite values, action collisions and deep extensions", () => {
  const obj: any = { tag: "div", text: "x" }; obj.self = obj;
  const wrapper = (child: any) => ({ tag: "collapsible_panel", header: { title: "S" }, elements: [child] });
  const btn = { tag: "button", text: "A", action_id: "id" };
  for (const elements of [[obj], [{ tag: "hr", x: Infinity }], [btn, btn], [wrapper(wrapper(wrapper(wrapper(parse(samples[7]).card.body.elements[0]))))]]) expect(validateCard({ body: { elements } }).ok).toBe(false);
});
