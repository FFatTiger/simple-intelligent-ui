# simple-intelligent-ui

Lightweight inline semantic cards for AI chat streams.

[Live demo](https://ffattiger.github.io/simple-intelligent-ui/) · [npm](https://www.npmjs.com/package/simple-intelligent-ui)

## What it is (and is not)

**simple-intelligent-ui** lets an LLM embed structured, interactive `<card>...</card>` blocks directly inside a normal Markdown chat reply—rendering **bubble → card → bubble** in the exact order written, without tool calls or full-page code generation.

- **Lightweight prompt budget (~2 KB cheatsheet)**: small and mid-sized models can write valid cards in a single turn.
- **Forgiving streaming parser**: cards stream progressively; unknown attributes are ignored, unclosed tags auto-close, and broken syntax degrades to plain text instead of breaking the UI or forcing retries.
- **Two-stage chat interaction**: editing fields saves values silently (`onValuesChange`) without waking the model; pressing an action button (`onAction`) submits a snapshot of all field values and freezes the card. Cards with fields and no buttons act as live checklists; a single `<choice>` with no buttons renders directly as quick-reply buttons.
- **Mobile-first styling**: 44 px touch targets, 16 px inputs (no iOS zoom), bottom sheets for long selects, sticky first columns on wide tables, and light/dark CSS variables scoped under `.hc`.

**What it is not:** a sandbox for generating arbitrary web apps, 3D scenes, or maps inside chat. Use plain chat bubbles for short answers, **simple-intelligent-ui** for scannable metrics, live formula calculators, multi-step guides, and structured forms inside the conversation, and dedicated pages/iframes/MCP Apps for full applications.

## Installation

```bash
npm i simple-intelligent-ui
```

If you use the React renderer (`simple-intelligent-ui/react`), install React 18 or 19 as peer dependencies:

```bash
npm i react react-dom
```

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

For longer reference docs (e.g., on-demand tool/skill instructions), use `getCardGuide("en")` or `getCardGuide("zh")`.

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

## Subpath Exports

| Import path | Contents | Dependencies |
|---|---|---|
| `simple-intelligent-ui` | Types, `parseReply`, streaming helpers, `validateCard`, `formatCardIssues`, chart preprocessors, plain-text exporters | None (zero runtime / DOM / Node deps) |
| `simple-intelligent-ui/react` | `CardView`, `InlineCardMessage`, bundled icons, default messages (`DEFAULT_CARD_MESSAGES`, `ZH_CARD_MESSAGES`) | `react`, `react-dom` (peer) |
| `simple-intelligent-ui/styles.css` | Scoped card styles (`.hc`) with `--siu-*` light & dark CSS variables | None |
| `simple-intelligent-ui/prompt` | `CARD_CHEATSHEET_EN`, `CARD_CHEATSHEET_ZH`, `CARD_GUIDE_EN`, `CARD_GUIDE_ZH`, `getCardCheatsheet`, `getCardGuide` | None |

## Running the Demo Locally

This repository ships an interactive Vite playground under `demo/` with live Markdown + `<card>` editing, simulated token streaming, multi-domain presets, light/dark toggle, 390 px mobile preview, and an `onAction` / `onValuesChange` callback inspector:

```bash
npm install
npm run demo
```

To build a static site (e.g., for GitHub Pages) into `demo/dist/`:

```bash
npm run demo:build
```

## Component Catalog & Examples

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
| `<steps title><step title>...</step></steps>` | Interactive multi-step walkthrough with clickable tabs and prev/next controls |
| `<calc name value />` | Hidden intermediate formula evaluated in dependency order (never rendered or submitted) |
| `<when test="{…}">...</when>` | Conditional block rendered only when the formula evaluates truthy |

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
| `<slider name label min max step default unit required />` | Range slider paired with an editable numeric input, value bubble, and 44 px touch target |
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

#### Live Formulas, `<slider>`, `<calc>`, `<when>`, `<steps>`, and Computed `<trend>`

Embed `{formula}` expressions in display component attributes, Markdown prose, and table cells to compute values live from fields on the same card (zero `eval`/`new Function`, dependency-ordered `<calc>`, safe fallback `—` on missing values or errors):

```xml
<card title="Storage Cost Estimator" subtitle="Adjust parameters to recompute live">
<calc name="monthly" value="{gb * 0.023 + req * 0.004}" />
<calc name="yearly" value="{monthly * 12}" />
<slider name="gb" label="Monthly Storage" min="100" max="5000" step="100" default="1000" unit="GB" />
<slider name="req" label="Monthly Requests" min="10" max="1000" step="10" default="200" unit="10k" />
<stat label="Estimated Monthly" value="{monthly}" unit="USD" note="Annual: {yearly} USD" tone="{monthly > 80 ? 'bad' : 'good'}" />
<when test="{gb >= 2000}">
<callout tone="info" title="Archive recommendation">At {gb} GB, moving cold objects to archive storage reduces cost.</callout>
</when>
<trend title="Cost Curve vs Storage" unit="USD" x="gb" from="100" to="5000" points="40">
  <series label="Standard" value="{monthly}" />
</trend>
</card>
```

```xml
<card title="Release Runbook">
<steps title="Deployment Steps">
<step title="Build">Run the production build and verify checksums.</step>
<step title="Canary">Route 5% traffic and monitor errors for 15 minutes.</step>
<step title="Full Rollout">Shift 100% traffic and close the release ticket.</step>
</steps>
</card>
```

## Host Integration Props

Both `<CardView />` and `<InlineCardMessage />` support host customization without CSS hacks:

- `imagePolicy?: "auto" | "click"` (default `"auto"`): `"click"` gates external `https://` images and thumbnails behind an alt + host card with a load button (no network request before click). `data:image` URLs are allowed only for `png`, `jpeg`, `gif`, `webp`, and `svg+xml` via `<img>`.
- `initialValues` / `values`: restore and sync local field drafts while recomputing formulas immediately.
- `disabledReason?: string`: disables action buttons and displays the reason while keeping fields and live formulas usable (e.g. archived or read-only sessions).
- `renderIcon`, `renderMarkdown`, `messages` (`DEFAULT_CARD_MESSAGES` / `ZH_CARD_MESSAGES`), `t`, `onOpenUrl`.

## Theming (`--siu-*` CSS Custom Properties)

Override any `--siu-*` variable on `:root`, `.dark` / `[data-theme="dark"]`, or `.hc`:

| Category | Variables |
|---|---|
| Colors | `--siu-bg`, `--siu-panel`, `--siu-card`, `--siu-field`, `--siu-track`, `--siu-sel`, `--siu-line`, `--siu-text`, `--siu-text2`, `--siu-text3`, `--siu-user`, `--siu-utext`, `--siu-accent`, `--siu-ok`, `--siu-live`, `--siu-warn`, `--siu-danger`, `--siu-shadow` |
| Typography | `--siu-fs-xs`, `--siu-fs-sm`, `--siu-fs-md`, `--siu-fs-base`, `--siu-fs-lg` |
| Spacing | `--siu-sp-1`, `--siu-sp-2`, `--siu-sp-3`, `--siu-sp-4`, `--siu-sp-5`, `--siu-sp-6`, `--siu-sp-7`, `--siu-sp-8`, `--siu-sp-9` |
| Radii | `--siu-r-sm`, `--siu-r-md`, `--siu-r-lg`, `--siu-r-xl`, `--siu-r-card`, `--siu-r-pill` |
| Tints | `--siu-tint-1`, `--siu-tint-2`, `--siu-tint-3` |
| Z-index | `--siu-z-menu`, `--siu-z-sheet` |
| Motion | `--siu-t-fast`, `--siu-t-mid`, `--siu-t-slow`, `--siu-ease-in`, `--siu-ease-out` |

## Origin & Relationship to Hob

`simple-intelligent-ui` was extracted from [Hob](https://github.com/FFatTiger/hob), a resident personal AI assistant where inline `<card>` blocks were designed and battle-tested for everyday chat conversations across desktop and mobile. Packaging it separately makes the parser, prompt kit, CSS theme tokens, and React renderer reusable in any AI chat application without depending on Hob.

## License

[MIT](./LICENSE) © FFatTiger
