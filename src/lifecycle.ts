import type { CardState } from "./types.js";
import type { ReplySegment } from "./inline-cards.js";

/** Lifecycle phase of a parsed/rendered card. */
export type CardPhase = "streaming" | "editable" | "submitted" | "frozen" | "degraded";

/** Minimal card segment shape accepted by `cardPhase`. */
export type CardPhaseSegment = Pick<
  Extract<ReplySegment, { type: "card" }>,
  "streaming" | "closed" | "interactionBroken" | "degraded" | "replyStreaming"
>;

export interface CardPhaseOptions {
  /** True while the surrounding reply is still streaming. */
  streaming?: boolean;
  /** True while the host holds this card in its streaming look (e.g. during repair). */
  held?: boolean;
  /** Zero-based card indices held by the host; paired with `cardIndex`. */
  holdCards?: readonly number[];
  /** Zero-based card index within the reply, used together with `holdCards`. */
  cardIndex?: number;
}

/**
 * Determines the current lifecycle phase of a card from its parsed segment,
 * optional stateful record, and streaming/hold options.
 */
export function cardPhase(
  segment: CardPhaseSegment | null | undefined,
  record?: (Partial<CardState> & Pick<CardState, "status">) | null,
  options?: CardPhaseOptions,
): CardPhase {
  const held = Boolean(
    options?.held ||
    (options?.cardIndex !== undefined && options.holdCards?.includes(options.cardIndex)),
  );
  if (held || options?.streaming || segment?.streaming || segment?.replyStreaming) {
    return "streaming";
  }
  if (segment?.degraded || segment?.interactionBroken) {
    return "degraded";
  }
  const unavailable = Boolean(record?.feedback?.unavailable?.trim());
  if (record?.status === "done") {
    if (!record.result || record.result.action?.kind === "ended" || unavailable) {
      return "frozen";
    }
    return "submitted";
  }
  if (unavailable) {
    return "frozen";
  }
  return "editable";
}
