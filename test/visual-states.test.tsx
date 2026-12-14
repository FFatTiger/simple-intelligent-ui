import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { cardPlainText, type Card } from "../src/index.js";
import { CardView, InlineCardMessage, ZH_CARD_MESSAGES, createMessageLookup } from "../src/react/index.js";
import { ImageGroup } from "../src/react/Media.js";
import { rangeLabelIndices } from "../src/react/range-axis.js";

it("separates the range separator from both minus signs in rows and copied text", () => {
  const card: Card = { body: { elements: [{ tag: "range_bars", unit: "°C", items: [
    { label: "AM", min: -3, max: 9 }, { label: "PM", min: -1, max: -1 },
  ] }] } };
  const html = renderToStaticMarkup(<CardView card={card} />);
  for (const line of [html, cardPlainText(card)]) {
    expect(line).toContain("-3 – 9 °C");
    expect(line).toContain("-1 – -1 °C");
  }
  expect(html).toContain('style="right:0">10</span>');
});

it("keeps a titleless callout's badge in the body row", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text={'<card><callout tone="success" badge="Ready">Dry in four hours.</callout></card>'} />);
  expect(html).not.toContain('class="hc-callout-title"');
  expect(html).toMatch(/hc-callout-line.*Dry in four hours\..*hc-badge.*Ready/);
});

it("keeps the group control above the frame and away from the first divider", () => {
  const html = renderToStaticMarkup(<InlineCardMessage text="<card><details controls><summary>A</summary>one</details><details><summary>B</summary>two</details></card>" />);
  expect(html).toMatch(/Expand all<\/button><div class="hc-accordion-items"><div class="disclosure/);
});

it("uses a separate count pill in the failed fourth tile while retaining the fifth image shortcut", () => {
  // A rejected source renders the same fallback as an image error during hydration.
  const images = Array.from({ length: 6 }, (_, i) => ({ src: i === 3 ? "" : `https://example.org/${i}.jpg`, alt: `Image ${i + 1}` }));
  const html = renderToStaticMarkup(<ImageGroup images={images} enabled msg={createMessageLookup()} />);
  expect(html).toContain('aria-label="2 more images, open image 5"');
  expect(html).toMatch(/hc-img-failure.*hc-img-error.*Image unavailable.*hc-img-more.*\+2/);
  expect(html.match(/hc-img-more/g)).toHaveLength(1);
});

it("localizes the review heading and accepts message overrides", () => {
  expect(createMessageLookup()("reviewAgain")).toBe("Review again");
  expect(createMessageLookup(ZH_CARD_MESSAGES)("reviewAgain")).toBe("需要再看");
  expect(createMessageLookup({ reviewAgain: "Revisit" })("reviewAgain")).toBe("Revisit");
});

it.each(["open", "done"] as const)("retains the rating layout hook when %s", status => {
  const card: Card = { body: { elements: [{ tag: "rating", label: "Rating", name: "r" }] } };
  const html = renderToStaticMarkup(<CardView record={{ card, status, values: { r: 4 }, result: { action: {}, values: { r: 4 } } }} />);
  expect(html).toContain('class="hc-between hc-rating"');
  expect(html.match(/class="filled"/g)).toHaveLength(4);
  expect(html.includes('role="radio"')).toBe(status === "open");
});

it.each([240, 290, 360, 508])("preserves all four ticks at %i px", width => {
  expect(rangeLabelIndices([-5, 0, 5, 10], width)).toEqual([0, 1, 2, 3]);
});
it("keeps zero between the endpoints of a sparse scale where it fits", () => {
  expect(rangeLabelIndices([-5, 0, 5, 10], 220)).toEqual([0, 1, 3]);
  expect(rangeLabelIndices([-10, -5, 0, 5, 10, 15], 290)).toEqual([0, 2, 5]);
  expect(rangeLabelIndices([-5, 0, 5, 10], 72)).toEqual([0, 3]);
});
