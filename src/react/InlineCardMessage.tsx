import type { CardMotion } from "./motion.js";
import { CardThemeProvider, useMermaid } from "./theme.js";
import type { CardMermaidOption, CardStyle, CardStyles, CardClassNames } from "./theme.js";
import { splitMermaidMarkdown } from "./mermaid/fences.js";
import { LazyMermaidDiagram } from "./mermaid/LazyDiagram.js";
import { Fragment, useMemo, type ReactNode } from "react";
import { parseReply } from "../inline-cards.js";
import { cardPhase } from "../lifecycle.js";
import type { Card, CardActionRequest, CardState } from "../types.js";
import { CardRenderer, type CardActionOutcome, type CardMarkdownProps, type CardValuesOutcome, type CardViewProps } from "./CardView.js";
import type { CardMessages, CardTranslator } from "./messages.js";

export interface InlineCardMessageProps {
  /** Model reply text, possibly containing `<card>...</card>` blocks. */
  text: string;
  /** Set true while the reply is still streaming. */
  streaming?: boolean;
  /**
   * Zero-based cards to keep in their streaming look after the reply has ended, for
   * example while the host has the model rewrite a `degraded` card in the background.
   * They stay read-only and ignore `records` until the host drops them from this list.
   */
  holdCards?: readonly number[];
  /**
   * Optional stateful records aligned either by zero-based card index (array)
   * or by card source digest (`Record<digest, CardState>`).
   */
  records?: ReadonlyArray<CardState | undefined> | Readonly<Record<string, CardState | undefined>>;
  /** Called when the user triggers an action button or quick-choice option on a card. */
  onAction?: (
    request: CardActionRequest,
    context: { cardIndex: number; card: Card },
  ) => Promise<CardActionOutcome | void> | CardActionOutcome | void;
  /** Called (debounced) when the user edits fields on a card. */
  onValuesChange?: (
    delta: Record<string, unknown>,
    options: { keepalive?: boolean; cardIndex: number; card: Card },
  ) => Promise<CardValuesOutcome | void> | CardValuesOutcome | void;
  /** Custom renderer for text segments between cards (defaults to `<div style={{ whiteSpace: "pre-wrap" }}>`). */
  renderText?: (text: string, index: number) => ReactNode;
  /** Custom Markdown renderer passed into each CardView. */
  renderMarkdown?: (props: CardMarkdownProps) => ReactNode;
  /** Set when `renderMarkdown` draws `<badge>` tags itself. See `CardViewProps`. */
  markdownBadges?: boolean;
  /** Custom icon renderer override. */
  renderIcon?: (name: string, props: { size: number; w?: number; className?: string }) => ReactNode;
  /** Partial UI message overrides (English by default). */
  messages?: Partial<CardMessages>;
  /** Optional host i18n translator function. */
  t?: CardTranslator;
  /** Optional custom link handler. */
  onOpenUrl?: (url: string) => void;
  /** Extra CSS class applied to each rendered CardView. */
  initialValues?: ReadonlyArray<Record<string, unknown> | undefined>;
  disabledReason?: string;
  imagePolicy?: "auto" | "click";
  /** Open card images in the host's own viewer instead of the built-in lightbox. */
  onOpenImage?: CardViewProps["onOpenImage"];
  formulas?: boolean;
  hiddenExtraFieldKeys?: readonly string[];
  className?: string;
  style?: CardStyle;
  /** Host policy for all card segments in this message. */
  motion?: CardMotion;
  /** Enable or configure built-in Mermaid diagram rendering (default: true). */
  mermaid?: CardMermaidOption;
  /** Sparse, zero-based overrides, aligned with records, not text segments. */
  motionByCard?: Readonly<Record<number, CardMotion | undefined>>;
  cardStyle?: CardStyle;
  cardStyles?: CardStyles;
  cardClassNames?: CardClassNames;
  cardClassName?: string;
}

/**
 * Parses a model reply containing `<card>...</card>` tags and renders interleaved
 * text segments and interactive `<CardView />` cards in order.
 */
const BARE_MERMAID_SLOT = "__siu_bare_mermaid__";
const BARE_MERMAID_CARD: Card = {
  schema: "2.0",
  body: { elements: [{ tag: "markdown", content: BARE_MERMAID_SLOT }] },
};

export function InlineCardMessage({
  text,
  streaming = false,
  holdCards,
  records,
  onAction,
  onValuesChange,
  renderText,
  renderMarkdown,
  markdownBadges,
  renderIcon,
  messages,
  t,
  onOpenUrl,
  className,
  style,
  motion,
  motionByCard,
  mermaid,
  cardStyle,
  cardStyles,
  cardClassNames,
  initialValues,
  disabledReason,
  imagePolicy,
  onOpenImage,
  formulas,
  hiddenExtraFieldKeys,
  cardClassName,
}: InlineCardMessageProps) {
  const { segments } = useMemo(() => parseReply(text, { streaming }), [text, streaming]);
  const resolvedMermaid = useMermaid(mermaid);
  let cardIndex = 0;

  const content = (
    <>
      {segments.map((segment, segIdx) => {
        if (segment.type === "text") {
          const renderChunk = (chunk: string, idx: number) =>
            renderText ? renderText(chunk, idx) : <div style={{ whiteSpace: "pre-wrap" }}>{chunk}</div>;
          if (!resolvedMermaid.enabled) {
            return <Fragment key={`text-${segIdx}`}>{renderChunk(segment.text, segIdx)}</Fragment>;
          }
          const parsed = splitMermaidMarkdown(segment.text, { streaming });
          if (!parsed.hasMermaid && !parsed.pending) {
            return <Fragment key={`text-${segIdx}`}>{renderChunk(segment.text, segIdx)}</Fragment>;
          }
          let textPart = 0;
          let diagramPart = 0;
          return (
            <Fragment key={`text-${segIdx}`}>
              {parsed.segments.map((part) => {
                if (part.kind === "text") {
                  const key = `text-${segIdx}-${textPart++}`;
                  return <Fragment key={key}>{renderChunk(part.text, segIdx)}</Fragment>;
                }
                const dIdx = diagramPart++;
                const diagramStreaming = Boolean(streaming && !part.closed);
                return (
                  <CardThemeProvider key={`mermaid-${segIdx}-${dIdx}`} value={{ motion, mermaid }}>
                    <CardRenderer
                      hideHeader
                      streamingReply={Boolean(streaming)}
                      card={BARE_MERMAID_CARD}
                      readOnly={Boolean(streaming || !part.closed)}
                      formulas={false}
                      skeleton={diagramStreaming}
                      className={cardClassName}
                      style={cardStyle}
                      styles={cardStyles}
                      classNames={cardClassNames}
                      mermaid={false}
                      renderMarkdown={() => (
                        <LazyMermaidDiagram
                          source={part.source}
                          loadMermaid={resolvedMermaid.loadMermaid}
                          controls={resolvedMermaid.controls}
                          streaming={diagramStreaming}
                          lang={messages ? (messages.closePreview === "关闭预览" ? "zh" : "en") : undefined}
                        />
                      )}
                      renderIcon={renderIcon}
                      messages={messages}
                      t={t}
                      onOpenUrl={onOpenUrl}
                    />
                  </CardThemeProvider>
                );
              })}
            </Fragment>
          );
        }
        const idx = cardIndex++;
        const held = holdCards?.includes(idx) ?? false;
        const recordArray = Array.isArray(records) ? (records as ReadonlyArray<CardState | undefined>) : undefined;
        const recordMap = records && !recordArray ? (records as Readonly<Record<string, CardState | undefined>>) : undefined;
        const candidate = held
          ? undefined
          : recordArray
            ? recordArray[idx]
            : recordMap && Object.prototype.hasOwnProperty.call(recordMap, segment.digest)
              ? recordMap[segment.digest]
              : undefined;
        const mismatch = Boolean(
          candidate?.source &&
          (candidate.source.digest !== segment.digest || (!recordMap && candidate.source.cardIndex !== idx)),
        );
        const record = mismatch ? undefined : candidate;
        const phase = cardPhase(segment, record, { streaming, holdCards, cardIndex: idx });
        const readOnly = Boolean(phase === "streaming" || phase === "degraded" || mismatch || !segment.closed);
        return (
          <CardThemeProvider key={`card-${idx}`} value={{ motion, mermaid }}>
            <CardRenderer
              motion={motionByCard?.[idx]}
              streamingReply={streaming || held}
              card={record ? undefined : segment.card}
              record={record}
              readOnly={readOnly}
              initialValues={mismatch ? undefined : initialValues?.[idx]}
              disabledReason={disabledReason}
              imagePolicy={imagePolicy}
              onOpenImage={onOpenImage}
              formulas={phase === "streaming" || !segment.closed ? false : formulas}
              hiddenExtraFieldKeys={hiddenExtraFieldKeys}
              skeleton={segment.streaming || held}
              className={cardClassName}
              style={cardStyle}
              styles={cardStyles}
              classNames={cardClassNames}
              renderMarkdown={renderMarkdown}
              markdownBadges={markdownBadges}
              renderIcon={renderIcon}
              messages={messages}
              t={t}
              onOpenUrl={onOpenUrl}
              onAction={onAction ? (req) => onAction(req, { cardIndex: idx, card: record?.card ?? segment.card }) : undefined}
              onValuesChange={
                onValuesChange
                  ? (delta, opts) => onValuesChange(delta, { ...opts, cardIndex: idx, card: record?.card ?? segment.card })
                  : undefined
              }
            />
          </CardThemeProvider>
        );
      })}
    </>
  );
  return className !== undefined || style ? (
    <div data-siu-part="message" className={className} style={style}>
      {content}
    </div>
  ) : (
    content
  );
}
