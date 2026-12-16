import { describe, expect, it } from "vitest";
import {
  applyCardAction,
  applyCardValues,
  cardPhase,
  CUSTOM_OPTION_VALUE,
  parseReply,
  prepareCardActions,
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
