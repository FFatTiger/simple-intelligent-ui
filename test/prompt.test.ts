import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARD_ICONS, parseReply, validateCard } from "../src/index.ts";
import {
  CARD_CHEATSHEET_EN,
  CARD_CHEATSHEET_ZH,
  CARD_GUIDE_EN,
  CARD_GUIDE_ZH,
  getCardCheatsheet,
  getCardGuide,
} from "../src/prompt/index.ts";

function parserTags(source: string): string[] {
  return [...new Set([...source.matchAll(/case "([a-z]+)":/g)].map((m) => m[1]!))].sort();
}

function guideTags(text: string): string[] {
  const skip = new Set(["card", "summary", "col", "option"]);
  return [...new Set([...text.matchAll(/<([a-z]+)[\s>]/g)].map((m) => m[1]!).filter((tag) => !skip.has(tag)))].sort();
}

function extractCardExamples(markdown: string): string[] {
  const examples: string[] = [];
  const lines = markdown.split("\n");
  let lang: string | null = null;
  let buf: string[] = [];
  for (const line of lines) {
    if (!lang) {
      const openMatch = line.match(/^```(xml|markdown|html)\s*$/);
      if (openMatch) {
        lang = openMatch[1]!;
        buf = [];
      }
      continue;
    }
    if (lang && /^```\s*$/.test(line)) {
      const body = buf.join("\n").trim();
      lang = null;
      buf = [];
      if (!body || body.includes("\n...\n") || body.includes("…")) continue;
      if (body.includes("<card")) {
        examples.push(body);
      } else if (/^<[a-z]/i.test(body)) {
        // 独立组件片段（如 <stat ... />）包进 <card> 一并验证零 issue
        examples.push(`<card title="Example">\n${body}\n</card>`);
      }
      continue;
    }
    if (lang) buf.push(line);
  }
  return examples;
}

describe("simple-intelligent-ui/prompt", () => {
  it("returns zh and en cheatsheets and guides via helpers", () => {
    expect(getCardCheatsheet("en")).toBe(CARD_CHEATSHEET_EN);
    expect(getCardCheatsheet("zh")).toBe(CARD_CHEATSHEET_ZH);
    expect(getCardCheatsheet()).toBe(CARD_CHEATSHEET_EN);

    expect(getCardGuide("en")).toBe(CARD_GUIDE_EN);
    expect(getCardGuide("zh")).toBe(CARD_GUIDE_ZH);
    expect(getCardGuide()).toBe(CARD_GUIDE_EN);

    expect(CARD_CHEATSHEET_ZH.length).toBeGreaterThan(1000);
    expect(CARD_CHEATSHEET_EN.length).toBeGreaterThan(1000);
    expect(CARD_GUIDE_ZH).toContain("# 写卡片");
    expect(CARD_GUIDE_EN).toContain("# Writing Inline Cards");
  });

  it("documents only component tags and icon names recognized by the parser", () => {
    const parserSource = readFileSync(new URL("../src/inline-cards.ts", import.meta.url), "utf8");
    const known = parserTags(parserSource);
    for (const [label, guide] of [["zh", CARD_GUIDE_ZH], ["en", CARD_GUIDE_EN]] as const) {
      for (const tag of guideTags(guide)) {
        expect(known, `${label} guide mentions <${tag}> not in parser`).toContain(tag);
      }
      for (const match of guide.matchAll(/icon="([a-z]+)"/g)) {
        expect(CARD_ICONS, `${label} guide mentions icon="${match[1]}"`).toContain(match[1]);
      }
    }
    const sample = parseReply('<card title="Smoke"><stat label="A" value="1" /></card>');
    expect(sample.issues).toEqual([]);
  });

  it("documents new formula/slider/calc/when/steps/trend syntax, formula-over-raw-data rule, and omits Hob references", () => {
    for (const [label, text] of [
      ["cheatsheet-zh", CARD_CHEATSHEET_ZH],
      ["cheatsheet-en", CARD_CHEATSHEET_EN],
      ["guide-zh", CARD_GUIDE_ZH],
      ["guide-en", CARD_GUIDE_EN],
    ] as const) {
      expect(text, `${label} must not mention Hob`).not.toMatch(/\bhob\b|hob-cards|web\/src\/icons\.tsx|ask_user/i);
      for (const token of ["<slider", "<calc", "<when", "<steps", "<trend"]) {
        expect(text, `${label} should document ${token}`).toContain(token);
      }
    }
    // 结论由算式从原始数据算出，不手写推断出的数字
    expect(CARD_CHEATSHEET_ZH).toMatch(/算式.*原始数据|原始数据.*算式/);
    expect(CARD_GUIDE_ZH).toMatch(/算式.*原始数据|原始数据.*算式/);
    expect(CARD_CHEATSHEET_EN).toMatch(/formula.*raw data|raw data.*formula/i);
    expect(CARD_GUIDE_EN).toMatch(/formula.*raw data|raw data.*formula/i);
  });

  it("parses and validates every card example in prompts and README with zero issues", () => {
    const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");
    const sources = [
      ["CARD_GUIDE_ZH", CARD_GUIDE_ZH],
      ["CARD_GUIDE_EN", CARD_GUIDE_EN],
      ["README.md", readme],
    ] as const;
    let totalExamples = 0;
    for (const [name, md] of sources) {
      const examples = extractCardExamples(md);
      expect(examples.length, `${name} should contain runnable <card> examples`).toBeGreaterThan(0);
      for (const [idx, example] of examples.entries()) {
        totalExamples += 1;
        const parsed = parseReply(example);
        expect(parsed.issues, `${name} example #${idx + 1} had issues:\n${example}`).toEqual([]);
        const cards = parsed.segments.filter((s) => s.type === "card");
        expect(cards.length, `${name} example #${idx + 1} produced no card`).toBeGreaterThan(0);
        for (const seg of cards) {
          if (seg.type !== "card") continue;
          const validated = validateCard(seg.card);
          expect(validated.ok, `${name} example #${idx + 1} failed validateCard: ${JSON.stringify(validated)}`).toBe(true);
        }
      }
    }
    expect(totalExamples).toBeGreaterThanOrEqual(8);
  });
});
