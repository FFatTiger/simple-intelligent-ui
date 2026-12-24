# simple-intelligent-ui

Lightweight inline semantic cards for AI chat streams.

[Live demo](https://ffattiger.github.io/simple-intelligent-ui/) · [Lifecycle](https://ffattiger.github.io/simple-intelligent-ui/#lifecycle) · [Motion](https://ffattiger.github.io/simple-intelligent-ui/motion.html) · [npm](https://www.npmjs.com/package/simple-intelligent-ui)

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/hero-streaming-dark.webp">
  <img src="docs/media/hero-streaming-light.webp" alt="A temperature converter and a weekly report appear in chat. A storage cost chart draws itself, then updates as the slider moves.">
</picture>

## What it is (and is not)

**simple-intelligent-ui** lets an LLM embed structured, interactive `<card>...</card>` blocks directly inside a normal Markdown chat reply—rendering **bubble → card → bubble** in the exact order written, without tool calls or full-page code generation.

- **Lightweight prompt budget (~3 KB cheatsheet)**: small and mid-sized models can write valid cards in a single turn.
- **Forgiving streaming parser**: cards stream progressively; unknown attributes are ignored, unclosed tags auto-close, and broken syntax degrades to plain text instead of breaking the UI or forcing retries.
- **Two-stage chat interaction**: editing fields can notify the host silently (`onValuesChange`) without waking the model; pressing an action button (`onAction`) submits a snapshot of all field values and lets the host freeze the card. Cards with fields and no buttons act as live checklists; a single `<choice>` with no buttons renders directly as quick-reply buttons.
- **Bounded local calculations** let fields drive text, conditions and sampled curves. Use steps for guided reading.
- **Mobile-first styling**: 44 px touch targets, 16 px inputs (no iOS zoom), bottom sheets for long selects, sticky first columns on wide tables, and light/dark CSS variables scoped under `.hc`.

**What it is not:** a sandbox for generating arbitrary web apps, 3D scenes, maps, or arbitrary scripts inside chat. Use plain chat bubbles for short answers, **simple-intelligent-ui** for scannable metrics/lists/forms inside the conversation, and dedicated pages/iframes/MCP Apps for full applications.

## Installation

```bash
npm i simple-intelligent-ui
```

If you use the React renderer (`simple-intelligent-ui/react`), install React 18 or 19 as peer dependencies:

```bash
npm i react react-dom
```

Run `npm ls simple-intelligent-ui` to see the installed version in the output.

The core parser/validator (`simple-intelligent-ui`) and prompt helpers (`simple-intelligent-ui/prompt`) have zero runtime, DOM, or Node dependencies and work in any server or browser runtime.

## 5-Minute Quickstart

### 1. Teach the model

Append the cheatsheet from `simple-intelligent-ui/prompt` to your system prompt:

```ts
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";

const systemPrompt = [
  "You are a helpful assistant.",
  getCardCheatsheet("en"), // or "zh"
].join("\n\n");
```

For longer reference docs (e.g., on-demand tool/skill instructions), use `getCardGuide("en")` or `getCardGuide("zh")`. Hosts that disable Mermaid rendering should likewise pass `{ mermaid: false }` to `getCardCheatsheet("en", { mermaid: false })` / `getCardGuide("en", { mermaid: false })` (and `getMermaidGuide`).

### 2. Parse & render in React

Import the scoped stylesheet once and render any model reply with `<InlineCardMessage />` (or parse manually with `parseReply` + `<CardView />`). Dark mode activates automatically whenever an ancestor has `.dark` or `data-theme="dark"`.

```tsx
import { useState } from "react";
import { InlineCardMessage } from "simple-intelligent-ui/react";
import type { CardActionRequest, CardState } from "simple-intelligent-ui";
import "simple-intelligent-ui/styles.css";

const sampleReply = `Here are the two candidate windows for maintenance.

<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<stat label="Affected Jobs" value="3" tone="neutral" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC" required />
<toggle name="notify" label="Post status update beforehand" checked />
<button primary submit action="schedule">Confirm window</button>
<button action="defer">Postpone</button>
</card>

Let me know if you want a dry run first.`;

export function AssistantMessage({ text, streaming }: { text: string; streaming?: boolean }) {
  const [records, setRecords] = useState<Array<CardState | undefined>>([]);

  async function handleAction(
    req: CardActionRequest,
    { cardIndex, card }: { cardIndex: number; card: CardState["card"] },
  ) {
    // 1. Freeze the card with the submitted snapshot
    setRecords((prev) => {
      const next = [...prev];
      next[cardIndex] = {
        card,
        status: "done",
        result: {
          action: req.action,
          actionId: req.action_id,
          buttonText: req.button_text,
          values: req.form_value,
        },
      };
      return next;
    });

    // 2. Send the user's answer back to your model/backend
    await fetch("/api/chat/card-action", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
    });
  }

  return (
    <InlineCardMessage
      text={text}
      streaming={streaming}
      records={records}
      onAction={handleAction}
      onValuesChange={(values, { cardIndex }) => {
        // Optional: persist draft edits silently without calling the model
        console.log("draft updated", cardIndex, values);
      }}
    />
  );
}
```

You should see a card between two text blocks. Change a field and press the action button to inspect its submitted value.

## Subpath Exports

| Import path | Contents | Dependencies |
|---|---|---|
| `simple-intelligent-ui` | Types, `parseReply`, streaming helpers, lifecycle helpers (`cardPhase`, `applyCardValues`, `applyCardAction`, `cardAnswerText`, `freezeCard`, `repairReply`), `preloadMermaid`, `validateCard`, `formatCardIssues`, chart preprocessors, plain-text exporters | None (zero runtime / DOM / Node deps) |
| `simple-intelligent-ui/react` | `CardView`, `InlineCardMessage`, `preloadMermaid`, bundled icons, default messages (`DEFAULT_CARD_MESSAGES`, `ZH_CARD_MESSAGES`) | `react`, `react-dom` (peer) |
| `simple-intelligent-ui/mermaid` | `MermaidDiagram`, `MermaidMarkdown`, `preloadMermaid`, `defaultLoadMermaid` (lazy-loaded by default from `/react`) | `react`, `react-dom` (peer) |
| `simple-intelligent-ui/styles.css` | Scoped card styles (`.hc`) with `--siu-*` light & dark CSS variables | None |
| `simple-intelligent-ui/styles.layer.css` | Same styles inside `@layer siu` | None |
| `simple-intelligent-ui/prompt` | `CARD_CHEATSHEET_*`, `CARD_GUIDE_*`, `MERMAID_GUIDE_*`, `getCardCheatsheet`, `getCardGuide`, `getMermaidGuide` | None |
| `simple-intelligent-ui/render` | `expandCard`, `cardFields`, `resolveCard`, formula evaluation (`compileCard`, `evaluateCard`, `defaults`, `validFieldValue`): what a renderer without React needs | None |
| `simple-intelligent-ui/image` | `cardImage`, `fontsource`: a card as a PNG, without a browser | `react`, `react-dom`, `takumi-js` (peer), Node.js |

### Mermaid diagrams in chat

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/mermaid-dark.webp">
  <img src="docs/media/mermaid-light.webp" alt="A Mermaid flowchart grows progressively inside a streaming chat reply, then opens in the interactive viewer to switch between Code and Diagram tabs before closing.">
</picture>

Mermaid diagrams are enabled by default in `<InlineCardMessage />` and `<CardView />`—existing integrations get support by upgrading `simple-intelligent-ui` with no extra setup or CSS import. The bundled Mermaid 12.4.1 runtime is code-split and lazy-loaded inside a sandboxed iframe only when a reply actually contains a fenced `mermaid` block; ordinary chat messages never download or parse it.

- **Bare ` ```mermaid ` blocks** in reply text render directly as standalone `.hc` cards (bubble → card → bubble) without shifting `records` or `onAction` indices for `<card>` blocks. Only unindented fences are diagrams; a fence indented inside a list item stays an ordinary code block.
- **Inside `<card title="…">`** wraps the diagram with a card header, notes, metrics, or action buttons.
- **Preloading on idle (`preloadMermaid`)**: to avoid waiting for the Mermaid runtime download and sandbox boot on the very first streamed diagram, call `preloadMermaid()` (exported from `simple-intelligent-ui`, `simple-intelligent-ui/react`, and `simple-intelligent-ui/mermaid`) once the page is idle. Repeated calls deduplicate work, and failures never reject globally so a later render retries normally.
- **Opt out or override**: pass `mermaid={false}` to `InlineCardMessage` or `CardView`, or `value={{ mermaid: false }}` to `CardThemeProvider` to disable built-in rendering. Pass `mermaid={{ loadMermaid }}` instead to supply your own self-hosted Mermaid bundle.
- **Card overlay buttons (`controls`)**: clicking a rendered diagram (or pressing Enter/Space) opens the full viewer, which includes both the interactive diagram and a copyable **Code** tab. Because the diagram itself opens the viewer, the built-in Source and View buttons on the card are hidden by default (`controls: false`). Pass `mermaid={{ controls: true }}` to `InlineCardMessage`, `CardView`, or `CardThemeProvider` (or `controls={true}` to `MermaidDiagram` / `MermaidMarkdown`) to show those card-level buttons. Host-supplied `sourceControl` buttons and render-failure source fallbacks always render regardless of `controls`.
- **Delivering the Mermaid prompt reference**: the cheatsheet and guide tell the model to consult `references/mermaid.md` (or `references/mermaid-zh.md`) before drawing its first diagram or using a less common diagram family. Give the model `getMermaidGuide(locale)` either by shipping the `references/mermaid*.md` files inside your agent's skill directory (matching the path in the cheatsheet) or by exposing a small tool that returns `getMermaidGuide(locale)`. If your host only injects `getCardCheatsheet()` into the system prompt and does not provide the reference file or tool, pass `{ mermaid: false }` to `getCardCheatsheet(locale, { mermaid: false })` and `getCardGuide(locale, { mermaid: false })`.

```tsx
import { CardThemeProvider, InlineCardMessage, preloadMermaid } from "simple-intelligent-ui/react";
import "simple-intelligent-ui/styles.css";

// Optional: warm up the Mermaid runtime and sandbox iframe while the page is idle
if (typeof window !== "undefined") {
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => {
      void preloadMermaid();
    });
  } else {
    window.setTimeout(() => {
      void preloadMermaid();
    }, 200);
  }
}

// Works out of the box for both bare ```mermaid blocks and <card> blocks:
<InlineCardMessage text={reply} streaming={streaming} />;

// Optionally show the built-in card-level Source / View buttons:
<InlineCardMessage text={reply} mermaid={{ controls: true }} />;

// Disable globally (or per message / per card) when needed:
<CardThemeProvider value={{ mermaid: false }}>
  <InlineCardMessage text={reply} streaming={streaming} />
</CardThemeProvider>;
```

When supplying a custom `loadMermaid`, keep its URL and contents strictly under application control—never from model output. Model output belongs only in `text` or `source`.

## Built-in authoring skill

Copy `node_modules/simple-intelligent-ui/skills/simple-intelligent-ui/` as a directory into your agent’s skills folder. Load `SKILL.md` for the English authoring guide or `references/zh.md` for Chinese; `references/mermaid.md` and `references/mermaid-zh.md` are loaded on demand before an agent draws its first diagram or uses a less common type (`getMermaidGuide()`).

Hosts can supply `getMermaidGuide()` in two ways: keep `references/mermaid.md` / `references/mermaid-zh.md` in the skill directory (matching the path mentioned in the cheatsheet and guide), or expose an on-demand tool whose body returns `getMermaidGuide(locale)`. If a host only appends `getCardCheatsheet()` to its system prompt without exposing that reference file or tool, pass `{ mermaid: false }` so the prompt does not point the model to a missing file. Maintainers can run `npm run skill` with Node 22.19+ after editing `src/prompt/guide.ts` or `src/prompt/mermaid.ts`.

### Local calculations and host policies

```xml
<card title="Estimate">
  <slider name="qty" label="Quantity" default="20" />
  <calc name="cost" value="{qty*2}" />
  <stat label="Total" value="{cost}" />
  <when test="{cost >= 100}">Check the volume discount.</when>
  <trend x="qty" from="0" to="100"><series value="{cost}" /></trend>
</card>
```

A closed card can calculate from its own named fields. Root-level `<when>` and `<steps>` hold display content. Formula output renders as text. The library runs no model-provided scripts, network queries or external hooks. Set `formulas={false}` for historical replies that use braces literally. Password inputs turn off formulas for the whole card. Apply the same `formulas` and `hiddenExtraFieldKeys` options to plaintext exports. Hiding keys affects display and copy only. Authorize and validate actions in your host.

`initialValues` seeds declared, non-sensitive fields once. Record values take precedence, and a completed record uses its result. Pass an array aligned with card indices to `InlineCardMessage`. `disabledReason` disables replies while keeping edits and browsing available. With `imagePolicy="click"`, readers authorize each HTTPS image URL before loading it. Pass `onOpenImage` to show card images in your own viewer: clicking an image calls it with the image's gallery (HTTPS images only), the clicked index and the trigger element, instead of opening the built-in lightbox. The host controls requests made by its own renderers and by `renderText` outside cards. Dynamic text and gated Markdown use the built-in renderer.

### Cards outside the browser

Chat platforms, native apps and terminals can show the same cards. The model keeps writing cards as usual; the host adapts them.

`expandCard(card, { record, values, locale })` evaluates the formulas and splits a card into a few basic blocks: `text`, `markdown`, `list`, `table`, `image`, `quote`, `details`, `divider`, `field` and `actions`. A richer element, such as a trend or a checklist, is a `component` that carries its own `fallback` made of basic blocks. Draw the components your platform has, and walk into `fallback` for all others, so a card element added later still shows up:

```ts
import { cardFields, expandCard } from 'simple-intelligent-ui/render'

const { state, title, nodes, secret } = expandCard(record.card, { record, locale: 'en' })

function draw(node) {
  if (node.type !== 'component') return drawBasic(node)
  return native[node.tag]?.(node.element) ?? node.fallback.map(draw)
}

// Every field the user can fill in, wherever it sits in the card.
const missing = cardFields(nodes).filter(field => !canCollect(field))
```

- `actions` carry the `id` to send back as `action_id` in `applyCardAction`. A quick choice also carries `choice`; its `__custom__` option needs text from the user first.
- `state` is `open`, `submitted` or `expired`. Fields become answers and buttons disappear once a card is no longer open.
- `secret` tells you the card holds a password field or a masked value. Masked values never appear in the blocks; keep such cards out of chats stored by someone else.
- `visual: true` marks elements people read by shape (charts, progress, timelines). Where the platform has no equivalent, send a picture:

```ts
import { cardImage, fontsource } from 'simple-intelligent-ui/image'

const fonts = [
  ...fontsource('node_modules/@fontsource-variable/noto-sans-sc/index.css'),
  ...fontsource('node_modules/@fontsource-variable/noto-emoji/index.css'),
]
const png = await cardImage({ body: { elements: [node.element] } }, { fonts, theme: 'dark' })
```

`cardImage` draws with [Takumi](https://takumi.kane.tw) (`npm install takumi-js`), so it needs no browser and makes no network requests: pass `images` for pictures from the web. Fields and buttons are left out, because nobody can press them; tabs, steps, slides and folds are laid out in full, and wide tables widen the picture. Mermaid diagrams need a browser and appear as source.

### Repairing broken cards out of sight

The parser always renders what it can. Most slips, such as a missing `</card>` at the end or an unknown attribute, render as intended. When a fallback is visible to the reader, the card segment is marked `degraded`: a half-written tag cut the card short, fields or buttons fell back to read-only, or component markup ended up as text. Streaming cards are never marked.

A host that can call the model again can use `repairReply(reply, ask, opts?)` to fix degraded cards in place before anyone notices. It skips abnormal stops (`isAbnormalStopReason(stopReason)`), rewrites degraded cards from back to front so earlier `range` offsets remain valid, validates each rewrite with `repairedCardSource`, and keeps the original card whenever a rewrite fails or throws:

```ts
import { parseReply, repairReply } from 'simple-intelligent-ui'

const degraded = parseReply(reply).segments
  .filter(s => s.type === 'card')
  .flatMap((card, index) => (card.degraded ? [index] : []))

// Pass `holdCards={degraded}` to InlineCardMessage while repairReply runs.
const { reply: fixed, repaired } = await repairReply(
  reply,
  (prompt, index) => askModel(prompt, { cardIndex: index }), // hidden turn; model, timeout, and billing stay in the host
  { stopReason },
)
if (repaired.length) reply = fixed
```

While the rewrite runs, pass `holdCards={degraded}` to `InlineCardMessage`. Each held card keeps its streaming look and stays read-only, so nothing on screen announces the repair; dropping the list renders the repaired result in place. `range` and `degraded` are runtime-only and do not appear in serialized segments. If a rewrite fails, `repairReply` keeps the original card: it still renders as well as the parser can.

## Card lifecycle

Inline cards live inside normal reply text rather than tool calls, so there is no external tool-call ID tying the model turn, the rendered widget, and the user's answer together. `simple-intelligent-ui` standardizes all ten stages of a card's lifecycle across the core package (`simple-intelligent-ui`), the prompt kit (`simple-intelligent-ui/prompt`), and the React renderer (`simple-intelligent-ui/react`):

| Stage | Package exports | Host responsibilities |
| --- | --- | --- |
| 1. **Teach the model** | `getCardCheatsheet`, `getCardGuide`, `getMermaidGuide`, `skills/simple-intelligent-ui/` | Inject the cheatsheet into the system prompt (and expose the guide/Mermaid reference via skill files or an on-demand tool, or pass `{ mermaid: false }` if not exposed). |
| 2. **Stream & parse** | `parseReply(text, { streaming })`, `mayHaveInlineCards`, `pendingCardStart` | Stream reply text as usual; keep `streaming={true}` until the turn finishes so partial cards render progressively and interactive controls stay locked. |
| 3. **Determine phase** | `cardPhase(segment, record?, opts?)` → `"streaming" \| "editable" \| "submitted" \| "frozen" \| "degraded"` | Derive UI state from one source of truth across `streaming`, `holdCards`, `degraded`, `record.status`, and `feedback.unavailable` (`InlineCardMessage` and `CardView` call it internally). |
| 4. **Drafts & submit** | `prepareCardActions`, `applyCardValues(record, card, req)`, `applyCardAction(record, card, req, opts?)` | Create a `CardState` record (`status: "open"`, `version: 0`) when a turn finishes for cards where `cardSegmentCanActivate(seg, stopReason) && cardNeedsRecord(seg.card)`. Persist silent draft edits with `applyCardValues` and submissions with `applyCardAction`; enforce auth, storage, and byte limits in the host. |
| 5. **Answer text for the model** | `cardAnswerText(card, record, { locale })` | Format a completed card submission into the next-turn user message for the model. Uses the same field labels as `replyHistoryText` so history replay and live receipts match. |
| 6. **Freeze** | `freezeCard(record, reason)` | Freeze an open card (`status: "done"`, `feedback.unavailable = reason`) when the user replies with text instead of clicking the card, the card expires, or the host can no longer accept answers. React displays the reason and locks the card. |
| 7. **Persist & reopen** | `inlineCardDigest`, `inlineCardRecordMatches`, `recoverInlineCards`, `InlineCardMessage` (`records`) | Save the `card` snapshot captured when the record was created. On reopen, `done` records render read-only from `result` and `open` records restore drafts from `values`. Align `records` by card source digest (`Record<digest, CardState>`) rather than index alone so inserting or shifting cards never misaligns state (index arrays remain supported for compatibility). |
| 8. **Repair broken cards** | `repairReply(reply, ask, opts?)`, `cardRepairPrompt`, `repairedCardSource`, `isAbnormalStopReason`, `holdCards` | Hold `degraded` cards in streaming look after a normal turn end, call `repairReply` with a host-supplied `ask(prompt, index)`, and replace the stored reply text if any card was repaired. |
| 9. **Plain-text fallback** | `cardPlainText`, `cardRecordPlainText`, `replyPlainText`, `replyHistoryText` | Export readable text for copy, search, notifications, channels that cannot render cards, and compact conversation history for the model. |
| 10. **Schema versioning** | `Card.schema` (`"2.0"`) | `Card.schema` only increments when card syntax or schema introduces a breaking change; additive components keep `"2.0"`. Because persisted records store their creation-time `card` snapshot, historical records keep rendering cleanly across upgrades. |

### End-to-end lifecycle example

Server-side transition handlers (zero DOM/React dependencies):

```ts
import {
  applyCardAction,
  applyCardValues,
  cardAnswerText,
  cardNeedsRecord,
  cardSegmentCanActivate,
  freezeCard,
  parseReply,
  prepareCardActions,
  type CardActionRequest,
  type CardState,
  type CardValuesRequest,
} from "simple-intelligent-ui";

// 1. When a model turn completes, create open records keyed by segment.digest
export function initCardRecords(itemId: string, reply: string, stopReason?: string): Record<string, CardState> {
  const byDigest: Record<string, CardState> = {};
  let cardIndex = 0;
  for (const seg of parseReply(reply).segments) {
    if (seg.type !== "card") continue;
    const idx = cardIndex++;
    if (!cardSegmentCanActivate(seg, stopReason) || !cardNeedsRecord(seg.card)) continue;
    const { card, actions } = prepareCardActions(seg.card);
    byDigest[seg.digest] = {
      card, // Creation-time snapshot stored in the record
      actions,
      source: { itemId, cardIndex: idx, digest: seg.digest },
      status: "open",
      version: 0,
    };
  }
  return byDigest;
}

// 2. Silent draft save (does not wake the model)
export function saveDraft(current: CardState, req: CardValuesRequest) {
  return applyCardValues(current, current.card, req); // { record } | { conflict }
}

// 3. Submit action, persist the done record, and build the model-facing answer text
export function submitAction(current: CardState, req: CardActionRequest) {
  const outcome = applyCardAction(current, current.card, req);
  if ("conflict" in outcome) return { status: 409 as const, conflictRecord: outcome.conflict };
  if ("error" in outcome) return { status: 400 as const, error: outcome.error };
  const answerForModel = cardAnswerText(current.card, outcome.record, { locale: "en" });
  return { status: 200 as const, record: outcome.record, answerForModel };
}

// 4. Freeze any still-open cards if the user types a plain reply instead
export function supersedeOpenCard(current: CardState): CardState {
  return freezeCard(current, "User replied directly in chat");
}
```

React client using digest-aligned `records`:

```tsx
import { InlineCardMessage } from "simple-intelligent-ui/react";
import type { CardActionRequest, CardState } from "simple-intelligent-ui";

export function ChatTurn({
  text,
  streaming,
  recordsByDigest,
  onSaveDraft,
  onSubmitAction,
}: {
  text: string;
  streaming: boolean;
  recordsByDigest: Record<string, CardState>;
  onSaveDraft: (digest: string, values: Record<string, unknown>, version?: number) => Promise<void>;
  onSubmitAction: (digest: string, req: CardActionRequest) => Promise<{ ok: boolean; message?: string; conflictRecord?: CardState }>;
}) {
  return (
    <InlineCardMessage
      text={text}
      streaming={streaming}
      records={recordsByDigest}
      onValuesChange={async (delta, { card }) => {
        const found = Object.entries(recordsByDigest).find(([, r]) => r.card === card);
        if (!found) return;
        const [digest, entry] = found;
        await onSaveDraft(digest, delta, entry.version);
      }}
      onAction={async (req, { card }) => {
        const found = Object.entries(recordsByDigest).find(([, r]) => r.card === card);
        if (!found) return;
        const [digest, entry] = found;
        const res = await onSubmitAction(digest, { ...req, version: entry.version });
        if (!res.ok) return { ok: false, message: res.message ?? "Action failed", conflictRecord: res.conflictRecord };
      }}
    />
  );
}
```

## Styling and overrides

Choose one CSS entry for your app.

- Import `simple-intelligent-ui/styles.css` for existing apps with ordinary global CSS. This keeps the original cascade priority.
- Import `simple-intelligent-ui/styles.layer.css` for `@layer siu`. Unlayered CSS and CSS Modules override ordinary defaults. Put global resets in a lower layer. Inline styles and `!important` keep their normal cascade rules.
- Omit both imports to supply all styling. The DOM, ARIA attributes, event handling and calculated geometry remain. Supply `.sr-only` clipping, visible keyboard focus, minimum touch areas, scroll containers, responsive card layouts and fixed positioning for menus, masks, previews and tooltips. No default CSS is injected.

For Tailwind, declare layer order in the first stylesheet and include static utility classes in content scanning. Check the compiled order with older or unlayered builds.

```css
@layer theme, base, siu, components, utilities;
@import "tailwindcss";
@import "simple-intelligent-ui/styles.layer.css";
[data-siu-part="button"][data-variant="primary"] { font-weight: 600; }
```

Set `--siu-*` properties on an ancestor or on a card. Public suffixes include the following groups.

| Group | Suffixes |
| --- | --- |
| Surfaces | `bg`, `panel`, `card`, `surface`, `field`, `track`, `sel`, `line`, `border`, `divider`, `inner-line`, `inner-radius`, `inner-bg`, `input-bg` |
| Type and dimensions | `text`, `text2`, `text3`, `user`, `utext`, `font-family`, `card-width`, `fs-xs/sm/md/base/lg/reading`, `sp-1` through `sp-9`, `r-sm/md/lg/xl/card/pill` |
| Colors | `accent`, `ok`, `live`, `warn`, `danger`, `tint-1` through `tint-3`, `chart-0` through `chart-7` |
| Controls | `control`, `slider-track`, `slider-fill`, `slider-thumb`, `focus` |
| Overlays | `shadow` (color), `card-shadow` and `overlay-shadow` (full shadows), `z-menu`, `z-sheet`, `z-lightbox`, `z-tooltip` |
| Motion | `t-fast/mid/slow`, `ease-in/out` |

Set `--siu-track` for the unfilled track color. `--siu-slider-track` takes precedence on sliders.

```tsx
import { CardThemeProvider, CardView } from 'simple-intelligent-ui/react'
import css from './example.module.css'

<CardThemeProvider value={{
  classNames: { tab: css.tab, primaryButton: 'rounded-xl' },
  styles: { root: { '--siu-control': '#256355' }, tooltip: { borderRadius: 12 } }
}}>
  <CardView card={card} style={{ '--siu-chart-0': '#256355' }} />
  <CardView card={card} style={{ '--siu-chart-0': '#96491d' }} />
</CardThemeProvider>
```

`classNames` appends classes. `styles` merges keys per slot from outer provider to inner provider to instance, with `primaryButton` following `button` within each layer. Root `style` wins last. Class order alone does not determine CSS precedence. Providers can also set `messages`, `renderIcon`, `renderMarkdown` and `markdownBadges`. Use `cardClassName`, `cardClassNames`, `cardStyles` and `cardStyle` on `InlineCardMessage`. Its own `className` or `style` creates a `message` wrapper.

`CardSlot` covers `root`, `header`, `title`, `subtitle`, `badge`, `body`, `footer`, `actions`, `button`, `primaryButton`, `input`, `slider`, `rating`, `tabs`, `tab`, `stepper`, `callout`, `stat`, `item`, `chart`, `carousel`, `collage`, `flashcards`, `menu`, `sheet`, `lightbox` and `tooltip`. Target `data-siu-part` by slot name. Primary buttons use `button` with `data-variant="primary"`. The last four slots mount on the document body and inherit the originating card’s theme, palette, font and direction. Use their own slots for extra overrides because ancestor selectors stop at the portal boundary.

### Card motion

All five motion effects are enabled by default. Existing React projects that import the package stylesheet and pass `streaming` to `InlineCardMessage` need no new props. If you copied the CSS into your project, refresh that copy when upgrading. Static cards appear immediately. The renderer respects the system’s reduced-motion setting.

Open the [motion playground](https://ffattiger.github.io/simple-intelligent-ui/motion.html) or visit `/motion.html` on the local demo server. **Replay** previews entrance effects. **Copy config** copies a JSX `motion` prop for `CardView` or `InlineCardMessage` with your preset and overrides.

| Preset | Card behavior |
| --- | --- |
| `none` | Show available content immediately and disable all effects. |
| `minimal` | A short fade and subtle interaction feedback. |
| `smooth` | Adds height transitions, element motion and progressive trend lines. |
| `signature` | The default. Adds spring growth and monochrome dots assembling into new content. |

```tsx
import { CardThemeProvider, InlineCardMessage, type CardMotion } from 'simple-intelligent-ui/react'

const motion: CardMotion = {
  preset: 'smooth',
  speed: 1.2,
  particles: { enabled: true, density: 0.75 },
  charts: { duration: 900, direction: 'right-to-left' },
  parts: { item: { particles: false } },
}

function Reply({ text, streaming }: { text: string, streaming: boolean }) {
  return (
    <CardThemeProvider value={{ motion }}>
      <InlineCardMessage
        text={text}
        streaming={streaming}
        motion={{ reveal: { distance: 4 } }}
        motionByCard={{ 1: { preset: 'minimal' } }}
      />
    </CardThemeProvider>
  )
}
```

The example tunes incoming elements across the message and gives the second card a fresh `minimal` configuration. Layers merge by field from outer to inner provider, then the component’s `motion`, then `motionByCard` by zero-based card index. A new `preset` resets inherited motion settings at that layer. Use `parts.stat`, `parts.item` and `parts.chart` to override `particles` or `reveal` with a boolean. `parts.button.interactions` controls button feedback. These overrides take precedence over the corresponding family switch. `none`, `intensity: 0` and the system’s reduced-motion preference disable all effects.

Each family accepts a boolean or an options object. Set `enabled: true` to turn on an effect that the preset leaves off. Times are in milliseconds before speed scaling. Durations accept 0–3000 and delays accept 0–1500. A zero duration disables that effect.

| Option | Controls |
| --- | --- |
| Global | `speed` (0.25–4), `intensity` (0–2), `easing` (CSS ease keywords, `linear` or `cubic-bezier(…)`) |
| `growth` | `duration`, spring `stiffness` (20–500) and `damping` (4–80) |
| `reveal` | `duration`, `delay`, `distance` (−48 to 48 px), initial `opacity` (0–1) |
| `particles` | `duration`, `color` (`auto` or a Canvas color), `size` (0.25–3), `density` (0.25–2), additional `speed` (0.25–4), `mode` (`assemble` or `scatter`) |
| `charts` | `duration`, `delay`, `direction` (`left-to-right` or `right-to-left`) |
| `interactions` | `duration`, `pressScale` (0.8–1.2) |

`resolveCardMotion(options)` expands a preset into `ResolvedCardMotion` without reading browser preferences. The renderer handles reduced motion at runtime. Existing `--siu-t-*` and `--siu-ease-*` tokens remain available for CSS transitions. Motion belongs to the React host. It never changes the stream, enables early actions or evaluates a formula. The demo’s two authored calculation sequences stay in the demo.

## Running the Demo Locally

This repository ships an interactive Vite demo site under `demo/` with live Markdown + `<card>` + Mermaid editing, simulated token streaming, multi-domain presets, light/dark toggle, bilingual (`en` / `zh`) switching, and an `onAction` / `onValuesChange` callback inspector:

```bash
npm install
npm run demo
```

To build the static site (e.g., for GitHub Pages) into `demo/dist/`:

```bash
npm run demo:build
```

Demo site pages and sections (available both locally and on GitHub Pages):

- **Main playground & component index** (`/` · [live](https://ffattiger.github.io/simple-intelligent-ui/)): streaming chat carousel (including bare ` ```mermaid ` fences and Mermaid inside `<card>`), plus the component catalog with the **Diagrams** category covering all supported Mermaid diagram families.
- **Mermaid diagrams gallery** (`/#diagrams` · [live](https://ffattiger.github.io/simple-intelligent-ui/#diagrams)): jump straight to the component index's **Diagrams** category covering all supported Mermaid diagram families across bare fences and `<card>` wrappers.
- **Interactive card lifecycle walkthrough** (`/#lifecycle` · [live](https://ffattiger.github.io/simple-intelligent-ui/#lifecycle)): step a live card through streaming, editable, silent drafts (`applyCardValues`), submission (`applyCardAction`), bilingual next-turn text (`cardAnswerText`), freezing (`freezeCard`), and in-place degraded card repair (`repairReply` with `holdCards`), alongside a live `cardPhase` and `CardState` JSON inspector.
- **Answered controls** (`/?lifecycle=submitted#lifecycle-preview`): the lifecycle card shows one selected action out of two buttons and one selected time-slot chip. Add `&theme=light` or `&theme=dark` before the fragment to compare tonal answer markers, including at mobile widths.
- **Motion playground** (`/motion.html` · [live](https://ffattiger.github.io/simple-intelligent-ui/motion.html)): interactive motion presets and timing controls with copyable JSX settings.

## Component Catalog & Examples

Interactive tabs, guided steps, self-study flashcards, and comparison carousels in motion:

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/interactions-dark.webp">
  <img src="docs/media/interactions-light.webp" alt="Interactive card components in motion: tabs, guided steps, 3D flashcards, and comparison carousel">
</picture>

The component gallery includes charts, forms, and media cards. Here are eight examples.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/media/components-dark.webp">
  <img src="docs/media/components-light.webp" alt="Metric grid, range bars, share charts, order form, photo collage, checklist, star rating, and paged form">
</picture>

### Display Components

| Tag | Purpose |
|---|---|
| `<card title subtitle badge tone>` | Root card container; supports standard Markdown (paragraphs, lists, GFM tables, `---`, `https://` images) inside |
| `<stat label value unit note tone trend />` | Key metric tile; consecutive `<stat>` tags lay out horizontally, optional sparkline via `trend="1,2,3"` |
| `<badge tone>Label</badge>` | Semantic status pill (`success`, `info`, `warning`, `danger`, `neutral`), usable standalone, inline in text, or in table cells |
| `<item icon thumb title sub badge tone value>` | Divided list row with leading icon or thumbnail and at most one trailing slot (`badge`, `value`, or child `<button>`) |
| `<progress label steps current \| value total />` | Fixed step workflow or numeric count bar |
| `<share title unit total-label style="ring\|bar">` | Part-to-whole donut or segmented bar with `<part label value sub />` (auto-calculates percentages, groups > 8 items) |
| `<trend title unit style="line\|bar" labels values>` | Time-series line or bar chart (supports 1–3 `<series label values />` children) |
| `<bars title unit sort="asc\|desc">` | Horizontal comparison bars with `<part label value sub />` (supports negative values) |
| `<timeline title>` | Chronological `<event time title sub tone />` list |
| `<callout tone title>...</callout>` | Highlighted notice or warning box (`info`, `warning`, `danger`) |
| `<columns weights><col>...</col></columns>` | Compact multi-column layout (stacks automatically on narrow screens) |
| `<details open><summary>...</summary>...</details>` | Collapsible disclosure panel |

#### `<card>` + Markdown (table, divider, image, inline `<badge>`)

```xml
<card title="Regional Warehouse Audit" subtitle="Q4 spot check" badge="Reviewed" tone="info">
Summary of stock accuracy across active fulfillment hubs.

| Hub | Accuracy | Status |
| --- | ---: | --- |
| Portland | 99.4% | <badge tone="success">Nominal</badge> |
| Austin | 96.1% | <badge tone="warning">Recount</badge> |

---

![Floor layout](https://example.com/warehouse-plan.png)
</card>
```

#### `<stat>`

```xml
<card title="Roastery Weekly Snapshot" badge="On target" tone="success">
<stat label="Roasted Output" value="318" unit="kg" note="+9.4% vs last week" tone="good" trend="245,262,278,291,318" />
<stat label="Waste Rate" value="1.8%" note="Target ≤ 2.5%" tone="good" />
<stat label="Open Wholesale" value="6" unit="orders" note="2 shipping today" />
</card>
```

#### `<badge>`

```xml
<card title="Release Checks">
<badge tone="success">Unit tests</badge>
<badge tone="info">Preview live</badge>
<badge tone="warning">Docs pending</badge>
<badge tone="danger">1 blocker</badge>
<badge tone="neutral">Optional</badge>
</card>
```

#### `<item>`

```xml
<card title="Studio Equipment Queue">
<item icon="check" title="Kiln #2 Bisque Cycle" sub="Completed at 07:40" badge="Ready" tone="success" />
<item icon="clock" title="Glaze Mixer Servicing" sub="Bearing replacement" value="45 min" />
<item icon="doc" title="Safety Inspection Sheet" sub="Updated Oct 14">
  <button ghost url="https://example.com/inspection.pdf">Open PDF</button>
</item>
</card>
```

#### `<progress>`

```xml
<card title="Grant Application">
<progress label="Review Stage" steps="Draft|Peer Review|Budget Check|Approved" current="2" />
<progress label="Supporting Documents" value="7" total="10" />
</card>
```

#### `<share>`

```xml
<card title="Bean Origin Mix">
<share title="October Volume" unit="kg" total-label="Total" style="ring">
  <part label="Ethiopia Yirgacheffe" value="132" sub="Washed lot" />
  <part label="Colombia Huila" value="94" />
  <part label="Guatemala Antigua" value="58" />
  <part label="Decaf Swiss Water" value="34" />
</share>
</card>
```

#### `<trend>`

```xml
<card title="Greenhouse Sensor Telemetry">
<trend title="Bay Temperature" unit="°C" style="line" labels="08:00|10:00|12:00|14:00|16:00|18:00" values="21.4|22.8|24.1|28.6|25.0|22.1" />
<trend title="Daily Output Comparison" unit="kWh" style="bar" labels="Mon|Tue|Wed|Thu">
  <series label="Roof Array" values="42|48|39|51" />
  <series label="Carport Array" values="18|21|17|22" />
</trend>
</card>
```

#### `<bars>`

```xml
<card title="Humidity Delta vs Target">
<bars title="Zone Variance" unit="%" sort="desc">
  <part label="Fern House" value="4" sub="Slightly humid" />
  <part label="Orchid Nursery" value="1" />
  <part label="East Bay" value="-6" sub="Drying after vent spike" />
</bars>
</card>
```

#### `<timeline>`

```xml
<card title="Incident Log">
<timeline title="East Bay Recovery">
  <event time="14:10" title="Roof vent actuator stalled" sub="Temperature rose +4.5 °C over 20 minutes" tone="danger" />
  <event time="14:28" title="Opened shade cloth & backup fan" sub="Triggered by remote override" tone="info" />
  <event time="15:05" title="Back inside 21–25 °C band" sub="Auto schedule resumed normally" tone="success" />
</timeline>
</card>
```

#### `<callout>`

```xml
<card title="Before Upgrading">
<callout tone="warning" title="Schema migration takes ~3 minutes">
Background workers will pause automatically while indexes rebuild.
</callout>
</card>
```

#### `<columns>`

```xml
<card title="Shipping Options">
<columns weights="1|1">
  <col>
    **Standard Ground**
    4–6 business days · $9
  </col>
  <col>
    **Express Air**
    1–2 business days · $24
  </col>
</columns>
</card>
```

#### `<details>`

```xml
<card title="Build Summary" badge="Passed" tone="success">
All 70 checks passed across Node 22.

<details>
  <summary>View environment details</summary>
  - Runtime: Node 22.12
  - Target: ES2022 ESM
</details>
</card>
```

### Interactive Components

| Tag | Purpose |
|---|---|
| `<input name label type="text\|multiline\|number" min max default placeholder required />` | Single-line, multiline, or numeric stepper input |
| `<choice name label options="A\|B\|C" default multiple allow-custom display="chips\|dropdown" required />` | Single- or multi-select (chips, radio rows, desktop menu, or mobile bottom sheet); renders as quick-reply buttons when alone with no buttons |
| `<date name label default required />` | Date picker (`YYYY-MM-DD`) |
| `<time name label default required />` | Time picker (`HH:MM`) |
| `<datetime name label default required />` | Date-time picker (`YYYY-MM-DDTHH:MM`) |
| `<toggle name label checked />` | Boolean switch |
| `<button primary\|danger\|ghost submit url action>Label</button>` | Action button (submits & freezes card) or external `http(s)://` link button (`url`) |

#### `<input>`

```xml
<card title="Package Quantity & Notes">
<input name="boxes" label="Carton count" type="number" min="1" max="50" default="4" required />
<input name="recipient" label="Recipient name" placeholder="e.g. Maya Lin" required />
<input name="notes" label="Delivery instructions" type="multiline" placeholder="Gate code or loading dock hours" />
<button primary submit action="save">Save details</button>
</card>
```

#### `<choice>`

```xml
<card title="Workshop Registration">
<choice name="session" label="Session time" options="Sat 10:00|Sat 14:30|Sun 11:00" default="Sat 10:00" required />
<choice name="glazes" label="Glaze colors to try" options="Celadon|Matte White|Iron Speckle|Cobalt" default="Celadon|Iron Speckle" multiple allow-custom />
<button primary submit action="book">Confirm seat</button>
</card>
```

Quick-reply form (a single `<choice>` with no other fields or buttons renders directly as clickable option buttons):

```xml
<card title="Which report format would you like?">
<choice name="format" options="Executive summary|Full CSV export|Slide outline" />
</card>
```

#### `<date>`, `<time>`, and `<datetime>`

```xml
<card title="Schedule Pickup">
<date name="pickup_date" label="Pickup date" default="2026-12-26" required />
<time name="pickup_time" label="Preferred time" default="10:30" />
<datetime name="reminder_at" label="Send reminder at" default="2026-12-25T18:00" />
<button primary submit action="confirm_pickup">Schedule</button>
</card>
```

#### `<toggle>`

```xml
<card title="Before You Arrive" subtitle="Live checklist — edits save silently without submitting">
<toggle name="apron" label="Borrow a studio apron" checked />
<toggle name="shoes" label="Wear closed-toe shoes" />
</card>
```

#### `<button>`

```xml
<card title="Confirm Archive">
<button primary submit action="archive">Archive project</button>
<button danger action="delete">Delete permanently</button>
<button ghost url="https://example.com/archive-policy">Retention policy</button>
</card>
```

## Origin & Relationship to Hob

`simple-intelligent-ui` was extracted from [Hob](https://github.com/FFatTiger/hob), a resident personal AI assistant where inline `<card>` blocks were designed and battle-tested for everyday chat conversations across desktop and mobile. Packaging it separately makes the parser, prompt kit, CSS theme tokens, and React renderer reusable in any AI chat application without depending on Hob.

## Friends

[LINUX DO](https://linux.do/)

## License

[MIT](./LICENSE) © FFatTiger
