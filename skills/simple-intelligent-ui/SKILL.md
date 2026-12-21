---
name: simple-intelligent-ui
description: Write inline cards for chat replies with scannable metrics, charts, relational diagrams, local calculations, guided steps and interactive forms.
---

# Writing Inline Cards

Write cards directly inside your reply using `<card>…</card>`. Text before and after the card renders as normal chat bubbles in the exact order written (bubble → card → bubble). A card is part of your reply: use the surrounding bubble for the takeaway, context, and next step without repeating what the card already shows.

```markdown
<card title="Title" subtitle="Subtitle (optional)" badge="Status (optional)" tone="info">
...
</card>
```

- `title` sets the card title. If omitted, a leading `# Title` line becomes the title and a following plain line becomes the subtitle.
- `badge` shows a short status label next to the title; `tone` is one of `success`, `info`, `warning`, `danger`, `neutral`.
- Standard Markdown works inside cards: paragraphs, lists, bold, links, inline code, fenced code blocks, GFM tables, standalone `---` dividers, and standalone `![alt](https://...)` images.
- Parsing is forgiving: unknown attributes are ignored, an unclosed `</card>` is auto-closed before the next card, at a half-written tag, or at the end of the reply, and unparseable parts fall back to text. Cards exceeding limits (200 elements or 100 KB) degrade to read-only.

## Display Components

Declare only what the content means; typography, colors, spacing, and mobile layout are handled uniformly by the renderer.

### Key Metrics `<stat>`

Show 2–4 core numbers to scan at a glance. Consecutive `<stat>` tags automatically lay out horizontally (and wrap on narrow screens).

```xml
<stat label="Monthly Spend" value="$14,860" note="-6.2% vs last month" tone="good" />
<stat label="Pending" value="$2,250" note="3 exceptions" tone="bad" />
<stat label="Weekly Orders" value="1,240" unit="orders" note="+8% vs last week" tone="good" trend="1120,1180,1200,1240" />
```

| Attribute | Required | Description |
|---|---|---|
| `label` | Yes | Muted metric label |
| `value` | Yes | Primary value (may include unit) |
| `note` | No | Small helper line below (or body text `<stat ...>Note</stat>`) |
| `unit` | No | Separate unit displayed beside `value` |
| `tone` | No | `good`, `bad`, or `neutral` (default); affects value color only |
| `trend` | No | Comma-separated recent values (e.g. `trend="12,15,11,18"`) for a small sparkline (needs ≥ 3 numbers; use `<trend>` for full charts) |

### Status Badge `<badge>`

A short word with semantic color indicating state, not decoration. Usable standalone, in `<card badge="…">`, on `<item>`, inline in lists/paragraphs, or inside table cells.

```xml
<badge tone="success">Done</badge>
<badge tone="info">In Progress</badge>
<badge tone="warning">Pending</badge>
<badge tone="danger">Failed</badge>
<badge>Skipped</badge>
```

`tone`: `success`, `info`, `warning`, `danger`, `neutral` (default). Also supports self-closing `<badge text="Done" tone="success" />`.

### Item Row `<item>`

A list of peer objects: orders, files, candidates, checklist items. Consecutive `<item>` tags group into a divided list.

```xml
<item icon="doc" title="PO-1104 Office Supplies" sub="2 boxes short on delivery" badge="-$1,180" tone="danger" />
<item icon="file" title="Q3-Quote.pdf" sub="Acme Packaging · tax included" value="$4.80/unit" />
<item icon="alert" title="Cold-chain invoice mismatch" sub="Extra $420 overnight fee">
  <button action="dispute">Start review</button>
</item>
```

| Attribute | Required | Description |
|---|---|---|
| `title` | Yes | Primary title (or tag body) |
| `sub` | No | Secondary line below the title |
| `icon` | No | Leading linear icon name (see list below) |
| `thumb` | No | Leading thumbnail (`https://` URL; mutually exclusive with `icon`) |
| `badge` + `tone` | No | Trailing status badge |
| `value` | No | Trailing short value or metric |
| `copy` | No | Boolean (bare or `true`) adds a one-click copy button; or pass custom text (up to 4096 chars; defaults to `value`, then `title`). Purely local and stays usable when done/frozen (disabled only while streaming) |
| `secret` | No | Masks `value` as `••••••••` with a local reveal/hide toggle (aliases: `mask`, `masked`). Also masked in plaintext fallback and stays usable when frozen |
| Child `<button>` | No | Trailing action button |

Items with `copy` or `secret` plus `value` render as frameless tonal key-value rows; `title` may be omitted for single-value copy rows such as share links:

```xml
<item title="API_ENDPOINT" value="https://api.example.com" copy />
<item title="DB_CONN" value="postgres://app:demo@db.internal/main" secret copy />
<item value="https://app.example.com/invite/x8f2k" copy />
```

**Use only one trailing slot per item: `badge`, `value`, `rating`, or a child `<button>`.**

Available `icon` names: common 8 — `check`, `alert`, `clock`, `user`, `doc`, `file`, `star`, `info`; full set also includes `folder`, `table`, `code`, `globe`, `mail`, `cal`, `bell`, `lock`, `key`, `server`, `chart`, `tasks`, `image`, `dl`, `retry`, `book`, `term`, `bulb`, `layers`, `archive`, `storage`, `backup`, `spark`, `search`, `tag`. Unknown names render as a neutral dot.

### Progress `<progress>`

Show step-by-step progress or a concrete completion count. Do not draw unsupported percentages.

```xml
<progress label="Release" steps="Build|Smoke Test|Canary|Full Rollout" current="2" />
<progress label="Order Audit" value="23" total="28" />
```

| Attribute | Description |
|---|---|
| `label` | Progress title |
| `steps` + `current` | Step mode: `|`-separated steps; `current` is 1-based index or step name |
| `value` + `total` | Count mode: completed count and total |

### Share `<share>`

Show how parts make up a whole (budget breakdown, time allocation, space split). Supports `ring` (default) and segmented `bar` styles. Write raw numbers and let the card calculate percentages; items beyond 8 are automatically grouped into "Other".

```xml
<share title="Greenhouse Area" unit="m²" total-label="Total">
  <part label="Rainforest" value="620" />
  <part label="Succulents" value="280" />
  <part label="Orchids" value="180" />
  <part label="Ferns" value="120" />
</share>

<share style="bar" unit="hrs">
  <part label="Pattern & Cutting" value="6" sub="Intro to veg-tanned leather" />
  <part label="Saddle Stitching" value="10" sub="Spacing and tension" />
  <part label="Edge Finishing" value="4" sub="Multi-coat burnishing" />
</share>
```

`<share>` attributes: `style` (`ring` | `bar`), `title`, `unit`, `total-label`.
`<part>` attributes: `label` (required), `value` (non-negative number or percentage), `sub` (optional note).

### Trend `<trend>`

Show how a metric changes over time as a `line` (default) or `bar` chart. Labels and scales are computed automatically.

```xml
<trend title="Evening Visits" unit="visits" labels="Mon|Tue|Wed|Thu|Fri" values="86|74|92|101|168" />

<trend style="bar" unit="cups" labels="Week 1|Week 2|Week 3">
  <series label="Day shift" values="620|655|611" />
  <series label="Night shift" values="380|420|455" />
</trend>
```

`<trend>` attributes: `labels` (`|`-separated, required), `values` (`|`-separated for single series), `style` (`line` | `bar`), `unit`, `title`. Use 1–3 `<series label="…" values="…" />` children to compare multiple series. With `style="bar"`, grouped rounded bars render with horizontal reference gridlines, width caps, hover group highlighting, a centered legend, growth animation, and a shared zero axis for positive/negative values.

### Bars `<bars>`

Compare independent numbers side by side (which do not sum to a whole). Supports negative values and optional sorting (`sort="desc"` or `sort="asc"`).

```xml
<bars title="Workshop Signups" unit="people" sort="desc">
  <part label="Woodworking Basics" value="42" sub="Sat morning · 8 spots left" />
  <part label="Wheel Pottery" value="36" sub="Wed evening · 4 spots left" />
  <part label="Street Photography" value="28" sub="Sun afternoon · 2 spots left" />
</bars>
```

If `<series>` children are placed inside `<bars>`, it automatically maps to a `<trend style="bar">` grouped bar chart (prefer `<trend style="bar">` directly).

### Timeline `<timeline>`

Chronological list of events with 1–2 lines each. Use `<progress>` for fixed workflow steps; use `<timeline>` for what happened when.

```xml
<timeline title="Incident Timeline">
  <event time="20:12" title="Canary 5xx spike" sub="~3% of requests failed" tone="danger" />
  <event time="20:26" title="Rolled back canary" sub="Shifted 5% traffic back" tone="active" />
  <event time="20:57" title="Verified recovery" sub="Error rate back to baseline" tone="success" />
</timeline>
```

`<event>` attributes: `time` (required), `title` (required, or body text), `sub`, `tone` (`success` | `active` | `warning` | `danger` | `neutral`).

### Callout `<callout>`

Highlight an important warning, tip, or risk.

```xml
<callout tone="warning" title="Irreversible">
Deleting the archive permanently removes records older than 30 days.
</callout>
```

`tone`: `info` (default), `success`, `warning`, `danger`. `title` optional; body supports Markdown.

### Tables, Dividers, Images

Use standard Markdown directly: GFM tables (numeric columns auto-right-align; cells support text, `<badge>`, or mixed text + badge), standalone `---`, and standalone `![alt](https://...)` (`https://` only). Wide tables scroll horizontally with a sticky first column on mobile.

### Columns `<columns>` & Disclosure `<details>`

```xml
<columns weights="2 1">
<col>
Left column (weight 2)
</col>
<col>
Right column (weight 1)
</col>
</columns>

<details>
<summary>Show 3 discrepancy details</summary>
Secondary details or tables go here.
</details>
```

Add `open` on `<details open>` to expand by default. Inside forms, `<columns>` can also place 2–3 short fields side by side (either wrapped in `<col>` or directly without `<col>`); narrow containers and mobile screens stack back to one column, and values, validation, submission, and formulas work identically to root-level fields.

```xml
<columns>
<input name="city" label="City" placeholder="e.g. San Francisco" required />
<choice name="region" label="Region" options="West|East|Central" default="West" />
</columns>
```

## Interactive Components

Place fields directly inside `<card>` (wrapping in `<form name="…">` is optional). Give every field a unique, meaningful `name`.

Interactive cards fall into three modes based on whether they contain action buttons (ignoring `url` link buttons):

- **Question**. Edits update fields. A reply button submits the current fields. The host decides whether to save changes or freeze a submitted card.
- **Live**. Fields without reply buttons let readers adjust values locally.
- **Quick choice**. A single choice with no other fields or reply buttons submits the selected option immediately.

### Input `<input>`

```xml
<input name="city" label="Departure city" placeholder="e.g. Tokyo" required />
<input name="budget" label="Budget ($)" type="number" min="100" max="50000" default="3000" />
<input name="note" label="Notes" type="multiline" placeholder="Optional" />
```

`type`: `text` (default), `multiline`, `number`. Do not author `type="password"` in model cards; handle secrets through dedicated host flows.

### Choice `<choice>`

```xml
<choice name="plan" label="Pick a plan" options="Plan A|Plan B|Plan C" default="Plan A" required />
<choice name="channels" label="Channels" options="Email|SMS|In-app" default="Email|In-app" multiple />
<choice name="other" label="Other" options="None|Yes" allow-custom placeholder="Write your own" />
```

- Separate options with `|`; `default` sets initial selection(s).
- `multiple`: multi-select; `allow-custom`: adds a "Write your own" option.
- `display="chips"` or `display="dropdown"`; by default ≤ 5 options show inline and > 5 use a dropdown/sheet.
- Child `<option value="…">Label</option>` tags are also supported.

### Date, Time & Toggle

```xml
<date name="start" label="Start date" default="2026-12-20" required />
<time name="at" label="Reminder time" default="09:30" />
<datetime name="deadline" label="Deadline" />
<toggle name="notify" label="Notify me when finished" checked />
```

### Button `<button>`

Consecutive buttons group into a footer action bar. A reply button submits all current field values.

```xml
<button primary submit>Confirm booking</button>
<button>Skip for now</button>
<button ghost>View policy</button>
<button danger>Cancel reservation</button>
<button url="https://example.com/report">Open report</button>
```

| Attribute | Description |
|---|---|
| `primary` / `danger` / `ghost` | Visual hierarchy (default is secondary outlined button) |
| `submit` | Validates required, length, range, and date/time fields before submitting |
| `url` | Opens an `http(s)://` link without submitting or freezing |
| `action` | Action name returned in the callback payload |

Use at most one `primary` button per card and write explicit action labels ("Confirm booking", not "OK").

## Switching, viewing and answering

Place new containers at the card root. New structures allow four levels within the card budget of 200 nodes and 100 KiB. Count tabs, slides, flash entries, range parts and embedded buttons too. Incomplete interactions can make a card read-only. A bare boolean or true/1 enables it. Use false/0 to turn it off.

### Read-only views and practice

```xml
<card title="Progress">
<tabs label="Scope">
  <tab label="All"><item title="Done" value="6"/><item title="Pending" value="2"/></tab>
  <tab label="Pending"><item title="Check source"/><item title="Confirm time"/></tab>
</tabs>
</card>
<card title="Practice">
<flashcards title="Meaning">
  <flash front="current" back="of the present" hint="Time"/>
  <flash front="previous" back="earlier"/>
</flashcards>
</card>
```

- tabs takes 2–6 distinctly labelled tab entries with 1–24 static blocks each. Write each view explicitly using Markdown, tables, metrics, charts, passive items or callouts. Keep fields and buttons outside tabs. Omit disclosures, layout containers and nested tabs.
- flashcards takes 2–30 flash entries. Each front and back is at most 500 characters. Optional hints allow 160 characters. Switching, flipping, marking and restarting stay local.

### Checks, values and pages

```xml
<card title="Preparation">
<checklist title="Done">
  <toggle name="read" label="Read source" checked/>
  <toggle name="verify" label="Check numbers" hint="See source table"/>
</checklist>
<toggle name="notify" label="Remind me"/>
</card>
<card title="Adjust" paged>
<choice name="kind" label="Category" options="A|B" allow-custom required/>
<slider name="amount" label="Amount" min="0" max="10" step="0.5" unit="g" default="2"/>
<rating name="result" label="Rating" required/>
<button primary submit action="save" hint="Get suggestions after submitting">Save preferences</button>
</card>
```

| Syntax | Values and behavior |
|---|---|
| checklist | 2–30 direct toggles with name and label. Restore returns this group to its original checked values. reset="false" hides it. A single entry falls back to an independent toggle. A normal form may contain a checklist. |
| slider | Defaults to min=0, max=100, step=1. Use 1–10000 equal steps. Align max and default to ticks starting at min. The initial value defaults to min. Unit is display-only. Use decimals up to 10⁹ in magnitude with up to six decimal places. Off-grid values are rejected. |
| rating | 1–5 whole stars with optional default. Empty or cleared ratings use the empty string. Required ratings need a score before submission. Both numeric fields send numbers and may also appear in normal forms or disclosures. |
| card paged | 2–20 direct labelled questions followed by one explicit submit reply button. Use the fields above or input, date, time, datetime and toggle. Paging retains values and submits once at the end. Ordinary forms keep their layout. |

Alternatively put one `<form name="survey" paged>` last after optional read-only material. Choose one paging syntax. Use unique names of 1–64 characters. Avoid the form name, surrounding whitespace, controls, __proto__, prototype, constructor and the __custom suffix. Add short hints to buttons, toggles, sliders and ratings. Reply buttons send the entire snapshot and freeze the card. Links only navigate.

### Comparison, status and intervals

```xml
<card title="Checks">
<stats layout="grid">
  <stat label="Passed" value="12" icon="check" badge="Done" badge-tone="success"/>
  <stat label="Duration" value="3" unit="s" icon="clock"/>
</stats>
<item title="Change" value="−4%" value-sub="1 s less" value-tone="good"/>
<item title="Experience" rating="4.8"/>
<bars mode="range" unit="ms">
  <part label="AM" min="3" max="9" sub="120 samples"/>
  <part label="PM" min="4" max="7"/>
</bars>
<details controls subtitle="3 entries"><summary>Log</summary>All done.</details>
<details><summary>Next</summary>Review.</details>
<callout tone="success" title="Done" badge="Passed" badge-tone="success">Restored.
<button action="inspect">Inspect</button>
</callout>
</card>
```

- stats groups 2–6 stat entries. Optional layout is grid. A tab can contain stats. Bare metrics stay horizontal. Use listed icons and header badge tones. value-sub and value-tone require value. Choose good, bad or neutral. Conflicting right slots resolve in order of badge, value, button, rating.
- A callout may end with one direct button. Adjacent details group together. Add controls to the first for expand/collapse all. Each defaults to closed unless open.
- Range bars take 2–30 parts with slider precision and min ≤ max. Equal endpoints draw a point. Invalid ranges fall back to text. Omit sort and value. Charts reveal exact values on inspection.

### Images

```xml
<card title="Designs">
<carousel title="Compare">
  <slide title="Compact" cover="https://example.org/a.jpg" alt="Front" source="Catalog" subtitle="Small" value="¥80" rating="4.5" badge="New" points="Light|Thin">
    <button action="pick">Choose</button>
  </slide>
  <slide title="Classic" cover="https://example.org/b.jpg"><button url="https://example.org/b">More</button></slide>
</carousel>
<collage>
![Front](https://example.org/front.jpg)
![Back](https://example.org/back.jpg)
</collage>
</card>
```

Use 2–10 slides in a carousel. Supply title and cover. Alt defaults to title. Source allows 32 characters. Separate 1–3 points of up to 80 characters each with pipes. End with up to one button. Static ratings on slides and items allow 0–5 with one decimal place. A collage takes 2–12 standalone image lines. Adjacent images group automatically. Separate with a standalone --- to keep them apart. Previews and swiping stay local. Images and embedded links need full HTTPS URLs without credentials. Invalid links are inert. Keep url separate from action and submit.



## Local calculations and guided reading

Use named fields on the same card. A root-level `<calc>` defines a unique intermediate value. Use a letter or underscore first, then letters, digits or underscores, up to 64 characters. Avoid reserved words, function names and the `__custom` suffix. Wrap expressions in braces. Plain text needs a declared reference. Empty or invalid values display as —. A host may disable calculation. A password field disables it for the entire card.

```xml
<card title="Cost estimate">
<slider name="n" label="Quantity" default="20" />
<calc name="cost" value="{n*2}" />
<stat label="Total" value="{cost}" />
<when test="{cost >= 30}"><callout>Discount available <badge tone="success">Eligible</badge></callout></when>
<trend x="n" from="0" to="100" points="40"><series label="Cost" value="{cost}" /></trend>
</card>
```

```xml
<card title="Reading a chart">
<steps initial="1">
<step title="Axes">Check units on both axes.</step>
<step title="Changes">Compare the first and last points.</step>
</steps>
</card>
```

Use arithmetic, comparisons (`== != < > <= >=`, no chaining, write ranges as `1 < x && x < 10`), `and`, `or`, `not`, `condition ? yes : no` and the functions `min max round floor ceil abs sqrt pow exp ln log10 sum avg if`. Use `round(x, digits)` with integer digits from −10 to 10. Keep expressions within 500 characters and the card within 200 formula slots. A curve takes a slider, rating or number input, 1–3 series and 2–100 samples. Match the field’s legal endpoints. Keep script, network access and external hooks out of the card.

Place `when` and `steps` at the root. Use 2–10 titled steps. Put 1–24 display items in each step or condition. Keep fields, actions, links, images, switches and nested containers outside. Keep prompts, controls, receipt titles and URLs static. Inline badge text can also use `<badge text="Ready" />`. For the Chinese guide see `references/zh.md`.

## Diagrams

To show flows, order, states, or structure that card components cannot express, write a `mermaid` code block to render a diagram; read `references/mermaid.md` before your first diagram or for less common types.

## When to Use Cards

- Use a card when the information has structure worth scanning (key numbers, status items, side-by-side comparison) or needs user input. Keep simple answers as plain chat text.
- Keep each card focused; put long-form prose or detailed reports in files/pages instead of stuffing a document into a card.
- Never collect passwords or API secrets inside model-authored cards.
