import { describe, expect, it, vi } from "vitest";
import {
  applyCardAction,
  applyCardValues,
  cardAnswerText,
  cardPhase,
  CUSTOM_OPTION_VALUE,
  freezeCard,
  parseReply,
  prepareCardActions,
  repairReply,
  replyHistoryText,
  type CardState,
  type ReplySegment,
} from "../src/index.ts";

type CardSegment = Extract<ReplySegment, { type: "card" }>;

function firstCard(text: string, streaming = false): CardSegment {
  const seg = parseReply(text, { streaming }).segments.find((s): s is CardSegment => s.type === "card");
  if (!seg) throw new Error("expected card segment");
  return seg;
}

describe("cardPhase", () => {
  const validReply =
    '<card title="Confirm"><choice name="slot" label="Slot" options="AM|PM" required /><button primary submit action="book">Book</button></card>';

  it("returns streaming while reply or card is streaming or held", () => {
    const partial = firstCard('<card title="Confirm"><choice name="slot" options="AM|PM"', true);
    expect(cardPhase(partial)).toBe("streaming");

    const closedInStream = firstCard(`${validReply}\nMore text`, true);
    expect(cardPhase(closedInStream)).toBe("streaming");

    const done = firstCard(validReply);
    expect(cardPhase(done, undefined, { streaming: true })).toBe("streaming");
    expect(cardPhase(done, undefined, { held: true })).toBe("streaming");
    expect(cardPhase(done, undefined, { holdCards: [0], cardIndex: 0 })).toBe("streaming");
    expect(cardPhase(done, undefined, { holdCards: [1], cardIndex: 0 })).toBe("editable");

    // Streaming/held wins even when a completed or degraded card is supplied
    const submitted: CardState = {
      card: done.card,
      status: "done",
      result: { action: { tag: "button" }, buttonText: "Book" },
    };
    expect(cardPhase(done, submitted, { held: true })).toBe("streaming");
  });

  it("returns degraded for visibly degraded cards", () => {
    const broken = firstCard('<card title="Form"><choice name="x" label="Pick" options="" /><button primary submit>OK</button></card>');
    expect(broken.degraded).toBe(true);
    expect(cardPhase(broken)).toBe("degraded");
  });

  it("distinguishes editable, submitted, and frozen records", () => {
    const seg = firstCard(validReply);
    expect(cardPhase(seg)).toBe("editable");
    expect(cardPhase(seg, { card: seg.card, status: "open" })).toBe("editable");

    expect(
      cardPhase(seg, {
        card: seg.card,
        status: "done",
        result: { action: { tag: "button" }, buttonText: "Book", values: { slot: "AM" } },
      }),
    ).toBe("submitted");

    expect(
      cardPhase(seg, {
        card: seg.card,
        status: "done",
        feedback: { unavailable: "Expired" },
      }),
    ).toBe("frozen");

    expect(
      cardPhase(seg, {
        card: seg.card,
        status: "done",
        result: { action: { kind: "ended" } },
      }),
    ).toBe("frozen");

    expect(
      cardPhase(seg, {
        card: seg.card,
        status: "open",
        feedback: { unavailable: "Offline" },
      }),
    ).toBe("frozen");
  });
});

describe("applyCardValues", () => {
  const formReply = [
    '<card title="Order">',
    '<choice name="flavor" label="Flavor" options="Mild|Spicy" allow-custom required />',
    '<input name="note" label="Note" />',
    '<toggle name="napkins" label="Napkins" checked />',
    '<button primary submit action="order">Submit</button>',
    "</card>",
  ].join("\n");

  it("merges draft values, increments version, and prunes stale custom values", () => {
    const seg = firstCard(formReply);
    const open: CardState = { card: seg.card, status: "open", version: 0 };

    const first = applyCardValues(
      open,
      seg.card,
      { values: { flavor: CUSTOM_OPTION_VALUE, flavor__custom: "Extra garlic", note: "Ring bell" }, version: 0 },
      { now: "2026-12-16T10:00:00.000Z" },
    );
    expect("record" in first).toBe(true);
    if (!("record" in first)) throw new Error("expected record");
    expect(first.record.version).toBe(1);
    expect(first.record.values).toEqual({
      flavor: CUSTOM_OPTION_VALUE,
      flavor__custom: "Extra garlic",
      note: "Ring bell",
    });
    expect(first.record.valuesEditedAt?.flavor__custom).toBe("2026-12-16T10:00:00.000Z");
    // Original record is never mutated
    expect(open.values).toBeUndefined();

    // Switching back to a preset option prunes flavor__custom
    const second = applyCardValues(
      first.record,
      seg.card,
      { values: { flavor: "Mild", unknown_field: "ignored", napkins: "not-a-bool" }, version: 1 },
      { now: "2026-12-16T10:01:00.000Z" },
    );
    expect("record" in second).toBe(true);
    if (!("record" in second)) throw new Error("expected record");
    expect(second.record.version).toBe(2);
    expect(second.record.values).toEqual({ flavor: "Mild", note: "Ring bell" });
    expect(second.record.valuesEditedAt?.flavor__custom).toBeUndefined();
  });

  it("returns conflict on version mismatch or already-done card", () => {
    const seg = firstCard(formReply);
    const v2: CardState = { card: seg.card, status: "open", version: 2, values: { note: "Latest" } };
    const stale = applyCardValues(v2, seg.card, { values: { note: "Old" }, version: 1 });
    expect(stale).toEqual({ conflict: v2 });

    const done: CardState = { card: seg.card, status: "done", version: 3 };
    expect(applyCardValues(done, seg.card, { values: { note: "Edit" } })).toEqual({ conflict: done });
  });
});

describe("applyCardAction", () => {
  const formReply = [
    '<card title="Booking">',
    '<input name="guest" label="Guest" required />',
    '<choice name="room" label="Room" options="Standard|Suite" allow-custom required />',
    '<date name="checkin" label="Check-in" required />',
    '<slider name="nights" label="Nights" min="1" max="7" default="2" />',
    '<toggle name="breakfast" label="Breakfast" checked />',
    '<button primary submit action="book">Confirm</button>',
    '<button action="cancel">Cancel</button>',
    "</card>",
  ].join("\n");

  it("submits valid form actions, cleans stale custom values, and rejects duplicate submits", () => {
    const rawSeg = firstCard(formReply);
    const { card, actions } = prepareCardActions(rawSeg.card);
    const open: CardState = {
      card,
      actions,
      status: "open",
      version: 1,
      values: { room: CUSTOM_OPTION_VALUE, room__custom: "Penthouse" },
    };

    const res = applyCardAction(
      open,
      card,
      {
        action: { tag: "button", action: "book" },
        action_id: actions[0]!.id,
        version: 1,
        form_value: {
          guest: "Ada",
          room: "Suite",
          room__custom: "Penthouse",
          checkin: "2026-12-20",
          nights: 3,
          breakfast: true,
        },
      },
      { now: "2026-12-16T10:05:00.000Z" },
    );
    expect("record" in res).toBe(true);
    if (!("record" in res)) throw new Error("expected record");
    expect(res.record.status).toBe("done");
    expect(res.record.version).toBe(2);
    expect(res.record.result).toMatchObject({
      actionId: actions[0]!.id,
      buttonText: "Confirm",
      actionName: "book",
      values: {
        guest: "Ada",
        room: "Suite",
        checkin: "2026-12-20",
        nights: 3,
        breakfast: true,
      },
    });
    expect(res.record.values).not.toHaveProperty("room__custom");

    // Duplicate submit returns conflict with the already-done record
    const dup = applyCardAction(res.record, card, {
      action: { tag: "button", action: "book" },
      action_id: actions[0]!.id,
    });
    expect(dup).toEqual({ conflict: res.record });
  });

  it("detects version conflicts and respects isSameClientVersion", () => {
    const seg = firstCard(formReply);
    const open: CardState = { card: seg.card, status: "open", version: 3, values: { guest: "Remote" } };

    const conflict = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "cancel" },
      version: 2,
      clientId: "tab-a",
    });
    expect(conflict).toEqual({ conflict: open });

    const allowed = applyCardAction(
      open,
      seg.card,
      {
        action: { tag: "button", action: "cancel" },
        version: 2,
        clientId: "tab-a",
      },
      { isSameClientVersion: (cv, cur, cid) => cv === 2 && cur === 3 && cid === "tab-a" },
    );
    expect("record" in allowed).toBe(true);
  });

  it("enforces required fields on submit buttons but not on non-submit buttons", () => {
    const seg = firstCard(formReply);
    const open: CardState = { card: seg.card, status: "open", version: 0 };

    const missing = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "book" },
      form_value: { guest: "Ada" },
    });
    expect("error" in missing).toBe(true);
    if ("error" in missing) expect(missing.error).toContain("room");

    const emptyCustom = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "book" },
      form_value: { guest: "Ada", room: CUSTOM_OPTION_VALUE, room__custom: "   ", checkin: "2026-12-20" },
    });
    expect("error" in emptyCustom).toBe(true);
    if ("error" in emptyCustom) expect(emptyCustom.error).toContain("room");

    const cancelled = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "cancel" },
    });
    expect("record" in cancelled).toBe(true);
    if ("record" in cancelled) expect(cancelled.record.result?.buttonText).toBe("Cancel");
  });

  it("rejects nonexistent actions and invalid field values", () => {
    const seg = firstCard(formReply);
    const open: CardState = { card: seg.card, status: "open", version: 0 };

    const noAction = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "nonexistent" },
    });
    expect("error" in noAction).toBe(true);

    const badDate = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "book" },
      form_value: { guest: "Ada", room: "Suite", checkin: "2026-02-30" },
    });
    expect("error" in badDate).toBe(true);
  });

  it("handles quick-choice preset and custom options", () => {
    const seg = firstCard('<card title="Format"><choice name="fmt" label="Format" options="Summary|CSV" allow-custom /></card>');
    const { card, actions } = prepareCardActions(seg.card);
    const open: CardState = { card, actions, status: "open", version: 0 };

    const preset = applyCardAction(open, card, {
      action: { tag: "select_static", name: "fmt", option: "CSV" },
    });
    expect("record" in preset).toBe(true);
    if ("record" in preset) {
      expect(preset.record.status).toBe("done");
      expect(preset.record.result?.values).toEqual({ fmt: "CSV" });
      expect(preset.record.result?.fields).toEqual({ fmt: "CSV" });
    }

    const emptyCustom = applyCardAction(open, card, {
      action: { tag: "select_static", name: "fmt", option: CUSTOM_OPTION_VALUE },
      form_value: { fmt__custom: " " },
    });
    expect("error" in emptyCustom).toBe(true);

    const custom = applyCardAction(open, card, {
      action: { tag: "select_static", name: "fmt", option: CUSTOM_OPTION_VALUE },
      form_value: { fmt__custom: "JSON lines" },
    });
    expect("record" in custom).toBe(true);
    if ("record" in custom) {
      expect(custom.record.result?.values).toEqual({ fmt: CUSTOM_OPTION_VALUE, fmt__custom: "JSON lines" });
      expect(custom.record.result?.fields).toEqual({ fmt: "JSON lines" });
    }
  });
});

describe("cardAnswerText", () => {
  it("formats button-only and item-button receipts in zh and en", () => {
    const simpleSeg = firstCard('<card title="确认"><button primary action="ok">确定</button></card>');
    const simpleDone = applyCardAction(
      { card: simpleSeg.card, status: "open" },
      simpleSeg.card,
      { action: { tag: "button", action: "ok" } },
    );
    if (!("record" in simpleDone)) throw new Error("expected record");
    expect(cardAnswerText(simpleSeg.card, simpleDone.record, { locale: "zh" })).toBe(
      "用户在卡片「确认」上点了「确定」（动作：ok）。",
    );
    expect(cardAnswerText(simpleSeg.card, simpleDone.record, { locale: "en" })).toBe(
      'User clicked "确定" (action: ok) on card "确认".',
    );

    const itemSeg = firstCard(
      '<card title="账单"><item title="冷链账单异常" sub="多计 420 元"><button action="dispute">发起核对</button></item></card>',
    );
    const { card: itemCard, actions: itemActions } = prepareCardActions(itemSeg.card);
    const itemDone = applyCardAction(
      { card: itemCard, actions: itemActions, status: "open" },
      itemCard,
      { action: { tag: "button" }, action_id: itemActions[0]!.id },
    );
    if (!("record" in itemDone)) throw new Error("expected record");
    expect(cardAnswerText(itemCard, itemDone.record, { locale: "zh" })).toBe(
      "用户在卡片「账单」的条目「冷链账单异常」上点了「发起核对」（动作：dispute）。",
    );
    expect(cardAnswerText(itemCard, itemDone.record, { locale: "en" })).toBe(
      'User clicked "发起核对" (action: dispute) on item "冷链账单异常" on card "账单".',
    );
  });

  it("formats full form fields, custom options, multiline fences, and calc results matching history labels", () => {
    const reply = [
      '<card title="订餐">',
      '<input name="customer" label="姓名" required />',
      '<choice name="spice" label="口味" options="不辣|微辣|重辣" />',
      '<choice name="toppings" label="配料" options="香菜|蒜泥|花生" multiple />',
      '<choice name="extra" label="其他" options="无|加饭" allow-custom />',
      '<toggle name="utensils" label="餐具" />',
      '<slider name="qty" label="份数" min="1" max="10" unit="份" default="2" />',
      '<rating name="score" label="评分" />',
      '<input name="note" label="备注" type="multiline" />',
      '<input name="coupon" label="优惠码" />',
      '<calc name="total" value="{qty * 21}" />',
      '<button primary submit action="order">提交</button>',
      "</card>",
    ].join("\n");
    const seg = firstCard(reply);
    const open: CardState = { card: seg.card, status: "open", version: 0 };
    const submitted = applyCardAction(open, seg.card, {
      action: { tag: "button", action: "order" },
      form_value: {
        customer: "张三",
        spice: "微辣",
        toppings: ["香菜", "蒜泥"],
        extra: CUSTOM_OPTION_VALUE,
        extra__custom: "不要葱",
        utensils: true,
        qty: 2,
        score: 4,
        note: "第一行\n带 ``` 三反引号\n第三行",
        coupon: "",
      },
    });
    if (!("record" in submitted)) throw new Error("expected record");

    const zh = cardAnswerText(seg.card, submitted.record, { locale: "zh" });
    expect(zh).toBe(
      [
        "用户在卡片「订餐」上点了「提交」（动作：order），填写的内容：",
        "- 姓名：张三",
        "- 口味：微辣",
        "- 配料：香菜、蒜泥",
        "- 其他：不要葱",
        "- 餐具：开",
        "- 份数：2 份",
        "- 评分：4/5",
        "- 备注：",
        "  ````text",
        "  第一行",
        "  带 ``` 三反引号",
        "  第三行",
        "  ````",
        "- 优惠码：（没填）",
        "- 计算结果：total=42",
      ].join("\n"),
    );

    const en = cardAnswerText(seg.card, submitted.record, { locale: "en" });
    expect(en).toBe(
      [
        'User clicked "提交" (action: order) on card "订餐" with values:',
        "- 姓名: 张三",
        "- 口味: 微辣",
        "- 配料: 香菜, 蒜泥",
        "- 其他: 不要葱",
        "- 餐具: On",
        "- 份数: 2 份",
        "- 评分: 4/5",
        "- 备注:",
        "  ````text",
        "  第一行",
        "  带 ``` 三反引号",
        "  第三行",
        "  ````",
        "- 优惠码: (empty)",
        "- Calculated: total=42",
      ].join("\n"),
    );

    // Same card title & field labels as replyHistoryText
    const history = replyHistoryText(reply);
    expect(history).toContain("卡片「订餐」");
    expect(history).toContain("姓名");
    expect(zh).toContain("卡片「订餐」");
    expect(zh).toContain("- 姓名：");
  });

  it("formats quick-choice preset and custom selections in zh and en", () => {
    const seg = firstCard(
      '<card title="选格式"><choice name="fmt" label="格式" options="简洁摘要|完整表格" allow-custom /></card>',
    );
    const preset = applyCardAction(
      { card: seg.card, status: "open" },
      seg.card,
      { action: { tag: "select_static", name: "fmt", option: "简洁摘要" } },
    );
    if (!("record" in preset)) throw new Error("expected record");
    expect(cardAnswerText(seg.card, preset.record, { locale: "zh" })).toBe(
      "用户在卡片「选格式」的「格式」里选了「简洁摘要」。",
    );
    expect(cardAnswerText(seg.card, preset.record, { locale: "en" })).toBe(
      'User selected "简洁摘要" for "格式" on card "选格式".',
    );

    const custom = applyCardAction(
      { card: seg.card, status: "open" },
      seg.card,
      { action: { tag: "select_static", name: "fmt", option: CUSTOM_OPTION_VALUE }, form_value: { fmt__custom: "Markdown 表格" } },
    );
    if (!("record" in custom)) throw new Error("expected record");
    expect(cardAnswerText(seg.card, custom.record, { locale: "zh" })).toBe(
      "用户在卡片「选格式」的「格式」里选了「Markdown 表格」。",
    );
    expect(cardAnswerText(seg.card, custom.record, { locale: "en" })).toBe(
      'User selected "Markdown 表格" for "格式" on card "选格式".',
    );
  });

  it("returns empty string for open or ended records", () => {
    const seg = firstCard('<card title="确认"><button primary>好</button></card>');
    expect(cardAnswerText(seg.card, { status: "open" })).toBe("");
    expect(cardAnswerText(seg.card, { status: "done" })).toBe("");
    expect(cardAnswerText(seg.card, { status: "done", result: { action: { kind: "ended" } } })).toBe("");
  });
});

describe("freezeCard", () => {
  const seg = firstCard('<card title="Confirm"><input name="note" label="Note" /><button primary submit action="go">Go</button></card>');

  it("freezes an open card, sets unavailable reason, and blocks later actions or draft edits", () => {
    const open: CardState = { card: seg.card, status: "open", version: 1, values: { note: "draft" } };
    const frozen = freezeCard(open, "Replied in chat instead", { now: "2026-12-16T10:15:00.000Z" });

    expect(frozen.status).toBe("done");
    expect(frozen.version).toBe(2);
    expect(frozen.feedback?.unavailable).toBe("Replied in chat instead");
    expect(frozen.updatedAt).toBe("2026-12-16T10:15:00.000Z");
    expect(open.status).toBe("open");
    expect(open.feedback).toBeUndefined();

    expect(cardPhase(seg, frozen)).toBe("frozen");
    expect(cardAnswerText(seg.card, frozen, { locale: "en" })).toBe("");

    // Submitting or saving values after freeze returns conflict
    expect(applyCardAction(frozen, seg.card, { action: { tag: "button", action: "go" } })).toEqual({ conflict: frozen });
    expect(applyCardValues(frozen, seg.card, { values: { note: "more" } })).toEqual({ conflict: frozen });
  });

  it("leaves already-done records untouched", () => {
    const submitted = applyCardAction({ card: seg.card, status: "open", version: 0 }, seg.card, {
      action: { tag: "button", action: "go" },
    });
    if (!("record" in submitted)) throw new Error("expected record");
    expect(freezeCard(submitted.record, "Timed out")).toBe(submitted.record);
  });
});

describe("repairReply", () => {
  const brokenSingle = [
    "先看一下这周的安排。",
    "",
    '<card title="周末菜单">',
    '<item title="周六" sub="番茄炒蛋" />',
    '<item title="周日" sub="红烧肉配',
    "",
    "菜单先这样，下面挑一个主食。",
    "",
    '<card title="主食"><choice name="staple" label="主食" options="米饭|面条" /><button primary submit>定了</button></card>',
  ].join("\n");

  it("repairs a degraded card in place and preserves surrounding prose", async () => {
    const ask = vi.fn(async (prompt: string, index: number) => {
      expect(index).toBe(0);
      expect(prompt).toContain("周末菜单");
      return '好的：\n<card title="周末菜单">\n<item title="周六" sub="番茄炒蛋" />\n<item title="周日" sub="红烧肉配米饭" />\n</card>';
    });
    const result = await repairReply(brokenSingle, ask);
    expect(ask).toHaveBeenCalledTimes(1);
    expect(result.repaired).toEqual([0]);
    const parsed = parseReply(result.reply);
    expect(parsed.issues).toEqual([]);
    expect(parsed.segments.map((s) => s.type)).toEqual(["text", "card", "text", "card"]);
    expect(parsed.segments[0]).toMatchObject({ type: "text", text: "先看一下这周的安排。" });
    expect(parsed.segments[2]).toMatchObject({ type: "text", text: "菜单先这样，下面挑一个主食。" });
  });

  it("keeps the original reply when rewrite fails, throws, or returns invalid markup", async () => {
    const badAsk = vi.fn(async () => "我重写不了。");
    expect(await repairReply(brokenSingle, badAsk)).toEqual({ reply: brokenSingle, repaired: [] });

    const brokenRewriteAsk = vi.fn(async () => '<card title="周末菜单"><item title="周六" sub="未闭合 /></card>');
    expect(await repairReply(brokenSingle, brokenRewriteAsk)).toEqual({ reply: brokenSingle, repaired: [] });

    const throwingAsk = vi.fn(async () => {
      throw new Error("timeout");
    });
    expect(await repairReply(brokenSingle, throwingAsk)).toEqual({ reply: brokenSingle, repaired: [] });
  });

  it("skips repair when stopReason is abnormal", async () => {
    const ask = vi.fn(async () => '<card title="周末菜单"><stat label="A" value="1" /></card>');
    for (const stopReason of ["length", "aborted", "error"]) {
      const result = await repairReply(brokenSingle, ask, { stopReason });
      expect(result).toEqual({ reply: brokenSingle, repaired: [] });
    }
    expect(ask).not.toHaveBeenCalled();
  });

  it("replaces multiple degraded cards from back to front without corrupting earlier ranges", async () => {
    const multi = [
      "开头。",
      "",
      '<card title="卡一"><choice name="a" label="甲" options="" /><button primary submit>提交</button></card>',
      "",
      "中间文字。",
      "",
      '<card title="卡二"><stat label="正常" value="1" /></card>',
      "",
      "再来一张。",
      "",
      '<card title="卡三"><choice name="b" label="乙" options="" /><button primary submit>确定</button></card>',
      "",
      "结尾。",
    ].join("\n");

    const order: number[] = [];
    const result = await repairReply(multi, async (_prompt, index) => {
      order.push(index);
      if (index === 2) {
        return '<card title="卡三"><choice name="b" label="乙" options="一|二|三" /><button primary submit>确定</button></card>';
      }
      if (index === 0) {
        return '<card title="卡一"><choice name="a" label="甲" options="东|西" /><button primary submit>提交</button></card>';
      }
      return null;
    });

    // Processed back-to-front so earlier ranges stay valid
    expect(order).toEqual([2, 0]);
    expect(result.repaired).toEqual([0, 2]);
    const parsed = parseReply(result.reply);
    expect(parsed.issues).toEqual([]);
    const cardSegments = parsed.segments.filter((s): s is CardSegment => s.type === "card");
    expect(cardSegments).toHaveLength(3);
    expect(cardSegments.every((c) => !c.degraded)).toBe(true);
    expect(parsed.segments.filter((s) => s.type === "text").map((s) => s.text)).toEqual([
      "开头。",
      "中间文字。",
      "再来一张。",
      "结尾。",
    ]);
  });
});
