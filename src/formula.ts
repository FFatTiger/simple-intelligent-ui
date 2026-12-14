/**
 * 卡片算式引擎：词法分析 + Pratt 解析器 + AST 求值器（绝不使用 eval / new Function）。
 * 支持独立求值、卡片级按依赖顺序求值中间量（<calc>）、模板插值（{…}）以及曲线采样。
 */
import type { Card, CardElement, CardText } from "./types.js";

export const MAX_FORMULA_LENGTH = 500;
export const MAX_FORMULAS_PER_CARD = 200;
export const MAX_FORMULA_DEPTH = 50;

export const FORMULA_FUNCTIONS = [
  "min", "max", "round", "floor", "ceil", "abs", "sqrt", "pow", "exp", "ln", "log10", "sum", "avg", "if",
] as const;

export type FormulaFunctionName = (typeof FORMULA_FUNCTIONS)[number];

const FUNCTION_ARITY = new Map<string, { min: number; max: number }>([
  ["min", { min: 1, max: Infinity }],
  ["max", { min: 1, max: Infinity }],
  ["round", { min: 1, max: 2 }],
  ["floor", { min: 1, max: 1 }],
  ["ceil", { min: 1, max: 1 }],
  ["abs", { min: 1, max: 1 }],
  ["sqrt", { min: 1, max: 1 }],
  ["pow", { min: 2, max: 2 }],
  ["exp", { min: 1, max: 1 }],
  ["ln", { min: 1, max: 1 }],
  ["log10", { min: 1, max: 1 }],
  ["sum", { min: 1, max: Infinity }],
  ["avg", { min: 1, max: Infinity }],
  ["if", { min: 3, max: 3 }],
]);

export type FormulaValue = number | string | boolean;

export type FormulaAst =
  | { type: "number"; value: number }
  | { type: "string"; value: string }
  | { type: "boolean"; value: boolean }
  | { type: "ident"; name: string }
  | { type: "unary"; op: "-" | "+" | "!"; arg: FormulaAst }
  | {
      type: "binary";
      op: "+" | "-" | "*" | "/" | "%" | "^" | "==" | "!=" | "<" | "<=" | ">" | ">=" | "&&" | "||";
      left: FormulaAst;
      right: FormulaAst;
    }
  | { type: "ternary"; cond: FormulaAst; then: FormulaAst; else: FormulaAst }
  | { type: "call"; name: FormulaFunctionName; args: FormulaAst[] };

export type FormulaParseErrorCode = "too_long" | "too_deep" | "syntax" | "unknown_function" | "arity" | "chained_comparison";

export type FormulaParseResult =
  | { ok: true; ast: FormulaAst; refs: string[] }
  | { ok: false; code: FormulaParseErrorCode; error: string };

export type FormulaScopeEntry =
  | { status: "value"; value: FormulaValue; fromText?: boolean; explicitDecimals?: number }
  | { status: "empty"; reason?: string }
  | { status: "error"; code: string; reason: string };

/** evaluateFormula / evaluateAst 允许直接传入原始值或完整的 FormulaScopeEntry。 */
export type FormulaScopeInput = FormulaScopeEntry | FormulaValue;

export interface FormulaEvalOk {
  ok: true;
  value: FormulaValue;
  fromText?: boolean;
  explicitDecimals?: number;
}

export interface FormulaEvalEmpty {
  ok: false;
  kind: "empty";
  reason: string;
}

export interface FormulaEvalError {
  ok: false;
  kind: "error";
  code: string;
  reason: string;
}

export type FormulaEvalResult = FormulaEvalOk | FormulaEvalEmpty | FormulaEvalError;

export interface FormulaIssue {
  severity: "warning" | "error";
  code: string;
  message: string;
}

const PLAIN_NUMBER_RE = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const IDENT_START_RE = /[\p{L}_]/u;
const IDENT_PART_RE = /[\p{L}\p{N}_]/u;
const DIGIT_RE = /[0-9]/;

export function isPlainNumberText(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed || !PLAIN_NUMBER_RE.test(trimmed)) return false;
  return Number.isFinite(Number(trimmed));
}

export function isValidFormulaIdentifier(name: string): boolean {
  if (!name) return false;
  let first = true;
  for (const ch of name) {
    if (first) {
      if (!IDENT_START_RE.test(ch)) return false;
      first = false;
    } else if (!IDENT_PART_RE.test(ch)) {
      return false;
    }
  }
  return !first;
}

/** 剥掉算式属性最外层成对的 `{...}`（如 `value="{a + b}"` → `a + b`），保留裸算式 `a + b`。 */
export function unwrapFormulaBraces(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && trimmed[0] === "{" && trimmed[trimmed.length - 1] === "}") {
    // 确认第一个 `{` 与最后一个 `}` 配对，避免把 `{a} + {b}` 误剥成 `a} + {b`
    const close = findClosingBrace(trimmed, 0);
    if (close === trimmed.length - 1) return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/** 从 `src[openIndex] === '{'` 找匹配的 `}`，跳过引号内字符。 */
export function findClosingBrace(src: string, openIndex: number): number {
  let quote: string | null = null;
  let depth = 0;
  for (let i = openIndex; i < src.length; i += 1) {
    const ch = src[i]!;
    if (quote) {
      if (ch === "\\" && i + 1 < src.length) { i += 1; continue; }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; continue; }
    if (ch === "{") { depth += 1; continue; }
    if (ch === "}") {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

type TokenKind =
  | "number"
  | "string"
  | "boolean"
  | "ident"
  | "op"
  | "lparen"
  | "rparen"
  | "comma"
  | "question"
  | "colon"
  | "eof";

interface Token {
  kind: TokenKind;
  value: string;
  num?: number;
  bool?: boolean;
  pos: number;
}

function tokenize(input: string): { ok: true; tokens: Token[] } | { ok: false; error: string } {
  const tokens: Token[] = [];
  const len = input.length;
  let i = 0;
  while (i < len) {
    const ch = input[i]!;
    if (/\s/.test(ch)) { i += 1; continue; }

    // 全角与数学符号归一
    if (ch === "(" || ch === "（") { tokens.push({ kind: "lparen", value: "(", pos: i }); i += 1; continue; }
    if (ch === ")" || ch === "）") { tokens.push({ kind: "rparen", value: ")", pos: i }); i += 1; continue; }
    if (ch === "," || ch === "，") { tokens.push({ kind: "comma", value: ",", pos: i }); i += 1; continue; }
    if (ch === "?") { tokens.push({ kind: "question", value: "?", pos: i }); i += 1; continue; }
    if (ch === ":") { tokens.push({ kind: "colon", value: ":", pos: i }); i += 1; continue; }
    if (ch === "×") { tokens.push({ kind: "op", value: "*", pos: i }); i += 1; continue; }
    if (ch === "÷") { tokens.push({ kind: "op", value: "/", pos: i }); i += 1; continue; }
    if (ch === "－" || ch === "−") { tokens.push({ kind: "op", value: "-", pos: i }); i += 1; continue; }

    // 字符串字面量
    if (ch === "'" || ch === '"') {
      const start = i;
      const quote = ch;
      i += 1;
      let out = "";
      let closed = false;
      while (i < len) {
        const c = input[i]!;
        if (c === "\\" && i + 1 < len) {
          const next = input[i + 1]!;
          if (next === "n") out += "\n";
          else if (next === "t") out += "\t";
          else if (next === "r") out += "\r";
          else out += next;
          i += 2;
          continue;
        }
        if (c === quote) { closed = true; i += 1; break; }
        out += c;
        i += 1;
      }
      if (!closed) return { ok: false, error: `位置 ${start} 的字符串缺少结束引号` };
      tokens.push({ kind: "string", value: out, pos: start });
      continue;
    }

    // 数字字面量（含 .5 与科学计数法 1e3 / 1.5E-2）
    if (DIGIT_RE.test(ch) || (ch === "." && i + 1 < len && DIGIT_RE.test(input[i + 1]!))) {
      const start = i;
      let sawDot = false;
      while (i < len && (DIGIT_RE.test(input[i]!) || (!sawDot && input[i] === "."))) {
        if (input[i] === ".") sawDot = true;
        i += 1;
      }
      if (i < len && (input[i] === "e" || input[i] === "E")) {
        let j = i + 1;
        if (j < len && (input[j] === "+" || input[j] === "-")) j += 1;
        if (j < len && DIGIT_RE.test(input[j]!)) {
          i = j;
          while (i < len && DIGIT_RE.test(input[i]!)) i += 1;
        }
      }
      const raw = input.slice(start, i);
      const num = Number(raw);
      if (!Number.isFinite(num)) return { ok: false, error: `数字「${raw}」超出有效范围` };
      tokens.push({ kind: "number", value: raw, num, pos: start });
      continue;
    }

    // 多字符与单字符运算符
    const rest3 = input.slice(i, i + 3);
    if (rest3 === "===") { tokens.push({ kind: "op", value: "==", pos: i }); i += 3; continue; }
    if (rest3 === "!==") { tokens.push({ kind: "op", value: "!=", pos: i }); i += 3; continue; }
    const rest2 = input.slice(i, i + 2);
    if (rest2 === "**") { tokens.push({ kind: "op", value: "^", pos: i }); i += 2; continue; }
    if (rest2 === "==" || rest2 === "!=" || rest2 === "<=" || rest2 === ">=" || rest2 === "&&" || rest2 === "||") {
      tokens.push({ kind: "op", value: rest2, pos: i });
      i += 2;
      continue;
    }
    if (ch === "=") { tokens.push({ kind: "op", value: "==", pos: i }); i += 1; continue; }
    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "%" || ch === "^" || ch === "<" || ch === ">" || ch === "!") {
      tokens.push({ kind: "op", value: ch, pos: i });
      i += 1;
      continue;
    }

    // 标识符 / 关键词（Unicode 字母、数字、下划线）
    const cp = input.codePointAt(i)!;
    const chFull = String.fromCodePoint(cp);
    if (IDENT_START_RE.test(chFull)) {
      const start = i;
      i += chFull.length;
      while (i < len) {
        const nextCp = input.codePointAt(i)!;
        const nextCh = String.fromCodePoint(nextCp);
        if (!IDENT_PART_RE.test(nextCh)) break;
        i += nextCh.length;
      }
      const word = input.slice(start, i);
      if (word === "true") tokens.push({ kind: "boolean", value: word, bool: true, pos: start });
      else if (word === "false") tokens.push({ kind: "boolean", value: word, bool: false, pos: start });
      else if (word === "and") tokens.push({ kind: "op", value: "&&", pos: start });
      else if (word === "or") tokens.push({ kind: "op", value: "||", pos: start });
      else if (word === "not") tokens.push({ kind: "op", value: "!", pos: start });
      else tokens.push({ kind: "ident", value: word, pos: start });
      continue;
    }

    return { ok: false, error: `位置 ${i} 出现无法识别的字符「${chFull}」` };
  }
  tokens.push({ kind: "eof", value: "", pos: len });
  return { ok: true, tokens };
}

class FormulaParseFailure extends Error {
  code: FormulaParseErrorCode;
  constructor(code: FormulaParseErrorCode, message: string) {
    super(message);
    this.code = code;
  }
}

const INFIX_BP: Record<string, [number, number]> = {
  "||": [20, 21],
  "&&": [30, 31],
  "==": [40, 41],
  "!=": [40, 41],
  "<": [50, 51],
  "<=": [50, 51],
  ">": [50, 51],
  ">=": [50, 51],
  "+": [60, 61],
  "-": [60, 61],
  "*": [70, 71],
  "/": [70, 71],
  "%": [70, 71],
  "^": [80, 79],
};
const COMPARISON_OPS = new Set(["==", "!=", "<", "<=", ">", ">="]);
const UNARY_BP = 75;
const TERNARY_LBP = 10;
const TERNARY_RBP = 9;

const PARSE_CACHE_LIMIT = 2000;
const parseCache = new Map<string, FormulaParseResult>();

function cacheParseResult(key: string, result: FormulaParseResult): FormulaParseResult {
  if (parseCache.size >= PARSE_CACHE_LIMIT) parseCache.clear();
  parseCache.set(key, result);
  return result;
}

/** 解析单个算式为 AST（结果按原文缓存，避免 React 重渲时重复解析）。 */
export function parseFormula(source: string): FormulaParseResult {
  const trimmed = source.trim();
  const cached = parseCache.get(trimmed);
  if (cached) return cached;

  if (!trimmed) {
    return cacheParseResult(trimmed, { ok: false, code: "syntax", error: "算式不能为空" });
  }
  if (trimmed.length > MAX_FORMULA_LENGTH) {
    return cacheParseResult(trimmed, {
      ok: false,
      code: "too_long",
      error: `单个算式长度不能超过 ${MAX_FORMULA_LENGTH} 字（当前 ${trimmed.length} 字）`,
    });
  }

  const lexed = tokenize(trimmed);
  if (!lexed.ok) {
    return cacheParseResult(trimmed, { ok: false, code: "syntax", error: lexed.error });
  }

  const tokens = lexed.tokens;
  let pos = 0;
  let depth = 0;
  const refsSet = new Set<string>();
  let chainedComparison = false;

  const peek = (): Token => tokens[pos]!;
  const consume = (): Token => tokens[pos++]!;

  const enterDepth = () => {
    depth += 1;
    if (depth > MAX_FORMULA_DEPTH) {
      throw new FormulaParseFailure("too_deep", `算式嵌套深度超过上限（${MAX_FORMULA_DEPTH}）`);
    }
  };
  const leaveDepth = () => { depth -= 1; };

  function parseExpr(minBp: number): FormulaAst {
    enterDepth();
    try {
      let left = parsePrefix();
      let lastComparisonBp = -1;
      while (true) {
        const tok = peek();
        if (tok.kind === "question") {
          if (TERNARY_LBP < minBp) break;
          consume();
          const thenBranch = parseExpr(0);
          if (peek().kind !== "colon") {
            throw new FormulaParseFailure("syntax", "条件运算符缺少「:」");
          }
          consume();
          const elseBranch = parseExpr(TERNARY_RBP);
          left = { type: "ternary", cond: left, then: thenBranch, else: elseBranch };
          continue;
        }
        if (tok.kind === "op") {
          const bp = INFIX_BP[tok.value];
          if (!bp) break;
          const [lbp, rbp] = bp;
          if (lbp < minBp) break;
          // `1 < x < 10` 会变成拿 true/false 去和 10 比，结果看似正常其实是错的
          const comparison = COMPARISON_OPS.has(tok.value);
          if (comparison && lastComparisonBp === lbp) chainedComparison = true;
          lastComparisonBp = comparison ? lbp : -1;
          consume();
          const right = parseExpr(rbp);
          left = {
            type: "binary",
            op: tok.value as Extract<FormulaAst, { type: "binary" }>["op"],
            left,
            right,
          };
          continue;
        }
        break;
      }
      return left;
    } finally {
      leaveDepth();
    }
  }

  function parsePrefix(): FormulaAst {
    const tok = peek();
    if (tok.kind === "number") { consume(); return { type: "number", value: tok.num! }; }
    if (tok.kind === "string") { consume(); return { type: "string", value: tok.value }; }
    if (tok.kind === "boolean") { consume(); return { type: "boolean", value: tok.bool! }; }
    if (tok.kind === "op" && (tok.value === "-" || tok.value === "+" || tok.value === "!")) {
      consume();
      const arg = parseExpr(UNARY_BP);
      return { type: "unary", op: tok.value, arg };
    }
    if (tok.kind === "lparen") {
      consume();
      const inner = parseExpr(0);
      if (peek().kind !== "rparen") {
        throw new FormulaParseFailure("syntax", "缺少右括号「)」");
      }
      consume();
      return inner;
    }
    if (tok.kind === "ident") {
      consume();
      if (peek().kind === "lparen") {
        consume();
        const arity = FUNCTION_ARITY.get(tok.value);
        if (!arity) {
          throw new FormulaParseFailure("unknown_function", `不支持函数 ${tok.value}()`);
        }
        const args: FormulaAst[] = [];
        if (peek().kind !== "rparen") {
          while (true) {
            args.push(parseExpr(0));
            if (peek().kind === "comma") { consume(); continue; }
            break;
          }
        }
        if (peek().kind !== "rparen") {
          throw new FormulaParseFailure("syntax", `函数 ${tok.value}() 缺少右括号「)」`);
        }
        consume();
        if (args.length < arity.min || args.length > arity.max) {
          const expected = arity.min === arity.max ? `${arity.min}` : arity.max === Infinity ? `至少 ${arity.min}` : `${arity.min}–${arity.max}`;
          throw new FormulaParseFailure("arity", `函数 ${tok.value}() 需要 ${expected} 个参数，实际给了 ${args.length} 个`);
        }
        return { type: "call", name: tok.value as FormulaFunctionName, args };
      }
      refsSet.add(tok.value);
      return { type: "ident", name: tok.value };
    }
    throw new FormulaParseFailure("syntax", `位置 ${tok.pos} 出现意外的语法「${tok.value || "结尾"}」`);
  }

  try {
    const ast = parseExpr(0);
    if (peek().kind !== "eof") {
      const extra = peek();
      throw new FormulaParseFailure("syntax", `位置 ${extra.pos} 存在多余内容「${extra.value}」`);
    }
    // 放到整段语法确认无误之后再报，免得把普通花括号文字当成写错的算式
    if (chainedComparison) {
      throw new FormulaParseFailure("chained_comparison", "比较不能连写（如 1 < x < 10），请拆开用 && 连接（1 < x && x < 10）");
    }
    return cacheParseResult(trimmed, { ok: true, ast, refs: [...refsSet] });
  } catch (err) {
    if (err instanceof FormulaParseFailure) {
      return cacheParseResult(trimmed, { ok: false, code: err.code, error: err.message });
    }
    return cacheParseResult(trimmed, { ok: false, code: "syntax", error: err instanceof Error ? err.message : String(err) });
  }
}

function toTruthy(val: FormulaValue): boolean {
  if (typeof val === "boolean") return val;
  if (typeof val === "number") return val !== 0 && !Number.isNaN(val);
  return val.length > 0;
}

function toNumber(ok: FormulaEvalOk): { ok: true; value: number } | { ok: false; reason: string } {
  if (typeof ok.value === "number") {
    if (!Number.isFinite(ok.value)) return { ok: false, reason: "运算结果不是有限数字" };
    return { ok: true, value: ok.value };
  }
  if (typeof ok.value === "boolean") {
    return { ok: true, value: ok.value ? 1 : 0 };
  }
  if (isPlainNumberText(ok.value)) {
    return { ok: true, value: Number(ok.value.trim()) };
  }
  return { ok: false, reason: `「${ok.value}」不是数字，不能参与数值计算` };
}

function checkFinite(num: number, code = "non_finite", reason = "运算结果不是有限数字"): FormulaEvalResult {
  if (!Number.isFinite(num)) return { ok: false, kind: "error", code, reason };
  return { ok: true, value: Object.is(num, -0) ? 0 : num };
}

function valuesEqual(a: FormulaEvalOk, b: FormulaEvalOk): boolean {
  if (typeof a.value === typeof b.value) return a.value === b.value;
  // 开关（1/0）与 true/false、纯数字文本字段与数字在 == 比较时等价
  if (typeof a.value === "boolean" && typeof b.value === "number") return (a.value ? 1 : 0) === b.value;
  if (typeof a.value === "number" && typeof b.value === "boolean") return a.value === (b.value ? 1 : 0);
  if (typeof a.value === "number" && typeof b.value === "string" && isPlainNumberText(b.value)) {
    return a.value === Number(b.value.trim());
  }
  if (typeof b.value === "number" && typeof a.value === "string" && isPlainNumberText(a.value)) {
    return b.value === Number(a.value.trim());
  }
  return false;
}

function normalizeScopeEntry(name: string, raw: unknown): FormulaScopeEntry {
  if (typeof raw === "number") {
    if (!Number.isFinite(raw)) {
      return { status: "error", code: "non_finite", reason: `变量「${name}」不是有限数字` };
    }
    return { status: "value", value: raw };
  }
  if (typeof raw === "string") {
    return { status: "value", value: raw, fromText: true };
  }
  if (typeof raw === "boolean") {
    return { status: "value", value: raw };
  }
  if (raw === null || raw === undefined) {
    return { status: "empty", reason: `字段「${name}」尚未填写` };
  }
  if (typeof raw === "object") {
    const entry = raw as Record<string, unknown>;
    if (entry.status === "empty") {
      return { status: "empty", ...(typeof entry.reason === "string" ? { reason: entry.reason } : {}) };
    }
    if (entry.status === "error") {
      return {
        status: "error",
        code: typeof entry.code === "string" ? entry.code : "scope_error",
        reason: typeof entry.reason === "string" ? entry.reason : `变量「${name}」存在错误`,
      };
    }
    if (
      entry.status === "value" &&
      (typeof entry.value === "number" || typeof entry.value === "string" || typeof entry.value === "boolean")
    ) {
      return entry as FormulaScopeEntry;
    }
  }
  return { status: "error", code: "invalid_scope", reason: `变量「${name}」的值无效` };
}

export function evaluateAst(
  ast: FormulaAst,
  scope: ReadonlyMap<string, FormulaScopeInput>,
  depth = 0,
): FormulaEvalResult {
  if (depth > MAX_FORMULA_DEPTH) {
    return { ok: false, kind: "error", code: "too_deep", reason: `算式求值深度超过上限（${MAX_FORMULA_DEPTH}）` };
  }
  switch (ast.type) {
    case "number":
      return checkFinite(ast.value);
    case "string":
      return { ok: true, value: ast.value };
    case "boolean":
      return { ok: true, value: ast.value };
    case "ident": {
      // 只从 Map 查找，绝不触碰 Object.prototype（constructor / __proto__ 等一律视为未知变量）
      if (!scope.has(ast.name)) {
        return { ok: false, kind: "error", code: "unknown_ident", reason: `未定义的字段或中间量「${ast.name}」` };
      }
      const entry = normalizeScopeEntry(ast.name, scope.get(ast.name));
      if (entry.status === "empty") {
        return { ok: false, kind: "empty", reason: entry.reason ?? `字段「${ast.name}」尚未填写` };
      }
      if (entry.status === "error") {
        return { ok: false, kind: "error", code: entry.code, reason: entry.reason };
      }
      return {
        ok: true,
        value: entry.value,
        ...(entry.fromText ? { fromText: true } : {}),
        ...(entry.explicitDecimals !== undefined ? { explicitDecimals: entry.explicitDecimals } : {}),
      };
    }
    case "unary": {
      const inner = evaluateAst(ast.arg, scope, depth + 1);
      if (!inner.ok) return inner;
      if (ast.op === "!") return { ok: true, value: !toTruthy(inner.value) };
      const num = toNumber(inner);
      if (!num.ok) return { ok: false, kind: "error", code: "type_error", reason: num.reason };
      return checkFinite(ast.op === "-" ? -num.value : +num.value);
    }
    case "ternary": {
      const cond = evaluateAst(ast.cond, scope, depth + 1);
      if (!cond.ok) return cond;
      return toTruthy(cond.value)
        ? evaluateAst(ast.then, scope, depth + 1)
        : evaluateAst(ast.else, scope, depth + 1);
    }
    case "binary": {
      // 短路逻辑运算
      if (ast.op === "&&") {
        const left = evaluateAst(ast.left, scope, depth + 1);
        if (!left.ok) return left;
        if (!toTruthy(left.value)) return { ok: true, value: false };
        const right = evaluateAst(ast.right, scope, depth + 1);
        if (!right.ok) return right;
        return { ok: true, value: toTruthy(right.value) };
      }
      if (ast.op === "||") {
        const left = evaluateAst(ast.left, scope, depth + 1);
        if (!left.ok) return left;
        if (toTruthy(left.value)) return { ok: true, value: true };
        const right = evaluateAst(ast.right, scope, depth + 1);
        if (!right.ok) return right;
        return { ok: true, value: toTruthy(right.value) };
      }

      const left = evaluateAst(ast.left, scope, depth + 1);
      if (!left.ok) return left;
      const right = evaluateAst(ast.right, scope, depth + 1);
      if (!right.ok) return right;

      if (ast.op === "==") return { ok: true, value: valuesEqual(left, right) };
      if (ast.op === "!=") return { ok: true, value: !valuesEqual(left, right) };

      if (ast.op === "+") {
        // 两个字面量字符串或任一非纯数字字符串按拼接；纯数字文本字段与数字按加法
        const leftIsLiteralStr = typeof left.value === "string" && !left.fromText;
        const rightIsLiteralStr = typeof right.value === "string" && !right.fromText;
        const leftCanNum = typeof left.value !== "string" || (left.fromText && isPlainNumberText(left.value));
        const rightCanNum = typeof right.value !== "string" || (right.fromText && isPlainNumberText(right.value));
        if (!leftIsLiteralStr && !rightIsLiteralStr && leftCanNum && rightCanNum) {
          const ln = toNumber(left);
          const rn = toNumber(right);
          if (ln.ok && rn.ok) return checkFinite(ln.value + rn.value);
        }
        return { ok: true, value: `${formatFormulaValue(left)}${formatFormulaValue(right)}` };
      }

      if (ast.op === "<" || ast.op === "<=" || ast.op === ">" || ast.op === ">=") {
        const ln = toNumber(left);
        const rn = toNumber(right);
        if (ln.ok && rn.ok) {
          if (ast.op === "<") return { ok: true, value: ln.value < rn.value };
          if (ast.op === "<=") return { ok: true, value: ln.value <= rn.value };
          if (ast.op === ">") return { ok: true, value: ln.value > rn.value };
          return { ok: true, value: ln.value >= rn.value };
        }
        if (typeof left.value === "string" && typeof right.value === "string") {
          if (ast.op === "<") return { ok: true, value: left.value < right.value };
          if (ast.op === "<=") return { ok: true, value: left.value <= right.value };
          if (ast.op === ">") return { ok: true, value: left.value > right.value };
          return { ok: true, value: left.value >= right.value };
        }
        return { ok: false, kind: "error", code: "type_error", reason: "比较运算两侧类型不兼容" };
      }

      const ln = toNumber(left);
      if (!ln.ok) return { ok: false, kind: "error", code: "type_error", reason: ln.reason };
      const rn = toNumber(right);
      if (!rn.ok) return { ok: false, kind: "error", code: "type_error", reason: rn.reason };

      if (ast.op === "-") return checkFinite(ln.value - rn.value);
      if (ast.op === "*") return checkFinite(ln.value * rn.value);
      if (ast.op === "/") {
        if (rn.value === 0) return { ok: false, kind: "error", code: "div_zero", reason: "除数不能为 0" };
        return checkFinite(ln.value / rn.value);
      }
      if (ast.op === "%") {
        if (rn.value === 0) return { ok: false, kind: "error", code: "div_zero", reason: "取余的除数不能为 0" };
        return checkFinite(ln.value % rn.value);
      }
      // ^
      return checkFinite(ln.value ** rn.value);
    }
    case "call": {
      if (ast.name === "if") {
        const cond = evaluateAst(ast.args[0]!, scope, depth + 1);
        if (!cond.ok) return cond;
        return toTruthy(cond.value)
          ? evaluateAst(ast.args[1]!, scope, depth + 1)
          : evaluateAst(ast.args[2]!, scope, depth + 1);
      }
      const nums: number[] = [];
      for (const argAst of ast.args) {
        const evaluated = evaluateAst(argAst, scope, depth + 1);
        if (!evaluated.ok) return evaluated;
        const n = toNumber(evaluated);
        if (!n.ok) return { ok: false, kind: "error", code: "type_error", reason: `${ast.name}() 参数错误：${n.reason}` };
        nums.push(n.value);
      }
      switch (ast.name) {
        case "min": return checkFinite(Math.min(...nums));
        case "max": return checkFinite(Math.max(...nums));
        case "floor": return checkFinite(Math.floor(nums[0]!));
        case "ceil": return checkFinite(Math.ceil(nums[0]!));
        case "abs": return checkFinite(Math.abs(nums[0]!));
        case "sqrt": return checkFinite(Math.sqrt(nums[0]!));
        case "pow": return checkFinite(Math.pow(nums[0]!, nums[1]!));
        case "exp": return checkFinite(Math.exp(nums[0]!));
        case "ln": return checkFinite(Math.log(nums[0]!));
        case "log10": return checkFinite(Math.log10(nums[0]!));
        case "sum": return checkFinite(nums.reduce((a, b) => a + b, 0));
        case "avg": return checkFinite(nums.reduce((a, b) => a + b, 0) / nums.length);
        case "round": {
          const x = nums[0]!;
          const rawDigits = nums.length >= 2 ? nums[1]! : 0;
          if (!Number.isInteger(rawDigits) || rawDigits < -10 || rawDigits > 10) {
            return { ok: false, kind: "error", code: "invalid_arg", reason: "round() 的小数位数必须是 -10 到 10 的整数" };
          }
          const factor = 10 ** rawDigits;
          const rounded = Math.round((x + Number.EPSILON * Math.sign(x)) * factor) / factor;
          const res = checkFinite(rounded);
          if (!res.ok) return res;
          return { ...res, explicitDecimals: Math.max(0, rawDigits) };
        }
      }
    }
  }
}

/** 解析并求值单个算式字符串。 */
export function evaluateFormula(
  source: string,
  scope: ReadonlyMap<string, FormulaScopeInput> | Record<string, FormulaScopeInput> = new Map(),
): FormulaEvalResult {
  const parsed = parseFormula(source);
  if (!parsed.ok) {
    return { ok: false, kind: "error", code: parsed.code, reason: parsed.error };
  }
  const mapScope: ReadonlyMap<string, FormulaScopeInput> =
    scope instanceof Map
      ? scope
      : new Map(scope && typeof scope === "object" ? Object.entries(scope) : []);
  return evaluateAst(parsed.ast, mapScope);
}

/**
 * 格式化算式计算出的展示文本：
 * - 显式 round(x, digits) 优先按指定小数位排版
 * - 默认最多保留 2 位小数，绝对值 ≥ 1000 加千分位分组
 * - 绝对值在 (0, 0.01) 的小数保留有效数字（最多 3 位有效数字），避免被抹成 0
 */
export function formatFormulaValue(result: FormulaEvalOk): string {
  const { value, explicitDecimals } = result;
  if (typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  const num = Object.is(value, -0) ? 0 : value;
  if (!Number.isFinite(num)) return "—";
  if (explicitDecimals !== undefined) {
    const digits = Math.max(0, Math.min(10, Math.trunc(explicitDecimals)));
    const clean = Number(num.toFixed(Math.min(10, digits + 2)));
    const safe = Object.is(clean, -0) ? 0 : clean;
    return new Intl.NumberFormat("en-US", {
      useGrouping: Math.abs(safe) >= 1000,
      maximumFractionDigits: digits,
    }).format(safe);
  }
  const clean = Number(num.toPrecision(12));
  const safe = Object.is(clean, -0) ? 0 : clean;
  if (safe === 0) return "0";
  const abs = Math.abs(safe);
  if (abs < 0.01) {
    const sig = Number(safe.toPrecision(3));
    if (Math.abs(sig) >= 1e-6) {
      // 转成普通小数串，去掉末尾多余的 0
      const str = sig.toFixed(10).replace(/\.?0+$/, "");
      return str === "-0" ? "0" : str;
    }
    return String(sig);
  }
  return new Intl.NumberFormat("en-US", {
    useGrouping: abs >= 1000,
    maximumFractionDigits: 2,
  }).format(safe);
}

export interface TemplateEvalResult {
  text: string;
  hadFormula: boolean;
  issues: FormulaIssue[];
}

interface CalcDef {
  name: string;
  expr: string;
}

const FIELD_ELEMENT_TAGS = new Set([
  "input", "select_static", "multi_select_static", "date_picker", "picker_time", "picker_datetime", "checker", "overflow", "slider",
]);

function cardTextOf(value: CardText | { content: CardText } | undefined): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && "content" in value) return cardTextOf(value.content);
  return "";
}

function elementChildrenOf(el: any): CardElement[] {
  if (!el || typeof el !== "object") return [];
  if (el.tag === "form" || el.tag === "collapsible_panel" || el.tag === "interactive_container" || el.tag === "when") {
    return Array.isArray(el.elements) ? el.elements : [];
  }
  if (el.tag === "column_set") {
    return (el.columns ?? []).flatMap((c: any) => (Array.isArray(c?.elements) ? c.elements : []));
  }
  if (el.tag === "steps") {
    return (el.steps ?? []).flatMap((s: any) => (Array.isArray(s?.elements) ? s.elements : []));
  }
  return [];
}

function collectFieldsAndCalcs(elements: CardElement[]): { fields: Map<string, CardElement>; calcs: CalcDef[]; duplicateCalcIssues: FormulaIssue[] } {
  const fields = new Map<string, CardElement>();
  const calcs: CalcDef[] = [];
  const calcNames = new Set<string>();
  const duplicateCalcIssues: FormulaIssue[] = [];

  const visit = (list: CardElement[]) => {
    for (const el of list as any[]) {
      if (!el || typeof el !== "object") continue;
      if (FIELD_ELEMENT_TAGS.has(el.tag) && typeof el.name === "string" && el.name) {
        if (!fields.has(el.name)) fields.set(el.name, el);
      } else if (el.tag === "calc" && typeof el.name === "string" && el.name) {
        if (calcNames.has(el.name)) {
          duplicateCalcIssues.push({
            severity: "warning",
            code: "calc_duplicate_name",
            message: `中间量 <calc name="${el.name}"> 重复声明，后续定义已忽略`,
          });
        } else {
          calcNames.add(el.name);
          calcs.push({ name: el.name, expr: unwrapFormulaBraces(String(el.value ?? "")) });
        }
      }
      visit(elementChildrenOf(el));
    }
  };
  visit(elements);
  return { fields, calcs, duplicateCalcIssues };
}

function fieldValueToScopeEntry(el: any, raw: unknown): FormulaScopeEntry {
  if (el.tag === "checker") {
    const checked = raw === undefined ? Boolean(el.checked) : Boolean(raw);
    return { status: "value", value: checked ? 1 : 0 };
  }
  if (el.tag === "slider") {
    const val = raw === undefined ? el.default_value : raw;
    if (val === undefined || val === null || val === "") return { status: "empty" };
    const n = typeof val === "number" ? val : isPlainNumberText(String(val)) ? Number(String(val).trim()) : NaN;
    if (!Number.isFinite(n)) return { status: "error", code: "type_error", reason: `滑块「${el.name}」的值不是有效数字` };
    return { status: "value", value: n };
  }
  if (el.tag === "input" && el.input_type === "number") {
    const val = raw === undefined ? el.default_value : raw;
    if (val === undefined || val === null || val === "") return { status: "empty" };
    const n = typeof val === "number" ? val : isPlainNumberText(String(val)) ? Number(String(val).trim()) : NaN;
    if (!Number.isFinite(n)) return { status: "error", code: "type_error", reason: `数字字段「${el.name}」的值不是有效数字` };
    return { status: "value", value: n };
  }
  if (el.tag === "multi_select_static") {
    const val = raw === undefined ? el.initial_options : raw;
    if (!Array.isArray(val) || !val.length) return { status: "empty" };
    return { status: "value", value: val.map(String).join(", "), fromText: true };
  }
  let val = raw;
  if (val === undefined) {
    if (el.tag === "input") val = el.default_value;
    else if (el.tag === "select_static") val = el.initial_option;
    else if (el.tag === "date_picker") val = el.initial_date;
    else if (el.tag === "picker_time") val = el.initial_time;
    else if (el.tag === "picker_datetime") val = el.initial_datetime;
  }
  if (val === undefined || val === null) return { status: "empty" };
  const text = String(val);
  if (text.trim() === "") return { status: "empty" };
  return { status: "value", value: text, fromText: true };
}

/** 扫描并求值一段文本中的所有 `{...}` 算式；尊重 Markdown 行内代码与围栏代码块。 */
function evaluateTemplateString(
  text: string,
  evalFn: (expr: string, strictSyntax: boolean) => { handled: boolean; output: string; issue?: FormulaIssue },
  respectMarkdownCode: boolean,
  strictSyntax = false,
): TemplateEvalResult {
  if (!text.includes("{")) return { text, hadFormula: false, issues: [] };
  const issues: FormulaIssue[] = [];
  let hadFormula = false;
  let out = "";
  let i = 0;
  const len = text.length;
  let fenceChar: string | null = null;
  let fenceLen = 0;
  let inlineTicks = 0;

  while (i < len) {
    // 处理 Markdown 围栏代码块（行首 ``` 或 ~~~）
    if (respectMarkdownCode && inlineTicks === 0 && (i === 0 || text[i - 1] === "\n")) {
      const lineEnd = text.indexOf("\n", i);
      const line = lineEnd === -1 ? text.slice(i) : text.slice(i, lineEnd);
      const m = line.match(/^\s*(`{3,}|~{3,})/);
      if (m) {
        const ch = m[1]![0]!;
        const count = m[1]!.length;
        if (!fenceChar) {
          fenceChar = ch;
          fenceLen = count;
          const next = lineEnd === -1 ? len : lineEnd + 1;
          out += text.slice(i, next);
          i = next;
          continue;
        }
        if (ch === fenceChar && count >= fenceLen && line.trim().length === count) {
          fenceChar = null;
          fenceLen = 0;
          const next = lineEnd === -1 ? len : lineEnd + 1;
          out += text.slice(i, next);
          i = next;
          continue;
        }
      }
      if (fenceChar) {
        const next = lineEnd === -1 ? len : lineEnd + 1;
        out += text.slice(i, next);
        i = next;
        continue;
      }
    }

    const ch = text[i]!;
    if (respectMarkdownCode && !fenceChar && ch === "`") {
      let n = 0;
      while (i + n < len && text[i + n] === "`") n += 1;
      if (inlineTicks === 0) inlineTicks = n;
      else if (inlineTicks === n) inlineTicks = 0;
      out += text.slice(i, i + n);
      i += n;
      continue;
    }

    if (respectMarkdownCode && (fenceChar || inlineTicks > 0)) {
      if (ch === "\n") inlineTicks = 0;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === "{") {
      const close = findClosingBrace(text, i);
      if (close !== -1) {
        const inner = text.slice(i + 1, close);
        if (inner.trim().length > 0) {
          const res = evalFn(inner, strictSyntax);
          if (res.handled) {
            hadFormula = true;
            out += res.output;
            if (res.issue) issues.push(res.issue);
            i = close + 1;
            continue;
          }
        }
        // 非算式的字面花括号（如 `{foo: 1}`、`{}`）：原样保留，不报错
        out += text.slice(i, close + 1);
        i = close + 1;
        continue;
      }
    }

    out += ch;
    i += 1;
  }

  return { text: out, hadFormula, issues };
}

export interface CardFormulaContext {
  scope: ReadonlyMap<string, FormulaScopeEntry>;
  issues: FormulaIssue[];
  evalFormula: (expr: string, overrideScope?: ReadonlyMap<string, FormulaScopeEntry>) => FormulaEvalResult;
  evalTemplate: (text: string, options?: { respectMarkdownCode?: boolean; strictSyntax?: boolean }) => TemplateEvalResult;
  evalNumeric: (expr: string) => { value: number | null; issue?: FormulaIssue };
  evalBoolean: (expr: string) => boolean;
  /** 用指定字段值临时替换并重算依赖它的中间量，供可计算曲线采样使用。 */
  sampleAt: (xField: string, xValue: number, expr: string) => FormulaEvalResult;
  /** 某字段当前的数值（供曲线标注当前位置）。 */
  currentNumber: (fieldName: string) => number | null;
  /** 某字段定义的步长（如滑块 step），供可计算曲线按可选刻度采样。 */
  fieldStep: (fieldName: string) => number | undefined;
}

export interface EvaluateCardFormulasOptions {
  /** 流式阶段尚未收齐所有字段或中间量时，不把未知变量记为作者错误。 */
  streaming?: boolean;
}

/**
 * 为整张卡片构建算式求值上下文：
 * - 字段值按类型归一（number/slider → number，toggle → 1/0，其他字段在算术中自动识别纯数字，空值 → empty）
 * - `<calc>` 中间量按依赖拓扑顺序求值（与书写顺序无关），循环依赖仅让环内成员出错
 * - 限制单卡算式总数 ≤ 200
 */
export function evaluateCardFormulas(
  card: Card,
  values: Record<string, unknown> = {},
  options: EvaluateCardFormulasOptions = {},
): CardFormulaContext {
  const streaming = options.streaming ?? false;
  const issues: FormulaIssue[] = [];
  const { fields, calcs, duplicateCalcIssues } = collectFieldsAndCalcs(card.body?.elements ?? []);
  issues.push(...duplicateCalcIssues);

  const baseScope = new Map<string, FormulaScopeEntry>();
  for (const [name, el] of fields.entries()) {
    const raw = Object.prototype.hasOwnProperty.call(values, name) ? values[name] : undefined;
    baseScope.set(name, fieldValueToScopeEntry(el, raw));
  }

  // 解析所有 calc，记录依赖图并统计算式配额
  let formulaCount = 0;
  let quotaReported = false;
  const consumeQuota = (): boolean => {
    formulaCount += 1;
    if (formulaCount > MAX_FORMULAS_PER_CARD) {
      if (!quotaReported) {
        quotaReported = true;
        issues.push({
          severity: "warning",
          code: "too_many_formulas",
          message: `单张卡片算式数量超过上限（最多 ${MAX_FORMULAS_PER_CARD} 个），超出部分显示为「—」`,
        });
      }
      return false;
    }
    return true;
  };

  const calcMap = new Map<string, { def: CalcDef; parsed: FormulaParseResult | null; overQuota: boolean }>();
  for (const def of calcs) {
    if (baseScope.has(def.name)) {
      issues.push({
        severity: "warning",
        code: "calc_name_conflict",
        message: `中间量 <calc name="${def.name}"> 与字段同名，已保留字段值`,
      });
      continue;
    }
    if (!consumeQuota()) {
      calcMap.set(def.name, { def, parsed: null, overQuota: true });
      continue;
    }
    calcMap.set(def.name, { def, parsed: parseFormula(def.expr), overQuota: false });
  }

  // 按依赖顺序求值 calc，3 色 DFS 检测循环依赖
  const scope = new Map<string, FormulaScopeEntry>(baseScope);
  const state = new Map<string, 1 | 2>(); // 1=visiting, 2=done
  const evalOrder: string[] = [];

  function resolveCalc(name: string, stack: string[]): void {
    if (state.get(name) === 2) return;
    const item = calcMap.get(name);
    if (!item) return;
    if (item.overQuota) {
      scope.set(name, { status: "error", code: "too_many_formulas", reason: "超出单卡算式数量上限" });
      state.set(name, 2);
      return;
    }
    if (!item.parsed || !item.parsed.ok) {
      const err = item.parsed && !item.parsed.ok ? item.parsed : { code: "syntax", error: "算式语法错误" };
      scope.set(name, { status: "error", code: err.code, reason: err.error });
      if (!streaming) {
        issues.push({ severity: "warning", code: `formula_${err.code}`, message: `<calc name="${name}"> 算式有误：${err.error}` });
      }
      state.set(name, 2);
      return;
    }

    state.set(name, 1);
    let inCycle = false;
    for (const ref of item.parsed.refs) {
      if (!calcMap.has(ref)) continue;
      if (state.get(ref) === 1) {
        inCycle = true;
        const cycleStart = stack.indexOf(ref);
        const cycleNames = cycleStart >= 0 ? [...stack.slice(cycleStart), name, ref] : [ref, name, ref];
        const msg = `中间量存在循环依赖：${cycleNames.join(" → ")}`;
        for (const member of new Set(cycleNames)) {
          scope.set(member, { status: "error", code: "formula_cycle", reason: msg });
        }
        issues.push({ severity: "warning", code: "formula_cycle", message: msg });
      } else if (state.get(ref) !== 2) {
        resolveCalc(ref, [...stack, name]);
      }
    }

    if (inCycle || scope.get(name)?.status === "error") {
      state.set(name, 2);
      return;
    }

    const res = evaluateAst(item.parsed.ast, scope);
    if (res.ok) {
      scope.set(name, {
        status: "value",
        value: res.value,
        ...(res.fromText ? { fromText: true } : {}),
        ...(res.explicitDecimals !== undefined ? { explicitDecimals: res.explicitDecimals } : {}),
      });
    } else if (res.kind === "empty") {
      scope.set(name, { status: "empty", reason: res.reason });
    } else {
      scope.set(name, { status: "error", code: res.code, reason: res.reason });
      if (!streaming && res.code !== "formula_cycle") {
        issues.push({ severity: "warning", code: `formula_${res.code}`, message: `<calc name="${name}"> 计算失败：${res.reason}` });
      }
    }
    evalOrder.push(name);
    state.set(name, 2);
  }

  for (const name of calcMap.keys()) {
    resolveCalc(name, []);
  }

  // 预计算每个 calc 的传递依赖集，供曲线采样时只重算依赖 xField 的 calc
  const depsCache = new Map<string, Set<string>>();
  const getTransitiveDeps = (name: string, seen = new Set<string>()): Set<string> => {
    const cached = depsCache.get(name);
    if (cached) return cached;
    const out = new Set<string>();
    const item = calcMap.get(name);
    if (!item?.parsed?.ok || seen.has(name)) return out;
    seen.add(name);
    for (const ref of item.parsed.refs) {
      out.add(ref);
      if (calcMap.has(ref)) {
        for (const sub of getTransitiveDeps(ref, seen)) out.add(sub);
      }
    }
    depsCache.set(name, out);
    return out;
  };
  for (const name of evalOrder) getTransitiveDeps(name);

  const evalFormulaFn = (expr: string, overrideScope?: ReadonlyMap<string, FormulaScopeEntry>): FormulaEvalResult => {
    const cleaned = unwrapFormulaBraces(expr);
    return evaluateFormula(cleaned, overrideScope ?? scope);
  };

  const evalTemplateFn = (
    text: string,
    opts?: { respectMarkdownCode?: boolean; strictSyntax?: boolean },
  ): TemplateEvalResult => {
    const respectMarkdownCode = opts?.respectMarkdownCode ?? false;
    const strictSyntax = opts?.strictSyntax ?? false;
    return evaluateTemplateString(
      text,
      (inner, strict) => {
        const parsed = parseFormula(inner);
        if (!parsed.ok) {
          if (parsed.code === "syntax" && !strict) {
            return { handled: false, output: "" };
          }
          if (!consumeQuota()) {
            return { handled: true, output: "—" };
          }
          return {
            handled: true,
            output: "—",
            issue: streaming
              ? undefined
              : { severity: "warning", code: `formula_${parsed.code}`, message: `算式 {${inner}} 有误：${parsed.error}` },
          };
        }
        if (!consumeQuota()) {
          return { handled: true, output: "—" };
        }
        const evaluated = evaluateAst(parsed.ast, scope);
        if (evaluated.ok) {
          return { handled: true, output: formatFormulaValue(evaluated) };
        }
        if (evaluated.kind === "empty") {
          return { handled: true, output: "—" };
        }
        return {
          handled: true,
          output: "—",
          issue: streaming
            ? undefined
            : { severity: "warning", code: `formula_${evaluated.code}`, message: `算式 {${inner}} 计算失败：${evaluated.reason}` },
        };
      },
      respectMarkdownCode,
      strictSyntax,
    );
  };

  const evalNumericFn = (expr: string): { value: number | null; issue?: FormulaIssue } => {
    if (!consumeQuota()) return { value: null };
    const cleaned = unwrapFormulaBraces(expr);
    const res = evaluateFormula(cleaned, scope);
    if (!res.ok) {
      if (res.kind === "empty") return { value: null };
      return {
        value: null,
        issue: streaming
          ? undefined
          : { severity: "warning", code: `formula_${res.code}`, message: `算式 {${cleaned}} 计算失败：${res.reason}` },
      };
    }
    const n = toNumber(res);
    if (!n.ok) {
      return {
        value: null,
        issue: streaming
          ? undefined
          : { severity: "warning", code: "formula_type_error", message: `算式 {${cleaned}} 的结果不是数字：${n.reason}` },
      };
    }
    return { value: n.value };
  };

  const evalBooleanFn = (expr: string): boolean => {
    const cleaned = unwrapFormulaBraces(expr);
    const res = evaluateFormula(cleaned, scope);
    if (!res.ok) return false;
    return toTruthy(res.value);
  };

  const sampleAtFn = (xField: string, xValue: number, expr: string): FormulaEvalResult => {
    const cleaned = unwrapFormulaBraces(expr);
    const parsed = parseFormula(cleaned);
    if (!parsed.ok) {
      return { ok: false, kind: "error", code: parsed.code, reason: parsed.error };
    }
    const localScope = new Map<string, FormulaScopeEntry>(scope);
    localScope.set(xField, { status: "value", value: xValue });
    for (const name of evalOrder) {
      const deps = depsCache.get(name);
      if (!deps?.has(xField)) continue;
      const item = calcMap.get(name);
      if (!item?.parsed?.ok) continue;
      const r = evaluateAst(item.parsed.ast, localScope);
      if (r.ok) {
        localScope.set(name, {
          status: "value",
          value: r.value,
          ...(r.fromText ? { fromText: true } : {}),
          ...(r.explicitDecimals !== undefined ? { explicitDecimals: r.explicitDecimals } : {}),
        });
      } else if (r.kind === "empty") {
        localScope.set(name, { status: "empty", reason: r.reason });
      } else {
        localScope.set(name, { status: "error", code: r.code, reason: r.reason });
      }
    }
    return evaluateAst(parsed.ast, localScope);
  };

  const currentNumberFn = (fieldName: string): number | null => {
    const entry = scope.get(fieldName);
    if (!entry || entry.status !== "value") return null;
    const n = toNumber({ ok: true, value: entry.value, fromText: entry.fromText });
    return n.ok ? n.value : null;
  };

  const fieldStepFn = (fieldName: string): number | undefined => {
    const el = fields.get(fieldName) as any;
    if (!el) return undefined;
    if (el.tag === "slider" && typeof el.step === "number" && Number.isFinite(el.step) && el.step > 0) {
      return el.step;
    }
    return undefined;
  };

  return {
    scope,
    issues,
    evalFormula: evalFormulaFn,
    evalTemplate: evalTemplateFn,
    evalNumeric: evalNumericFn,
    evalBoolean: evalBooleanFn,
    sampleAt: sampleAtFn,
    currentNumber: currentNumberFn,
    fieldStep: fieldStepFn,
  };
}

/** 扫描整张卡片里所有的算式并收集作者可见的静态问题（供 parseReply / validateCard 使用）。 */
export function auditCardFormulas(
  card: Card,
  values: Record<string, unknown> = {},
  options: EvaluateCardFormulasOptions = {},
): FormulaIssue[] {
  const ctx = evaluateCardFormulas(card, values, options);
  const issues: FormulaIssue[] = [...ctx.issues];

  const checkStr = (raw: CardText | { content: CardText } | undefined, respectMarkdownCode = false) => {
    const str = cardTextOf(raw);
    if (!str || !str.includes("{")) return;
    const res = ctx.evalTemplate(str, { respectMarkdownCode });
    issues.push(...res.issues);
  };

  const checkStrictFormula = (expr: string | undefined, tagName: string, attrName: string) => {
    if (!expr) return;
    const cleaned = unwrapFormulaBraces(expr);
    const parsed = parseFormula(cleaned);
    if (!parsed.ok) {
      if (!options.streaming) {
        issues.push({
          severity: "warning",
          code: `formula_${parsed.code}`,
          message: `<${tagName}> 的 ${attrName}="${expr}" 算式有误：${parsed.error}`,
        });
      }
      return;
    }
    const evaluated = ctx.evalFormula(cleaned);
    if (!evaluated.ok && evaluated.kind === "error" && !options.streaming) {
      issues.push({
        severity: "warning",
        code: `formula_${evaluated.code}`,
        message: `<${tagName}> 的 ${attrName}="${expr}" 计算失败：${evaluated.reason}`,
      });
    }
  };

  if (card.header) {
    checkStr(card.header.title);
    checkStr(card.header.subtitle);
    if (card.header.badge) {
      checkStr(card.header.badge.text);
      if (card.header.badge.tone_formula) checkStrictFormula(card.header.badge.tone_formula, "card", "tone");
    }
  }

  const visit = (elements: CardElement[]) => {
    for (const el of elements as any[]) {
      if (!el || typeof el !== "object") continue;
      switch (el.tag) {
        case "markdown":
          checkStr(el.content, true);
          break;
        case "div":
          checkStr(el.text, true);
          break;
        case "stat":
          checkStr(el.label);
          checkStr(el.value);
          checkStr(el.unit);
          checkStr(el.note);
          if (el.tone_formula) checkStrictFormula(el.tone_formula, "stat", "tone");
          break;
        case "badge":
          checkStr(el.text);
          if (el.tone_formula) checkStrictFormula(el.tone_formula, "badge", "tone");
          break;
        case "item":
          checkStr(el.title);
          checkStr(el.description);
          checkStr(el.value);
          if (el.badge) {
            checkStr(el.badge.text);
            if (el.badge.tone_formula) checkStrictFormula(el.badge.tone_formula, "item", "tone");
          }
          if (el.button) checkStr(el.button.text);
          break;
        case "progress":
          checkStr(el.label);
          checkStr(el.unit);
          if (el.current_formula) checkStrictFormula(el.current_formula, "progress", "value");
          if (el.total_formula) checkStrictFormula(el.total_formula, "progress", "total");
          break;
        case "share":
          checkStr(el.title);
          checkStr(el.unit);
          checkStr(el.total_label);
          for (const item of el.items ?? []) {
            checkStr(item.label);
            checkStr(item.note);
            if (item.value_formula) checkStrictFormula(item.value_formula, "part", "value");
          }
          break;
        case "bars":
          checkStr(el.title);
          checkStr(el.unit);
          for (const item of el.items ?? []) {
            checkStr(item.label);
            checkStr(item.note);
            if (item.value_formula) checkStrictFormula(item.value_formula, "part", "value");
          }
          break;
        case "trend":
          checkStr(el.title);
          checkStr(el.unit);
          if (typeof el.x_from === "string") checkStrictFormula(el.x_from, "trend", "from");
          if (typeof el.x_to === "string") checkStrictFormula(el.x_to, "trend", "to");
          for (const s of el.formula_series ?? []) {
            checkStr(s.label);
            if (s.value) {
              const cleaned = unwrapFormulaBraces(s.value);
              const parsed = parseFormula(cleaned);
              if (!parsed.ok && !options.streaming) {
                issues.push({
                  severity: "warning",
                  code: `formula_${parsed.code}`,
                  message: `<series> 的 value="${s.value}" 算式有误：${parsed.error}`,
                });
              } else if (parsed.ok && el.x_field) {
                // 用区间起点试算一次，检出除零以外的未知标识符
                const fromNum = typeof el.x_from === "number" ? el.x_from : 0;
                const sampleRes = ctx.sampleAt(el.x_field, fromNum, cleaned);
                if (!sampleRes.ok && sampleRes.kind === "error" && sampleRes.code === "unknown_ident" && !options.streaming) {
                  issues.push({
                    severity: "warning",
                    code: `formula_${sampleRes.code}`,
                    message: `<series> 的 value="${s.value}" 计算失败：${sampleRes.reason}`,
                  });
                }
              }
            }
          }
          for (const s of el.series ?? []) {
            checkStr(s.label);
            for (const pt of s.points ?? []) {
              if (pt.value_formula) checkStrictFormula(pt.value_formula, "series", "values");
            }
          }
          break;
        case "callout":
          checkStr(el.title);
          checkStr(el.content, true);
          break;
        case "button":
          checkStr(el.text);
          break;
        case "timeline":
          checkStr(el.title);
          for (const ev of el.events ?? []) {
            checkStr(ev.time);
            checkStr(ev.title);
            checkStr(ev.note);
          }
          break;
        case "table":
          for (const col of el.columns ?? []) checkStr(col.display_name);
          for (const row of el.rows ?? []) {
            for (const cell of Object.values(row ?? {})) {
              if (typeof cell === "string") checkStr(cell, true);
              else if (cell && typeof cell === "object") {
                if ((cell as any).tag === "badge") {
                  checkStr((cell as any).text);
                  if ((cell as any).tone_formula) checkStrictFormula((cell as any).tone_formula, "badge", "tone");
                } else if ((cell as any).tag === "text_with_badges" && Array.isArray((cell as any).parts)) {
                  for (const part of (cell as any).parts) {
                    if (typeof part === "string") checkStr(part, true);
                    else if (part && typeof part === "object") {
                      checkStr(part.text);
                      if (part.tone_formula) checkStrictFormula(part.tone_formula, "badge", "tone");
                    }
                  }
                }
              }
            }
          }
          break;
        case "when":
          checkStrictFormula(el.test, "when", "test");
          break;
        case "steps":
          checkStr(el.title);
          for (const s of el.steps ?? []) checkStr(s.title);
          break;
        case "collapsible_panel":
          checkStr(el.header?.title);
          break;
      }
      visit(elementChildrenOf(el));
    }
  };
  visit(card.body?.elements ?? []);
  return issues;
}
