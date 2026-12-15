import { useMemo, useRef, useState } from "react";
import { parseReply, prepareCardActions, type Card, type CardActionRequest, type CardState } from "../src/index.js";
import { InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.js";
import { DemoMarkdown } from "./markdown.js";
import type { Lang } from "./strings.js";

export interface EventEntry {
  id: number;
  kind: "onAction" | "onValuesChange";
  time: string;
  payload: unknown;
}

/** Card state handling shared by the playground and the gallery tiles. */
export function useCardRecords(log?: (kind: EventEntry["kind"], payload: unknown) => void) {
  const [records, setRecords] = useState<Array<CardState | undefined>>([]);
  const revision = useRef(0);
  const [generation, setGeneration] = useState(0);
  const reset = () => { setRecords([]); setGeneration(++revision.current); };
  const onAction = (req: CardActionRequest, { cardIndex, card }: { cardIndex: number; card: Card }) => {
    if (generation !== revision.current) return;
    log?.("onAction", { cardIndex, ...req });
    setRecords((prev) => {
      const next = [...prev];
      const old = next[cardIndex];
      next[cardIndex] = {
        ...old,
        card,
        status: "done",
        values: { ...(old?.values ?? {}), ...(req.form_value ?? {}) },
        result: { action: req.action, actionId: req.action_id, buttonText: req.button_text, values: req.form_value },
      };
      return next;
    });
  };
  const onValuesChange = (delta: Record<string, unknown>, { cardIndex, card }: { cardIndex: number; card: Card }) => {
    if (generation !== revision.current) return;
    log?.("onValuesChange", { cardIndex, delta });
    setRecords((prev) => {
      const next = [...prev];
      const old = next[cardIndex];
      if (old?.status === "done") return prev;
      next[cardIndex] = { ...old, card, status: "open", values: { ...(old?.values ?? {}), ...delta }, valuesUpdatedAt: new Date().toISOString() };
      return next;
    });
  };
  return { records, generation, reset, onAction, onValuesChange };
}

export function Reply({ text, streaming, lang, cards }: { text: string; streaming?: boolean; lang: Lang; cards: ReturnType<typeof useCardRecords> }) {
  const prepared = useMemo(() => parseReply(text, { streaming }).segments.filter(s => s.type === "card").map(s =>
    !streaming && s.closed && !s.interactionBroken ? { ...prepareCardActions(s.card), status: "open" as const } : undefined), [text, streaming]);
  return (
    <InlineCardMessage
      key={cards.generation}
      text={text}
      streaming={streaming}
      records={prepared.map((record, i) => cards.records[i] ?? record)}
      messages={lang === "zh" ? ZH_CARD_MESSAGES : undefined}
      onAction={cards.onAction}
      onValuesChange={cards.onValuesChange}
      renderText={(t) => <DemoMarkdown className="d-text" text={t} />}
      renderMarkdown={({ text: t, className, inline }) => <DemoMarkdown className={className} text={t} inline={inline} />}
    />
  );
}
