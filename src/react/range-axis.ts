import { trendLabelIndices } from "../inline-cards.js";

/** Keep equally spaced short scales intact. In a sparse scale the middle
 * label should identify the zero line whenever there's room for it. */
export function rangeLabelIndices(ticks: readonly number[], width: number): number[] {
  const last = ticks.length - 1;
  if (!width || width >= 360 || (width >= 240 && ticks.length <= 4)) return trendLabelIndices(ticks.length);
  const zero = ticks.indexOf(0);
  if (zero > 0 && zero < last) {
    const pixelsPerStep = width / last;
    const fits = (i: number) => Math.abs(i - zero) * pixelsPerStep >= String(ticks[i]).length * 8 + 14;
    if (fits(0) && fits(last)) return [0, zero, last];
  }
  return trendLabelIndices(ticks.length, width < 240 ? 2 : 3);
}
