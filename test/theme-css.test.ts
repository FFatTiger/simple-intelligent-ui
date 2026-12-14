import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8")
  .replace(/\s+/g, " ")
  .replace(/\s*([,:{}])\s*/g, "$1");

it("uses the originating card surface with a theme-appropriate menu fallback", () => {
  expect(css).toMatch(/\.hc-card-menu\{[^{}]*background:var\(--hc-surface,var\(--_siu-bg\)\)/);
  expect(css).toContain(
    ':is(.dark,[data-theme="dark"]) .hc-card-menu,.hc-card-menu[data-theme="dark"]{background:var(--hc-surface,var(--_siu-panel));}',
  );
});

it("raises the selected step in both ancestor and card-local dark themes", () => {
  const step = '.hc-stepper [role="tab"][aria-selected="true"]';
  const raised = 'background:color-mix(in srgb,var(--_siu-field) 90%,var(--_siu-text));';
  expect(css).toContain(`:is(.dark,[data-theme="dark"]) .hc ${step},.hc[data-theme="dark"] ${step}{${raised}}`);
});

it("keeps the empty part of the slider track apart from the card in both themes", () => {
  const track = (share: string) =>
    `--_siu-slider-track:var(--siu-slider-track,color-mix(in srgb,var(--_siu-text) ${share},var(--_siu-field)));`;
  expect(css).toContain(`.hc .hc-numeric{--_siu-control:var(--siu-control,var(--_siu-user)); ${track("10%")}}`);
  expect(css).toContain(
    `:is(.dark,[data-theme="dark"]) .hc .hc-numeric,.hc[data-theme="dark"] .hc-numeric{${track("17%")}}`,
  );
  expect(css).toContain(".hc .hc-numeric .hc-meter{height:4px; background:var(--_siu-slider-track);}");
  expect(css).toMatch(/--_siu-track:linear-gradient\([^;]*var\(--_siu-slider-track\) var\(--_siu-percent\)\);/);
});
