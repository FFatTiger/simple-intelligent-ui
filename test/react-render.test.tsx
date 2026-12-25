import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CARD_ICONS, freezeCard, parseReply, replyPlainText, validateCard, type CardState } from "../src/index.ts";
import { CARD_ICON_PATHS, CardView, DEFAULT_CARD_MESSAGES, InlineCardMessage, isCardIconName, SHARE_COLORS, ZH_CARD_MESSAGES } from "../src/react/index.ts";

describe("simple-intelligent-ui/react CardView", () => {
  it("uses English defaults when no messages or translator are passed", () => {
    const parsed = parseReply('<card><choice name="pick" label="Option" options="A|B" multiple /><button primary submit>Save</button></card>');
    const seg = parsed.segments[0];
    if (!seg || seg.type !== "card") throw new Error("expected card");
    const openHtml = renderToStaticMarkup(<CardView card={seg.card} />);
    expect(openHtml).toContain(DEFAULT_CARD_MESSAGES.untitled);
    expect(openHtml).toContain(DEFAULT_CARD_MESSAGES.multipleAllowed);

    const doneHtml = renderToStaticMarkup(
      <CardView
        record={{
          card: seg.card,
          status: "done",
          result: { action: { tag: "button" }, buttonText: "Save", values: { pick: ["A"] } },
        }}
      />,
    );
    expect(doneHtml).toContain(DEFAULT_CARD_MESSAGES.submitted);
    expect(doneHtml).toContain("hc-disabled");
  });

  it.each(["number", "password"] as const)("labels the %s input without enclosing its buttons", (type) => {
    const field = { tag: "input", name: "value", label: "Field", input_type: type, generate: type === "password" } as const;
    const card = { body: { elements: [field] } };
    const html = renderToStaticMarkup(<><CardView card={card} /><CardView card={card} /></>);
    const labels = [...html.matchAll(/<label class="hc-label"[^>]* for="([^"]+)"[^>]*><span>Field<\/span><\/label>/g)];
    const inputs = [...html.matchAll(/<input [^>]*id="([^"]+)"/g)];
    expect(html).not.toContain('<label class="hc-field');
    expect(html).toContain(type === "password" ? 'class="hc-generate"' : 'class="hc-number"');
    expect(new Set(labels.map(label => label[1])).size).toBe(2);
    expect(inputs.map(input => input[1])).toEqual(labels.map(label => label[1]));
  });

  it("supports partial message overrides and built-in ZH_CARD_MESSAGES", () => {
    const parsed = parseReply('<card title="Check"><choice name="x" label="Tags" options="1|2" multiple /></card>');
    const seg = parsed.segments[0];
    if (!seg || seg.type !== "card") throw new Error("expected card");

    const customHtml = renderToStaticMarkup(<CardView card={seg.card} messages={{ multipleAllowed: "Pick many" }} />);
    expect(customHtml).toContain("Pick many");

    const zhHtml = renderToStaticMarkup(<CardView card={seg.card} messages={ZH_CARD_MESSAGES} />);
    expect(zhHtml).toContain("可多选");
  });

  it("supports custom renderMarkdown and falls back cleanly without one", () => {
    const parsed = parseReply('<card title="Report" subtitle="Sub **bold**">\nParagraph **strong**\n</card>');
    const seg = parsed.segments[0];
    if (!seg || seg.type !== "card") throw new Error("expected card");

    const plainHtml = renderToStaticMarkup(<CardView card={seg.card} />);
    expect(plainHtml).toContain("Sub **bold**");
    expect(plainHtml).toContain("Paragraph **strong**");

    const customHtml = renderToStaticMarkup(
      <CardView
        card={seg.card}
        renderMarkdown={({ text, className }) => <div className={`custom-md ${className ?? ""}`}>MD:{text}</div>}
      />,
    );
    expect(customHtml).toContain("custom-md qs");
    expect(customHtml).toContain("MD:Paragraph **strong**");
  });

  it("sends badges and calculated values through a Markdown renderer that draws badges", () => {
    const seg = parseReply('<card title="Checks">\n<input name="n" label="Seats" type="number" default="3" />\n- Blood: <badge tone="success">fine</badge>\n- Total: **{n * 2}** seats\n- Note: <badge>{n} left</badge>\n</card>').segments[0];
    if (!seg || seg.type !== "card") throw new Error("expected card");
    const seen: string[] = [];
    const show = (markdownBadges?: boolean) => {
      seen.length = 0;
      return renderToStaticMarkup(<CardView card={seg.card} markdownBadges={markdownBadges} renderMarkdown={({ text }) => (seen.push(text), <i>{text}</i>)} />);
    };
    show(true);
    expect(seen).toContain('- Blood: <badge tone="success">fine</badge>\n- Total: **6** seats\n- Note: <badge>3 left</badge>');
    // A renderer that has not said so gets the finished badges, as before.
    expect(show()).toContain('hc-badge');
    expect(seen).toEqual([]);
  });

  it("breaks lines and draws inline marks in table cells", () => {
    const card = {
      header: { title: "Venues" },
      body: { elements: [{ tag: "table", columns: [{ name: "a", display_name: "Venue" }, { name: "b", display_name: "Gear" }], rows: [
        { a: "Riverside<br>(first choice)", b: "`Type B` risers <br/> **4** rooms" },
        { a: "Hall_2 <b>x</b>", b: { tag: "text_with_badges", parts: ["Six<br>rows", { tag: "badge", text: "New" }] } },
      ] }] },
    };
    const html = renderToStaticMarkup(<CardView record={{ id: "t", card, status: "open" } as any} />);
    expect(html).toContain("Riverside\n(first choice)");
    expect(html).toContain("<code>Type B</code> risers\n<strong>4</strong> rooms");
    expect(html).toContain("Six\nrows");
    expect(html).toContain("Hall_2 &lt;b&gt;x&lt;/b&gt;");
    expect(html).not.toContain("&lt;br");
  });

  it("renders all semantic display components (stat, badge, item, progress, share, trend, bars, timeline, callout, table, columns, details)", () => {
    const reply = `<card title="Operations Snapshot" subtitle="Weekly check" badge="Healthy" tone="success">
<stat label="Revenue" value="$12,400" note="+8%" tone="good" trend="100,110,120,124" />
<stat label="Errors" value="3" tone="bad" />
<progress label="Rollout" steps="Build|Canary|All" current="2" />
<progress label="Checks" value="8" total="10" />
<share title="Budget" unit="$" total-label="Total">
  <part label="Compute" value="600" />
  <part label="Storage" value="300" />
  <part label="Network" value="100" />
</share>
<share style="bar" unit="h">
  <part label="Design" value="6" sub="Wireframes" />
  <part label="Build" value="14" />
</share>
<trend title="Requests" unit="req" labels="Mon|Tue|Wed|Thu" values="80|95|88|110" />
<bars title="Regions" unit="ms" sort="desc">
  <part label="US-East" value="42" />
  <part label="EU-West" value="65" />
</bars>
<timeline title="Events">
  <event time="10:00" title="Deploy started" tone="active" />
  <event time="10:15" title="Verified" tone="success" />
</timeline>
<item icon="doc" title="Invoice.pdf" sub="Paid" badge="Done" tone="success" />
<item icon="alert" title="Latency spike" value="140 ms" />
<callout tone="warning" title="Heads up">Check limits before scaling.</callout>

| Service | Latency | Status |
| --- | ---: | --- |
| API | 42 ms | <badge tone="success">OK</badge> |

<columns weights="2 1">
<col>Left col</col>
<col>Right col</col>
</columns>

<details>
<summary>More details</summary>
Hidden text
</details>
</card>`;
    const parsed = parseReply(reply);
    expect(parsed.issues).toEqual([]);
    const seg = parsed.segments[0];
    if (!seg || seg.type !== "card") throw new Error("expected card");
    expect(validateCard(seg.card).ok).toBe(true);

    const html = renderToStaticMarkup(<CardView card={seg.card} />);
    expect(html).toContain("hc-stats");
    expect(html).toContain("hc-spark");
    expect(html).toContain("hc-progress-steps");
    expect(html).toContain("hc-progress-count-mode");
    expect(html).toContain("hc-share-ring");
    expect(html).toContain("hc-share-bar");
    expect(html).toContain(SHARE_COLORS[0]);
    expect(html).toContain("hc-trend-line");
    expect(html).toContain("hc-bars");
    expect(html).toContain("hc-timeline");
    expect(html).toContain("hc-items");
    expect(html).toContain("hc-callout-warning");
    expect(html).toContain('<td class="num"><span>42 ms</span></td>');
    expect(html).toContain("hc-columns");
    expect(html).toContain("hc-collapse");
  });

  it("renders question card, live card, quick choice, and expired/done states", () => {
    const questionCard = parseReply('<card title="Confirm"><choice name="slot" label="Slot" options="AM|PM" required /><button primary submit>Book</button></card>').segments[0];
    const liveCard = parseReply('<card title="Checklist"><toggle name="a" label="Pack charger" /><input name="note" label="Note" /></card>').segments[0];
    const quickCard = parseReply('<card title="Pick one"><choice name="env" label="Target" options="Staging|Prod" /></card>').segments[0];
    if (questionCard?.type !== "card" || liveCard?.type !== "card" || quickCard?.type !== "card") throw new Error("expected cards");

    const liveHtml = renderToStaticMarkup(
      <CardView record={{ card: liveCard.card, status: "open", values: { a: true, note: "USB-C" } }} />,
    );
    expect(liveHtml).toContain('value="USB-C"');
    expect(liveHtml).toContain('checked=""');
    expect(liveHtml).not.toContain("hc-done-badge");

    const quickHtml = renderToStaticMarkup(<CardView card={quickCard.card} />);
    expect(quickHtml).toContain("hc-quick-choices");
    expect(quickHtml).toContain(">Staging</button>");
    expect(quickHtml).toContain(">Prod</button>");

    const expiredRecord: CardState = {
      card: questionCard.card,
      status: "done",
      feedback: { unavailable: "Expired" },
    };
    const expiredHtml = renderToStaticMarkup(<CardView record={expiredRecord} />);
    expect(expiredHtml).toContain("hc-ended-tag");
    expect(expiredHtml).toContain("Expired");
    expect(expiredHtml).toContain("hc-disabled");
  });

  it("renders InlineCardMessage with interleaved text and cards, including streaming skeletons", () => {
    const full = 'Here is the summary.\n\n<card title="Metrics"><stat label="Active" value="42" /></card>\n\nAnything else?';
    const html = renderToStaticMarkup(
      <InlineCardMessage
        text={full}
        renderText={(txt) => <p className="bubble">{txt}</p>}
      />,
    );
    const firstBubble = html.indexOf('<p class="bubble">Here is the summary.</p>');
    const cardIdx = html.indexOf('class="hc');
    const secondBubble = html.indexOf('<p class="bubble">Anything else?</p>');
    expect(firstBubble).toBeGreaterThanOrEqual(0);
    expect(cardIdx).toBeGreaterThan(firstBubble);
    expect(secondBubble).toBeGreaterThan(cardIdx);

    const streamingHtml = renderToStaticMarkup(
      <InlineCardMessage text={'Working...\n\n<card>\n<stat label="A" value="1" />'} streaming />,
    );
    expect(streamingHtml).toContain("hc-skeleton");
    expect(streamingHtml).toContain("hc-skeleton-title");
    expect(streamingHtml).toContain("hc-disabled");
  });

  it("aligns records by card digest even after inserting a new card ahead of an existing one", () => {
    const originalCard = '<card title="Follow-up"><input name="note" label="Note" /><button primary submit action="save">Save</button></card>';
    const originalSeg = parseReply(originalCard).segments.find((s) => s.type === "card");
    if (!originalSeg || originalSeg.type !== "card") throw new Error("expected card");

    const submittedRecord: CardState = {
      card: originalSeg.card,
      source: { itemId: "msg-1", cardIndex: 0, digest: originalSeg.digest },
      status: "done",
      result: { action: { tag: "button", action: "save" }, buttonText: "Save", values: { note: "Kept across shift" } },
    };

    const recordsByDigest: Record<string, CardState> = {
      [originalSeg.digest]: submittedRecord,
    };

    const shiftedReply = `<card title="Inserted Banner"><stat label="New" value="1" /></card>\n\n${originalCard}`;
    const html = renderToStaticMarkup(<InlineCardMessage text={shiftedReply} records={recordsByDigest} />);

    // Inserted card renders cleanly without inheriting the submitted badge
    expect(html).toContain("Inserted Banner");
    // Original card (now at index 1) still matches its digest record and renders as submitted
    expect(html).toContain("Follow-up");
    expect(html).toContain(DEFAULT_CARD_MESSAGES.submitted);
    expect(html).toContain("Kept across shift");
    expect(html.match(new RegExp(DEFAULT_CARD_MESSAGES.submitted, "g"))).toHaveLength(1);

    // replyPlainText aligns digest records the same way
    const plain = replyPlainText(shiftedReply, recordsByDigest);
    expect(plain).toContain("Inserted Banner");
    expect(plain).toContain("Kept across shift");

    // Frozen record aligned by digest displays its unavailable reason
    const frozenRecord = freezeCard({ card: originalSeg.card, status: "open" }, "Superseded by user reply");
    const frozenHtml = renderToStaticMarkup(
      <InlineCardMessage text={shiftedReply} records={{ [originalSeg.digest]: frozenRecord }} />,
    );
    expect(frozenHtml).toContain("hc-ended-tag");
    expect(frozenHtml).toContain("Superseded by user reply");
  });

  it("ships scoped styles.css with --siu-* light and dark defaults", () => {
    const css = readFileSync(new URL("../styles.css", import.meta.url), "utf8");
    expect(css).toContain("--siu-bg");
    expect(css).toContain("--siu-text");
    expect(css).toContain("--siu-r-card");
    expect(css).toContain("--siu-fs-base");
    expect(css).toContain('[data-theme="dark"]');
    expect(css).toContain(".hc > .qs + .hc-elements { margin-top: var(--_siu-sp-8); }");
    expect(css).toContain(".hc .hc-columns { flex-direction: column; gap: var(--_siu-sp-7); }");
  });

  it("renders new icons, maps invented names, falls back to neutral dots with no empty slots, and calls host renderIcon first", () => {
    // Every icon in CARD_ICONS has a bundled SVG path
    for (const name of CARD_ICONS) {
      expect(isCardIconName(name), name).toBe(true);
      expect(CARD_ICON_PATHS[name], name).toBeTruthy();
    }

    // Mix of known, new (spark/search/tag), aliased (apps/github/plugin/rule), prefixed (fa-info-circle/_file), and unknown (icon/siren)
    const reply = `<card title="Icons">
<stats>
  <stat icon="spark" label="Highlights" value="14" />
  <stat icon="siren" label="Alerts" value="2" />
</stats>
<item icon="doc" title="Known" />
<item icon="spark" title="Spark" />
<item icon="search" title="Search" />
<item icon="tag" title="Tag" />
<item icon="apps" title="Apps" />
<item icon="github" title="GitHub" />
<item icon="plugin" title="Plugin" />
<item icon="rule" title="Rule" />
<item icon="fa-info-circle" title="Info" />
<item icon="_file" title="File" />
<item icon="icon" title="IconPlaceholder" />
<item icon="siren" title="Siren" />
</card>`;
    const parsed = parseReply(reply);
    const seg = parsed.segments.find((s) => s.type === "card");
    if (!seg || seg.type !== "card") throw new Error("expected card");
    expect(validateCard(seg.card).ok).toBe(true);

    const html = renderToStaticMarkup(<InlineCardMessage text={reply} />);
    // Every item (12 items) gets an icon container — zero blank slots
    expect(html.match(/class="hc-item-ic"/g)).toHaveLength(12);
    // 3 truly unknown icons (stat siren + item icon + item siren) render as neutral fallback dots
    expect(html.match(/hc-icon-fallback/g)).toHaveLength(3);
    // New icons render their bundled SVG paths
    expect(html).toContain(CARD_ICON_PATHS.spark);
    expect(html).toContain(CARD_ICON_PATHS.search);
    expect(html).toContain(CARD_ICON_PATHS.tag);

    // Host renderIcon receives unknown names first; null/undefined falls back to neutral dot
    const seen: string[] = [];
    const customHtml = renderToStaticMarkup(
      <InlineCardMessage
        text={reply}
        renderIcon={(name) => {
          seen.push(name);
          if (name === "siren") return <span className="host-siren">!</span>;
          return null;
        }}
      />,
    );
    expect(seen).toContain("siren");
    expect(seen).toContain("icon");
    // Two "siren" icons (stat + item) handled by host; remaining unknown "icon" falls back to neutral dot
    expect(customHtml.match(/class="host-siren"/g)).toHaveLength(2);
    expect(customHtml.match(/hc-icon-fallback/g)).toHaveLength(1);
  });
});
