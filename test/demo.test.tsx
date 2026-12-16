import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GALLERY, DIAGRAM_GALLERY_IDS } from "../demo/gallery.js";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH } from "../demo/examples.js";
import { LifecycleDemo } from "../demo/LifecycleDemo.js";
import { classifyCard, parseReply, prepareCardActions, validateCard } from "../src/index.js";
import { InlineCardMessage } from "../src/react/index.js";

it("keeps both galleries and replies aligned", () => {
  expect(new Set(GALLERY.map(g => g.id)).size).toBe(27 + DIAGRAM_GALLERY_IDS.length);
  expect(DEMO_EXAMPLES.map(e => e.id)).toEqual(DEMO_EXAMPLES_ZH.map(e => e.id));
  expect(DEMO_EXAMPLES).toHaveLength(21);
});
for (const lang of ["en", "zh"] as const) {
  const examples = lang === "en" ? DEMO_EXAMPLES : DEMO_EXAMPLES_ZH;
  const inputs = [...examples.filter(e => e.id !== "malformed").map(e => ({ id: e.id, src: e.reply })), ...GALLERY.map(g => ({ id: `gallery-${g.id}`, src: g.src[lang] }))];
  it.each(inputs)(`${lang} $id has a usable card`, ({ id, src }) => {
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const cards = parsed.segments.filter(s => s.type === "card");
    const records = cards.map(({ card }) => ({ ...prepareCardActions(card), status: "open" as const }));
    const bareMermaid = id === "mermaid-flow" || id === "mermaid-sequence";
    if (bareMermaid) {
      expect(records).toHaveLength(0);
    } else {
      expect(records.length).toBeGreaterThan(0);
      for (const { card } of records) expect(validateCard(card)).toMatchObject({ ok: true });
    }
    const html = renderToStaticMarkup(<InlineCardMessage text={src} records={records} />);
    expect(html).toContain("hc-elements");
    if (bareMermaid || id === "mermaid-card" || id.startsWith("gallery-diagram-")) {
      expect(html).toContain("siu-mmd");
    }
    if (id === "mermaid-card") expect(records[0].actions.map(a => a.id)).toEqual(["act-1", "act-2", "act-3"]);
    if (id === "care") expect(classifyCard(records[0].card)).toBe("live");
    if (id === "compare") expect(records[0].actions.map(a => a.id)).toEqual(["act-1", "act-2", "act-3"]);
    if (id === "photos") expect(html).toContain("+2");
    if (id === "questions") expect(html).toContain("1/3");
  });
}

it("renders the interactive lifecycle demo in both languages", () => {
  for (const lang of ["en", "zh"] as const) {
    const html = renderToStaticMarkup(<LifecycleDemo lang={lang} />);
    expect(html).toContain("hc-elements");
    expect(html).toContain("editable");
    expect(html).toContain("d-lc-json");
  }
});
