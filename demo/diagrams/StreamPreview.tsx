import { createPortal } from 'react-dom';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_CARD_MESSAGES, InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { MermaidDiagram } from '../../src/react/mermaid/index.js';
import { isComplex, type Sample } from './catalog.js';
import { renderPrefix } from './engine.js';
import { mountLiveDiagram } from './live-motion.js';
import { loadMermaid } from './mermaid-loader.js';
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

// Replay the original fixture at an uneven cadence. The consumer sees just the
// emitted text and only attempts a render on a line boundary or at EOF.
function useFeed(sample: Sample, speed: number, paused: boolean) {
  const [text, receive] = useState('');
  const source = sample.source;
  const end = text.length === source.length;
  useEffect(() => {
    if (end || paused) return;
    let handle = 0;
    function deliver() {
      if (!document.hidden) {
        const size = 1 + Math.floor(Math.random() * (isComplex(sample) ? 8 : 5));
        receive((prev) => source.slice(0, prev.length + size));
      }
      handle = window.setTimeout(
        deliver,
        (isComplex(sample) ? 35 + Math.random() * 48 : 67 + Math.random() * 58) / speed,
      );
    }
    handle = window.setTimeout(deliver, 75 / speed);
    return () => clearTimeout(handle);
  }, [end, sample, source, speed, paused]);
  return { text, end };
}

function useGenericFeed(source: string, speed: number, paused: boolean) {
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

const first = { svg: '', lines: 0, draws: 0, done: false, failed: false };
function usePrefix(sample: Sample, text: string, end: boolean) {
  const [frame, update] = useState(first);
  const prefix = end ? text : text.slice(0, Math.max(0, text.lastIndexOf('\n')));
  useEffect(() => {
    const lines = prefix.split('\n').length;
    if (lines < 2 || prefix.trim().endsWith('direction TB')) return;
    let active = true;
    function hold() {
      if (active && end) update((last) => ({ ...last, done: true, failed: true }));
    }
    renderPrefix(sample, prefix).then((svg) => {
      if (!active) return;
      if (!svg) {
        hold();
        return;
      }
      update((last) => ({ svg, lines, draws: last.draws + 1, done: end, failed: false }));
    }, hold);
    return () => {
      active = false;
    };
  }, [sample, prefix, end]);
  return frame;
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

function LegacyLiveCard({
  sample,
  speed,
  lang,
  cycle,
  restart,
  onApplyCustom,
}: {
  sample: Sample;
  speed: number;
  lang: DiagramLang;
  cycle: () => void;
  restart: () => void;
  onApplyCustom: (source: string) => void;
}) {
  const t = UI_TEXT[lang];
  const [paused, pause] = useState(false);
  const [showCode, show] = useState(false);
  const { text, end } = useFeed(sample, speed, paused);
  const frame = usePrefix(sample, text, end);
  const streaming = !frame.done;
  const [stage] = useState(() => {
    const el = document.createElement('div');
    el.className = 'dg-stage live-stage';
    return el;
  });
  const renderer = useRef<ReturnType<typeof mountLiveDiagram> | null>(null);
  // CardView hands the stream to its settled instance at close. Transfer the
  // existing SVG with its live canvas and timeline across that hand-off.
  // Attach before CardView measures its body. In particular, the last `end`
  // can make a large sequence fragment valid at the exact instant of close.
  const applied = useRef('');
  const attach = useCallback(
    (slot: HTMLDivElement | null) => {
      if (!slot) return;
      if (stage.parentElement !== slot) slot.append(stage);
      const live = (renderer.current ??= mountLiveDiagram(stage));
      if (frame.svg && applied.current !== frame.svg) {
        live.update(frame.svg);
        applied.current = frame.svg;
      }
    },
    [stage, frame.svg],
  );
  useLayoutEffect(
    () => () => {
      renderer.current?.dispose();
      renderer.current = null;
      applied.current = '';
    },
    [],
  );
  const message = `<card title="${sample.title}" badge="${sample.label}">\n\x60\x60\x60mermaid\n${text}${streaming ? '' : '\n```\n</card>'}`;
  return (
    <section
      className="d-play live-play"
      data-streaming={streaming}
      data-example-id={sample.id}
      data-motion="signature"
      data-complete={frame.done}
      data-paused={paused}
      data-received={text.length}
      data-draws={frame.draws}
      data-rendered-lines={frame.lines}
    >
      <div className="d-preview-stage">
        <div className="d-stage-wrap">
          <div className="d-conversation">
            <p className="d-user">{sample.prompt}</p>
            <div className="d-reply" aria-busy={streaming}>
              <InlineCardMessage
                text={message}
                streaming={streaming}
                messages={ZH_CARD_MESSAGES}
                renderMarkdown={() => <div className="dg-chart live-slot" data-sample={sample.id} ref={attach} />}
              />
            </div>
          </div>
        </div>
        {frame.failed && <p role="alert">{t.streamFailed}</p>}
        <PlaybackBar
          done={frame.done}
          paused={paused}
          speed={speed}
          showCode={showCode}
          lang={lang}
          onTogglePlay={() => (frame.done ? restart() : pause(!paused))}
          onCycleSpeed={cycle}
          onRestart={restart}
          onToggleCode={() => show((x) => !x)}
        />
        {showCode && (
          <SourceEditor
            className="live-source-editor"
            source={sample.source}
            liveText={text}
            streaming={streaming}
            isCustom={false}
            hasOrigin={false}
            lang={lang}
            onApply={onApplyCustom}
          />
        )}
      </div>
    </section>
  );
}

function GenericLiveCard({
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
  diagram: Extract<ActiveDiagram, { kind: 'library' | 'custom' }>;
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
    diagram.kind === 'library'
      ? lang === 'en'
        ? diagram.example.sourceEn || diagram.example.source
        : diagram.example.source
      : diagram.source;

  const title =
    diagram.kind === 'library'
      ? lang === 'en'
        ? diagram.example.en || diagram.example.zh
        : diagram.example.zh
      : t.customTitle;

  const prompt =
    diagram.kind === 'library'
      ? lang === 'en'
        ? diagram.example.questionEn || diagram.example.question
        : diagram.example.question
      : t.customQuestion;

  const sampleId = diagram.kind === 'library' ? diagram.example.id : 'custom';

  const { text, end } = useGenericFeed(source, speed, paused);
  const streaming = !end;
  const mermaidMotion = useMemo(() => ({ preset: 'signature' as const, speed }), [speed]);

  // Keep the live diagram and its scheduled final render mounted when the
  // streaming CardInstance hands off to the interactive one.
  const [mount] = useState(() => document.createElement('div'));
  const attach = useCallback((slot: HTMLDivElement | null) => {
    if (slot && mount.parentElement !== slot) slot.appendChild(mount);
  }, [mount]);

  const cardShell = `<card title="${escCardAttr(title)}">\n${SAFE_CARD_SLOT}${streaming ? '' : '\n</card>'}`;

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
                  loadMermaid={loadMermaid}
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

  if (diagram.kind === 'legacy') {
    return (
      <main className="live-page" data-size={isComplex(diagram.sample) ? 'advanced' : 'basic'}>
        <LegacyLiveCard
          key={`legacy-${run}-${isComplex(diagram.sample) ? 'adv' : 'bas'}-${diagram.sample.id}`}
          sample={diagram.sample}
          speed={speed}
          lang={lang}
          cycle={cycle}
          restart={restart}
          onApplyCustom={onApplyCustom}
        />
      </main>
    );
  }

  const keyId =
    diagram.kind === 'library'
      ? `lib-${diagram.example.id}-${lang}-${revision}-${run}`
      : `custom-${revision}-${run}`;

  return (
    <main className="live-page" data-size="generic">
      <GenericLiveCard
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
