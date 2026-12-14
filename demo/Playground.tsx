import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { parseReply } from "../src/index.js";
import { playbackOffsets, SCENE_GROUPS, type DemoExample } from "./examples.js";
import { Reply, useCardRecords, type EventEntry } from "./reply.js";
import { T, param, type Lang, type Strings } from "./strings.js";

const queue = ["live-calc", "stats", "computed-trend", "walkthrough", "logs", "study", "compare", "care"];
const extras = SCENE_GROUPS.flatMap(group => group.scenes.map(([id]) => id)).filter(id => !queue.includes(id));
const fxList = ["prism", "orbit", "scan", "foil", "aura"] as const;
type StreamFx = (typeof fxList)[number];
const initialFx: StreamFx = fxList.find(id => id === param("fx")) ?? "prism";
const holdMs = 3000;
const streamShare = 0.62;
const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
const initial = queue.concat(extras).find(id => id === param("example"));
const streamOnLoad = !motion.matches && param("still") !== "1" && (!location.hash || location.hash === "#top");

type Panel = "queue" | "source" | null;

function Queue({ s, current, next, choose }: {
  s: Strings; current: string; next: number; choose: (id: string) => void;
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

interface VeilBox {
  mounted: boolean;
  active: boolean;
  top: number;
  left: number;
  width: number;
  height: number;
  radius: string;
}

const EMPTY_VEIL: VeilBox = { mounted: false, active: false, top: 0, left: 0, width: 0, height: 0, radius: "14px" };

/** Persistent sheen overlay that survives CardView's stream->closed remount and dissolves gently when done. */
function useStreamVeil(replyRef: { current: HTMLDivElement | null }, streaming: boolean, offset: number, sceneKey: string) {
  const [veil, setVeil] = useState<VeilBox>(EMPTY_VEIL);
  const fadeTimer = useRef(0);
  const enterFrame = useRef(0);
  const fading = useRef(false);
  const prevScene = useRef(sceneKey);

  const measure = useCallback(() => {
    const host = replyRef.current;
    const card = host?.querySelector<HTMLElement>(".hc");
    if (!host || !card) return null;
    const hr = host.getBoundingClientRect();
    const cr = card.getBoundingClientRect();
    return {
      cardStreaming: card.getAttribute("data-streaming") === "true",
      top: cr.top - hr.top,
      left: cr.left - hr.left,
      width: cr.width,
      height: cr.height,
      radius: getComputedStyle(card).borderRadius || "14px",
    };
  }, [replyRef]);

  useLayoutEffect(() => {
    cancelAnimationFrame(enterFrame.current);
    const resetScene = prevScene.current !== sceneKey;
    if (resetScene) {
      prevScene.current = sceneKey;
      fading.current = false;
      clearTimeout(fadeTimer.current);
    }
    if (motion.matches) {
      fading.current = false;
      clearTimeout(fadeTimer.current);
      setVeil(EMPTY_VEIL);
      return;
    }

    const box = measure();
    if (streaming && box?.cardStreaming) {
      fading.current = false;
      clearTimeout(fadeTimer.current);
      setVeil((prev) => {
        const wasMounted = !resetScene && prev.mounted;
        const next: VeilBox = {
          mounted: true,
          active: wasMounted,
          top: box.top,
          left: box.left,
          width: box.width,
          height: box.height,
          radius: box.radius,
        };
        if (!wasMounted) {
          enterFrame.current = requestAnimationFrame(() => {
            setVeil((cur) => (cur.mounted ? { ...cur, active: true } : cur));
          });
        }
        return next;
      });
      return;
    }

    if (resetScene) {
      setVeil(EMPTY_VEIL);
      return;
    }

    setVeil((prev) => {
      if (!prev.mounted) return prev;
      if (!fading.current) {
        fading.current = true;
        fadeTimer.current = window.setTimeout(() => {
          fading.current = false;
          setVeil(EMPTY_VEIL);
        }, 920);
      }
      if (!box) return { ...prev, active: false };
      return {
        mounted: true,
        active: false,
        top: box.top,
        left: box.left,
        width: box.width,
        height: box.height,
        radius: box.radius,
      };
    });
  }, [streaming, offset, sceneKey, measure]);

  useEffect(() => {
    if (!veil.mounted || !replyRef.current) return;
    const update = () => {
      const box = measure();
      if (!box) return;
      setVeil((prev) => {
        if (!prev.mounted) return prev;
        if (
          Math.abs(prev.top - box.top) < 0.5 &&
          Math.abs(prev.left - box.left) < 0.5 &&
          Math.abs(prev.width - box.width) < 0.5 &&
          Math.abs(prev.height - box.height) < 0.5
        ) return prev;
        return { ...prev, top: box.top, left: box.left, width: box.width, height: box.height, radius: box.radius };
      });
    };
    const ro = new ResizeObserver(update);
    ro.observe(replyRef.current);
    const card = replyRef.current.querySelector<HTMLElement>(".hc");
    if (card) ro.observe(card);
    return () => ro.disconnect();
  }, [veil.mounted, offset, measure, replyRef]);

  useEffect(() => () => {
    clearTimeout(fadeTimer.current);
    cancelAnimationFrame(enterFrame.current);
  }, []);

  return veil;
}

export function Playground({ lang }: { lang: Lang }) {
  const s = T[lang];
  const [scene, setScene] = useState({ id: initial ?? queue[0], serial: 0 });
  const [fx, setFx] = useState<StreamFx>(initialFx);
  const [panel, setPanel] = useState<Panel>(() => param("source") === "1" ? "source" : null);
  const [auto, setAuto] = useState(() => streamOnLoad && !initial && !panel);
  const [cursor, setCursor] = useState(() => Math.max(0, queue.indexOf(scene.id)));
  const next = (cursor + 1) % queue.length;
  const example = s.examples.find(e => e.id === scene.id) ?? s.examples[0];
  const index = queue.indexOf(example.id);

  const stage = useRef<HTMLDivElement>(null);
  const replyRef = useRef<HTMLDivElement>(null);
  const sourceButton = useRef<HTMLButtonElement>(null);
  const queueButton = useRef<HTMLButtonElement>(null);
  const dotButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const { source, offset, cards, events, holdFrom, setHoldFrom, reset, finish } = useStream(example.reply, lang, streamOnLoad);

  const prevLang = useRef(lang);
  useEffect(() => {
    if (prevLang.current === lang) return;
    prevLang.current = lang;
    const translated = T[lang].examples.find(e => e.id === scene.id) ?? T[lang].examples[0];
    setScene(prev => ({ ...prev, serial: prev.serial + 1 }));
    reset(translated.reply, false, lang);
  }, [lang, scene.id, reset]);

  const streaming = offset < source.length;
  const percent = streaming && source.length ? Math.floor(offset / source.length * 100) : 100;
  const holding = auto && !streaming && !panel;
  const pause = useCallback(() => setAuto(false), []);
  const veil = useStreamVeil(replyRef, streaming, offset, `${lang}-${scene.serial}-${cards.generation}`);

  const choose = useCallback((id: string) => {
    // A one-off scene borrows a turn without consuming the next entry in the loop.
    if (queue.includes(id)) setCursor(queue.indexOf(id));
    const target = T[lang].examples.find(e => e.id === id)!;
    setScene(prev => ({ id, serial: prev.serial + 1 }));
    setPanel(null);
    reset(target.reply, !motion.matches, lang);
  }, [lang, reset]);

  useEffect(() => {
    if (!holding) return;
    const timer = window.setTimeout(() => choose(queue[next]), holdMs);
    return () => clearTimeout(timer);
  }, [holding, next, choose, cards.generation]);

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
    (panel === "source" ? sourceButton : queueButton).current?.focus({ preventScroll: true });
    setPanel(null);
  }, [panel]);
  useEffect(() => {
    if (!panel) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) close(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel, close]);

  function showScene(id: string) {
    if (stage.current && stage.current.getBoundingClientRect().top < 56) {
      stage.current.scrollIntoView({ behavior: "instant" });
    }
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

  function selectFx(nextFx: StreamFx) {
    setFx(nextFx);
    reset(source, true, lang);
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

  const veilStyle = {
    top: veil.top,
    left: veil.left,
    width: veil.width,
    height: veil.height,
    borderRadius: veil.radius,
    "--d-vr": veil.radius,
  } as CSSProperties;

  return (
    <section className="d-play" aria-label={s.play} data-example-id={example.id} data-auto={auto} data-streaming={streaming} data-fx={fx}>
      <div className="d-stage-wrap" ref={stage}>
        <div key={`${lang}-${scene.serial}`} className="d-conversation">
          <p className="d-user">{example.prompt}</p>
          <div ref={replyRef} className="d-reply" aria-busy={streaming} onPointerDownCapture={pause} onClickCapture={pause}
            onFocusCapture={pause} onInputCapture={pause} onKeyDownCapture={pause}>
            {veil.mounted && (
              <div className={`d-stream-bloom d-fx-${fx}`} data-active={veil.active} aria-hidden="true" style={veilStyle} />
            )}
            <Reply text={source.slice(0, offset)} streaming={streaming} lang={lang} cards={cards} />
            {veil.mounted && (
              <div className={`d-stream-veil d-fx-${fx}`} data-active={veil.active} aria-hidden="true" style={veilStyle}>
                <span className="d-veil-inner" />
                <span className="d-veil-rim" />
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="d-banner-nav">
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

        <div className="d-dots-pill" role="tablist" aria-label={s.loop}>
          {queue.map((id, i) => {
            const active = id === example.id;
            const name = s.sceneNames[i];
            return (
              <button
                key={id}
                ref={el => { dotButtons.current[i] = el; }}
                type="button"
                role="tab"
                aria-selected={active}
                aria-label={`${i + 1} / ${queue.length} · ${name}`}
                data-tip={name}
                className="d-dot-btn"
                data-active={active || undefined}
                onClick={() => showScene(id)}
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
                role="tab"
                aria-selected="true"
                aria-label={example.label}
                data-tip={example.label}
                className="d-dot-btn"
                data-active="true"
                onClick={() => reset(source, true, lang)}
              >
                <span className="d-dot-track">
                  {renderFill(`${example.id}-${cards.generation}`)}
                </span>
              </button>
            </>
          )}
        </div>
      </div>

      <div className="d-stage-meta">
        <span className="d-scene-label">
          <i className={`d-dot${streaming ? " is-live" : ""}`} />
          <strong>{index >= 0 ? s.sceneNames[index] : example.label}</strong>
          {streaming && <span className="d-pct">{percent}%</span>}
        </span>
        <span className="d-meta-sep" aria-hidden="true">·</span>
        <button type="button" onClick={() => reset(source, true, lang)}>{s.replay}</button>
        <button type="button" ref={sourceButton} aria-expanded={panel === "source"} aria-controls="source" onClick={() => {
          pause();
          setPanel(panel === "source" ? null : "source");
        }}>{s.viewSource}</button>
        <button type="button" className="d-list" ref={queueButton} aria-expanded={panel === "queue"} aria-controls="queue"
          onClick={() => setPanel(panel === "queue" ? null : "queue")}>
          {s.queue}<i className="d-arrow" />
        </button>
      </div>

      <div className="d-fx-bar" role="group" aria-label={s.fxLabel}>
        <span className="d-fx-label">{s.fxLabel}</span>
        {fxList.map((id, i) => (
          <button
            key={id}
            type="button"
            className="d-fx-chip"
            aria-pressed={fx === id}
            onClick={() => selectFx(id)}
          >
            <i className={`d-fx-swatch d-fx-swatch-${id}`} aria-hidden="true" />
            {s.fxNames[i]}
          </button>
        ))}
      </div>

      <div className="d-fold" id="queue" inert={panel !== "queue"}><div>
        <Queue s={s} current={example.id} next={next} choose={showScene} />
      </div></div>
      <div className="d-fold" id="source" inert={panel !== "source"}><div>
        <Inspector s={s} text={source} edit={text => reset(text, false, lang)} events={events} close={close} />
      </div></div>
    </section>
  );
}
