import { Fragment, useMemo, type CSSProperties, type ReactNode } from "react";
import type { CardMarkdownProps } from "../CardView.js";
import type { CardMotion } from "../motion.js";
import { MermaidDiagram } from "./Diagram.js";
import type { MermaidLoader } from "./engine.js";
import { splitMermaidMarkdown } from "./fences.js";
import type { MermaidLang } from "./messages.js";

export interface MermaidMarkdownProps {
  text: string;
  loadMermaid?: MermaidLoader;
  controls?: boolean;
  streaming?: boolean;
  dark?: boolean;
  lang?: MermaidLang;
  motion?: CardMotion;
  title?: string;
  className?: string;
  style?: CSSProperties;
  inline?: boolean;
  fallback?: (props: CardMarkdownProps) => ReactNode;
}

function defaultMarkdownFallback({ text, className, inline }: CardMarkdownProps): ReactNode {
  if (inline) return <span className={className}>{text}</span>;
  return (
    <div className={className} style={{ whiteSpace: "pre-wrap" }}>
      {text}
    </div>
  );
}

export function MermaidMarkdown({
  text,
  loadMermaid,
  controls,
  streaming = false,
  dark,
  lang,
  motion,
  title,
  className,
  style,
  inline,
  fallback,
}: MermaidMarkdownProps) {
  const renderFallback = fallback ?? defaultMarkdownFallback;

  const parsed = useMemo(
    () => (inline ? null : splitMermaidMarkdown(text, { streaming })),
    [text, streaming, inline],
  );

  if (inline || !parsed || (!parsed.hasMermaid && !parsed.pending)) {
    return <>{renderFallback({ text, className, inline })}</>;
  }

  let textIdx = 0;
  let diagramIdx = 0;

  return (
    <div
      className={className ? `siu-mmd-md ${className}` : "siu-mmd-md"}
      style={style}
    >
      {parsed.segments.map((segment) => {
        if (segment.kind === "text") {
          const key = `text-${textIdx++}`;
          return (
            <Fragment key={key}>
              {renderFallback({ text: segment.text, inline: false })}
            </Fragment>
          );
        }
        const idx = diagramIdx++;
        return (
          <MermaidDiagram
            key={`mermaid-${idx}`}
            source={streaming && segment.closed ? segment.source + "\n" : segment.source}
            loadMermaid={loadMermaid}
            controls={controls}
            streaming={streaming}
            dark={dark}
            lang={lang}
            motion={motion}
            title={title}
          />
        );
      })}
    </div>
  );
}
