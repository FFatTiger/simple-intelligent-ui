import { describe, expect, it } from "vitest";
import { CARD_ICONS, parseReply, classifyCard, cardSegmentCanActivate, validateCard } from "../src/index.ts";
import {
  CARD_CHEATSHEET_EN,
  CARD_CHEATSHEET_ZH,
  CARD_GUIDE_EN,
  CARD_GUIDE_ZH,
  MERMAID_GUIDE_EN,
  MERMAID_GUIDE_ZH,
  MERMAID_SUMMARY_EN,
  MERMAID_SUMMARY_ZH,
  getCardCheatsheet,
  getCardGuide,
  getMermaidGuide,
} from "../src/prompt/index.ts";

const tags = new Set("card stat badge item progress share bars trend timeline callout columns details form button input choice date time datetime toggle tabs checklist slider rating carousel collage stats flashcards calc steps when".split(" "));
const parents: Record<string, string[]> = {
  step:["steps"],part: ["share", "bars"], series: ["trend"], point: ["trend", "series"], event: ["timeline"], col: ["columns"],
  summary: ["details"], option: ["choice"], tab: ["tabs"], slide: ["carousel"], flash: ["flashcards"],
};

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
    expect(Buffer.byteLength(CARD_CHEATSHEET_ZH)).toBeLessThanOrEqual(3300);
    expect(Buffer.byteLength(CARD_CHEATSHEET_EN)).toBeLessThanOrEqual(3300);
    for (const guide of [CARD_GUIDE_EN, CARD_GUIDE_ZH]) {
      for (const [, tag] of guide.matchAll(/<([a-z]+)[\s>]/g)) expect(tags.has(tag) || Object.hasOwn(parents, tag), tag).toBe(true);
      for (const [, icon] of guide.matchAll(/icon="([a-z]+)"/g)) expect(CARD_ICONS).toContain(icon);
    }
    expect(parseReply("<card><madeup/></card>").issues[0].code).toBe("unknown_tag");
  });
  for (const [locale, guide] of [["zh", CARD_GUIDE_ZH], ["en", CARD_GUIDE_EN]]) {
    const snippets = Array.from(guide.matchAll(/```(?:xml|markdown)\n([\s\S]+?)```/g), m => m[1].replace(/<!--[\s\S]*?-->/g, "").trim());
    it.each(snippets)(`${locale} example %# parses as documented`, source => {
      const stack: string[] = [];
      for (const [, slash, tag, attrs] of source.matchAll(/<(\/?)([a-z]+)((?:"[^"]*"|[^">])*)>/g)) {
        if (slash) { expect(stack.pop()).toBe(tag); continue; }
        if (parents[tag]) expect(parents[tag]).toContain(stack.at(-1));
        if (!attrs.endsWith("/")) stack.push(tag);
      }
      const parsed = parseReply(source.includes("<card") ? source : `<card>\n${source}\n</card>`);
      expect(parsed.issues, source).toEqual([]);
      const cards = parsed.segments.filter(s => s.type === "card");
      expect(cards.length).toBeGreaterThan(0);
      for (const segment of cards) {
        expect(cardSegmentCanActivate(segment)).toBe(true);
        expect(validateCard(segment.card)).toMatchObject({ ok: true });
        expect(["display", "live", "question", "quick_choice"]).toContain(classifyCard(segment.card));
      }
    });
  }
});
import {readdirSync,readFileSync} from 'node:fs'
it('ships one bilingual skill with byte-exact guide bodies, concise outer Mermaid summary, and neutral prompts',()=>{
 const dir='skills/simple-intelligent-ui'
 const files=readdirSync('.',{recursive:true,encoding:'utf8'}).filter(x=>!x.startsWith('node_modules/') && /(^|\/)SKILL.md$/.test(x))
 expect(files).toEqual([`${dir}/SKILL.md`])
 const skillRaw=readFileSync(files[0],'utf8')
 const frontmatter=skillRaw.match(/^---\n[\s\S]*?\n---\n\n/)?.[0] ?? ''
 expect(frontmatter).not.toMatch(/mermaid/i)
 expect(skillRaw.slice(frontmatter.length)).toBe(CARD_GUIDE_EN)
 expect(readFileSync(`${dir}/references/zh.md`,'utf8')).toBe(CARD_GUIDE_ZH)
 expect(readFileSync(`${dir}/references/mermaid.md`,'utf8')).toBe(MERMAID_GUIDE_EN)
 expect(readFileSync(`${dir}/references/mermaid-zh.md`,'utf8')).toBe(MERMAID_GUIDE_ZH)
 expect(getMermaidGuide('en')).toBe(MERMAID_GUIDE_EN)
 expect(getMermaidGuide('zh')).toBe(MERMAID_GUIDE_ZH)

 // Single constant interpolated in both guides and cheatsheets
 expect(CARD_GUIDE_EN).toContain(MERMAID_SUMMARY_EN)
 expect(CARD_CHEATSHEET_EN).toContain(MERMAID_SUMMARY_EN)
 expect(CARD_GUIDE_ZH).toContain(MERMAID_SUMMARY_ZH)
 expect(CARD_CHEATSHEET_ZH).toContain(MERMAID_SUMMARY_ZH)
 expect(CARD_GUIDE_EN).toContain('references/mermaid.md')
 expect(CARD_GUIDE_ZH).toContain('references/mermaid-zh.md')

 // Outer layer stays concise: no diagram-type list or sandbox restrictions
 const forbiddenOuter = /\b(flowchart|sequenceDiagram|classDiagram|stateDiagram|erDiagram|gantt|sankey-beta|radar-beta|quadrantChart|C4Context|architecture-beta|kanban|mindmap)\b|%%\{init/i
 for (const outer of [CARD_GUIDE_EN, CARD_GUIDE_ZH, CARD_CHEATSHEET_EN, CARD_CHEATSHEET_ZH, frontmatter]) {
   expect(outer).not.toMatch(forbiddenOuter)
 }

 // mermaid: false removes Mermaid from outer prompts and reference helper
 expect(getCardCheatsheet('zh', { mermaid: false })).not.toMatch(/mermaid/i)
 expect(getCardCheatsheet('en', { mermaid: false })).not.toMatch(/mermaid/i)
 expect(getCardGuide('zh', { mermaid: false })).not.toMatch(/mermaid|## 图示/i)
 expect(getCardGuide('en', { mermaid: false })).not.toMatch(/mermaid|## Diagrams/i)
 expect(getMermaidGuide('zh', { mermaid: false })).toBe('')
 expect(getMermaidGuide('en', { mermaid: false })).toBe('')

 // Bilingual outer guide section structure matches
 const h2 = (s: string) => s.match(/^## .+$/gm) ?? []
 expect(h2(CARD_GUIDE_ZH).length).toBe(h2(CARD_GUIDE_EN).length)
 expect(h2(getCardGuide('zh', { mermaid: false })).length).toBe(h2(getCardGuide('en', { mermaid: false })).length)

 for(const text of [CARD_GUIDE_EN,CARD_GUIDE_ZH,CARD_CHEATSHEET_EN,CARD_CHEATSHEET_ZH,MERMAID_GUIDE_EN,MERMAID_GUIDE_ZH,MERMAID_SUMMARY_EN,MERMAID_SUMMARY_ZH])expect(text).not.toMatch(/hob|ask_user|send_card|web\/src/i)
})
