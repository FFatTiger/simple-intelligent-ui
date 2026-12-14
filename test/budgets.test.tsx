import { it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { parseReply, cardPlainText, validateCard, classifyCard, cardSegmentCanActivate, type Card } from "../src/index.js";
import { InlineCardMessage } from "../src/react/index.js";
import { compileCard, evaluateCard } from "../src/formula.js";
import * as sampling from "../src/sampling.js";
import * as expression from "../src/expression.js";

it("accepts 50,000 node visits and rolls back at 50,001", () => {
  // 245 operands + sum + four unary operations, for each of 200 samples.
  const card: Card = { body: { elements: [] } };
  const sum = "sum(" + Array(245).fill("1").join(",") + ")";
  card.body.elements.push(
    { tag: "slider", name: "n", label: "n" },
    {
      tag: "trend",
      series: [],
      x_field: "n",
      x_from: 0,
      x_to: 100,
      x_points: 100,
      formula_series: [{ value: "----" + sum }, { value: "----" + sum }],
    },
  );
  expect(evaluateCard(compileCard(card), { n: 0 }).enabled).toBe(true);
  card.body.elements.push({ tag: "calc", name: "extra", value: "1" });
  const snapshot = evaluateCard(compileCard(card), { n: 0 });
  expect(snapshot.enabled).toBe(false);
  expect(snapshot.diagnostics).toEqual([{ path: "body", code: "limit_exceeded" }]);
});
it("caps static and runtime diagnostics and rejects excessive source bytes", () => {
  const card: Card = {
    body: { elements: Array.from({ length: 12 }, (_, i) => ({ tag: "calc", name: `v${i}`, value: "1/0" })) },
  };
  expect(evaluateCard(compileCard(card), {}).diagnostics).toHaveLength(10);
  const segment = (n: number) =>
    parseReply("<card>" + " ".repeat(n - 13) + "</card>").issues.some((d) => d.code === "limit_exceeded");
  expect(segment(102400)).toBe(false);
  expect(segment(102401)).toBe(true);
  const normalized: Card = { body: { elements: [{ tag: "markdown", content: "" }] } };
  const e = normalized.body.elements[0];
  if (e.tag !== "markdown") throw Error();
  e.content = "a".repeat(102400 - Buffer.byteLength(JSON.stringify(normalized)));
  expect(validateCard(normalized).ok).toBe(true);
  e.content += "a";
  expect(validateCard(normalized).ok).toBe(false);
  expect(cardPlainText(normalized)).toBe("…");
});
it("keeps parsing, classification, activation checks and open previews free of evaluation and sampling", () => {
  const src =
    '<card><slider name="n" label="N"/><calc name="v" value="{n*2}"/><when test="{n>1}">Two {v}</when><trend x="n" from="0" to="100"><series value="{v}"/></trend></card>';
  const sample = vi.spyOn(sampling, "sample"),
    evaluate = vi.spyOn(expression, "evaluateAst");
  try {
    for (let i = 1; i < src.length; i++) {
      const text = src.slice(0, i),
        s = parseReply(text, { streaming: true }).segments[0];
      if (s?.type === "card") {
        classifyCard(s.card);
        cardSegmentCanActivate(s);
        renderToStaticMarkup(<InlineCardMessage streaming text={text} />);
      }
    }
    expect(parseReply(src, { streaming: true })).toEqual(parseReply(src));
    expect(sample).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
    renderToStaticMarkup(<InlineCardMessage text={src} formulas={false} />);
    expect(sample).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
    renderToStaticMarkup(<InlineCardMessage text={src} />);
    expect(sample).toHaveBeenCalledTimes(1);
    expect(evaluate).toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});
it("uses only declared, visible fields, and never samples hidden axes", () => {
  const card: Card = {
    body: {
      elements: [
        { tag: "slider", name: "n", label: "Number" },
        { tag: "trend", series: [], x_field: "n", x_from: 0, x_to: 100, formula_series: [{ value: "n" }] },
        { tag: "markdown", content: "cost {n}" },
      ],
    },
  };
  expect(cardPlainText(card, { mode: "current", values: { n: 49 }, hiddenExtraFieldKeys: ["n"] })).toBe("—\ncost —");
});
it("bounds structural depth, including step items and hidden siblings", () => {
  const card: Card = { body: { elements: Array.from({ length: 200 }, () => ({ tag: "hr" })) } };
  expect(validateCard(card).ok).toBe(true);
  card.body.elements.push({ tag: "hr" });
  expect(validateCard(card).ok).toBe(false);
  const steps = (body: string) =>
    parseReply(`<card><steps><step title="1">${body}</step><step title="2">two</step></steps></card>`).segments[0];
  expect(steps('<stats><stat label="A" value="1"/><stat label="B" value="2"/></stats>')).toMatchObject({
    interactionBroken: false,
  });
  expect(steps('<stats><stats><stat label="A" value="1"/></stats></stats>')).toMatchObject({ interactionBroken: true });
});
it("limits the successful per-plan AST cache, including byte-heavy source keys", () => {
  const spy = vi.spyOn(expression, "parseFormula");
  try {
    const defs = Array.from({ length: 60 }, (_, i) => ({
      tag: "calc" as const,
      name: `f${i}`,
      value: `'${"中".repeat(480)}${i}'`,
    }));
    defs.push({ ...defs[0], name: "firstAgain" }, { ...defs[59], name: "lastAgain" });
    compileCard({ body: { elements: defs } });
    expect(spy).toHaveBeenCalledTimes(61);
    for (const value of ["(", "0".repeat(501)]) {
      spy.mockClear();
      compileCard({ body: { elements: defs.slice(0, 4).map((d) => ({ ...d, value })) } });
      expect(spy).toHaveBeenCalledTimes(4);
    }
  } finally {
    spy.mockRestore();
  }
});
it("preserves static literals, uses numeric slots, and masks unready values", () => {
  const src = `<card><slider name="n" label="N" default="2"/>
<progress current="{n}" total="10"/>
<bars><part label="One" value="{n+2}"/><part label="Two" value="1"/></bars>
<share><part label="One" value="{n}"/><part label="Two" value="1"/></share>
<trend labels="a|b|c" values="{min(n,3)}|{n+1}|{n+2}"/>
| Expression | Code |
| --- | --- |
| {n || false} | \u0060{n}\u0060 |
</card>`;
  const s = parseReply(src).segments[0];
  if (s.type !== "card") throw Error();
  expect(s.issues).toEqual([]);
  expect(validateCard(s.card).ok).toBe(true);
  const text = cardPlainText(s.card);
  expect(text).toContain("2 / 10");
  expect(text).toContain("a 2、b 3、c 4");
  expect(text).toContain("true | `{n}`");
  expect(cardPlainText(s.card, { formulas: false })).not.toContain("0 / 10");
});

it("only caches valid expressions in the card plan", () => {
  const parse = vi.spyOn(expression, "parseFormula");
  try {
    const expressions = ["1 < x < 10", "1 < x < 10", "2 + 3", "2 + 3"];
    const plan = compileCard({ body: { elements: [
      { tag: "input", name: "x" },
      ...expressions.map((value, i) => ({ tag: "calc" as const, name: `v${i}`, value })),
    ] } });
    expect(parse.mock.calls.map(([source]) => source)).toEqual(["1 < x < 10", "1 < x < 10", "2 + 3"]);
    expect(plan.slots.slice(0, 2)).toEqual([undefined, undefined]);
    expect(plan.slots[2]).toBe(plan.slots[3]);
    expect(plan.diagnostics.map(d => d.code)).toEqual(["chained_comparison", "chained_comparison"]);
  } finally {
    parse.mockRestore();
  }
});
