import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { parseReply } from "../src/index.js";
import { CardView, InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.js";
const text = `<card title="Read"><tabs><tab label="A">active</tab><tab label="B">hidden copy</tab></tabs>
<details controls subtitle="one"><summary>notes</summary>text</details><details open><summary>more</summary>body</details>
<flashcards><flash front="question" back="answer" hint="hint"/><flash front="second" back="back"/></flashcards></card>`;
it.each(["open", "done"] as const)("renders local controls while %s", status => {
  const { card } = parseReply(text).segments.filter(s => s.type === "card")[0];
  const html = renderToStaticMarkup(<CardView readOnly record={{ status, card }} messages={ZH_CARD_MESSAGES} />);
  expect(html).toContain('role="tablist"');
  expect(html.match(/role="tabpanel"/g)).toHaveLength(2);
  expect(html).not.toMatch(/hidden copy|answer|second|disabled=""/);
  expect(html).toContain("question");
  expect(html).toContain("全部展开");
  expect(html).toContain('aria-controls=');
});
it("does not borrow an unrelated inline record", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text="<card><button>Answer</button></card>" records={[{ source: { itemId: "a", cardIndex: 0, digest: "old" }, card: { header: { title: "stale" }, body: { elements: [] } }, status: "open" }]} />);
  expect(html).not.toContain("stale");
  expect(html).toContain('disabled=""');
});
it("uses nice range ticks and retains the raw endpoints", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text={'<card><bars mode="range" unit="ms"><part label="A" min="3" max="9"/><part label="B" min="4" max="4"/></bars></card>'} />);
  expect(html).toContain('left:12.5%;width:75%');
  expect(html).toContain('hc-range-point');
  expect(html).toContain('3 – 9 ms');
  expect(html).toContain('data-siu-plot');
});
it("marks one action callout and removes future hints", () => {
  const html = renderToStaticMarkup(<CardView record={{ status: "done", result: { action: {}, actionId: "act-2" }, card: { body: { elements: [1, 2].map(n => ({ tag: "callout", content: "Body", tone: "success", button: { tag: "button", action_id: `act-${n}`, text: "Choose", hint: "Future" } })) } } }} />);
  expect(html.match(/hc-btn-chosen/g)).toHaveLength(1);
  expect(html).not.toContain("Future");
  expect(html).toContain("hc-callout-success");
});
it("renders explicit grid, static zero and an accessible hint", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text={'<card><stats><stat icon="clock" label="A" value="1" badge="ok"/><stat label="B" value="2"/></stats><item title="test" rating="0"/><button hint="go">OK</button></card>'} />);
  for (const token of ["hc-stats-grid", "hc-score", "0/5", "aria-describedby", "go"]) expect(html).toContain(token);
});
it.each([2, 3, 4, 6, 13])("groups %i consecutive images without rewriting the tree", n => {
  const text = `<card>${Array.from({ length: n }, (_, i) => `![${i}](https://example.org/${i}.jpg)`).join("\n")}</card>`;
  const html = renderToStaticMarkup(<InlineCardMessage text={text} />);
  expect(parseReply(text).segments.filter(s => s.type === "card")[0].card.body.elements).toHaveLength(n);
  expect(html.match(/<img /g)).toHaveLength(n === 13 ? 5 : Math.min(4, n));
  if (n === 6) expect(html).toContain("+2");
  expect(html).toContain('referrerPolicy="no-referrer"');
  expect(html).not.toContain('role="dialog"');
});
it("filters unsafe media and embedded links even for unvalidated cards", () => {
  const html = renderToStaticMarkup(<CardView card={{ body: { elements: [
    { tag: "item", title: "Bad", thumb: "javascript:bad" },
    { tag: "carousel", slides: [{ title: "A", cover: "https://a.test/x" }, { title: "B", cover: "http://unsafe.test", button: { tag: "button", text: "test", behaviors: [{ type: "open_url", default_url: "http://unsafe.test" }] } }] },
  ] } }} />);
  expect(html).toContain("data-siu-gesture");
  expect(html).toContain("Invalid link");
  expect(html).not.toMatch(/javascript:|unsafe.test/);
});

it("starts static tab and study views without motion or a hidden answer", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text={text} />);
  expect(html).not.toMatch(/data-motion=|data-direction=|data-measured=|hc-tab-pill|answer|<progress/);
  expect(html).toContain('role="progressbar" aria-valuemin="0" aria-valuenow="0" aria-valuemax="2"');
  expect(html).toContain('class="hc-deck"');
  expect(html).toContain('aria-selected="true"');
});

it.each([
  '<card paged><input name="a" label="One"/><input name="b" label="Two"/><button submit>Save</button></card>',
  '<card><steps><step title="A">One</step><step title="B">Two</step></steps></card>',
])("uses one symmetric navigation footer in %s", source => {
  const html = renderToStaticMarkup(<InlineCardMessage text={source} messages={{ pageOf: "Page {page} of {total}" }} />);
  expect(html).toMatch(/class="hc-step-footer"[^>]*><button[^>]*class="hob-btn"[^>]*disabled=""[^>]*>[^<]+<\/button><span aria-live="polite">Page 1 of 2<\/span><button[^>]*class="hob-btn hob-btn-primary"/);
});
