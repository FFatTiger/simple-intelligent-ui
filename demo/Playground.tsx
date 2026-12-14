import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { parseReply } from "../src/index.js";
import { playbackOffsets, SCENE_GROUPS, type DemoExample } from "./examples.js";
import { Reply, useCardRecords, type EventEntry } from "./reply.js";
import { T, param, type Lang, type Strings } from "./strings.js";

const queue = ["live-calc", "stats", "computed-trend", "walkthrough", "logs", "study", "compare", "care"];
const extras = SCENE_GROUPS.flatMap(group => group.scenes.map(([id]) => id)).filter(id => !queue.includes(id));
const holdMs = 4500;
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

/** A run owns the stream, edited source and card records. A new scene cancels all three together. */
function useStream(example: DemoExample, lang: Lang, animate: boolean) {
  const [source, setSource] = useState(example.reply);
  const [offset, setOffset] = useState(animate ? 0 : source.length);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const seq = useRef(0);
  const cards = useCardRecords((kind, payload) => {
    const entry = { id: ++seq.current, kind, time: new Date().toTimeString().slice(0, 8), payload };
    setEvents(prev => [entry, ...prev].slice(0, 30));
  });
  const frame = useRef(0);
  function play(text: string, stream: boolean) {
    cancelAnimationFrame(frame.current);
    setSource(text);
    if (!stream || !text || motion.matches) return setOffset(text.length);
    setOffset(0);
    const offsets = playbackOffsets(text, lang);
    const start = performance.now();
    const duration = Math.min(3000, Math.max(2000, offsets.length * 50));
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
  }
  useEffect(() => {
    if (animate) play(example.reply, true);
    return () => cancelAnimationFrame(frame.current);
  }, []);
  function reset(text: string, replay: boolean) {
    cards.reset();
    setEvents([]);
    play(text, replay);
  }
  function finish() {
    cancelAnimationFrame(frame.current);
    setOffset(source.length);
  }
  return { source, offset, cards, events, reset, finish };
}

export function Playground({ lang }: { lang: Lang }) {
  const [scene, setScene] = useState({ id: initial ?? queue[0], serial: 0 });
  const [panel, setPanel] = useState<Panel>(() => param("source") === "1" ? "source" : null);
  const [auto, setAuto] = useState(() => streamOnLoad && !initial && !panel);
  const [cursor, setCursor] = useState(queue.indexOf(scene.id));
  const next = (cursor + 1) % queue.length;
  const choose = useCallback((id: string) => {
    // A one-off scene borrows a turn without consuming the next entry in the loop.
    if (queue.includes(id)) setCursor(queue.indexOf(id));
    setScene(prev => ({ id, serial: prev.serial + 1 }));
    setPanel(null);
  }, []);
  return (
    <Player key={`${lang}-${scene.serial}`} lang={lang} example={T[lang].examples.find(e => e.id === scene.id)!}
      animate={scene.serial ? !motion.matches : streamOnLoad} next={next} choose={choose}
      auto={auto} setAuto={setAuto} panel={panel} setPanel={setPanel} />
  );
}

function Player({ lang, example, animate, next, choose, auto, setAuto, panel, setPanel }: {
  lang: Lang; example: DemoExample; animate: boolean; next: number; choose: (id: string) => void;
  auto: boolean; setAuto: (enabled: boolean) => void; panel: Panel; setPanel: (panel: Panel) => void;
}) {
  const s = T[lang];
  const index = queue.indexOf(example.id);
  const stage = useRef<HTMLDivElement>(null);
  const sourceButton = useRef<HTMLButtonElement>(null);
  const queueButton = useRef<HTMLButtonElement>(null);
  const { source, offset, cards, events, reset, finish } = useStream(example, lang, animate);
  const streaming = offset < source.length;
  const percent = streaming ? Math.floor(offset / source.length * 100) : 100;
  const holding = auto && !streaming && !panel;
  const pause = () => setAuto(false);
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
  }, [source]);

  function close() {
    (panel === "source" ? sourceButton : queueButton).current?.focus({ preventScroll: true });
    setPanel(null);
  }
  useEffect(() => {
    if (!panel) return;
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) close(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel]);

  function showScene(id: string) {
    if (stage.current!.getBoundingClientRect().top < 56) stage.current!.scrollIntoView({ behavior: "instant" });
    choose(id);
  }
  return (
    <section className="d-play" aria-label={s.play} data-example-id={example.id} data-auto={auto}>
      <div className="d-stage" ref={stage} data-streaming={streaming}>
        <div className="d-progress" aria-hidden="true">
          <div className="d-track" key={cards.generation} style={{ transform: `scaleX(${percent / 100})` }} />
          {holding && <div className="d-countdown" style={{ animationDuration: `${holdMs}ms` }} />}
        </div>
        <div className="d-status">
          <div><i className="d-dot" />{streaming ? <>{s.streaming} <span>{percent}%</span></> : <>
            <strong>{s.sceneNames[index] ?? example.label}</strong><span>· {s.ready}</span>
          </>}</div>
          <div>
            {index >= 0 && <span className="d-position">{index + 1} / {queue.length}</span>}
            {auto ? <span className="d-up-next">{s.next}{lang === "zh" ? "：" : ": "}{s.sceneNames[next]}</span> : s.paused}
          </div>
        </div>
        <div className="d-conversation">
          <p className="d-user">{example.prompt}</p>
          <div className="d-reply" aria-busy={streaming} onPointerDownCapture={pause} onClickCapture={pause}
            onFocusCapture={pause} onInputCapture={pause} onKeyDownCapture={pause}>
            <Reply text={source.slice(0, offset)} streaming={streaming} lang={lang} cards={cards} />
          </div>
        </div>
      </div>
      <div className="d-controls">
        <button className="d-next" onClick={() => showScene(queue[next])}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M17 9a7 7 0 1 0-2 6M17 4v5h-5" /></svg>{s.change}
        </button>
        <button className="d-auto" aria-label={auto ? s.pause : s.resume} onClick={() => {
          if (!auto) setPanel(null);
          setAuto(!auto);
        }}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path fill="currentColor" stroke="none" d={auto ? "M5 4h3v12H5zM12 4h3v12h-3z" : "M5 3l12 7-12 7z"} /></svg>
          <span>{auto ? s.pause : s.resume}</span>
        </button>
        <button className="d-replay" aria-label={s.replay} onClick={() => reset(source, true)}>
          <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 9a7 7 0 1 1 2 6M3 4v5h5" /></svg><span>{s.replay}</span>
        </button>
        <button ref={sourceButton} aria-expanded={panel === "source"} aria-controls="source" onClick={() => {
          pause();
          setPanel(panel === "source" ? null : "source");
        }}>{s.viewSource}</button>
        <button className="d-list" ref={queueButton} aria-expanded={panel === "queue"} aria-controls="queue"
          onClick={() => setPanel(panel === "queue" ? null : "queue")}>
          {s.queue}<span> · {example.label}</span><i className="d-arrow" />
        </button>
      </div>
      <div className="d-fold" id="queue" inert={panel !== "queue"}><div>
        <Queue s={s} current={example.id} next={next} choose={showScene} />
      </div></div>
      <div className="d-fold" id="source" inert={panel !== "source"}><div>
        <Inspector s={s} text={source} edit={text => reset(text, false)} events={events} close={close} />
      </div></div>
    </section>
  );
}
