import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { cardImage, fontsource } from "../src/image.js";
import { parseReply, type Card } from "../src/index.js";
import { CardView } from "../src/react/index.js";

const fonts = ["noto-sans-sc", "noto-emoji"].flatMap((name) => fontsource(`node_modules/@fontsource-variable/${name}/index.css`));
const card = (source: string): Card => {
  const segment = parseReply(source).segments[0]!;
  if (segment.type !== "card") throw new Error("not a card");
  return segment.card;
};
const size = (png: Uint8Array) => {
  const data = Buffer.from(png);
  expect(data.subarray(1, 4).toString()).toBe("PNG");
  return [data.readUInt32BE(16), data.readUInt32BE(20)] as const;
};
const table = (columns: number) => `<card title="Table">\n|${" Heading |".repeat(columns)}\n|${"---|".repeat(columns)}\n|${" 1,234 |".repeat(columns)}\n</card>`;

it("draws without touching the network", async () => {
  const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"));
  const png = await cardImage(card(`<card title="出行 🎉"><carousel title="Places"><slide cover="https://example.com/a.png" title="Lake" value="$20" /><slide cover="https://example.com/b.png" title="Hill" /></carousel></card>`), { fonts });
  expect(size(png)[0]).toBe(768);
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockRestore();
});

it("shows the pictures it is given", async () => {
  const src = "https://example.com/a.png", photo: Card = { schema: "2.0", body: { elements: [{ tag: "img", src, alt: "Lake" }] } };
  const [one, two] = await Promise.all(["Red", "Blue"].map((title) => cardImage(card(`<card title="${title}">Text</card>`), { fonts })));
  const draw = (image: Uint8Array) => cardImage(photo, { fonts, images: { [src]: image } });
  expect(Buffer.compare(await draw(one!), await draw(two!))).not.toBe(0);
});

it("leaves the header out of a card without a title", async () => {
  const elements: Card["body"]["elements"] = [{ tag: "markdown", content: "Text" }];
  const height = async (header?: Card["header"]) => size(await cardImage({ schema: "2.0", ...(header ? { header } : {}), body: { elements } }, { fonts }))[1];
  expect(await height({ title: "Untitled card" })).toBeGreaterThan(await height());
});

it("grows for wide tables instead of cutting columns off", async () => {
  expect(size(await cardImage(card(table(3)), { fonts }))[0]).toBe(768);
  const wide = size(await cardImage(card(table(9)), { fonts }))[0];
  expect(wide).toBeGreaterThan(1000);
  expect(size(await cardImage(card(table(9)), { fonts, scale: 1 }))[0]).toBeCloseTo(wide / 2, -1);
  expect(size(await cardImage(card(table(20)), { fonts }))[0]).toBeGreaterThan(1520);
});

it("applies the theme inside charts and leaves out what cannot be pressed", async () => {
  const chart = card(`<card title="Week"><trend title="Visitors"><point label="Mon" value="3" /><point label="Tue" value="8" /><point label="Wed" value="5" /></trend></card>`);
  const draw = (color: string) => cardImage(chart, { fonts, tokens: { "--siu-chart-0": color } });
  const [red, again, blue] = [await draw("#ff0000"), await draw("#ff0000"), await draw("#0000ff")];
  expect(Buffer.compare(red, again)).toBe(0);
  expect(Buffer.compare(red, blue)).not.toBe(0);
  const plain = card(`<card title="Ask"><item title="Bus" /></card>`), asking = card(`<card title="Ask"><item title="Bus" /><input name="when" label="When?" /><button primary submit>Send</button></card>`);
  expect(Buffer.compare(await cardImage(plain, { fonts }), await cardImage(asking, { fonts }))).toBe(0);
});

it("keeps an item's description when its value is computed too", () => {
  const html = renderToStaticMarkup(createElement(CardView, { card: card(`<card title="Trip"><slider name="days" label="Days" min="1" max="9" default="3" /><item title="Bus" value="{days * 40}" sub="For {days} days" /></card>`) }));
  expect(html).toContain("For 3 days");
  expect(html).toContain(">120<");
});
