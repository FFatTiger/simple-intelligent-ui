import { describe, expect, it } from "vitest";
import { cardPhase, parseReply, type CardState, type ReplySegment } from "../src/index.ts";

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
