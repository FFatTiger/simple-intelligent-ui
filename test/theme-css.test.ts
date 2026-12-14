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

it("keeps stand-alone actions full width and two adjacent actions equally sized", () => {
  const bar = '.hc .hc-actions:not(.stack,.hc-column *,.hc-inline-form *)';
  expect(css).toContain(`${bar} >:only-child{width:100%; align-self:stretch; flex:1 1 100%;`);
  expect(css).toContain(`${bar}:has(>:nth-child(2):last-child){display:grid; grid-template-columns:repeat(2,minmax(0,1fr));`);
  expect(css).toContain('.hc .hc-form:not(.hc-inline-form) > .hob-btn,.hc .hc-elements > .hob-btn{align-self:stretch; width:100%;');
  expect(css).toContain('--_siu-action-single:38px; --_siu-action-pair:36px;');
  expect(css).toContain('--_siu-action-single:44px; --_siu-action-pair:44px;');
});

it("draws a continuous focus outline above the inset stepper buttons", () => {
  expect(css).toContain('.hc .hc-number:focus-within,.hc .hc-date:focus-within{outline:1.5px solid var(--_siu-text); outline-offset:-1.5px; box-shadow:none;}');
  expect(css).toContain('.hc .hc-number button{margin:3px; width:32px; height:32px; border-radius:7px;');
  expect(css).toContain('.hc .hc-number button:enabled:hover{color:var(--_siu-text); background-color:color-mix(in srgb,var(--_siu-text) 8%,transparent);}');
});

it("allows anchored menus to shrink below 180px and wrap long options", () => {
  const menu = css.match(/\.hc-card-menu\{([^{}]*)\}/)?.[1];
  expect(menu).toContain('max-width:calc(100vw - 16px);');
  expect(menu).not.toContain('min-width:180px;');
  expect(css).toMatch(/\.hc-card-menu button\{[^{}]*overflow-wrap:anywhere;/);
});

it("gives the share ring breathing room and lowers the total slightly", () => {
  expect(css).toMatch(/\.hc-share-ring-body\{[^{}]*padding:var\(--_siu-sp-3\) 0;/);
  expect(css).toMatch(/\.hc-share-center\{[^{}]*padding:3px var\(--_siu-sp-5\) 0;/);
  expect(css).toMatch(/\.hc-share-total\{[^{}]*font-size:20px;[^{}]*line-height:1\.15;/);
});

it("uses theme track colors unless the slider has a specific override", () => {
  expect(css).toContain("--_siu-track:var(--siu-track,#d9d9d4);");
  expect(css).toContain("--_siu-track:var(--siu-track,#45454b);");
  expect(css.match(/var\(--siu-slider-track,var\(--_siu-track\)\)/g)).toHaveLength(2);
  expect(css).not.toContain("--_siu-track:linear-gradient(");
});
