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

it("hides native scrollers and keeps disabled carousel arrows out of the hit area", () => {
  for (const name of ["hc-track", "hc-tablist"]) {
    expect(css).toMatch(new RegExp(`\\.hc \\.${name}\\{[^{}]*scrollbar-width:none;`));
    expect(css).toContain(`.${name}::-webkit-scrollbar`);
  }
  expect(css).toContain(".hc .hc-carousel-arrow:disabled{opacity:0; pointer-events:none;}");
  expect(css).toContain(".hc .hc-carousel-arrow:focus-visible{");
});

it("disables the ambient sheen in reduced motion and avoids per-item translations", () => {
  expect(css).toContain("animation:hc-sheen 2.1s ease-in-out infinite;");
  expect(css).toContain("@media (prefers-reduced-motion:reduce){.hc .hc-stream-sheen{display:none;}");
  expect(css).not.toMatch(/hc-reveal|hc-streaming-tail|hc-skeleton-body|hc-chart-skeleton|hc-slide-skeleton/);
});

it("retains only the outer focus indicator for stepped number inputs", () => {
  expect(css).toContain('.hc .hc-number input[type="number"]{-moz-appearance:textfield; appearance:textfield;}');
  expect(css).toContain('::-webkit-outer-spin-button{-webkit-appearance:none; margin:0;}');
  expect(css).toContain('.hc .hc-number .hc-input:focus-visible{outline:none;}');
  expect(css).toContain('.hc .hc-number .hc-input:focus{box-shadow:none;}');
  expect(css).toContain('.hc .hc-number:focus-within');
});
