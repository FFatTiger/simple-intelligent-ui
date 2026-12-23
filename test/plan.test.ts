import { expect, it } from "vitest";
import { compileCard, evaluateCard } from "../src/formula.js";
import { parseFormula } from "../src/expression.js";
import { parseReply, type Card } from "../src/index.js";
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

it("lets a field or calc share its name with a formula function", () => {
  const [segment] = parseReply('<card><input name="max" type="number" label="Max"/><input name="b" type="number" label="B"/><calc name="avg" value="{round(avg(max, b), 0)}"/><stat label="Average" value="{avg}"/></card>').segments;
  if (segment?.type !== "card") throw new Error("no card");
  expect(segment.issues).toEqual([]);
  expect(JSON.stringify(evaluateCard(compileCard(segment.card), { max: 3, b: 6 }).card)).toContain('"value":"5"');
});
