import { describe, expect, it } from "vitest";
import {
  evaluateCardFormulas,
  evaluateFormula,
  formatFormulaValue,
  MAX_FORMULA_DEPTH,
  MAX_FORMULA_LENGTH,
  MAX_FORMULAS_PER_CARD,
  parseFormula,
  type FormulaScopeEntry,
} from "../src/formula.ts";
import type { Card } from "../src/types.ts";

function scopeOf(entries: Record<string, number | string | boolean | null | undefined>): Map<string, FormulaScopeEntry> {
  const map = new Map<string, FormulaScopeEntry>();
  for (const [k, v] of Object.entries(entries)) {
    if (v === null || v === undefined || v === "") map.set(k, { status: "empty" });
    else map.set(k, { status: "value", value: v });
  }
  return map;
}

function evalNum(expr: string, scope: Map<string, FormulaScopeEntry> = new Map()): number {
  const res = evaluateFormula(expr, scope);
  expect(res.ok, `expected "${expr}" to succeed, got ${JSON.stringify(res)}`).toBe(true);
  if (!res.ok) throw new Error(res.reason);
  expect(typeof res.value).toBe("number");
  return res.value as number;
}

describe("src/formula.ts — parser & interpreter", () => {
  it("parses and evaluates numbers, scientific notation, strings, booleans, and Unicode identifiers", () => {
    expect(evalNum("42")).toBe(42);
    expect(evalNum("3.14")).toBeCloseTo(3.14);
    expect(evalNum(".5")).toBe(0.5);
    expect(evalNum("1e3")).toBe(1000);
    expect(evalNum("2.5E-2")).toBeCloseTo(0.025);
    expect(evalNum("1e+2")).toBe(100);

    const str1 = evaluateFormula("'hello'", new Map());
    expect(str1).toMatchObject({ ok: true, value: "hello" });
    const str2 = evaluateFormula('"a\\"b"', new Map());
    expect(str2).toMatchObject({ ok: true, value: 'a"b' });

    const bool1 = evaluateFormula("true", new Map());
    expect(bool1).toMatchObject({ ok: true, value: true });
    const bool2 = evaluateFormula("false", new Map());
    expect(bool2).toMatchObject({ ok: true, value: false });

    const uni = evalNum("天数 * 单价_元", scopeOf({ 天数: 7, 单价_元: 120 }));
    expect(uni).toBe(840);
  });

  it("handles operator precedence, right-associative power, unary minus, and full-width/math variants", () => {
    expect(evalNum("2 + 3 * 4")).toBe(14);
    expect(evalNum("(2 + 3) * 4")).toBe(20);
    expect(evalNum("10 - 3 - 2")).toBe(5);
    expect(evalNum("10 % 3")).toBe(1);
    expect(evalNum("2 ^ 3 ^ 2")).toBe(512);
    expect(evalNum("2 ** 3 ** 2")).toBe(512);
    expect(evalNum("-2 ^ 2")).toBe(-4);
    expect(evalNum("(-2) ^ 2")).toBe(4);
    expect(evalNum("2 ^ -3")).toBeCloseTo(0.125);
    expect(evalNum("--5")).toBe(5);

    // Full-width & math symbols: × ÷ － （ ） ，
    expect(evalNum("（10 － 2） × 3 ÷ 4")).toBe(6);
    expect(evalNum("min（10， 3， 7）")).toBe(3);
  });

  it("supports comparisons (=, ==, ===, !=, !==, <, <=, >, >=), logic (&&, ||, !, and/or/not), and ternary", () => {
    expect(evaluateFormula("2 = 2", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("2 == 2", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("2 === 2", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("2 != 3", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("2 !== 3", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("2 < 3 && 3 <= 3", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("5 > 3 and not (2 >= 4)", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("false or true", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("!false", new Map())).toMatchObject({ ok: true, value: true });

    // Short-circuiting prevents division by zero
    expect(evaluateFormula("false && (1 / 0 > 0)", new Map())).toMatchObject({ ok: true, value: false });
    expect(evaluateFormula("true || (1 / 0 > 0)", new Map())).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("x == 0 ? 0 : 10 / x", scopeOf({ x: 0 }))).toMatchObject({ ok: true, value: 0 });
    expect(evaluateFormula("x > 10 ? 'high' : x > 5 ? 'mid' : 'low'", scopeOf({ x: 7 }))).toMatchObject({ ok: true, value: "mid" });
  });

  it("supports exactly the 14 built-in functions and rejects unknown functions", () => {
    expect(evalNum("min(5, 2, 9)")).toBe(2);
    expect(evalNum("max(5, 2, 9)")).toBe(9);
    expect(evalNum("round(3.456)")).toBe(3);
    expect(evalNum("round(3.456, 2)")).toBeCloseTo(3.46);
    expect(evalNum("floor(3.9)")).toBe(3);
    expect(evalNum("ceil(3.1)")).toBe(4);
    expect(evalNum("abs(-7.5)")).toBe(7.5);
    expect(evalNum("sqrt(16)")).toBe(4);
    expect(evalNum("pow(2, 10)")).toBe(1024);
    expect(evalNum("exp(1)")).toBeCloseTo(Math.E);
    expect(evalNum("ln(exp(3))")).toBeCloseTo(3);
    expect(evalNum("log10(1000)")).toBeCloseTo(3);
    expect(evalNum("sum(1, 2, 3, 4)")).toBe(10);
    expect(evalNum("avg(2, 4, 6)")).toBe(4);
    expect(evaluateFormula("if(x == 0, 0, 100 / x)", scopeOf({ x: 0 }))).toMatchObject({ ok: true, value: 0 });
    expect(evaluateFormula("if(x > 0, 'pos', 'nonpos')", scopeOf({ x: 5 }))).toMatchObject({ ok: true, value: "pos" });

    // Unknown functions rejected
    const badFn = evaluateFormula("eval('1+1')", new Map());
    expect(badFn.ok).toBe(false);
    const badFn2 = evaluateFormula("sin(1)", new Map());
    expect(badFn2.ok).toBe(false);
  });

  it("resolves identifiers via an own-property-safe Map (constructor / __proto__ / toString are unknown)", () => {
    for (const dangerous of ["constructor", "__proto__", "toString", "valueOf", "hasOwnProperty", "prototype"]) {
      const res = evaluateFormula(dangerous, new Map());
      expect(res.ok, `${dangerous} must not resolve from Object.prototype`).toBe(false);
      if (!res.ok) expect(res.kind).toBe("error");
    }
  });

  it("lets fields share a name with functions and well-known constants, and exposes no constants of its own", () => {
    const scope = scopeOf({ PI: 1, E: 2, in: 3, length: 4, random: 5, min: 6, if: 7, sin: 8, v0: 9, f_min: 10 });
    expect(evalNum("PI + E + in + length + random + min + if + sin + v0 + f_min", scope)).toBe(55);
    expect(evalNum("min(min, if(if > 1, 2, 3))", scope)).toBe(2);
    for (const name of ["PI", "E", "random()", "fac(3)", "hypot(3, 4)"]) {
      expect(evaluateFormula(name, new Map()).ok, name).toBe(false);
    }
  });

  it("rejects syntax outside the formula language", () => {
    for (const expr of ["x = 1; x", "[1, 2]", "x.y", "x[0]", "3!", "a || ", "(1)(2)", "1, 2", "1 /* c */", "min(1 2)", "min(1,)", "!", "(!)", "2 * ! * 3", "x !y", "()", "(1", "1)", "'a"]) {
      expect(parseFormula(expr), expr).toMatchObject({ ok: false, code: "syntax" });
    }
    // A brace that isn't a formula stays literal even when it mentions something that looks like a call
    expect(parseFormula("call foo(x)")).toMatchObject({ ok: false, code: "syntax" });
    expect(parseFormula("foo(x)")).toMatchObject({ ok: false, code: "unknown_function" });
    expect(parseFormula("if(1, 2)")).toMatchObject({ ok: false, code: "arity" });
    expect(parseFormula("min()")).toMatchObject({ ok: false, code: "arity" });
  });

  it("rejects chained comparisons instead of silently comparing a boolean", () => {
    const scope = scopeOf({ x: 50 });
    expect(evaluateFormula("1 < x < 10", scope)).toMatchObject({ ok: false, code: "chained_comparison" });
    expect(evaluateFormula("x == 50 == 1", scope)).toMatchObject({ ok: false, code: "chained_comparison" });
    // Prose in braces stays prose, whatever it contains
    expect(parseFormula("1 < x < 10 is the range")).toMatchObject({ ok: false, code: "syntax" });
    expect(evaluateFormula("1 < x && x < 10", scope)).toMatchObject({ ok: true, value: false });
    expect(evaluateFormula("(x > 1) == (x > 10)", scope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("x > 1 == x > 10", scope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("(1 < x) < 10", scope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("if(x > 1, x > 2, x > 3)", scope)).toMatchObject({ ok: true, value: true });
  });

  it("keeps string literals as text, text fields numeric only when they look like numbers, and only evaluates the taken branch", () => {
    const text = (value: string): FormulaScopeEntry => ({ status: "value", value, fromText: true });
    const scope = new Map<string, FormulaScopeEntry>([["n", text("12.5")], ["zip", text("007")], ["hole", { status: "empty" }]]);
    expect(evaluateFormula("n + 1", scope)).toMatchObject({ ok: true, value: 13.5 });
    expect(evaluateFormula("'0' + 5", scope)).toMatchObject({ ok: true, value: "05" });
    expect(evaluateFormula("zip", scope)).toMatchObject({ ok: true, value: "007" });
    expect(evaluateFormula("zip ? zip + ' 号' : ''", scope)).toMatchObject({ ok: true, value: "007 号" });
    expect(evaluateFormula("if(true, 1, hole)", scope)).toMatchObject({ ok: true, value: 1 });
    expect(evaluateFormula("if(hole > 1, 1, 2)", scope)).toMatchObject({ ok: false, kind: "empty" });
    expect(evaluateFormula("round(1.23456, 4) + '元'", scope)).toMatchObject({ ok: true, value: "1.2346元" });
  });

  it("rejects non-finite results and enforces length and depth limits", () => {
    expect(evaluateFormula("1 / 0", new Map())).toMatchObject({ ok: false, kind: "error" });
    expect(evaluateFormula("1 % 0", new Map())).toMatchObject({ ok: false, kind: "error" });
    expect(evaluateFormula("sqrt(-1)", new Map())).toMatchObject({ ok: false, kind: "error" });
    expect(evaluateFormula("ln(0)", new Map())).toMatchObject({ ok: false, kind: "error" });
    expect(evaluateFormula("log10(-5)", new Map())).toMatchObject({ ok: false, kind: "error" });
    expect(evaluateFormula("1e308 * 10", new Map())).toMatchObject({ ok: false, kind: "error" });

    // Length > 500
    const longExpr = "1" + " + 1".repeat(200);
    expect(longExpr.length).toBeGreaterThan(MAX_FORMULA_LENGTH);
    const longRes = parseFormula(longExpr);
    expect(longRes.ok).toBe(false);
    if (!longRes.ok) expect(longRes.code).toBe("too_long");

    // Depth > 50
    const deepExpr = "(".repeat(MAX_FORMULA_DEPTH + 5) + "1" + ")".repeat(MAX_FORMULA_DEPTH + 5);
    const deepRes = parseFormula(deepExpr);
    expect(deepRes.ok).toBe(false);
    if (!deepRes.ok) expect(deepRes.code).toBe("too_deep");
  });

  it("formats numbers with up to 2 decimals, grouping >= 1000, significant digits for small numbers, and explicit round() wins", () => {
    const fmt = (expr: string, scope: Map<string, FormulaScopeEntry> = new Map()) => {
      const res = evaluateFormula(expr, scope);
      if (!res.ok) throw new Error(res.reason);
      return formatFormulaValue(res);
    };
    expect(fmt("1200")).toBe("1,200");
    expect(fmt("1234.567")).toBe("1,234.57");
    expect(fmt("999")).toBe("999");
    expect(fmt("0.1 + 0.2")).toBe("0.3");
    expect(fmt("0.001234")).toBe("0.00123");
    expect(fmt("0.0005")).toBe("0.0005");
    expect(fmt("round(1.23456, 3)")).toBe("1.235");
    expect(fmt("round(0.001234, 2)")).toBe("0");
    expect(fmt("round(1234.567, 0)")).toBe("1,235");
    expect(fmt("-0")).toBe("0");
  });

  it("evaluates calcs by dependency order (not written order), isolates cycles, and handles numeric coercion", () => {
    const card: Card = {
      schema: "2.0",
      body: {
        elements: [
          // Written BEFORE calc `base` and slider `gb`
          { tag: "calc", name: "annual", value: "monthly * 12" } as any,
          { tag: "calc", name: "monthly", value: "gb * rate * (1 - 0.1 * vip)" } as any,
          // Cycle between cycA and cycB must NOT break `annual` or `monthly`
          { tag: "calc", name: "cycA", value: "cycB + 1" } as any,
          { tag: "calc", name: "cycB", value: "cycA + 1" } as any,
          { tag: "slider", name: "gb", min: 0, max: 1000, default_value: 100 } as any,
          { tag: "input", name: "rate", default_value: "0.5" }, // plain text input with numeric text
          { tag: "checker", name: "vip", text: "VIP", checked: true },
          { tag: "input", name: "empty_num", input_type: "number" },
        ],
      },
    };
    const ctx = evaluateCardFormulas(card, { gb: 100, rate: "0.5", vip: true });
    expect(ctx.evalFormula("monthly")).toMatchObject({ ok: true, value: 45 });
    expect(ctx.evalFormula("annual")).toMatchObject({ ok: true, value: 540 });

    // Cycle members error, rest unaffected
    const cyc = ctx.evalFormula("cycA");
    expect(cyc.ok).toBe(false);
    if (!cyc.ok) expect(cyc.kind).toBe("error");
    expect(ctx.issues.some((i) => i.code === "formula_cycle")).toBe(true);

    // Empty field -> empty (no value), renders "—"
    const emptyRes = ctx.evalFormula("empty_num + 1");
    expect(emptyRes.ok).toBe(false);
    if (!emptyRes.ok) expect(emptyRes.kind).toBe("empty");
    expect(ctx.evalTemplate("Val: {empty_num + 1}").text).toBe("Val: —");
  });

  it("leaves literal non-formula braces untouched and never evaluates inside code spans or code fences", () => {
    const card: Card = {
      schema: "2.0",
      body: {
        elements: [{ tag: "input", name: "x", input_type: "number", default_value: 5 }],
      },
    };
    const ctx = evaluateCardFormulas(card, { x: 5 });
    const md = [
      "Result is {x * 2} and literal {foo: 1} stays.",
      "Inline code `{x * 2}` stays.",
      "```js",
      "const a = {x * 2};",
      "```",
    ].join("\n");
    const out = ctx.evalTemplate(md, { respectMarkdownCode: true });
    expect(out.text).toBe([
      "Result is 10 and literal {foo: 1} stays.",
      "Inline code `{x * 2}` stays.",
      "```js",
      "const a = {x * 2};",
      "```",
    ].join("\n"));
    expect(out.issues).toEqual([]);
  });

  it("enforces the 200 formulas per card limit", () => {
    const calcs = Array.from({ length: MAX_FORMULAS_PER_CARD + 5 }, (_, idx) => ({
      tag: "calc",
      name: `c_${idx}`,
      value: `${idx} + 1`,
    }));
    const card: Card = { schema: "2.0", body: { elements: calcs as any } };
    const ctx = evaluateCardFormulas(card, {});
    expect(ctx.issues.some((i) => i.code === "too_many_formulas")).toBe(true);
  });

  it("accepts plain number, string, and boolean scope values in evaluateFormula without throwing", () => {
    const plainScope = new Map<string, any>([
      ["a", 2],
      ["label", "ok"],
      ["flag", true],
      ["numText", "12.5"],
    ]);
    expect(evaluateFormula("a = 2", plainScope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("a + 3", plainScope)).toMatchObject({ ok: true, value: 5 });
    expect(evaluateFormula('label == "ok"', plainScope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("flag && a > 1", plainScope)).toMatchObject({ ok: true, value: true });
    expect(evaluateFormula("numText * 2", plainScope)).toMatchObject({ ok: true, value: 25 });

    // Missing identifier in comparison still returns unknown_ident error
    const missing = evaluateFormula("missing = 2", plainScope);
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.kind).toBe("error");
      if (missing.kind === "error") expect(missing.code).toBe("unknown_ident");
    }

    // Malformed entry does not crash with TypeError
    const malformed = new Map<string, any>([["bad", { bogus: true }]]);
    const badRes = evaluateFormula("bad = 2", malformed);
    expect(badRes.ok).toBe(false);
  });
});
