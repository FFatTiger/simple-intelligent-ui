import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { preloadMermaid, resolveCardMotion, type CardMotion } from "../src/react/index.js";
import { hasMermaidFence } from "../src/react/mermaid/fences.js";
import { parseReply } from "../src/index.js";
import { playbackOffsets, SCENE_GROUPS, type DemoExample } from "./examples.js";
import { Reply, useCardRecords, type EventEntry } from "./reply.js";
import { StreamFxLayer } from "./StreamFx.js";
import { T, param, type Lang, type Strings } from "./strings.js";

const queue = ["live-calc", "stats", "mermaid-flow", "computed-trend", "mermaid-card", "walkthrough", "logs", "mermaid-sequence", "study", "compare", "care"];
const extras = SCENE_GROUPS.flatMap(group => group.scenes.map(([id]) => id)).filter(id => !queue.includes(id));
const holdMs = 2000;
const MERMAID_WAIT_MS = 10_000;
const streamShare = 0.62;

function waitForMermaidReady(maxWaitMs = MERMAID_WAIT_MS): Promise<void> {
  let timer: number | undefined;
  return Promise.race([
    preloadMermaid(),
    new Promise<void>((resolve) => {
      timer = window.setTimeout(resolve, maxWaitMs);
    }),
  ]).finally(() => {
    if (timer !== undefined) window.clearTimeout(timer);
  });
}
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const initial = queue.concat(extras).find(id => id === param("example"));
const streamOnLoad = !motion.matches && param("still") !== "1" && (!location.hash || location.hash === "#top");

type Panel = "queue" | "source" | null;

function Queue({ s, current, next, choose, replay, inspect }: {
  s: Strings; current: string; next: number; choose: (id: string) => void; replay: () => void; inspect: () => void;
}) {
  function row(id: string, i: number, primary: boolean) {
    const playing = id === current;
    return (
      <button key={id} data-scene={id} aria-current={playing || undefined} onClick={() => choose(id)}>
        {primary && <span className="d-order">{String(i + 1).padStart(2, "0")}</span>}
        {primary ? s.sceneNames[i] : s.examples.find(e => e.id === id)!.label}
        {playing ? <small><i className="d-dot" />{s.current}</small> : id === queue[next] && <small>{s.upNext}</small>}
      </button>
    );
  }
  return (
    <div className="d-panel d-queue">
      <header className="d-now">
        <strong>{s.sceneNames[queue.indexOf(current)] ?? s.examples.find(e => e.id === current)?.label}</strong>
        <button type="button" onClick={replay}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4v5h5M3.5 8.5a6.7 6.7 0 1 1 1 5" /></svg>
          {s.replay}
        </button>
        <button type="button" aria-controls="source" onClick={inspect}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m6 5-4.5 5L6 15m8-10 4.5 5-4.5 5M11.5 3 8.5 17" /></svg>
          {s.viewSource}
        </button>
      </header>
      <h3>{s.loop} <span>({queue.length})</span></h3>
      <div>{queue.map((id, i) => row(id, i, true))}</div>
      <h3>{s.more} <span>({extras.length})</span></h3>
      <div>{extras.map((id, i) => row(id, i, false))}</div>
    </div>
  );
}

function Inspector({ s, text, edit, events, close }: {
  s: Strings; text: string; edit: (text: string) => void; events: EventEntry[]; close: () => void;
}) {
  const [logs, setLogs] = useState(false);
  const { segments, issues } = useMemo(() => parseReply(text), [text]);
  return (
    <div className="d-panel d-inspector">
      <div className="d-tabs">
        <button aria-pressed={!logs} onClick={() => setLogs(false)}>{s.modelOutput}</button>
        <button aria-pressed={logs} onClick={() => setLogs(true)}>{s.callbacks} ({events.length})</button>
        <button className="d-icon" onClick={close} aria-label={s.close}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" strokeWidth="1.5" /></svg>
        </button>
      </div>
      <p>{logs ? s.eventsNote : s.sourceNote}</p>
      {logs ? (
        <div className="d-events">
          {!events.length && <p>{s.eventsEmpty}</p>}
          {events.map(ev => <div key={ev.id}>
            <div className="d-code-head"><code>{ev.kind}</code><time>{ev.time}</time></div>
            <pre>{JSON.stringify(ev.payload, null, 2)}</pre>
          </div>)}
        </div>
      ) : <>
        <textarea className="d-editor" spellCheck={false} aria-label={s.modelOutput}
          value={text} onChange={e => edit(e.target.value)} />
        <div className="d-source-foot">
          <span>{s.segments(segments.length, segments.filter(seg => seg.type === "card").length)}</span>
          <span>{issues.length ? s.recovered(issues.length) : s.valid}</span>
        </div>
        {!!issues.length && <ul>{issues.map((issue, i) => <li key={i}><code>{issue.code}</code> {issue.message}</li>)}</ul>}
      </>}
    </div>
  );
}

/** A run owns the stream, edited source and card records. */
function useStream(initialText: string, lang: Lang, animate: boolean) {
  const [source, setSource] = useState(initialText);
  const [offset, setOffset] = useState(animate && !motion.matches ? 0 : initialText.length);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [holdFrom, setHoldFrom] = useState(animate && !motion.matches ? streamShare : 0);
  const sourceRef = useRef(source);
  sourceRef.current = source;
  const seq = useRef(0);
  const cards = useCardRecords((kind, payload) => {
    const entry = { id: ++seq.current, kind, time: new Date().toTimeString().slice(0, 8), payload };
    setEvents(prev => [entry, ...prev].slice(0, 30));
  });
  const cardsRef = useRef(cards);
  cardsRef.current = cards;
  const frame = useRef(0);
  const play = useCallback((text: string, stream: boolean, language: Lang) => {
    cancelAnimationFrame(frame.current);
    sourceRef.current = text;
    setSource(text);
    if (!stream || !text || motion.matches) {
      setHoldFrom(0);
      setOffset(text.length);
      return;
    }
    setHoldFrom(streamShare);
    setOffset(0);
    const offsets = playbackOffsets(text, language);
    const start = performance.now();
    const duration = Math.min(6400, Math.max(4200, offsets.length * 108));
    let previous = 0;
    function tick(now: number) {
      // The first animation frame can be timestamped before this render started.
      const fraction = Math.min(1, Math.max(0, (now - start) / duration));
      const count = Math.floor(fraction * offsets.length);
      if (count > previous) setOffset(offsets[count - 1]);
      previous = count;
      if (count < offsets.length) frame.current = requestAnimationFrame(tick);
    }
    frame.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => {
    if (animate) play(initialText, true, lang);
    return () => cancelAnimationFrame(frame.current);
  }, []);
  const reset = useCallback((text: string, replay: boolean, language: Lang) => {
    cardsRef.current.reset();
    setEvents([]);
    play(text, replay, language);
  }, [play]);
  const finish = useCallback(() => {
    cancelAnimationFrame(frame.current);
    setOffset(sourceRef.current.length);
  }, []);
  return { source, offset, cards, events, holdFrom, setHoldFrom, reset, finish };
}

export type MotionControlsProps = {
  lang: Lang; options: CardMotion; change: (value: CardMotion) => void; replay: () => void; reduced: boolean;
};

type MotionEditor = {
  options: CardMotion;
  change: (value: CardMotion) => void;
  Controls: ComponentType<MotionControlsProps>;
};

export function Playground({ lang, editor }: { lang: Lang; editor?: MotionEditor }) {
  const options = editor?.options;
  const resolved = useMemo(() => resolveCardMotion(options), [options]);
  const animated = resolved.preset !== "none" && resolved.intensity > 0;
  const s = T[lang];
  const [scene, setScene] = useState({ id: initial ?? queue[0], serial: 0 });
  const [reduced, setReduced] = useState(() => motion.matches);
  const [panel, setPanel] = useState<Panel>(() => param("source") === "1" ? "source" : null);
  const [auto, setAuto] = useState(() => streamOnLoad && animated && !initial && !panel && !editor);
  const [cursor, setCursor] = useState(() => Math.max(0, queue.indexOf(scene.id)));
  const next = (cursor + 1) % queue.length;
  const example = s.examples.find(e => e.id === scene.id) ?? s.examples[0];
  const index = queue.indexOf(example.id);

  const stage = useRef<HTMLDivElement>(null);
  const queueButton = useRef<HTMLButtonElement>(null);
  const dotButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const { source, offset, cards, events, holdFrom, setHoldFrom, reset, finish } = useStream(example.reply, lang, streamOnLoad && animated);

  const touched = useRef<number | null>(null);
  function interact() {
    touched.current = cards.generation;
    pause();
  }
  const prevLang = useRef(lang);
  useEffect(() => {
    if (prevLang.current === lang) return;
    prevLang.current = lang;
    const translated = T[lang].examples.find(e => e.id === scene.id) ?? T[lang].examples[0];
    setScene(prev => ({ ...prev, serial: prev.serial + 1 }));
    reset(translated.reply, false, lang);
  }, [lang, scene.id, reset]);

  useEffect(() => {
    const sync = () => setReduced(motion.matches);
    motion.addEventListener("change", sync);
    return () => motion.removeEventListener("change", sync);
  }, []);

  const streaming = offset < source.length;
  const original = source === example.reply;
  const percent = streaming && source.length ? Math.floor(offset / source.length * 100) : 100;
  const holding = auto && !streaming && !panel;
  const pause = useCallback(() => setAuto(false), []);

  const choose = useCallback((id: string) => {
    // A one-off scene borrows a turn without consuming the next entry in the loop.
    if (queue.includes(id)) setCursor(queue.indexOf(id));
    const target = T[lang].examples.find(e => e.id === id)!;
    setScene(prev => ({ id, serial: prev.serial + 1 }));
    setPanel(null);
    reset(target.reply, animated && !motion.matches, lang);
  }, [lang, reset, animated]);

  useEffect(() => {
    if (!holding) return;
    let cancelled = false;
    const nextId = queue[next];
    const nextExample = T[lang].examples.find(e => e.id === nextId);
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      if (nextExample && animated && !motion.matches && hasMermaidFence(nextExample.reply)) {
        void waitForMermaidReady().then(() => {
          if (!cancelled) choose(nextId);
        });
      } else {
        choose(nextId);
      }
    }, holdMs);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [holding, next, choose, lang, animated, cards.generation]);

  useEffect(() => {
    const stop = () => { setAuto(false); finish(); };
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) stop();
    }, { rootMargin: "-56px 0px 0px" });
    observer.observe(stage.current!);
    // Resolve the last frame before native fragment navigation measures the lower sections.
    const navigate = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest('.d-nav-links a:not([href="#top"])')) stop();
    };
    document.addEventListener("click", navigate);
    const reduce = () => { if (motion.matches) stop(); };
    const hide = () => { if (document.hidden) stop(); };
    motion.addEventListener("change", reduce);
    document.addEventListener("visibilitychange", hide);
    return () => {
      observer.disconnect();
      document.removeEventListener("click", navigate);
      motion.removeEventListener("change", reduce);
      document.removeEventListener("visibilitychange", hide);
    };
  }, [finish]);

  const close = useCallback(() => {
    queueButton.current?.focus({ preventScroll: true });
    setPanel(null);
  }, []);
  useEffect(() => {
    if (!panel) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) close(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel, close]);

  function revealStage() {
    const box = stage.current?.getBoundingClientRect();
    if (box && (box.top < 56 || box.top > window.innerHeight - 250)) {
      stage.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }

  function replay() {
    if (panel === "queue") close();
    revealStage();
    reset(source, animated, lang);
  }

  function tune(next: CardMotion) {
    editor?.change(next);
    pause();
    if (next.preset === "none" || next.intensity === 0 || motion.matches) {
      finish();
    } else if (next.preset !== options?.preset && !streaming && touched.current !== cards.generation &&
      !events.length && !cards.records.length && (stage.current?.getBoundingClientRect().bottom ?? 0) > 120) {
      // Keep a live stream and any in-progress form or navigation intact.
      reset(source, true, lang);
    }
  }

  function showScene(id: string) {
    if (panel) close();
    revealStage();
    choose(id);
  }

  function onDotKeyDown(e: ReactKeyboardEvent, currentIdx: number) {
    let target = -1;
    if (e.key === "ArrowRight") target = (currentIdx + 1) % queue.length;
    else if (e.key === "ArrowLeft") target = (currentIdx - 1 + queue.length) % queue.length;
    else if (e.key === "Home") target = 0;
    else if (e.key === "End") target = queue.length - 1;
    if (target < 0) return;
    e.preventDefault();
    showScene(queue[target]);
    dotButtons.current[target]?.focus({ preventScroll: true });
  }

  function renderFill(fillKey: string) {
    if (streaming) {
      return (
        <span
          key={fillKey}
          className="d-dot-fill is-streaming"
          style={{ transform: `scaleX(${Math.max(0.06, (percent / 100) * streamShare)})` }}
        />
      );
    }
    if (holding) {
      return (
        <span
          key={`${fillKey}-hold-${holdFrom}`}
          className="d-dot-fill is-holding"
          style={{ "--d-from": String(holdFrom), animationDuration: `${holdMs}ms` } as CSSProperties}
        />
      );
    }
    return <span key={fillKey} className="d-dot-fill" style={{ transform: "scaleX(1)" }} />;
  }

  return (
    <section className="d-play" aria-label={s.play} data-example-id={example.id} data-original={original || undefined} data-auto={auto} data-streaming={streaming}
      data-tuning={editor ? true : undefined} data-motion={resolved.preset} data-static={!animated || undefined}>
      <div className="d-preview-stage">
        <div className="d-stage-wrap" ref={stage}>
          <div key={`${lang}-${scene.serial}`} className="d-conversation">
            <p className="d-user">{example.prompt}</p>
            <div className="d-reply" aria-busy={streaming} onPointerDownCapture={interact} onClickCapture={interact}
              onFocusCapture={interact} onInputCapture={interact} onKeyDownCapture={interact}>
              <Reply text={source.slice(0, offset)} streaming={streaming} lang={lang} cards={cards} />
              {!reduced && original && resolved.parts.stat.particles && resolved.particles.duration > 0 &&
                (example.id === "live-calc" || example.id === "computed-trend") && (
                <StreamFxLayer key={cards.generation} scene={example.id} motion={resolved} />
              )}
            </div>
          </div>
        </div>

        <div className="d-banner-nav" role="group" aria-label={s.play}>
          <button
            type="button"
            className="d-play-toggle"
            aria-label={auto ? s.pause : s.resume}
            title={auto ? s.pause : s.resume}
            onClick={() => {
              if (!auto) {
                setPanel(null);
                if (!streaming) setHoldFrom(0);
              }
              setAuto(!auto);
            }}
          >
            <svg viewBox="0 0 16 16" aria-hidden="true">
              {auto
                ? <path fill="currentColor" d="M4.5 3.2h2.3v9.6H4.5zM9.2 3.2h2.3v9.6H9.2z" />
                : <path fill="currentColor" d="M5.2 3.2 12.6 8 5.2 12.8z" />}
            </svg>
          </button>

          <div className="d-dots-pill" role="group" aria-label={s.loop}>
            {queue.map((id, i) => {
              const active = id === example.id;
              const name = s.sceneNames[i];
              return (
                <button
                  key={id}
                  ref={el => { dotButtons.current[i] = el; }}
                  type="button"
                  tabIndex={active ? 0 : -1}
                  aria-current={active ? "step" : undefined}
                  aria-label={`${i + 1} / ${queue.length} · ${name}${active ? ` · ${s.replay}` : ""}`}
                  data-tip={active ? `${name} · ${s.replay}` : name}
                  className="d-dot-btn"
                  data-active={active || undefined}
                  onClick={active ? replay : () => showScene(id)}
                  onKeyDown={e => onDotKeyDown(e, i)}
                >
                  <span className="d-dot-track">
                    {active && renderFill(`${id}-${cards.generation}`)}
                  </span>
                </button>
              );
            })}
            {index < 0 && (
              <>
                <span className="d-dot-divider" aria-hidden="true" />
                <button
                  type="button"
                  aria-current="step"
                  aria-label={`${example.label} · ${s.replay}`}
                  data-tip={`${example.label} · ${s.replay}`}
                  className="d-dot-btn"
                  data-active="true"
                  onClick={replay}
                  onKeyDown={e => onDotKeyDown(e, cursor)}
                >
                  <span className="d-dot-track">
                    {renderFill(`${example.id}-${cards.generation}`)}
                  </span>
                </button>
              </>
            )}
          </div>
          <button type="button" className="d-list" ref={queueButton} aria-expanded={panel === "queue"}
            aria-label={`${s.queue} · ${s.viewSource}`} title={`${s.queue} · ${s.viewSource}`} aria-controls="queue"
            onClick={() => setPanel(panel === "queue" ? null : "queue")}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M3 5h14M3 10h9M3 15h7" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" />
              <path d="m14 10 4 3-4 3z" fill="currentColor" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
        <div className="d-fold" id="queue" inert={panel !== "queue"}><div>
          <Queue s={s} current={example.id} next={next} choose={showScene} replay={replay} inspect={() => {
            pause();
            queueButton.current?.focus({ preventScroll: true });
            setPanel("source");
          }} />
        </div></div>
        <div className="d-fold" id="source" inert={panel !== "source"}><div>
          <Inspector s={s} text={source} edit={text => reset(text, false, lang)} events={events} close={close} />
        </div></div>
      </div>
      {editor && <editor.Controls lang={lang} options={editor.options} change={tune} reduced={reduced} replay={replay} />}
    </section>
  );
}
