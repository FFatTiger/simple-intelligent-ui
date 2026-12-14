import { expect, it } from "vitest";
import { parseReply, validateCard, prepareCardActions } from "../src/index.js";
function read(body: string) {
  const s = parseReply(`<card>${body}</card>`).segments[0];
  if (s.type !== "card") throw Error();
  return s;
}
it.each([
  "<button>bad</button>",
  '<input name="x" required />',
  "![img](https://example.org)",
  "https://example.org",
  "<details>secret</details>",
  '<when test="{1}">a</when>',
])("blocks descendants %s", (content) => {
  const s = read(`<when test="{true}">${content}</when>`);
  expect(s.interactionBroken).toBe(true);
  expect(prepareCardActions(s.card).actions).toHaveLength(0);
});
it("checks calc, when, steps and dynamic actions across entry points", () => {
  const s = read(
    '<slider name="n" label="N"/><calc name="m" value="{n*2}"/><when test="{n>0}">Number {m}</when><steps current="2"><step title="A">AA</step><step title="B">BB</step></steps>',
  );
  expect(s.issues).toEqual([]);
  expect(validateCard(s.card).ok).toBe(true);
  expect(read('<step title="X">x</step>').interactionBroken).toBe(true);
  expect(read('<input name="x"/><button>{x}</button>').interactionBroken).toBe(true);
  expect(
    validateCard({
      body: { elements: [{ tag: "when", test: "true", elements: [{ tag: "table", columns: [], rows: [{ x: false }] }] }] },
    }).ok,
  ).toBe(false);
});
