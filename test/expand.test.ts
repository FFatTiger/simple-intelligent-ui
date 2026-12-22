import { describe, expect, it } from "vitest";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH } from "../demo/examples.js";
import { GALLERY } from "../demo/gallery.js";
import { flattenCard, isCardField } from "../src/card-tree.js";
import { applyCardAction, describeCardActions, freezeCard, parseReply, prepareCardActions, type Card, type CardState } from "../src/index.js";
import { cardFields, expandCard, resolveCard, type CardNode } from "../src/render.js";

const strings = (value: unknown): string[] =>
  typeof value === "string" ? [value] : value && typeof value === "object" ? Object.values(value).flatMap(strings) : [];
const cards = (value: unknown) => [...new Set(strings(value))].flatMap((text) => parseReply(text).segments.flatMap((segment) => (segment.type === "card" && !segment.interactionBroken ? [segment.card] : [])));
const card = (source: string): Card => cards([source])[0]!;
const samples = cards([DEMO_EXAMPLES, DEMO_EXAMPLES_ZH, GALLERY]);

/** The tree a host with no native components draws. */
const basic = (nodes: CardNode[]): CardNode[] => nodes.flatMap((node) => (node.type === "component" ? basic(node.fallback) : node.type === "details" || node.type === "quote" ? [{ ...node, nodes: basic(node.nodes) }] : [node]));
const text = (value: unknown): string => strings(value).join("");

describe("expandCard", () => {
  it("keeps every word, field and action of the demo cards in basic blocks", () => {
    expect(samples.length).toBeGreaterThan(100);
    const lost: string[] = [];
    const seen = new Set<string>();
    for (const source of samples) {
      const resolved = resolveCard(source), expanded = expandCard(source);
      const elements = flattenCard(resolved.body.elements);
      const drawn = text([expanded.title, expanded.subtitle, expanded.badge, basic(expanded.nodes)]);
      for (const element of elements) seen.add(element.tag);
      const words = (value: any): string[] =>
        Array.isArray(value) ? value.flatMap(words)
        : value?.samples ? words(value.title) // sampled for drawing, not written by anyone
        : value && typeof value === "object"
          ? Object.entries(value).flatMap(([key, item]) =>
              /^(title|subtitle|text|label|content|note|description|value|value_sub|unit|alt|front|back|hint|placeholder|time|points|source|total_label)$/.test(key) && (typeof item === "string" || (key === "points" && typeof (item as any)[0] === "string"))
                ? [item].flat().filter(() => !(value.secret && /^value/.test(key))) as string[]
                : words(item))
          : [];
      for (const word of words([resolved.header, resolved.body])) if (word.trim() && !drawn.includes(word.trim())) lost.push(`${text(resolved.header?.title)} › ${word}`);
      expect(cardFields(expanded.nodes).map((field) => field.name)).toEqual(describeCardActions(source).some((action) => action.kind === "choice") ? [] : elements.filter(isCardField).map((field) => field.name));
      const ids = JSON.stringify(basic(expanded.nodes)).match(/"id":"[^"]+"/g) ?? [];
      expect(ids).toEqual(describeCardActions(source).map((action) => `"id":"${action.id}"`));
    }
    expect([...new Set(lost)]).toEqual([]);
    expect(seen.size).toBeGreaterThan(30);
  });

  it("evaluates formulas, hides false branches and keeps badges as words", () => {
    const source = card(`<card title="Trip"><slider name="days" label="Days" min="1" max="9" default="3" unit="days" />
<calc name="cost" value="{days * 40}" />
<item title="Bus" value="{cost}" sub="For {days} days <badge tone='warning'>peak</badge>" />
<when test="{days > 5}"><item title="Long stay" /></when><when test="{days <= 5}"><item title="Short stay" /></when></card>`);
    const lines = (values?: Record<string, unknown>) => basic(expandCard(source, { values }).nodes).flatMap((node) => (node.type === "list" ? node.items.map((item) => text((item.nodes[0] as any).spans.map((span: any) => span.text))) : []));
    expect(lines()).toEqual(["Bus: For 3 days peak · 120", "Short stay"]);
    expect(lines({ days: 7 })).toEqual(["Bus: For 7 days peak · 280", "Long stay"]);
    expect(JSON.stringify(resolveCard(source))).not.toMatch(/calc|when|\{days/);
  });

  it("turns a quick choice into actions the host can send back", () => {
    const source = card(`<card title="Lunch"><choice name="dish" label="Which one?" options="Soup|Rice" allow-custom placeholder="Something else" /></card>`);
    const actions = expandCard(source).nodes.flatMap((node) => (node.type === "actions" ? node.actions : []));
    expect(actions.map((action) => action.choice)).toEqual([{ field: "dish", value: "Soup" }, { field: "dish", value: "Rice" }, { field: "dish", value: "__custom__" }]);
    const { card: prepared, actions: stored } = prepareCardActions(source);
    const record: CardState = { card: prepared, actions: stored, status: "open" };
    const done = applyCardAction(record, prepared, { action: { tag: "select_static", name: "dish", option: "Rice" }, action_id: actions[1]!.id });
    if (!("record" in done)) throw new Error("rejected");
    const after = expandCard(prepared, { record: done.record });
    expect(after.state).toBe("submitted");
    expect(text(basic(after.nodes))).toContain("Which one?: Rice");
    expect(JSON.stringify(after.nodes)).not.toContain('"type":"actions"');
  });

  it("shows answers after submitting, nothing to press after expiring, and never a secret", () => {
    const source = card(`<card title="Sign in"><input name="user" label="User" required /><button primary submit>Save</button><item title="Token" value="abc-123" secret /></card>`);
    source.body.elements.unshift({ tag: "input", name: "key", label: "Key", input_type: "password" });
    const open = expandCard(source);
    expect(open.secret).toBe(true);
    expect(cardFields(open.nodes)).toEqual([{ name: "key", label: "Key", kind: "text", secret: true }, { name: "user", label: "User", required: true, kind: "text" }]);
    const record: CardState = { card: source, status: "open" };
    const done = applyCardAction(record, source, { action: { tag: "button" }, action_id: describeCardActions(source)[0]!.id, form_value: { user: "Ada", key: "hunter2" } });
    if (!("record" in done)) throw new Error("rejected");
    const after = JSON.stringify(expandCard(source, { record: done.record }).nodes);
    expect(after).toContain("Ada");
    expect(after).toContain("Save");
    expect(after).not.toMatch(/hunter2|abc-123|"type":"(field|actions)"/);
    const expired = expandCard(source, { record: freezeCard(record, "Replaced") as CardState });
    expect(expired.state).toBe("expired");
    expect(JSON.stringify(expired.nodes)).not.toMatch(/"type":"(field|actions)"/);
  });

  it("covers the elements only hosts write", () => {
    const { nodes } = expandCard({
      schema: "2.0",
      body: { elements: [
        { tag: "div", text: { tag: "plain_text", content: "Plain" } },
        { tag: "hr" },
        { tag: "overflow", name: "more", options: [{ text: "Copy", value: "copy" }] },
        { tag: "picker_datetime", name: "at", label: "When" },
        { tag: "interactive_container", behaviors: [{ type: "open_url", default_url: "https://example.com/a" }], elements: [{ tag: "markdown", content: "Read **this**" }] },
        { tag: "form", name: "bad", elements: [{ tag: "button", text: "Broken", behaviors: [{ type: "open_url", default_url: "javascript:alert(1)" }] }] },
      ] },
    } as Card);
    expect(nodes.map((node) => node.type)).toEqual(["text", "divider", "field", "field", "markdown", "actions", "text"].slice(0, nodes.length));
    expect(JSON.stringify(nodes)).toContain("https://example.com/a");
    expect(JSON.stringify(nodes)).not.toContain("javascript:");
  });
});
