import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DEFAULT_CARD_MESSAGES, InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { MermaidDiagram } from '../../src/react/mermaid/index.js';
import { isComplex, type Sample } from './catalog.js';
import type { DiagramExample } from './library.js';
import { UI_TEXT, type DiagramLang } from './i18n.js';
import { SourceEditor } from './SourceEditor.js';
import './stream.css';

export type ActiveDiagram =
  | { kind: 'legacy'; sample: Sample }
  | { kind: 'library'; example: DiagramExample }
  | {
      kind: 'custom';
      source: string;
      origin?: { kind: 'legacy'; sample: Sample } | { kind: 'library'; example: DiagramExample };
    };

export const SAFE_CARD_SLOT = 'siu-mermaid-slot';

export function escCardAttr(value: string): string {
  return value.replace(/[\r\n<>\\]/g, ' ').replace(/"/g, '”').trim();
}

const speeds = [1, 2, 4, 0.5];

function useStreamFeed(source: string, speed: number, paused: boolean) {
  const [text, receive] = useState('');
  useEffect(() => {
    receive('');
  }, [source]);
  const end = text.length === source.length;
  const long = source.length > 420;
  useEffect(() => {
    if (end || paused) return;
    let handle = 0;
    function deliver() {
      if (!document.hidden) {
        const maxChunk = long ? 10 : 6;
        const size = 1 + Math.floor(Math.random() * maxChunk);
        receive((prev) => source.slice(0, prev.length + size));
      }
      handle = window.setTimeout(
        deliver,
        (long ? 28 + Math.random() * 38 : 52 + Math.random() * 48) / speed,
      );
    }
    handle = window.setTimeout(deliver, 70 / speed);
    return () => clearTimeout(handle);
  }, [end, source, speed, paused, long]);
  return { text, end };
}

function PlaybackBar({
  done,
  paused,
  speed,
  showCode,
  lang,
  onTogglePlay,
  onCycleSpeed,
  onRestart,
  onToggleCode,
}: {
  done: boolean;
  paused: boolean;
  speed: number;
  showCode: boolean;
  lang: DiagramLang;
  onTogglePlay: () => void;
  onCycleSpeed: () => void;
  onRestart: () => void;
  onToggleCode: () => void;
}) {
  const t = UI_TEXT[lang];
  const playing = !paused && !done;
  const playLabel = done ? t.replay : paused ? t.resume : t.pause;
  const codeLabel = showCode ? t.hideSource : t.showSource;
  return (
    <div className="d-banner-nav" role="group" aria-label={t.playbackGroup}>
      <button
        type="button"
        className="d-play-toggle"
        aria-label={playLabel}
        title={playLabel}
        onClick={onTogglePlay}
      >
        <svg viewBox="0 0 16 16" aria-hidden="true">
          <path
            fill="currentColor"
            d={
              playing
                ? 'M4.5 3.2h2.3v9.6H4.5zM9.2 3.2h2.3v9.6H9.2z'
                : 'M5.2 3.2 12.6 8 5.2 12.8z'
            }
          />
        </svg>
      </button>
      <button className="live-speed" onClick={onCycleSpeed} aria-label={t.speed} title={t.speed}>
        {speed}×
      </button>
      <button aria-label={t.restart} title={t.restart} onClick={onRestart}>
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.9"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M3 4v6h6M3.4 10A9 9 0 1 1 5 18" />
        </svg>
      </button>
      <button
        className="d-list"
        aria-label={codeLabel}
        title={codeLabel}
        aria-expanded={showCode}
        onClick={onToggleCode}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18" />
        </svg>
      </button>
    </div>
  );
}

function LiveDiagramCard({
  diagram,
  speed,
  lang,
  dark,
  initialShowCode,
  cycle,
  restart,
  onApplyCustom,
  onResetCustom,
}: {
  diagram: ActiveDiagram;
  speed: number;
  lang: DiagramLang;
  dark: boolean;
  initialShowCode: boolean;
  cycle: () => void;
  restart: () => void;
  onApplyCustom: (source: string) => void;
  onResetCustom: () => void;
}) {
  const t = UI_TEXT[lang];
  const [paused, pause] = useState(false);
  const [showCode, show] = useState(initialShowCode);

  useEffect(() => {
    if (initialShowCode) show(true);
  }, [initialShowCode]);

  const source =
    diagram.kind === 'legacy'
      ? diagram.sample.source
      : diagram.kind === 'library'
        ? lang === 'en'
          ? diagram.example.sourceEn || diagram.example.source
          : diagram.example.source
        : diagram.source;

  const title =
    diagram.kind === 'legacy'
      ? diagram.sample.title
      : diagram.kind === 'library'
        ? lang === 'en'
          ? diagram.example.en || diagram.example.zh
          : diagram.example.zh
        : t.customTitle;

  const badge = diagram.kind === 'legacy' ? diagram.sample.label : undefined;

  const prompt =
    diagram.kind === 'legacy'
      ? diagram.sample.prompt
      : diagram.kind === 'library'
        ? lang === 'en'
          ? diagram.example.questionEn || diagram.example.question
          : diagram.example.question
        : t.customQuestion;

  const sampleId =
    diagram.kind === 'legacy'
      ? diagram.sample.id
      : diagram.kind === 'library'
        ? diagram.example.id
        : 'custom';

  const { text, end } = useStreamFeed(source, speed, paused);
  const streaming = !end;
  const mermaidMotion = useMemo(() => ({ preset: 'signature' as const, speed }), [speed]);

  // Keep the live diagram and its scheduled final render mounted when the
  // streaming CardInstance hands off to the interactive one.
  const [mount] = useState(() => document.createElement('div'));
  const attach = useCallback(
    (slot: HTMLDivElement | null) => {
      if (slot && mount.parentElement !== slot) slot.appendChild(mount);
    },
    [mount],
  );

  const badgeAttr = badge ? ` badge="${escCardAttr(badge)}"` : '';
  const cardShell = `<card title="${escCardAttr(title)}"${badgeAttr}>\n${SAFE_CARD_SLOT}${streaming ? '' : '\n</card>'}`;

  return (
    <section
      className="d-play live-play"
      data-streaming={streaming}
      data-example-id={sampleId}
      data-diagram-kind={diagram.kind}
      data-motion="signature"
      data-complete={end}
      data-paused={paused}
      data-received={text.length}
    >
      <div className="d-preview-stage">
        <div className="d-stage-wrap">
          <div className="d-conversation">
            <p className="d-user">{prompt}</p>
            <div className="d-reply" aria-busy={streaming}>
              <InlineCardMessage
                text={cardShell}
                streaming={streaming}
                messages={lang === 'zh' ? ZH_CARD_MESSAGES : DEFAULT_CARD_MESSAGES}
                renderMarkdown={({ text: slotText }) =>
                  slotText.trim() !== SAFE_CARD_SLOT ? (
                    <span>{slotText}</span>
                  ) : (
                    <div className="dg-chart live-slot dg-generic-slot" data-sample={sampleId} ref={attach} />
                  )
                }
              />
              {createPortal(
                <MermaidDiagram
                  source={text}
                  streaming={streaming}
                  dark={dark}
                  lang={lang}
                  motion={mermaidMotion}
                  sourceControl={null}
                  className="dg-mermaid-host"
                />,
                mount,
              )}
            </div>
          </div>
        </div>
        <PlaybackBar
          done={end}
          paused={paused}
          speed={speed}
          showCode={showCode}
          lang={lang}
          onTogglePlay={() => (end ? restart() : pause(!paused))}
          onCycleSpeed={cycle}
          onRestart={restart}
          onToggleCode={() => show((x) => !x)}
        />
        {showCode && (
          <SourceEditor
            className="live-source-editor"
            source={source}
            liveText={text}
            streaming={streaming}
            isCustom={diagram.kind === 'custom'}
            hasOrigin={diagram.kind === 'custom' && Boolean(diagram.origin)}
            lang={lang}
            autoFocus={initialShowCode}
            onApply={onApplyCustom}
            onReset={onResetCustom}
          />
        )}
      </div>
    </section>
  );
}

export function StreamPreview({
  diagram,
  lang,
  dark,
  revision = 0,
  openEditor = false,
  onApplyCustom,
  onResetCustom,
}: {
  diagram: ActiveDiagram;
  lang: DiagramLang;
  dark: boolean;
  revision?: number;
  openEditor?: boolean;
  onApplyCustom: (source: string) => void;
  onResetCustom: () => void;
}) {
  const [speed, setSpeed] = useState(1);
  const [run, setRun] = useState(0);
  const cycle = () => setSpeed(speeds[(speeds.indexOf(speed) + 1) % speeds.length]);
  const restart = () => setRun((x) => x + 1);

  const keyId =
    diagram.kind === 'legacy'
      ? `curated-${isComplex(diagram.sample) ? 'adv' : 'bas'}-${diagram.sample.id}-${run}`
      : diagram.kind === 'library'
        ? `lib-${diagram.example.id}-${lang}-${revision}-${run}`
        : `custom-${revision}-${run}`;

  const dataSize =
    diagram.kind === 'legacy'
      ? isComplex(diagram.sample)
        ? 'advanced'
        : 'basic'
      : 'generic';

  return (
    <main className="live-page" data-size={dataSize}>
      <LiveDiagramCard
        key={keyId}
        diagram={diagram}
        speed={speed}
        lang={lang}
        dark={dark}
        initialShowCode={openEditor}
        cycle={cycle}
        restart={restart}
        onApplyCustom={onApplyCustom}
        onResetCustom={onResetCustom}
      />
    </main>
  );
}
