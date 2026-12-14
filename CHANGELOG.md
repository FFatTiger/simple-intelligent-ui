# Changelog

All notable changes to `simple-intelligent-ui` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- **Safe formula engine (`src/formula.ts`, zero runtime deps, no `eval`/`new Function`)**:
  - Pratt parser + AST interpreter supporting numbers (incl. `1e3`), single/double-quoted strings, Unicode identifiers, `+ - * / % ^` (right-associative; accepts `**` and full-width `× ÷ － （ ） ，`), comparisons (`== != < > <= >=`, `=`, `===`, `!==`; chained ones such as `1 < x < 10` are reported instead of evaluated), logical operators (`&& || !`, `and/or/not`), ternary `?:`, parentheses, and 14 built-in functions (`min`, `max`, `round`, `floor`, `ceil`, `abs`, `sqrt`, `pow`, `exp`, `ln`, `log10`, `sum`, `avg`, `if`).
  - Dependency-ordered `<calc>` evaluation with isolated cycle detection, own-property-safe `Map` lookup, limits (500 chars/formula, 200 formulas/card, depth 50), and smart number formatting (up to 2 decimals, grouping for `>= 1000`, significant digits for small numbers, explicit `round()` precedence).
  - Live `{…}` interpolation across display attributes, Markdown text, and table cells, while leaving non-formula braces (`{foo: 1}`) and code spans/fences literal.
- **New card components**:
  - `<slider name label min max step default unit required />` with keyboard-accessible native range, editable number box, value bubble, and 44 px touch target.
  - `<calc name value />` hidden intermediate calculation (excluded from submit payloads).
  - `<when test="{…}">…</when>` conditional block rendering.
  - `<steps><step title="…">…</step></steps>` clickable multi-step walkthrough preserving active step position during streaming.
  - Computed `<trend x="field" from to [points]><series label value="{…}" /></trend>` sampling 2–100 points (default 40) with live current-`x` marker.
- **Host integration & image privacy**:
  - `imagePolicy?: "click" | "auto"` (default `"auto"`, today's behavior); `"click"` gates external `https://` images and item thumbnails behind an alt + host load button; `data:image` restricted to `png`, `jpeg`, `gif`, `webp`, and `svg+xml` via `<img>`.
  - `initialValues` and `values` props on `CardView` and `InlineCardMessage` for draft restoration.
  - `disabledReason` prop disabling action buttons with an inline reason while keeping fields and live formulas usable.

### Changed

- Updated `getCardCheatsheet` and `getCardGuide` (zh/en) with the new formula and component syntax, the rule that conclusions come from formulas over raw data, and host-neutral phrasing.

## [0.1.2] - 2026-12-14

### Fixed

- While streaming, an unfinished last table row inside a card is held back until its line ends, instead of flashing raw `|` cells and half-written tags.

### Changed

- Demo: the hero chat window now cycles through the examples on its own and stops as soon as you touch it; markup and callbacks moved into a "View source" drawer.

## [0.1.1] - 2026-12-14

### Fixed

- Cards no longer stretch to 548 px tall when the host lays messages out in a vertical flex column; `.hc` now uses `flex: 0 1 auto`, so the 548 px width still acts as the basis in horizontal rows.
- Validation messages no longer mention the original host app.

### Changed

- The demo is now a landing page with a live chat playground, a model-output editor and a callback inspector.

## [0.1.0] - 2026-12-14

### Added

- **Core parser, validator, and chart preprocessors (`simple-intelligent-ui`)**:
  - Forgiving streaming `<card>` parser (`parseReply`) splitting Markdown replies into ordered `text` and `card` segments, with graceful degradation and structured `issues` diagnostics.
  - Card schema validation (`validateCard`, `formatCardIssues`), value/state helpers, chart data preprocessors (`share`, `trend`, `bars`), and plain-text exporters (`cardToPlainText`, `cardResultToPlainText`).
  - Zero runtime, DOM, or Node.js dependencies.
- **React renderer (`simple-intelligent-ui/react`)**:
  - `<InlineCardMessage />` and `<CardView />` supporting all display components (`<card>`, `<stat>`, `<badge>`, `<item>`, `<progress>`, `<share>`, `<trend>`, `<bars>`, `<timeline>`, `<callout>`, `<columns>`, `<details>`, plus Markdown tables, dividers, and images) and interactive components (`<input>`, `<choice>`, `<date>`, `<time>`, `<datetime>`, `<toggle>`, `<button>`).
  - Two-stage interaction model (`onValuesChange` for silent draft edits and `onAction` for snapshot submission & card freeze), live-checklist cards without buttons, and single-choice quick-reply mode.
  - Built-in English (`DEFAULT_CARD_MESSAGES`) and Chinese (`ZH_CARD_MESSAGES`) UI strings and bundled monochrome SVG icons.
- **Scoped stylesheet (`simple-intelligent-ui/styles.css`)**:
  - Self-contained `.hc`-scoped styles with `--siu-*` light and dark CSS custom properties (`.dark` / `[data-theme="dark"]`), mobile-first touch targets, bottom sheets for long selects, and sticky first columns on wide tables.
- **LLM prompt kit (`simple-intelligent-ui/prompt`)**:
  - Concise system-prompt cheatsheets (`CARD_CHEATSHEET_EN`, `CARD_CHEATSHEET_ZH`, `getCardCheatsheet`) and full authoring guides (`CARD_GUIDE_EN`, `CARD_GUIDE_ZH`, `getCardGuide`).
- **Interactive playground (`demo/`)**:
  - Vite + React demo with live Markdown + `<card>` editor, streaming simulator, six multi-domain presets, light/dark toggle, 390 px mobile preview, docked callback inspector, and static build support (`npm run demo:build`).
