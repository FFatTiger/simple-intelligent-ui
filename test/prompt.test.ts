import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { CARD_ICONS, parseReply, classifyCard, cardSegmentCanActivate, validateCard } from "../src/index.ts";
import { validateDiagramSource } from "../src/react/mermaid/engine-limits.ts";
import { prepareSankey } from "../src/react/mermaid/sankey.ts";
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
    for (const doc of [CARD_GUIDE_EN, CARD_GUIDE_ZH, CARD_CHEATSHEET_EN, CARD_CHEATSHEET_ZH]) {
      for (const [, icon] of doc.matchAll(/icon="([a-z0-9_-]+)"/g)) expect(CARD_ICONS, icon).toContain(icon);
    }
    for (const guide of [CARD_GUIDE_EN, CARD_GUIDE_ZH]) {
      for (const [, tag] of guide.matchAll(/<([a-z]+)[\s>]/g)) expect(tags.has(tag) || Object.hasOwn(parents, tag), tag).toBe(true);
    }
    // Cheatsheets list the common 8 icons and avoid the misleading icon="icon" placeholder
    expect(CARD_CHEATSHEET_EN).not.toContain('icon="icon"');
    const common8 = ["check", "alert", "clock", "user", "doc", "file", "star", "info"];
    for (const sheet of [CARD_CHEATSHEET_EN, CARD_CHEATSHEET_ZH]) {
      const itemLine = sheet.split("\n").find((line) => line.includes("<item "))!;
      const listed = Array.from(itemLine.matchAll(/`([a-z]+)`/g), (m) => m[1]!).filter((name) => !["badge", "value", "rating"].includes(name));
      expect(listed).toEqual(common8);
      for (const name of listed) expect(CARD_ICONS).toContain(name);
    }
    // Guides list the exact CARD_ICONS set (including spark, search, tag)
    for (const [pattern, guide] of [
      [/^可用 `icon`：.+$/m, CARD_GUIDE_ZH],
      [/^Available `icon` names:.+$/m, CARD_GUIDE_EN],
    ] as const) {
      const line = guide.match(pattern)?.[0] ?? "";
      const names = Array.from(line.matchAll(/`([a-z]+)`/g), (m) => m[1]!).filter((n) => n !== "icon");
      expect(names).toEqual([...CARD_ICONS]);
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

 // Bilingual outer guide and Mermaid reference section structure matches
 const h2 = (s: string) => s.match(/^## .+$/gm) ?? []
 const h3 = (s: string) => s.match(/^### .+$/gm) ?? []
 expect(h2(CARD_GUIDE_ZH).length).toBe(h2(CARD_GUIDE_EN).length)
 expect(h2(getCardGuide('zh', { mermaid: false })).length).toBe(h2(getCardGuide('en', { mermaid: false })).length)
 expect(h2(MERMAID_GUIDE_ZH).length).toBe(h2(MERMAID_GUIDE_EN).length)
 expect(h3(MERMAID_GUIDE_ZH).length).toBe(h3(MERMAID_GUIDE_EN).length)

 for(const text of [CARD_GUIDE_EN,CARD_GUIDE_ZH,CARD_CHEATSHEET_EN,CARD_CHEATSHEET_ZH,MERMAID_GUIDE_EN,MERMAID_GUIDE_ZH,MERMAID_SUMMARY_EN,MERMAID_SUMMARY_ZH])expect(text).not.toMatch(/hob|ask_user|send_card|web\/src/i)
})

function extractMermaidBlocks(markdown: string): string[] {
  return Array.from(markdown.matchAll(/```mermaid\n([\s\S]*?)```/g), (m) => m[1]!.trim());
}

describe("Mermaid reference templates", () => {
  const refFiles = [
    ["en", "skills/simple-intelligent-ui/references/mermaid.md"],
    ["zh", "skills/simple-intelligent-ui/references/mermaid-zh.md"],
  ] as const;

  let mermaidApi: {
    initialize(cfg: Record<string, unknown>): void;
    parse(text: string): Promise<{ diagramType?: string } | false | void>;
  };

  let restoreDomPurify: (() => void) | undefined;

  beforeAll(async () => {
    const pkgRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
    // DOMPurify exports a window-less factory in Node; provide minimal passthrough
    // methods so Mermaid's grammar parsers can run without a browser DOM.
    const dpMod = await import(
      pathToFileURL(resolve(pkgRoot, "node_modules/dompurify/dist/purify.es.mjs")).href
    );
    const dp = dpMod.default as unknown as Record<string, unknown>;
    const saved = {
      addHook: dp.addHook,
      removeAllHooks: dp.removeAllHooks,
      sanitize: dp.sanitize,
    };
    if (typeof dp.addHook !== "function") {
      dp.addHook = () => {};
      dp.removeAllHooks = () => {};
      dp.sanitize = (input: unknown) => String(input);
      restoreDomPurify = () => {
        for (const [k, v] of Object.entries(saved)) {
          if (v === undefined) delete dp[k];
          else dp[k] = v;
        }
      };
    }

    const mod = await import(
      pathToFileURL(resolve(pkgRoot, "node_modules/mermaid/dist/mermaid.core.mjs")).href
    );
    mermaidApi = mod.default as typeof mermaidApi;
    mermaidApi.initialize({
      startOnLoad: false,
      suppressErrorRendering: true,
      securityLevel: "strict",
    });
  });

  afterAll(() => {
    restoreDomPurify?.();
  });

  const blocksByLocale = refFiles.map(([locale, filePath]) => ({
    locale,
    filePath,
    blocks: extractMermaidBlocks(readFileSync(filePath, "utf8")),
  }));

  it("keeps identical template counts and diagram-family order across en and zh references", () => {
    const [en, zh] = blocksByLocale;
    expect(en!.blocks.length).toBeGreaterThanOrEqual(20);
    expect(zh!.blocks.length).toBe(en!.blocks.length);
    const firstToken = (src: string) => src.split(/\s+/)[0];
    expect(zh!.blocks.map(firstToken)).toEqual(en!.blocks.map(firstToken));
  });

  it("rejects genuinely invalid Mermaid syntax with mermaid.parse", async () => {
    await expect(mermaidApi.parse("flowchart TD\nA --> --> B")).rejects.toThrow();
  });

  for (const { locale, filePath, blocks } of blocksByLocale) {
    const cases = blocks.map((source, index) => [index, source.split("\n")[0]!, source] as const);
    it.each(cases)(
      `${locale} (${filePath}) template #%i (%s) passes validateDiagramSource and mermaid.parse`,
      async (_index, _header, source) => {
        const validated = validateDiagramSource(source);
        expect(validated).toBe(source);
        const prepared = prepareSankey(validated);
        const parsed = await mermaidApi.parse(prepared.source);
        expect(parsed).toBeTruthy();
        if (parsed && typeof parsed === "object" && "diagramType" in parsed) {
          expect(parsed.diagramType).toBeTruthy();
          expect(parsed.diagramType).not.toBe("error");
        }
      },
    );
  }
});
