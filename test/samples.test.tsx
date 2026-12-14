import { it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { cardPlainText, parseReply, validateCard } from "../src/index.js";
import { CardView } from "../src/react/index.js";
import { niceTrendTicks } from "../src/sampling.js";
const curve = '<trend x="n" from="0" to="100" points="100"><series value="{v}"/><series value="{n}"/></trend>';
it("shares the global 300 value budget, table, current point and copy", () => {
  const s = parseReply(
    `<card><slider name="n" label="N" default="37"/><calc name="v" value="{n*2}"/>${curve.repeat(2)}</card>`,
  ).segments[0];
  if (s.type !== "card") throw Error();
  expect(s.issues).toEqual([]);
  expect(validateCard(s.card).ok).toBe(true);
  const html = renderToStaticMarkup(<CardView card={s.card} />);
  expect(html.match(/<td>/g)?.length).toBeLessThanOrEqual(300);
  expect(html.match(/hc-trend-current-dot/g)).toHaveLength(4);
  expect(html).toContain('<div class="sr-only"><table>');
  expect(cardPlainText(s.card)).toContain("37 74");
});
it("bounds ticks even for adjacent large floats", () => {
  for (const [a, b] of [
    [1e16, 1e16 + 2],
    [1, 1 + Number.EPSILON],
    [0, Number.MIN_VALUE],
    [-1e308, 1e308],
  ])
    expect(niceTrendTicks(a, b).length).toBeLessThanOrEqual(12);
});
