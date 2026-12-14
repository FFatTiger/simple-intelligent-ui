import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { parseReply, type CardState } from "../src/index.ts";
import { CardView, DEFAULT_CARD_MESSAGES, InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.ts";

function parseCard(source: string) {
  const res = parseReply(source);
  const seg = res.segments.find((s) => s.type === "card");
  if (!seg || seg.type !== "card") throw new Error("expected card");
  return seg.card;
}

describe("React CardView & InlineCardMessage new features", () => {
  it("evaluates formulas live across display components, hides <calc>, and renders <when>", () => {
    const card = parseCard(`<card title="Cost ({gb} GB)">
<calc name="monthly" value="{gb * 0.02}" />
<slider name="gb" label="Storage" min="0" max="2000" step="50" default="1000" unit="GB" />
<stat label="Monthly" value="{monthly}" unit="USD" note="Yearly: {monthly * 12}" tone="{monthly >= 20 ? 'bad' : 'good'}" />
<badge tone="{monthly >= 20 ? 'danger' : 'success'}">{monthly >= 20 ? 'High' : 'OK'}</badge>
<item icon="chart" title="Plan ({gb} GB)" sub="Rate 0.02" value="{monthly} USD" />
<progress label="Quota" value="{gb}" total="2000" />
<share title="Breakdown" unit="USD">
  <part label="Storage" value="{monthly}" />
  <part label="Base" value="10" />
</share>
<bars title="Tiers" unit="USD">
  <part label="Current" value="{monthly}" />
  <part label="Cap" value="50" />
</bars>
<when test="{gb >= 1000}">
<callout tone="warning" title="Over 1 TB">Consider archive tier.</callout>
</when>
<when test="{gb < 1000}">
<callout tone="info" title="Under 1 TB">Standard tier fits well.</callout>
</when>

| Metric | Value |
| --- | ---: |
| Monthly | {monthly} USD |

<button primary submit>Approve {monthly} USD</button>
</card>`);

    const html = renderToStaticMarkup(<CardView card={card} />);
    expect(html).toContain("Cost (1,000 GB)");
    expect(html).toContain(">20<");
    expect(html).toContain("Yearly: 240");
    expect(html).toContain("hc-stat-bad");
    expect(html).toContain("hc-badge-danger");
    expect(html).toContain(">High<");
    expect(html).toContain("Plan (1,000 GB)");
    expect(html).toContain("20 USD");
    expect(html).toContain("Over 1 TB");
    expect(html).not.toContain("Under 1 TB");
    expect(html).toContain("Approve 20 USD");
    // Native range + editable number input for slider
    expect(html).toContain('type="range"');
    expect(html).toContain('type="number"');
    expect(html).toContain("hc-slider");
    // Value bubble is centered over the thumb, whose center never reaches the track ends
    expect(html).toMatch(/hc-slider-bubble" style="left:calc\(50% \+ 0px\)"/);
    expect(html).not.toContain("<calc");

    // Restoring draft via initialValues updates formulas immediately
    const draftHtml = renderToStaticMarkup(<CardView card={card} initialValues={{ gb: 500 }} />);
    expect(draftHtml).toContain("Cost (500 GB)");
    expect(draftHtml).toContain(">10<");
    expect(draftHtml).toContain("hc-stat-good");
    expect(draftHtml).toContain("Under 1 TB");
    expect(draftHtml).not.toContain("Over 1 TB");
    expect(draftHtml).toContain("Approve 10 USD");
  });

  it("evaluates frozen cards using submitted values and shows 已提交 in Chinese messages", () => {
    const card = parseCard(`<card title="Order">
<slider name="qty" label="Quantity" min="1" max="10" default="1" />
<stat label="Total" value="{qty * 100}" unit="元" />
<button primary submit>提交</button>
</card>`);
    const record: CardState = {
      card,
      status: "done",
      result: {
        action: { tag: "button" },
        buttonText: "提交",
        values: { qty: 7 },
      },
    };
    const html = renderToStaticMarkup(<CardView record={record} messages={ZH_CARD_MESSAGES} />);
    expect(html).toContain("700");
    expect(html).toContain("已提交");
    expect(html).toContain("hc-disabled");
  });

  it("renders <steps> with clickable step navigation and prev/next buttons", () => {
    const card = parseCard(`<card title="Guide">
<steps title="Setup">
<step title="Install">Run install command.</step>
<step title="Configure">Set environment variables.</step>
<step title="Verify">Run smoke test.</step>
</steps>
</card>`);
    const html = renderToStaticMarkup(<CardView card={card} messages={ZH_CARD_MESSAGES} />);
    expect(html).toContain("hc-steps");
    expect(html).toContain("Setup");
    expect(html).toContain("Install");
    expect(html).toContain("Configure");
    expect(html).toContain("Verify");
    expect(html).toContain("Run install command.");
    expect(html).not.toContain("Run smoke test.");
    expect(html).toContain("上一步");
    expect(html).toContain("下一步");
  });

  it("renders computed <trend x from to> curve with current x marker", () => {
    const card = parseCard(`<card title="Curve">
<slider name="x" label="Load" min="0" max="100" default="50" unit="%" />
<calc name="latency" value="{10 + x * 0.5}" />
<trend title="Latency vs Load" unit="ms" x="x" from="0" to="100" points="20">
  <series label="Latency" value="{latency}" />
</trend>
</card>`);
    const html = renderToStaticMarkup(<CardView card={card} />);
    expect(html).toContain("hc-trend-line");
    expect(html).toContain("hc-trend-current-line");
    expect(html).toContain("hc-trend-current-dot");
    expect(html).toContain("Latency vs Load");
  });

  it("gates external https images with imagePolicy='click' and allows safe data:image via <img>", () => {
    const card = parseCard(`<card title="Media">
![Architecture](https://cdn.example.com/arch.png)
<item thumb="https://cdn.example.com/thumb.png" title="Preview" />
</card>`);

    // imagePolicy="click": no <img src="https://..."> rendered before click
    const clickHtml = renderToStaticMarkup(<CardView card={card} imagePolicy="click" />);
    expect(clickHtml).not.toContain('<img class="hc-img"');
    expect(clickHtml).not.toContain('<img class="hc-item-thumb"');
    expect(clickHtml).toContain("Architecture");
    expect(clickHtml).toContain("cdn.example.com");
    expect(clickHtml).toContain(DEFAULT_CARD_MESSAGES.loadImage);

    // Chinese load button label
    const clickZh = renderToStaticMarkup(<CardView card={card} messages={ZH_CARD_MESSAGES} imagePolicy="click" />);
    expect(clickZh).toContain("加载图片");

    // Default (imagePolicy="auto"): renders <img> directly
    const autoHtml = renderToStaticMarkup(<CardView card={card} />);
    expect(autoHtml).toContain('<img class="hc-img" src="https://cdn.example.com/arch.png"');
    expect(autoHtml).toContain('<img class="hc-item-thumb" src="https://cdn.example.com/thumb.png"');

    // data:image allowed only png/jpeg/gif/webp/svg+xml via <img>
    const dataOkCard: CardState["card"] = {
      body: {
        elements: [
          { tag: "img", src: "data:image/png;base64,AA==", alt: "PNG" },
          { tag: "img", src: "data:image/svg+xml;base64,AA==", alt: "SVG" },
          { tag: "img", src: "data:image/bmp;base64,AA==", alt: "BMP" },
        ],
      },
    };
    const dataHtml = renderToStaticMarkup(<CardView card={dataOkCard} />);
    expect(dataHtml).toContain('src="data:image/png;base64,AA=="');
    expect(dataHtml).toContain('src="data:image/svg+xml;base64,AA=="');
    expect(dataHtml).not.toContain('src="data:image/bmp;base64,AA=="');
  });

  it("supports disabledReason on buttons while keeping fields and formulas enabled, and forwards props via InlineCardMessage", () => {
    const reply = `<card title="Calc">
<slider name="n" label="Count" min="1" max="10" default="3" />
<stat label="Double" value="{n * 2}" />
<button primary submit>Send</button>
</card>`;
    const html = renderToStaticMarkup(
      <InlineCardMessage
        text={reply}
        disabledReason="会话已归档"
        initialValues={[{ n: 8 }]}
        imagePolicy="click"
      />,
    );
    // Formula computed from restored draft value n=8 -> 16
    expect(html).toContain(">16<");
    // Disabled reason is shown
    expect(html).toContain("hc-disabled-reason");
    expect(html).toContain("会话已归档");
    // Card itself is NOT globally hc-disabled so fields stay usable
    expect(html).not.toContain("hc-disabled\"");
    // Range slider is NOT disabled, button IS disabled
    expect(html).toMatch(/<input[^>]*type="range"[^>]*>/);
    const rangeTag = html.match(/<input[^>]*type="range"[^>]*>/)?.[0] ?? "";
    expect(rangeTag).not.toContain("disabled");
    const submitBtn = html.match(/<button[^>]*type="submit"[^>]*>/)?.[0] ?? "";
    expect(submitBtn).toContain("disabled");
  });

  it("renders inline <badge> tags across card body, step, when, col, details, callout, and item sub without raw tag text", () => {
    const card = parseCard(`<card title="Inline Badges">
状态 <badge tone="success">正常</badge> 且 <badge tone="warning">需复查</badge> 结尾。
行内代码 \`<badge tone="danger">RAW_CODE</badge>\` 不应渲染。
<slider name="show" label="Show" min="0" max="1" default="1" />
<when test="{show == 1}">
条件里 <badge tone="info">ACTIVE</badge> 生效
</when>
<steps>
<step title="1. 客户端发 SYN">
<columns>
<col>
**客户端** <badge tone="info">SYN_SENT</badge>
从 \`CLOSED\` 变为 \`SYN_SENT\`，等待服务端回应。
</col>
<col>
**服务端** <badge tone="neutral">LISTEN</badge> 和 <badge tone="success">READY</badge>
</col>
</columns>
</step>
</steps>
<details open>
<summary>详情</summary>
折叠里 <badge tone="danger">ALERT</badge>
</details>
<callout tone="info" title="提示">
提醒里 <badge tone="warning">WAIT</badge> 后继续
</callout>
<item title="连接" sub="当前 <badge tone='info'>ESTABLISHED</badge> 状态" />
</card>`);
    const html = renderToStaticMarkup(<CardView card={card} />);
    // Every inline badge renders as .hc-badge span
    expect(html).toContain('<span class="hc-badge hc-badge-success">正常</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-warning">需复查</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-active">ACTIVE</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-active">SYN_SENT</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-neutral">LISTEN</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-success">READY</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-danger">ALERT</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-warning">WAIT</span>');
    expect(html).toContain('<span class="hc-badge hc-badge-active">ESTABLISHED</span>');
    // Code span keeps raw tag escaped, NOT rendered as badge
    expect(html).not.toContain('<span class="hc-badge hc-badge-danger">RAW_CODE</span>');
    // No unrendered <badge outside the code span
    const withoutCode = html.replace(/`[^`]*`/g, "");
    expect(withoutCode).not.toContain("&lt;badge");
  });

  it("strips a leading ordinal from step titles when it matches the step position", () => {
    const card = parseCard(`<card title="TCP">
<steps>
<step title="1. 客户端发 SYN">A</step>
<step title="第二步：服务端回 SYN+ACK">B</step>
<step title="Step 3: 客户端回 ACK">C</step>
<step title="9. 编号不匹配保留">D</step>
<step title="5.">E</step>
</steps>
</card>`);
    const html = renderToStaticMarkup(<CardView card={card} />);
    expect(html).toContain('<span class="hc-stepper-label">客户端发 SYN</span>');
    expect(html).toContain('<span class="hc-stepper-label">服务端回 SYN+ACK</span>');
    expect(html).toContain('<span class="hc-stepper-label">客户端回 ACK</span>');
    // Mismatched ordinal (9 at pos 4) stays intact
    expect(html).toContain('<span class="hc-stepper-label">9. 编号不匹配保留</span>');
    // Title that would become empty stays intact
    expect(html).toContain('<span class="hc-stepper-label">5.</span>');
  });

  it("uses round 1/2/5*10^n axis ticks and samples on x-field step positions for computed <trend>", () => {
    const card = parseCard(`<card title="Step Trend">
<slider name="x" label="读取量" min="0" max="64" step="2" default="10" unit="TB" />
<trend title="费用曲线" unit="元" x="x" from="0" to="64">
  <series label="费用" value="{x * 10}" />
</trend>
</card>`);
    const html = renderToStaticMarkup(<CardView card={card} />);
    // Must NOT show ugly fractional labels like 16.41 / 32.82 / 49.23
    expect(html).not.toContain("16.41");
    expect(html).not.toContain("32.82");
    expect(html).not.toContain("49.23");
    // X-axis labels should be round multiples (0, 20, 40, 60)
    const xLabels = [...html.matchAll(/class="hc-trend-xlabel[^"]*"[^>]*>([^<]+)</g)].map((m) => m[1]);
    expect(xLabels).toEqual(["0", "20", "40", "60"]);
    // Screen-reader sampled points should all be multiples of step=2 (user-selectable values)
    const srLabels = [...html.matchAll(/<li>([^：]+)：/g)].map((m) => Number(m[1]));
    expect(srLabels.length).toBeGreaterThan(2);
    expect(srLabels.every((v) => Number.isFinite(v) && v % 2 === 0)).toBe(true);
    expect(srLabels[0]).toBe(0);
    expect(srLabels[srLabels.length - 1]).toBe(64);
  });
});
