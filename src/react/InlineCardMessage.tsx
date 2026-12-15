import type { CardMotion } from "./motion.js";
import { CardThemeProvider } from "./theme.js";
import type { CardStyle, CardStyles, CardClassNames } from "./theme.js";
import { Fragment, useMemo, type ReactNode } from "react";
import { parseReply } from "../inline-cards.js";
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
  /** Optional stateful records aligned with card segments (index 0, 1, ...). */
  records?: ReadonlyArray<CardState | undefined>;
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
export function InlineCardMessage({
  text,
  streaming = false,
  holdCards,
  records,
  onAction,
  onValuesChange,
  renderText,
  renderMarkdown,
  renderIcon,
  messages,
  t,
  onOpenUrl,
  className,
  style,
  motion,
  motionByCard,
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
  let cardIndex = 0;

  const content = (
    <>
      {segments.map((segment, segIdx) => {
        if (segment.type === "text") {
          const content = renderText ? (
            renderText(segment.text, segIdx)
          ) : (
            <div style={{ whiteSpace: "pre-wrap" }}>{segment.text}</div>
          );
          return <Fragment key={`text-${segIdx}`}>{content}</Fragment>;
        }
        const idx = cardIndex++;
        const held = holdCards?.includes(idx) ?? false;
        const candidate = held ? undefined : records?.[idx];
        const mismatch =
          candidate?.source && (candidate.source.digest !== segment.digest || candidate.source.cardIndex !== idx);
        const record = mismatch ? undefined : candidate;
        const readOnly = Boolean(held || mismatch || streaming || segment.streaming || !segment.closed || segment.interactionBroken);
        return (
          <CardThemeProvider key={`card-${idx}`} value={{ motion }}>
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
              formulas={streaming || held || !segment.closed ? false : formulas}
              hiddenExtraFieldKeys={hiddenExtraFieldKeys}
              skeleton={segment.streaming || held}
              className={cardClassName}
              style={cardStyle}
              styles={cardStyles}
              classNames={cardClassNames}
              renderMarkdown={renderMarkdown}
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
