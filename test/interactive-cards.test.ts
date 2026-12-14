import { describe, expect, it } from "vitest";
import {
  cardIsInteractive,
  cardIsLive,
  cardNeedsRecord,
  cardPlainText,
  parseReply,
  validateCard,
  type Card,
  type ReplySegment,
} from "../src/index.ts";

function firstCard(source: string): Extract<ReplySegment, { type: "card" }> {
  const res = parseReply(source);
  const seg = res.segments.find((s): s is Extract<ReplySegment, { type: "card" }> => s.type === "card");
  if (!seg) throw new Error(`expected card segment, issues=${JSON.stringify(res.issues)}`);
  return seg;
}

describe("new tags & formula integration in parser, validator, and plain-text exporter", () => {
  it("parses, validates, and exports <slider> with min/max/step/default/unit/required", () => {
    const src = `<card title="Storage">
<slider name="gb" label="Monthly Storage" min="0" max="1000" step="10" default="250" unit="GB" required />
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(seg.card.body.elements).toEqual([
      {
        tag: "slider",
        name: "gb",
        label: "Monthly Storage",
        min: 0,
        max: 1000,
        step: 10,
        default_value: 250,
        unit: "GB",
        required: true,
      },
    ]);
    expect(cardIsLive(seg.card)).toBe(true);
    expect(cardNeedsRecord(seg.card)).toBe(true);
    expect(cardIsInteractive(seg.card)).toBe(false);
    expect(validateCard(seg.card).ok).toBe(true);
    expect(cardPlainText(seg.card)).toContain("Monthly Storage：250 GB");
    expect(cardPlainText(seg.card, { mode: "current", values: { gb: 600 } })).toContain("Monthly Storage：600 GB");
  });

  it("parses <calc> before the slider it uses, keeps calc non-interactive, and exports computed values", () => {
    const src = `<card title="Cloud Estimate">
<calc name="annual" value="{monthly * 12}" />
<calc name="monthly" value="{gb * 0.023}" />
<slider name="gb" label="Storage" min="0" max="2000" step="50" default="1000" unit="GB" />
<stat label="Monthly" value="{monthly}" unit="USD" note="Annual: {annual} USD" tone="{monthly > 20 ? 'bad' : 'good'}" />
<stat label="Raw Literal" value="1234.567" />
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(validateCard(seg.card).ok).toBe(true);

    const textDefault = cardPlainText(seg.card);
    expect(textDefault).toContain("Monthly：23 USD");
    expect(textDefault).toContain("Annual: 276 USD");
    expect(textDefault).toContain("Raw Literal：1234.567");
    expect(textDefault).not.toContain("<calc");

    const textUpdated = cardPlainText(seg.card, { mode: "current", values: { gb: 500 } });
    expect(textUpdated).toContain("Monthly：11.5 USD");
    expect(textUpdated).toContain("Annual: 138 USD");

    // Card with ONLY <calc> and <stat> (no fields/buttons) is NOT interactive
    const staticCalc = firstCard('<card title="Const"><calc name="a" value="{2 + 3}" /><stat label="Sum" value="{a}" /></card>');
    expect(cardIsInteractive(staticCalc.card)).toBe(false);
    expect(cardPlainText(staticCalc.card)).toContain("Sum：5");
  });

  it("hides a <when> block and reports an issue when its test chains comparisons", () => {
    const src = `<card title="Range">
<slider name="x" label="X" min="0" max="100" default="50" />
<when test="{1 < x < 10}">
<callout tone="info" title="In range">x is between 1 and 10</callout>
</when>
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues.map((i) => i.code)).toContain("formula_chained_comparison");
    expect(cardPlainText(firstCard(src).card)).not.toContain("In range");
  });

  it("reports author issues for calc cycles and unknown identifiers without breaking the rest of the card", () => {
    const src = `<card title="Broken Formula">
<calc name="a" value="{b + 1}" />
<calc name="b" value="{a + 1}" />
<calc name="good" value="{10 + 5}" />
<stat label="Bad" value="{a}" />
<stat label="Missing" value="{no_such_var}" />
<stat label="Good" value="{good}" />
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues.some((i) => i.code === "formula_cycle")).toBe(true);
    expect(parsed.issues.some((i) => i.code === "formula_unknown_ident")).toBe(true);
    const seg = parsed.segments[0]!;
    if (seg.type !== "card") throw new Error("expected card");
    const txt = cardPlainText(seg.card);
    expect(txt).toContain("Bad：—");
    expect(txt).toContain("Missing：—");
    expect(txt).toContain("Good：15");
  });

  it("parses, validates, and conditionally exports <when test> blocks", () => {
    const src = `<card title="Tier Check">
<slider name="users" label="Seats" min="1" max="100" default="5" />
<when test="{users >= 20}">
<callout tone="info" title="Volume discount">You save {users * 2} USD/mo.</callout>
</when>
<when test="{users < 20}">
<callout tone="warning" title="Standard">Add {20 - users} more seats for a discount.</callout>
</when>
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(validateCard(seg.card).ok).toBe(true);

    const low = cardPlainText(seg.card, { mode: "current", values: { users: 5 } });
    expect(low).toContain("Standard");
    expect(low).toContain("Add 15 more seats");
    expect(low).not.toContain("Volume discount");

    const high = cardPlainText(seg.card, { mode: "current", values: { users: 30 } });
    expect(high).toContain("Volume discount");
    expect(high).toContain("You save 60 USD/mo.");
    expect(high).not.toContain("Standard");
  });

  it("parses, validates, and exports <steps><step title>...</step></steps>", () => {
    const src = `<card title="Deploy Runbook">
<steps title="Release Steps">
<step title="Build">Run \`npm run build\` and verify artifacts.</step>
<step title="Canary">Route 5% traffic and monitor errors.</step>
<step title="Full Rollout">Shift 100% traffic.</step>
</steps>
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(validateCard(seg.card).ok).toBe(true);
    const stepsEl = seg.card.body.elements[0] as any;
    expect(stepsEl.tag).toBe("steps");
    expect(stepsEl.steps).toHaveLength(3);
    expect(stepsEl.steps[0].title).toBe("Build");

    const txt = cardPlainText(seg.card);
    expect(txt).toContain("Release Steps");
    expect(txt).toContain("1. Build");
    expect(txt).toContain("2. Canary");
    expect(txt).toContain("3. Full Rollout");
  });

  it("parses, validates, and exports computed <trend x from to [points]> with series formulas", () => {
    const src = `<card title="Cost Curve">
<slider name="tb" label="Traffic" min="1" max="50" default="10" unit="TB" />
<calc name="plan_a" value="{tb * 20}" />
<trend title="Plan Comparison" unit="USD" x="tb" from="1" to="50" points="25">
  <series label="Plan A" value="{plan_a}" />
  <series label="Plan B" value="{200 + tb * 10}" />
</trend>
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(validateCard(seg.card).ok).toBe(true);
    const trendEl = seg.card.body.elements.find((e) => e.tag === "trend") as any;
    expect(trendEl.x_field).toBe("tb");
    expect(trendEl.x_from).toBe(1);
    expect(trendEl.x_to).toBe(50);
    expect(trendEl.x_points).toBe(25);
    expect(trendEl.formula_series).toHaveLength(2);

    const txt = cardPlainText(seg.card, { mode: "current", values: { tb: 10 } });
    expect(txt).toContain("Plan Comparison");
    expect(txt).toContain("Plan A");
    expect(txt).toContain("200");
    expect(txt).toContain("Plan B");
    expect(txt).toContain("300");
  });

  it("supports formulas in progress, share, bars, badge, item, callout, button, table cells, and markdown", () => {
    const src = `<card title="Budget ({months} mo)">
<slider name="months" label="Months" min="1" max="12" default="6" />
<badge tone="{months >= 6 ? 'success' : 'warning'}">{months >= 6 ? 'Long-term' : 'Short-term'}</badge>
<item icon="chart" title="Total for {months} mo" sub="Monthly 100" value="{months * 100} USD" />
<progress label="Year Progress" value="{months}" total="12" />
<share title="Split" unit="USD">
  <part label="Base" value="{months * 80}" />
  <part label="Ops" value="{months * 20}" />
</share>
<bars title="Compare" unit="USD">
  <part label="Option A" value="{months * 100}" />
  <part label="Option B" value="{months * 120}" />
</bars>
<callout tone="info" title="Summary ({months} mo)">Code \`{months * 999}\` and literal {foo: 1} stay untouched.</callout>

| Plan | Cost |
| --- | ---: |
| Standard | {months * 100} USD |

<button primary submit>Confirm {months * 100} USD</button>
</card>`;
    const parsed = parseReply(src);
    expect(parsed.issues).toEqual([]);
    const seg = firstCard(src);
    expect(validateCard(seg.card).ok).toBe(true);

    const txt = cardPlainText(seg.card, { mode: "current", values: { months: 6 } });
    expect(txt).toContain("Budget (6 mo)");
    expect(txt).toContain("[Long-term]");
    expect(txt).toContain("Total for 6 mo");
    expect(txt).toContain("600 USD");
    expect(txt).toContain("Year Progress：6 / 12");
    expect(txt).toContain("480 USD");
    expect(txt).toContain("120 USD");
    expect(txt).toContain("720 USD");
    expect(txt).toContain("Summary (6 mo)");
    expect(txt).toContain("`{months * 999}`");
    expect(txt).toContain("{foo: 1}");
  });

  it("restricts data:image URLs to png, jpeg, gif, webp, svg+xml only", () => {
    const allowed: Card[] = [
      "data:image/png;base64,AA==",
      "data:image/jpeg;base64,AA==",
      "data:image/gif;base64,AA==",
      "data:image/webp;base64,AA==",
      "data:image/svg+xml;base64,AA==",
    ].map((src) => ({ body: { elements: [{ tag: "img", src, alt: "ok" }] } }));
    for (const c of allowed) expect(validateCard(c).ok).toBe(true);

    const blocked = [
      "data:image/bmp;base64,AA==",
      "data:image/tiff;base64,AA==",
      "data:text/html;base64,AA==",
      "http://example.com/a.png",
    ];
    for (const src of blocked) {
      expect(validateCard({ body: { elements: [{ tag: "img", src, alt: "bad" }] } }).ok, `should reject ${src}`).toBe(false);
    }
  });
});
