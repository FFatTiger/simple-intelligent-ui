import { expect, it } from "vitest";
import { compileCard, evaluateCard } from "../src/formula.js";
import { parseFormula } from "../src/expression.js";
import { cardPlainText, type Card } from "../src/index.js";
const make = (content: string): Card => ({
  body: {
    elements: [
      { tag: "input", name: "n" },
      { tag: "markdown", content },
    ],
  },
});
it("checks untrimmed size, parser recursion and left-associated height", () => {
  for (const [s, x] of [
    [" ".repeat(499) + "1", " "],
    ["!".repeat(49) + "1", "!"],
    ["1+".repeat(49) + "1", "1+"],
  ]) {
    expect(parseFormula(s).ok).toBe(true);
    expect(parseFormula(x + s).ok).toBe(false);
  }
});
it("isolates immutable snapshots, input strings and total insertion budgets", () => {
  const read = (text: string, n: string) => {
    const plan = compileCard(make(text)),
      snapshot = evaluateCard(plan, { n });
    expect(Object.isFrozen(plan.card.body)).toBe(true);
    expect(Object.isFrozen(snapshot.card.body.elements[1])).toBe(true);
    expect(snapshot).toEqual(evaluateCard(plan, { n }));
    return (snapshot.card.body.elements[1] as any).content;
  };
  const n = "🐝".repeat(256);
  expect(read("{n}".repeat(32), n)).toBe(n.repeat(32));
  expect(read("{n}".repeat(33), n)).toBe("{n}".repeat(33));
  expect(read("{n}", n + "a")).toBe("—");
  expect(read("{n}".repeat(200), "a")).toBe("a".repeat(200));
  expect(read("{n}".repeat(201), "a")).toBe("{n}".repeat(201));
});
it("keeps constants and code literal and rejects dangerous or unresolved dependencies", () => {
  const card = make("{n+1} `{n}` {3} {unknown} {if(true,n,1/0)}");
  const result = evaluateCard(compileCard(card), { n: "2" });
  expect(result.card.body.elements[1]).toMatchObject({ content: "3 `{n}` {3} {unknown} 2" });
  card.body.elements.push({ tag: "calc", name: "a", value: "b" }, { tag: "calc", name: "b", value: "a" });
  expect(compileCard(card).diagnostics[0].code).toBe("cycle");
});
it("rejects chained comparisons instead of comparing a boolean", () => {
  for (const s of ["1 < x < 10", "x == 50 == 1", "n and 1 < x <= 10"])
    expect(parseFormula(s), s).toMatchObject({ ok: false, code: "chained_comparison" });
  for (const s of ["1 < x and x < 10", "a > 1 == b > 2", "(1 < x) < 10", "x > 1 ? x < 5 : x < 9", "if(x > 1, x > 2, x > 3)"])
    expect(parseFormula(s).ok, s).toBe(true);
  // Prose in braces is still a plain syntax failure
  expect(parseFormula("1 < x < 10 is the range")).toMatchObject({ ok: false, code: "syntax" });

  const card = make("{1 < n < 10}");
  card.body.elements.push({ tag: "when", test: "1 < n < 10", elements: [{ tag: "markdown", content: "In range" }] });
  const plan = compileCard(card);
  expect(plan.diagnostics).toEqual([{ code: "chained_comparison", path: "2.test" }]);
  const shown = cardPlainText(card, { mode: "current", values: { n: "50" } });
  expect(shown).not.toContain("In range");
  expect(shown).toContain("{1 < n < 10}");
});
