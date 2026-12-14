import { expect, it } from "vitest";
import { evaluateAst, parseFormula, type FormulaScopeInput } from "../src/expression.js";

function evaluate(source: string, fields: Record<string, FormulaScopeInput> = {}) {
  const parsed = parseFormula(source);
  return parsed.ok ? evaluateAst(parsed.ast, new Map(Object.entries(fields)), { ops: 50000, chars: 8192 }) : parsed;
}

it("rejects same-precedence comparisons after checking the full syntax", () => {
  for (const source of ["1 < x < 10", "x == 50 == 1", "x <= 2 > 1", "1 >= x < 2", "x != 50 === 1", "if(1, x = 1 !== 2, 0)"]) {
    expect(parseFormula(source), source).toMatchObject({ ok: false, code: "chained_comparison" });
  }
  expect(parseFormula("1 < x < 10 is the range")).toMatchObject({ ok: false, code: "syntax" });
  expect(parseFormula("1 < x < 10 +")).toMatchObject({ ok: false, code: "syntax" });
});

it("allows independent comparisons, parentheses and different precedence levels", () => {
  expect(evaluate("1 < x && x < 10", { x: 50 })).toMatchObject({ ok: true, value: false });
  expect(evaluate("1 < x && x < 10", { x: 5 })).toMatchObject({ ok: true, value: true });
  for (const source of ["(x > 1) == (x > 10)", "x > 1 == x > 10", "(1 < x) < 10", "if(x > 1, x > 2, x > 3)"]) {
    expect(evaluate(source, { x: 50 }), source).toMatchObject({ ok: true, value: true });
  }
});

it("resolves bare names in the supplied scope and only calls built-in functions", () => {
  const fields = { PI: 1, E: 2, in: 3, length: 4, random: 5, min: 6, if: 7, sin: 8, v0: 9, f_min: 10 };
  expect(evaluate("PI + E + in + length + random + min + if + sin + v0 + f_min", fields)).toMatchObject({ ok: true, value: 55 });
  expect(evaluate("min(min, if(if > 1, 2, 3))", fields)).toMatchObject({ ok: true, value: 2 });
  for (const name of ["PI", "E", "random()", "fac(3)", "hypot(3, 4)"]) expect(evaluate(name).ok, name).toBe(false);
});

it("distinguishes syntax errors from invalid function names and arity", () => {
  for (const source of [
    "x = 1; x", "[1, 2]", "x.y", "x[0]", "3!", "a || ", "(1)(2)", "1, 2", "1 /* c */", "min(1 2)", "min(1,)",
    "!", "(!)", "2 * ! * 3", "x !y", "()", "(1", "1)", "'a", "call foo(x)",
  ]) expect(parseFormula(source), source).toMatchObject({ ok: false, code: "syntax" });
  expect(parseFormula("foo(x)")).toMatchObject({ ok: false, code: "unknown_function" });
  expect(parseFormula("if(1, 2)")).toMatchObject({ ok: false, code: "arity" });
  expect(parseFormula("min()")).toMatchObject({ ok: false, code: "arity" });
});

it("preserves text semantics and skips untaken branches", () => {
  const fields = { n: "12.5", zip: "007", hole: { status: "empty" } } as const;
  expect(evaluate("n + 1", fields)).toMatchObject({ ok: true, value: 13.5 });
  expect(evaluate("'0' + 5", fields)).toMatchObject({ ok: true, value: "05" });
  expect(evaluate("zip", fields)).toMatchObject({ ok: true, value: "007" });
  expect(evaluate("zip ? zip + ' 号' : hole", fields)).toMatchObject({ ok: true, value: "007 号" });
  expect(evaluate("if(true, 1, hole)", fields)).toMatchObject({ ok: true, value: 1 });
  expect(evaluate("if(hole > 1, 1, 2)", fields)).toMatchObject({ ok: false, kind: "empty" });
  expect(evaluate("false && hole", fields)).toMatchObject({ ok: true, value: false });
  expect(evaluate("true || hole", fields)).toMatchObject({ ok: true, value: true });
  expect(evaluate("round(1.23456, 4) + '元'")).toMatchObject({ ok: true, value: "1.2346元" });
});
