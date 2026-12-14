import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { parseReply, cardPlainText, prepareCardActions } from "../src/index.js";
import { CardView } from "../src/react/index.js";

it("preserves literal historical prose, receipt labels and compatible selectors", () => {
  const prose = '{姓名} {placeholder} {1+2} `${n}` {{n}} {"n":1} \\{n}';
  const [segment] = parseReply(`<card title="Test">${prose}\n<button>OK {placeholder}</button></card>`).segments;
  if (segment.type !== "card") throw Error();
  expect(cardPlainText(segment.card)).toContain(prose);
  expect(prepareCardActions(segment.card).actions[0].label).toBe("OK {placeholder}");
  const html = renderToStaticMarkup(<CardView card={segment.card} />);
  for (const cls of ["hc-head", "hc-elements", "hob-btn"]) expect(html).toContain(cls);
  expect(readFileSync("styles.css", "utf8")).not.toMatch(/@layer siu/);
});
