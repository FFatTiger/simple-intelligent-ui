import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  applyCardAction,
  applyCardValues,
  cardAnswerText,
  cardPlainText,
  parseReply,
  prepareCardActions,
  validateCard,
  type Card,
  type CardState,
} from "../src/index.js";
import {
  CARD_ICON_PATHS,
  CardView,
  DEFAULT_CARD_MESSAGES,
  InlineCardMessage,
  ZH_CARD_MESSAGES,
  createMessageLookup,
} from "../src/react/index.js";

const rawCss = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
const rawLayerCss = readFileSync(new URL("../styles.layer.css", import.meta.url), "utf8");
const compact = (s: string) => s.replace(/\s+/g, " ").replace(/\s*([,:{}])\s*/g, "$1");

describe("styles.css and styles.layer.css contracts", () => {
  for (const [name, source] of [
    ["styles.css", rawCss],
    ["styles.layer.css", rawLayerCss],
  ] as const) {
    const css = compact(source);

    it(`${name} keeps mobile option chips 30px slim pills with 44px non-overlapping hit targets`, () => {
      expect(css).toContain(
        ".hc .hc-options{row-gap:14px; column-gap:10px; padding-block:7px;}",
      );
      expect(css).toContain(".hc .hc-options .hob-chip{min-width:34px; min-height:30px;}");
      expect(css).toContain(".hc .hc-options .hob-chip::after{inset:-7px -5px;}");
      expect(css).toContain(".hc .hc-options .hob-chip:disabled::after{pointer-events:none;}");
      // Must NOT stretch option chips to 44x44 or disable their ::after target expansion
      expect(css).not.toMatch(/\.hc :is\([^)]*\.hc-options \.hob-chip[^)]*\)\{min-width:44px;\s*min-height:44px;\}/);
      expect(css).not.toContain(".hc .hc-options .hob-chip::after{content:none;}");
      // Must NOT override row-gap/column-gap with shorthand gap
      expect(css).not.toContain(".hc .hc-options{gap:var(--_siu-sp-4);}");
      // Other 44px touch targets remain intact
      expect(css).toContain(
        '.hc:is(.hob-btn,.hc-checker,.disclosure-row,.hc-local,.hc-pages button,.hc-step-footer button,[role="tab"]){min-width:44px; min-height:44px;}',
      );
    });

    it(`${name} applies Luma-inspired badge hairlines, segmented tabs, kv rows, columns, and grouped bars`, () => {
      // Badge inner hairline in light & dark modes
      expect(css).toMatch(/\.hc-badge-success\{[^}]*box-shadow:inset 0 0 0 1px/);
      expect(css).toMatch(/\.hc-badge-neutral\{[^}]*box-shadow:inset 0 0 0 1px/);
      expect(css).toMatch(/\.hc-badge-warning\{[^}]*box-shadow:inset 0 0 0 1px/);

      // Tabs: 32px desktop, subtle shadow on pill, mobile stays 44px via :is(... [role="tab"])
      expect(css).toMatch(/\.hc \[role="tab"\]\{[^}]*min-height:32px;[^}]*border-radius:8px;/);
      expect(css).toMatch(/\.hc \.hc-tab-pill\{[^}]*border-radius:8px;[^}]*box-shadow:0 1px 2px rgba\(0,0,0,0\.06\),0 0 0 1px rgba\(0,0,0,0\.04\);/);
      expect(css).toContain(
        '.hc .hc-tabs .hc-tablist[data-measured] [role="tab"][aria-selected="true"]{background-color:transparent; box-shadow:none;}',
      );

      // KV copy/secret frameless tonal rows + mobile 44px touch targets
      expect(css).toMatch(/\.hc \.hc-item\.hc-kv\{[^}]*background:var\(--_siu-field\);[^}]*border-radius:var\(--_siu-r-md\);/);
      expect(css).toContain(".hc .hc-kv-actions{gap:16px;}");
      expect(css).toContain(".hc .hc-kv-btn::after{content:\"\"; position:absolute; inset:-8px;}");

      // Columns two-column short fields + narrow/mobile fallback
      expect(css).toContain("@container (max-width:380px){.hc .hc-columns:has(.hc-field),.hc .hc-columns.hc-columns-fields{flex-direction:column;");
      expect(css).toContain("@media (max-width:480px){.hc .hc-columns:has(.hc-field),.hc .hc-columns.hc-columns-fields{flex-direction:column;");

      // Grouped bar chart: gridlines, rounded caps, width caps, hover dim, centered legend, grow animation
      expect(css).toContain(".hc .hc-trend-bar-gridline{");
      expect(css).toContain('.hc .hc-trend-cols[data-hovering="true"] .hc-trend-col-slot:not(.is-active){opacity:.45;}');
      expect(css).toMatch(/\.hc \.hc-trend-col-track\{[^}]*max-width:22px;/);
      expect(css).toMatch(/\.hc \.hc-trend-col-group\.single \.hc-trend-col-track\{max-width:32px;\}/);
      expect(css).toMatch(/\.hc \.hc-trend-col\{[^}]*border-radius:4px 4px 1px 1px;/);
      expect(css).toMatch(/\.hc \.hc-trend-col\.neg\{border-radius:1px 1px 4px 4px; transform-origin:top;\}/);
      expect(css).toContain(".hc .hc-trend-bar .hc-trend-legend{justify-content:center;}");
      expect(css).toContain("@keyframes hc-bar-grow{from{transform:scaleY(0); opacity:.35;}to{transform:scaleY(1); opacity:1;}}");
      expect(css).toMatch(/@media \(prefers-reduced-motion:reduce\)\{[^}]*animation:none !important;/);
    });
  }
});

describe("<item> copy and secret extension", () => {
  it("parses copy, secret aliases, custom copy payload, and titleless value rows", () => {
    const res = parseReply(`<card title="Env">
<item title="API" value="https://api.example.com" copy />
<item title="DB" value="postgres://app@db/prod" secret copy />
<item title="TOKEN" value="abc123" mask />
<item title="KEY" value="xyz789" masked />
<item title="CMD" value="npm run build" copy="pnpm run build" />
<item title="OFF" value="plain" copy="false" />
<item value="https://app.co/invite/x8f2k" copy />
</card>`);
    expect(res.issues).toEqual([]);
    const card = res.segments.find((s) => s.type === "card")!;
    expect(validateCard(card.card)).toMatchObject({ ok: true });
    expect(card.card.body.elements).toEqual([
      { tag: "item", title: "API", value: "https://api.example.com", copy: true },
      { tag: "item", title: "DB", value: "postgres://app@db/prod", copy: true, secret: true },
      { tag: "item", title: "TOKEN", value: "abc123", secret: true },
      { tag: "item", title: "KEY", value: "xyz789", secret: true },
      { tag: "item", title: "CMD", value: "npm run build", copy: "pnpm run build" },
      { tag: "item", title: "OFF", value: "plain" },
      { tag: "item", title: "", value: "https://app.co/invite/x8f2k", copy: true },
    ]);
  });

  it("still rejects missing title for ordinary items and invalid copy/secret values", () => {
    const parsed = parseReply('<card><item value="123" /></card>');
    expect(parsed.issues.some((i) => i.code === "item_missing_title")).toBe(true);

    expect(
      validateCard({ body: { elements: [{ tag: "item", value: "x" }] } }).ok,
    ).toBe(false);
    expect(
      validateCard({ body: { elements: [{ tag: "item", title: "", value: "x", copy: true }] } }).ok,
    ).toBe(true);
    expect(
      validateCard({ body: { elements: [{ tag: "item", title: "A", value: "x", copy: 123 as any }] } }).ok,
    ).toBe(false);
    expect(
      validateCard({ body: { elements: [{ tag: "item", title: "A", value: "x", copy: "a".repeat(4097) }] } }).ok,
    ).toBe(false);
    expect(
      validateCard({ body: { elements: [{ tag: "item", title: "A", value: "x", secret: "yes" as any }] } }).ok,
    ).toBe(false);
  });

  it("masks secrets in plaintext output and avoids double spaces on titleless items", () => {
    const parsed = parseReply(`<card title="Secrets">
<item title="DB" value="super-secret-value" secret copy />
<item value="https://app.co/invite/x8f2k" copy />
</card>`);
    const card = parsed.segments.find((s) => s.type === "card")!.card;
    const plain = cardPlainText(card);
    expect(plain).toContain("- DB ••••••••");
    expect(plain).not.toContain("super-secret-value");
    expect(plain).toContain("- https://app.co/invite/x8f2k");
    expect(plain).not.toContain("-  https://");
  });

  it("renders masked dots, keeps controls interactive when done/frozen, and disables only when streaming", () => {
    const card: Card = {
      body: {
        elements: [
          { tag: "item", title: "DB", value: "very-long-secret-password-9999", secret: true, copy: true },
          { tag: "item", title: "", value: "https://app.co/invite/x8f2k", copy: true },
        ],
      },
    };
    const doneRecord: CardState = {
      card,
      status: "done",
      feedback: { unavailable: "Archived" },
    };
    const doneHtml = renderToStaticMarkup(<CardView record={doneRecord} messages={ZH_CARD_MESSAGES} />);
    expect(doneHtml).toContain("hc-item hc-kv hc-kv-secret");
    expect(doneHtml).toContain("hc-item hc-kv hc-kv-single");
    expect(doneHtml).toContain("••••••••");
    expect(doneHtml).not.toContain("very-long-secret-password-9999");
    expect(doneHtml).toContain('aria-label="显示内容"');
    expect(doneHtml).toContain('aria-pressed="false"');
    expect(doneHtml).toContain('aria-label="复制"');
    expect(doneHtml).toContain("https://app.co/invite/x8f2k");
    expect(doneHtml).not.toMatch(/class="hc-kv-btn[^"]*"[^>]*disabled=""/);

    const streamingHtml = renderToStaticMarkup(
      <InlineCardMessage text='<card><item title="DB" value="very-long-secret-password-9999" secret copy />' streaming />,
    );
    expect(streamingHtml).toMatch(/class="hc-kv-btn[^"]*"[^>]*disabled=""/);

    // New UI chrome icons and localized strings exist
    expect(CARD_ICON_PATHS.copy).toBeTruthy();
    expect(CARD_ICON_PATHS.eyeOff).toBeTruthy();
    expect(DEFAULT_CARD_MESSAGES.copy).toBe("Copy");
    expect(DEFAULT_CARD_MESSAGES.copied).toBe("Copied");
    expect(createMessageLookup()("showValue")).toBe("Show value");
    expect(createMessageLookup(ZH_CARD_MESSAGES)("hideValue")).toBe("隐藏内容");
  });
});

describe("<columns> two-column form fields", () => {
  it("parses both explicit <col> and direct 2-3 field shorthand with zero issues", () => {
    const res = parseReply(`<card title="Shipping">
<form name="addr">
<columns>
<col><input name="city" label="City" required /></col>
<col><choice name="state" label="State" options="CA|NY" default="CA" /></col>
</columns>
<columns>
<input name="zip" label="ZIP" required />
<input name="country" label="Country" default="US" />
</columns>
Preview: {city} {zip}
<button primary submit action="save">Save</button>
</form>
</card>`);
    expect(res.issues).toEqual([]);
    const card = res.segments.find((s) => s.type === "card")!.card;
    expect(validateCard(card)).toMatchObject({ ok: true });

    const html = renderToStaticMarkup(<CardView card={card} />);
    expect(html.match(/hc-columns hc-columns-fields/g)).toHaveLength(2);
    const evaluatedHtml = renderToStaticMarkup(
      <CardView record={{ card, status: "open", values: { city: "Seattle", zip: "98101" } }} />,
    );
    expect(evaluatedHtml).toContain("Seattle");
    expect(evaluatedHtml).toContain("98101");

    // Value collection, draft saving, validation, submission, and answer text
    const record: CardState = { ...prepareCardActions(card), status: "open" };
    const draft = applyCardValues(record, card, { values: { city: "San Francisco", zip: "" }, version: 0 });
    expect("record" in draft).toBe(true);
    if (!("record" in draft)) return;
    expect(draft.record.values).toMatchObject({ city: "San Francisco", zip: "" });

    // Missing required zip inside shorthand <columns> fails submit validation
    const fail = applyCardAction(draft.record, card, {
      action: { tag: "button", action: "save" },
      form_value: { city: "San Francisco", state: "NY", zip: "", country: "US" },
      version: draft.record.version,
    });
    expect("error" in fail).toBe(true);

    // Valid submit succeeds and formats every field inside column_set
    const ok = applyCardAction(draft.record, card, {
      action: { tag: "button", action: "save" },
      form_value: { city: "San Francisco", state: "NY", zip: "94102", country: "US" },
      version: draft.record.version,
    });
    expect("record" in ok).toBe(true);
    if (!("record" in ok)) return;
    expect(ok.record.status).toBe("done");
    const answer = cardAnswerText(card, ok.record, { locale: "en" });
    expect(answer).toContain("City: San Francisco");
    expect(answer).toContain("State: NY");
    expect(answer).toContain("ZIP: 94102");
    expect(answer).toContain("Country: US");
  });

  it("does not emit columns_no_col when streaming the first direct field", () => {
    const res = parseReply('<card><columns><input name="city" label="City" />', { streaming: true });
    expect(res.issues.some((i) => i.code === "columns_no_col")).toBe(false);
  });

  it("does not add hc-columns-fields class to text-only columns", () => {
    const html = renderToStaticMarkup(
      <InlineCardMessage text="<card><columns><col>Left</col><col>Right</col></columns></card>" />,
    );
    expect(html).toContain('class="hc-columns"');
    expect(html).not.toContain("hc-columns-fields");
  });
});

describe("multi-series grouped bar chart", () => {
  it("renders gridlines, grouped rounded tracks, legend, and zero axis for negative values", () => {
    const html = renderToStaticMarkup(
      <InlineCardMessage
        text={`<card title="Traffic">
<trend style="bar" labels="Jan|Feb|Mar" unit="k">
  <series label="Desktop" values="120|180|-30" />
  <series label="Mobile" values="60|110|45" />
</trend>
</card>`}
      />,
    );
    expect(html).toContain("hc-trend hc-trend-bar");
    expect(html).toContain("hc-trend-bar-grid");
    expect(html).toContain("hc-trend-bar-gridline");
    expect(html).toContain("hc-trend-bar-zero");
    expect(html).toContain("hc-trend-col-group");
    expect(html).toContain("hc-trend-col-track");
    expect(html).toContain("hc-trend-col neg");
    expect(html).toContain("hc-trend-legend");
    expect(html).toContain("Desktop");
    expect(html).toContain("Mobile");
    expect(html).not.toContain("hc-trend-col-group single");
  });

  it("marks single-series bar charts for wider column caps", () => {
    const html = renderToStaticMarkup(
      <InlineCardMessage
        text='<card><trend style="bar" labels="A|B|C" values="10|20|30" /></card>'
      />,
    );
    expect(html).toContain("hc-trend-col-group single");
    expect(html).not.toContain("hc-trend-legend");
  });

  it("maps <bars> containing <series> to grouped bar trend chart with zero errors", () => {
    const res = parseReply(`<card title="Channels">
<bars labels="Q1|Q2|Q3" unit="%">
  <series label="Organic" values="12|18|-4" />
  <series label="Paid" values="6|-8|10" />
</bars>
</card>`);
    expect(res.issues).toEqual([]);
    const card = res.segments.find((s) => s.type === "card")!.card;
    expect(validateCard(card)).toMatchObject({ ok: true });
    expect(card.body.elements[0]).toMatchObject({
      tag: "trend",
      style: "bar",
      unit: "%",
    });
    const plain = cardPlainText(card);
    expect(plain).toContain("Organic：Q1 12%、Q2 18%、Q3 -4%");
    expect(plain).toContain("Paid：Q1 6%、Q2 -8%、Q3 10%");
    const html = renderToStaticMarkup(<CardView card={card} />);
    expect(html).toContain("hc-trend hc-trend-bar");
    expect(html).toContain("hc-trend-bar-zero");
    expect(html).toContain("hc-trend-legend");
  });
});
