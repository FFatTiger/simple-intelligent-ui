import type { CardElement } from "./types.js";

const tags = [
  "input", "select_static", "multi_select_static", "date_picker", "picker_time", "picker_datetime", "checker", "overflow",
] as const;
export const FIELD_TAGS: ReadonlySet<string> = new Set(tags);
export type CardField = Extract<CardElement, { tag: typeof tags[number] }>;
export function isCardField(element: CardElement): element is CardField {
  return FIELD_TAGS.has(element.tag);
}

/** Direct descendants in source order, including buttons in named slots. */
export function cardElementChildren(element: CardElement): readonly CardElement[] {
  switch (element.tag) {
    case "form": case "collapsible_panel": case "interactive_container": return element.elements;
    case "column_set": return element.columns.flatMap(column => column.elements);
    case "item": return element.button ? [element.button] : [];
    default: return [];
  }
}
