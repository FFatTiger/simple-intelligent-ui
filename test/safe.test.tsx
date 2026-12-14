import { it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cardPlainText, parseReply, type Card } from "../src/index.js";
import { CardView } from "../src/react/index.js";
const card: Card = {
  body: {
    elements: [
      { tag: "input", name: "note" },
      { tag: "markdown", content: "**Result {note}** [safe](https://example.org)" },
    ],
  },
};
it("keeps dynamic data out of syntax and render callbacks", () => {
  const renderMarkdown = vi.fn(),
    values = { note: "![test](https://other.test) <badge>x</badge> **" };
  const html = renderToStaticMarkup(<CardView renderMarkdown={renderMarkdown} record={{ status: "open", card, values }} />);
  expect(renderMarkdown).not.toHaveBeenCalled();
  expect(html).toContain("<strong>![test]");
  expect(html).not.toContain("<img");
  expect(html).toContain("<a href=");
  expect(cardPlainText(card, { mode: "current", values, hiddenExtraFieldKeys: ["note"] })).not.toContain("other.test");
});
it("disables evaluation with secrets, skeletons or explicit policy", () => {
  const calc: Card = {
    body: {
      elements: [
        { tag: "calc", name: "x", value: "1+2" },
        { tag: "markdown", content: "value {x}" },
      ],
    },
  };
  for (const props of [{ formulas: false }, { skeleton: true }])
    expect(renderToStaticMarkup(<CardView card={calc} {...props} />)).toContain("value {x}");
  calc.body.elements.push({ tag: "input", name: "secret", input_type: "password" });
  expect(cardPlainText(calc)).toContain("value {x}");
});
it("allows an inline badge and one trailing action", () => {
  const s = parseReply(
    '<card><callout>Try <badge tone="success">OK</badge> <badge text="X"/><button>Go</button></callout></card>',
  ).segments[0];
  if (s.type !== "card") throw Error();
  expect(s.interactionBroken).toBe(false);
  expect(cardPlainText(s.card)).toContain("Try [OK] [X] Go");
});
it("mounts only the selected panel and copies all steps", () => {
  const s = parseReply(
    '<card><steps initial="2"><step title="A">First text</step><step title="B">Next text</step></steps></card>',
  ).segments[0];
  if (s.type !== "card") throw Error();
  const html = renderToStaticMarkup(<CardView card={s.card} />);
  expect(html).toContain("hc-step-footer");
  expect(html).not.toContain("First text");
  expect(html).toContain("Next text");
  expect(cardPlainText(s.card)).toContain("First text");
});
it("retains the calculation denial when a rejected password field is removed", () => {
  const s = parseReply('<card><input name="p" type="password"/><calc name="v" value="{1+2}"/>answer {v}</card>').segments[0];
  if (s.type !== "card") throw Error();
  expect(s.interactionBroken).toBe(true);
  expect(cardPlainText(JSON.parse(JSON.stringify(s.card)))).toContain("answer {v}");
});
