# Changelog

All notable changes to `simple-intelligent-ui` are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.6.3] - 2026-12-25

### Fixed

- `<br>` in a table cell breaks the line, and bold, code and links in a cell are drawn instead of showing their marks.

## [0.6.2] - 2026-12-24

### Added

- `markdownBadges` on `CardView`, `InlineCardMessage` and `CardThemeProvider`: set it when your `renderMarkdown` draws `<badge>` tags itself. Card text with badges or calculated values then goes through your renderer, so its lists and headings are laid out instead of showing their `- ` and `#` marks.

### Fixed

- A `gantt` diagram is laid out for the width of a card. Its labels used to shrink until they could not be read on a phone, and dates that would run into each other on the axis are now left out.
- A copyable `<item>` shows its title in full and cuts the value instead.

## [0.6.1] - 2026-12-22

### Fixed

- A `<callout>` that holds more than text and one button, such as `<details>` or a list of items, no longer breaks the card: the extra content is shown right after the callout.
- A field or `<calc>` can share its name with a formula function: `<calc name="avg" value="{avg(a, b)}" />` used to discard the whole card.
- The issue for a rejected `<calc>` now says which rules it has to follow, so a host that asks the model to rewrite the card gets a usable hint.

## [0.6.0] - 2026-12-22

### Added

- `simple-intelligent-ui/render`: `expandCard` splits a card into basic blocks for hosts without React or a DOM. Every element carries a fallback, so new elements still show on platforms that do not know them. `resolveCard` returns the card with its formulas evaluated, and the formula functions are exported for native renderers.
- `simple-intelligent-ui/image`: `cardImage` draws a card as a PNG without a browser (optional peer dependency `takumi-js`).

### Fixed

- An `<item>` with templates in both `sub` and `value` showed the value in place of its description.

## [0.5.0] - 2026-12-21

### Added

- `<item>` supports `copy` and `secret` / `mask` / `masked` key-value rows and titleless copy rows.
- `<columns>` accepts shorthand with two or three direct form fields, falling back to a single column on narrow and mobile screens.
- Multi-series grouped bar charts in `<trend style="bar">` add gridlines, rounded grouped columns, hover highlight and dimming, a centered legend, bar growth animation, and `<bars><series>` compatibility.
- Synchronized English and Chinese prompt cheatsheets, guides, and bundled `skills/simple-intelligent-ui`; added four gallery demos.

### Fixed

- Mobile `.hc-options .hob-chip` controls retain slim 30px pills with transparent, non-overlapping `::after` touch targets of at least 44 × 44px.

### Changed

- Luma-inspired `<badge>` elements have a subtle inner hairline, and `<tabs>` have refined segmented slots (32px desktop / 44px mobile), preserving frameless tonal grouping and the full-width bottom CTA design language.

## [0.4.4] - 2026-12-20

### Changed

- Answered buttons and choice chips now use a 14% text-on-card tonal fill without selection check icons, while unselected controls use a subtle 1px outline at full opacity. Dark-mode editable chips use a 22% tonal fill instead of an inverted white surface. Pressed/checked accessibility states, radio rows, dropdowns, result icons, and checkbox indicators are preserved.

## [0.4.3] - 2026-12-16

### Added

- Three linear card icons in `CARD_ICONS` and `CARD_ICON_PATHS`: `spark`, `search`, and `tag`.
- Icon alias mappings (`apps` → `layers`, `github`/`plugin` → `code`, `rule` → `tasks`, `sparkle`/`sparkles` → `spark`, `magnifier` → `search`, `label` → `tag`) and deterministic normalization that trims outer `_`/`-`, strips icon-pack prefixes (`fa-`, `mdi-`, `lucide-`, etc.), and matches compound leading segments (e.g. `fa-info-circle` → `info`).

### Changed

- Unknown `icon` names on `<item>` and `<stat>` are now preserved instead of dropped, still record an `unknown_icon` issue, pass card validation on `<stat>` consistently with `<item>`, consult host `renderIcon` first, and fall back to a neutral secondary-text dot occupying the same icon slot so grouped rows stay aligned.
- Both Chinese and English cheatsheets now list the 8 common icon names on the `<item>` line and replace the `icon="icon"` placeholder with `icon="doc"`; both full guides and skill files include `spark`, `search`, and `tag`.

## [0.4.2] - 2026-12-16

### Added

- `preloadMermaid(loader?)` exported from `simple-intelligent-ui`, `simple-intelligent-ui/react`, and `simple-intelligent-ui/mermaid` to fetch the Mermaid runtime source and warm up the sandboxed rendering iframe ahead of the first diagram. Repeated calls deduplicate work, and load or boot failures are swallowed so they never produce unhandled rejections and a later render retries cleanly.

### Changed

- Replaced the static text-only Mermaid loading placeholder (`.siu-mmd-placeholder`) with a restrained diagram wireframe skeleton, soft light/dark shimmer sweep, and monochrome progress spinner beside the status label while the engine is not yet ready. All placeholder motion stops under `prefers-reduced-motion: reduce`; streaming behavior once the first SVG frame is ready is unchanged.

## [0.4.1] - 2026-12-16

### Changed

- **Behavior change**: Built-in card overlay buttons (`Source` and `View diagram`) on rendered Mermaid diagrams are now hidden by default (`controls: false`), since clicking or pressing Enter/Space on the diagram opens the viewer directly. To restore the card-level buttons, pass `mermaid={{ controls: true }}` to `InlineCardMessage`, `CardView`, or `CardThemeProvider`, or `controls={true}` to `MermaidDiagram` / `MermaidMarkdown`. Host-provided `sourceControl` actions and render-failure source fallbacks are unaffected.
- Redesigned `MermaidViewer`:
  - Single-row header showing the diagram title when present (left blank when untitled, while keeping `"Diagram"` / `"图示"` as the dialog's `aria-label`), segmented **Diagram / Code** switcher, and close button at uniform height (`36px` desktop, `44px` mobile) without vertical separators.
  - Floating bottom zoom pill (`−` / `%` / `+`) with equal-width buttons where clicking the percentage toggles between Fit and `100%`.
  - Scrollable monospace **Code** tab showing the diagram source with a top-right **Copy** / **Copied** button.
  - Edge-to-edge `100dvh` full-screen layout with safe-area insets on viewports narrower than `640px`, and a centered `<=960px` × `80vh` dialog on desktop.

## [0.4.0] - 2026-12-16

### Added

- Card lifecycle helpers exported from `simple-intelligent-ui` (zero runtime dependencies):
  - `cardPhase(segment, record?, opts?)` returning `"streaming" | "editable" | "submitted" | "frozen" | "degraded"`, adopted internally by `InlineCardMessage` and `CardView`.
  - `applyCardValues(record, card, req, opts?)` and `applyCardAction(record, card, req, opts?)` for version-checked silent draft updates and full action validation/submission (`status: "done"`, `result`, `version + 1`, stale `__custom` cleanup).
  - `cardAnswerText(card, record, { locale })` for bilingual (`"en"` / `"zh"`) model-facing submission text aligned with `replyHistoryText` field labels.
  - `freezeCard(record, reason, opts?)` to freeze an open card (`status: "done"`, `feedback.unavailable = reason`).
  - `repairReply(reply, ask, opts?)` to detect degraded cards (skipping abnormal stop reasons), rewrite them back-to-front via a host-supplied `ask(prompt, index)`, validate with `repairedCardSource`, and keep original cards on failure.
- Digest-aligned `records` support (`Record<digest, CardState>`) on `InlineCardMessage` and `replyPlainText`, preserving array-index alignment for backward compatibility.
- The 10-stage "Card lifecycle" guide in `README.md`.

### Changed

- Mermaid diagrams are on by default. A bare ` ```mermaid ` fence in a reply now renders as a diagram, including inside `<card>` bodies, and the Mermaid runtime is lazy-loaded only when a reply contains one. Hosts that already customise code-fence rendering for `mermaid` will see those fences rendered as diagrams; to keep the old behaviour, pass `mermaid={false}` to `InlineCardMessage` or `CardView`.
- Only unindented ` ```mermaid ` fences are diagrams. A fence indented inside a list item stays an ordinary code block, so the list is no longer split.
- `mermaid.css` is removed. Its styles were already in `styles.css`, which is the only stylesheet to import.

### Fixed

- Diagram stylesheets can no longer target host elements next to the diagram with sibling or adjacent selectors such as `#root ~ div`.
- The `cursor` property is no longer allowed in diagram styles. Its `image-set()` form could load a remote resource.
- Diagrams cannot set `transform` or `overflow` on their root `<svg>`, so they cannot move or clip the surrounding card.

## [0.3.1] - 2026-12-15

### Added

- Card segments report `degraded` when a fallback is visible to the reader (a half-written tag cut the card short, fields or buttons fell back to read-only, or component markup shows as text) and `range`, the card's offsets in the reply. Both are runtime-only and stay out of serialized segments.
- `cardRepairPrompt(segment, index)` asks the model to rewrite one card, and `repairedCardSource(reply)` returns the rewritten card only when it is exactly one complete, clean card. Swap it into `range` to fix the reply in place.
- `holdCards` on `InlineCardMessage` keeps chosen cards in their streaming look, read-only, while the host repairs them out of sight.

### Fixed

- A tag that lost its `/>` now ends at its line when the next line starts another tag. Previously the next tag was read as its attributes, and its content silently disappeared.
- A card that stops inside a half-written tag (an attribute quote or `>` never arrives) and has no `</card>` now ends where the tag breaks, with the new issue code `card_cut`. The broken paragraph is dropped, and the prose and cards after it render normally instead of being swallowed into the first card as raw markup. A `</card>` inside the broken tag's quotes is still ignored.

## [0.3.0] - 2026-12-15

### Added

- Four React motion presets (`signature`, `smooth`, `minimal`, `none`) with independent controls for card growth, element reveal, particles, charts and interactions. Configure them by theme, message, card or part.
- A standalone motion playground with live previews and copyable JSX settings.

### Changed

- All five effects are enabled by default. Streaming cards grow smoothly as content arrives, monochrome dots assemble into new elements and trend lines draw progressively. Static cards appear immediately. Reduced motion takes precedence during playback.
- The demo now cycles through examples with a compact playback bar, an expandable queue and an editable source view.

### Fixed

- Changing particle settings leaves existing text in place. Computed trend guides remain visible while the rest of a reply streams, without evaluating formulas or sampling curves early.

## [0.2.2] - 2026-12-15

### Added

- `onOpenImage` on `<CardView />` and `<InlineCardMessage />`: hosts that already have an image viewer receive `{ images, index, trigger }` when a card image, collage tile or carousel cover is clicked, and the built-in lightbox stays closed. Without it nothing changes.

## [0.2.1] - 2026-12-14

### Added

- **Progressive streaming preview across v0.2 containers**:
  - Stream completed direct children progressively inside `<carousel>`, `<tabs>`, `<steps>`, `<checklist>`, `<stats>`, `<bars mode="range">`, `<collage>`, `<flashcards>`, and `<card paged>` / `<form paged>` with stable streaming card keys and zero formula evaluation, curve sampling, or action activation before stream completion.
  - Added a subtle ambient card sheen during streaming along with quiet, `prefers-reduced-motion`-aware micro-animations across tabs, steps, pagination, flashcards, checklists, toggles, ratings, sliders, chips, and chart tooltips.
- **Redesigned interactive demo homepage**:
  - Grouped scene sidebar with a responsive mobile scene picker, natural full-height chat cards that grow with the page, and adaptive LLM-paced streaming playback.

### Changed

- Unified button visual hierarchy and card footer actions (full-width single primary CTA, 50/50 dual footer CTAs, symmetric `<card paged>` / `<steps>` `NavigationFooter`, and compact inline `<item>` buttons).
- Replaced `<carousel>` step buttons with floating circular arrows and hidden native scrollbars, refined dark-mode `<details>` accordions with cleaner transparent hairline borders, and placed multi-select helper hints inline.

### Fixed

- Separated `<label htmlFor>` from compound number and password field wrappers so hovering `+` no longer triggers `−` hover and clicking the label focuses the input instead of decrementing it.
- Aligned desktop select dropdown menus to the left edge and full width of their trigger button while preserving viewport bounds and host theme inheritance.
- Preserved continuous focus outlines on number, date, and text wrappers during stepper hover, hid native `<input type="number">` spin buttons, tightened pill/chip/button text vertical centering, and balanced `<share>` ring optical alignment.
- Rejected chained comparisons in formulas (`chained_comparison`, synced in bilingual guides and `skills/simple-intelligent-ui`), clamped same-sign `trendDomain` padding at zero so all-positive or all-negative static curves never cross zero, and improved unfilled slider track contrast with a new `--siu-track` fallback token overridden by `--siu-slider-track` (Thanks @CodFrm, #1, #2).
- Reopened and recorded PR #1 (`bc380bd..61e279f`) and PR #2 (`983c963..7255679`) directly in `main`'s merge history.

## [0.2.0] - 2026-12-14

### Added

- **Semantic card components & display/interaction enhancements**:
  - `<tabs>` / `<tab>` for read-only multi-panel switching.
  - `<checklist>` with live completion progress meter and restore-initial-checks reset button.
  - `<slider>` with exact decimal-step indexing and `<rating>` whole-star (1–5) selector with hover, keyboard navigation, and clear action.
  - `<carousel>` comparison slides and `<collage>` / consecutive image auto-grouping with Portal lightbox preview and loading skeleton.
  - `<stats layout="grid">`, `<stat icon badge />`, `<callout tone="success" badge>` with trailing `<button>`, and `<item>` dual-line semantic `value-sub` / `value-tone` and static `rating`.
  - `<bars mode="range">` min–max range bars, grouped consecutive `<details>` accordion, shared `ChartTooltip` across `<share>` / `<trend>` / `<bars>`, inline & pill `<badge>`, `<card paged>` / `<form paged>` single-question pagination, and `<flashcards>` self-study flip cards.
- **Hardened local reactive calculations & guided steps (Thanks @CodFrm, #1)**:
  - `{formula}` inline template expressions, `<calc name value />` intermediate values with topological/cycle checks, `<when test="...">` conditional display blocks, `<steps>` (`<step>`) guided walkthroughs, `<trend x="..." from to><series value="..." /></trend>` calculated curves, and inline `<badge>` tokens inside text.
  - Host policies & reader protections on `<CardView />`, `<InlineCardMessage />`, `cardPlainText`, and `cardRecordPlainText`: `formulas`, `disabledReason`, `initialValues`, `hiddenExtraFieldKeys`, and `imagePolicy="click"` per-URL loading consent.
  - S1–S4 hardening: deep-frozen compiled plans and evaluation snapshots, strict length/depth/element/byte/sampling budgets, automatic formula disabling when password inputs are present, hidden key isolation, static Markdown tokenization before `{...}` interpolation to prevent secondary Markdown injection, and display-only element allowlisting in `<when>` / `<steps>`.
- **Theme & override architecture (`simple-intelligent-ui/react`, CSS)**:
  - Optional `@layer siu` stylesheet (`simple-intelligent-ui/styles.layer.css`) alongside the original-specificity `simple-intelligent-ui/styles.css`, plus unstyled mode when both CSS imports are omitted.
  - Comprehensive `--siu-*` CSS custom property tokens, 27 semantic slots (`CardSlot`: `classNames`, `styles`, and `data-siu-part`), `CardThemeProvider` layered merging, and automatic portal theme/direction/variable inheritance (`menu`, `sheet`, `lightbox`, `tooltip`).
- **Host-neutral prompts, built-in authoring skill & demo**:
  - Updated bilingual cheatsheets (`CARD_CHEATSHEET_EN` / `CARD_CHEATSHEET_ZH`, ~3 KB) and full guides (`CARD_GUIDE_EN` / `CARD_GUIDE_ZH`) covering all v0.2 components and calculation syntax without host-specific coupling.
  - Bundled agent skill at `skills/simple-intelligent-ui/` (`SKILL.md` + `references/zh.md`, generated from `src/prompt/guide.ts` via `npm run skill`).
  - Expanded interactive `demo/` playground showcasing semantic layouts, live local formulas, theme slot overrides, and `imagePolicy="click"` media consent.

### Changed

- Consolidated card-authoring guidance into a single repository-bundled skill (`skills/simple-intelligent-ui/`) kept in sync with `getCardGuide()`.
- Held pagination chrome until streaming closes on `<card paged>` while displaying a skeleton indicator.

### Fixed

- Eliminated floating-point step drift in decimal `<slider>` controls and aligned slider/walkthrough behavior with semantic cards.
- Stabilized responsive card layouts and gallery controls, restored dark-mode menu contrast, and fitted `<steps>` navigation on narrow viewports.
- Enforced consistent `formulas`, `hiddenExtraFieldKeys`, and `https://`-only link/image policies across interactive cards, done snapshots, and plain-text exports.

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
