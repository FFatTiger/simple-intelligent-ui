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
