import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { cardRecordPlainText, classifyCard, parseReply, prepareCardActions, replyPlainText, type Card } from "../src/index.js";
import { CardView } from "../src/react/index.js";

// Copied once at 89e09ab: changes to the live demo must not silently change these inputs.
const inputs: [string, string][] = JSON.parse(readFileSync(new URL("legacy.json", import.meta.url), "utf8"));
it("covers all 40 original demo inputs and 42 cards", () => {
  expect(inputs).toHaveLength(40);
  expect(inputs.flatMap(([, text]) => parseReply(text).segments.filter(s => s.type === "card"))).toHaveLength(42);
});
it.each(inputs)("0.1.2 %s", (_, text) => {
  const parsed = parseReply(text);
  const cards = parsed.segments.filter(s => s.type === "card").map(({ card }) => {
    // Lock visible SSR content independent of generated IDs and decorative markup.
    const ssr = renderToStaticMarkup(<CardView card={card} />).replace(/<[^>]+>/g, "");
    return { kind: classifyCard(card), actions: prepareCardActions(card).actions, ssr };
  });
  expect({ parsed: JSON.stringify(parsed), cards, plain: replyPlainText(text) }).toMatchSnapshot();
});
it("masks password snapshots", () => {
  const card: Card = { body: { elements: [{ tag: "input", name: "p", label: "Password", input_type: "password" }] } };
  const record = { card, status: "done" as const, result: { action: {}, values: { p: "synthetic" } } };
  const plain = cardRecordPlainText(record);
  expect(plain + renderToStaticMarkup(<CardView record={record} />).replace(/<[^>]+>/g, "")).not.toContain("synthetic");
  expect(plain).toMatchSnapshot();
});
