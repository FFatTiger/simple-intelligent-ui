import { expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { GALLERY, DIAGRAM_GALLERY_IDS } from "../demo/gallery.js";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH } from "../demo/examples.js";
import { classifyCard, parseReply, prepareCardActions, validateCard } from "../src/index.js";
import { InlineCardMessage } from "../src/react/index.js";

it("keeps both galleries and replies aligned", () => {
  expect(new Set(GALLERY.map(g => g.id)).size).toBe(27 + DIAGRAM_GALLERY_IDS.length);
  expect(DEMO_EXAMPLES.map(e => e.id)).toEqual(DEMO_EXAMPLES_ZH.map(e => e.id));
  expect(DEMO_EXAMPLES).toHaveLength(18);
});
for (const lang of ["en", "zh"] as const) {
  const examples = lang === "en" ? DEMO_EXAMPLES : DEMO_EXAMPLES_ZH;
  const inputs = [...examples.filter(e => e.id !== "malformed").map(e => ({ id: e.id, src: e.reply })), ...GALLERY.map(g => ({ id: `gallery-${g.id}`, src: g.src[lang] }))];
  it.each(inputs)(`${lang} $id has a usable card`, ({ id, src }) => {
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const cards = parsed.segments.filter(s => s.type === "card");
    const records = cards.map(({ card }) => ({ ...prepareCardActions(card), status: "open" as const }));
    expect(records.length).toBeGreaterThan(0);
    for (const { card } of records) expect(validateCard(card)).toMatchObject({ ok: true });
    const html = renderToStaticMarkup(<InlineCardMessage text={src} records={records} />);
    expect(html).toContain("hc-elements");
    if (id === "care") expect(classifyCard(records[0].card)).toBe("live");
    if (id === "compare") expect(records[0].actions.map(a => a.id)).toEqual(["act-1", "act-2", "act-3"]);
    if (id === "photos") expect(html).toContain("+2");
    if (id === "questions") expect(html).toContain("1/3");
  });
}
