import { useEffect, useMemo, useRef, useState } from "react";
import { parseReply, type Card, type CardActionRequest, type CardState } from "../src/index.js";
import { InlineCardMessage } from "../src/react/index.js";
import { DEMO_EXAMPLES, type DemoExample } from "./examples.js";
import { DemoMarkdown } from "./markdown.js";

const REPO = "https://github.com/FFatTiger/simple-intelligent-ui";
const NPM = "https://www.npmjs.com/package/simple-intelligent-ui";
const INSTALL = "npm i simple-intelligent-ui";

interface EventEntry {
  id: number;
  kind: "onAction" | "onValuesChange";
  time: string;
  payload: unknown;
}

const param = (name: string) => new URLSearchParams(window.location.search).get(name);
const reducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
// ?still=1 renders the finished reply right away (screenshots, tests).
const shouldStream = () => !reducedMotion() && param("still") !== "1";

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const p = param("theme");
    if (p === "dark" || p === "light") return p;
    return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);
  return [theme, () => setTheme((t) => (t === "light" ? "dark" : "light"))] as const;
}

function CopyButton({ text, label = "Copy" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="d-copy"
      onClick={() => {
        void navigator.clipboard?.writeText(text);
        setDone(true);
        setTimeout(() => setDone(false), 1400);
      }}
    >
      {done ? "Copied" : label}
    </button>
  );
}

function Logo() {
  return (
    <svg className="d-logo" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2.5" y="3.5" width="19" height="13" rx="4" fill="none" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 20.5h10" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
      <rect x="6" y="7.5" width="7" height="2" rx="1" fill="currentColor" />
      <rect x="6" y="11" width="12" height="2" rx="1" fill="var(--d-amber)" />
    </svg>
  );
}

function ThemeIcon({ dark }: { dark: boolean }) {
  return dark ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" strokeWidth="1.6" /><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" /></svg>
  );
}

/** One example played as a chat turn: user bubble, then the assistant reply streaming in. */
function Playground() {
  const initial = DEMO_EXAMPLES.find((e) => e.id === param("example")) ?? DEMO_EXAMPLES[0]!;
  const [example, setExample] = useState<DemoExample>(initial);
  const [source, setSource] = useState(initial.reply);
  const [offset, setOffset] = useState(shouldStream() ? 0 : initial.reply.length);
  const [records, setRecords] = useState<Array<CardState | undefined>>([]);
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [tab, setTab] = useState<"source" | "events">("source");
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);

  const streaming = offset < source.length;

  const play = (text: string) => {
    clearInterval(timer.current);
    setRecords([]);
    if (!shouldStream()) return setOffset(text.length);
    let pos = 0;
    setOffset(0);
    timer.current = setInterval(() => {
      pos = Math.min(text.length, pos + 5);
      setOffset(pos);
      if (pos >= text.length) clearInterval(timer.current);
    }, 22);
  };

  useEffect(() => {
    play(initial.reply);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el && streaming) el.scrollTop = el.scrollHeight;
  }, [offset, streaming]);

  const pick = (next: DemoExample) => {
    setExample(next);
    setSource(next.reply);
    if (scroller.current) scroller.current.scrollTop = 0;
    play(next.reply);
  };

  const shown = source.slice(0, offset);
  const parsed = useMemo(() => parseReply(source), [source]);
  const cards = parsed.segments.filter((s) => s.type === "card").length;

  const log = (kind: EventEntry["kind"], payload: unknown) => {
    setEvents((prev) => [{ id: ++seq.current, kind, time: new Date().toTimeString().slice(0, 8), payload }, ...prev].slice(0, 30));
  };

  const onAction = (req: CardActionRequest, { cardIndex, card }: { cardIndex: number; card: Card }) => {
    log("onAction", { cardIndex, ...req });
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
    log("onValuesChange", { cardIndex, delta });
    setRecords((prev) => {
      const next = [...prev];
      const old = next[cardIndex];
      if (old?.status === "done") return prev;
      next[cardIndex] = { ...old, card, status: "open", values: { ...(old?.values ?? {}), ...delta }, valuesUpdatedAt: new Date().toISOString() };
      return next;
    });
  };

  return (
    <div className="d-play">
      <div className="d-tabs" role="tablist" aria-label="Examples">
        {DEMO_EXAMPLES.map((e) => (
          <button key={e.id} type="button" role="tab" aria-selected={e.id === example.id} className="d-tab" onClick={() => pick(e)}>
            {e.label}
          </button>
        ))}
      </div>

      <div className="d-frame">
        <section className="d-chat" aria-label="Chat preview">
          <header className="d-chat-head">
            <span className="d-avatar" aria-hidden="true"><Logo /></span>
            <div className="d-chat-title">
              <strong>Assistant</strong>
              <span>{streaming ? "typing…" : "online"}</span>
            </div>
            <button type="button" className="d-ghost" onClick={() => play(source)} disabled={streaming}>
              Replay
            </button>
          </header>
          <div className="d-chat-body" ref={scroller}>
            <div className="d-user"><p>{example.prompt}</p></div>
            <div className="d-reply">
              <InlineCardMessage
                text={shown}
                streaming={streaming}
                records={records}
                onAction={onAction}
                onValuesChange={onValuesChange}
                renderText={(text) => <DemoMarkdown className="d-text" text={text} />}
                renderMarkdown={({ text, className, inline }) => <DemoMarkdown className={className} text={text} inline={inline} />}
              />
            </div>
          </div>
          <div className="d-composer" aria-hidden="true">
            <span>Reply to Assistant…</span>
            <span className="d-send">↑</span>
          </div>
        </section>

        <aside className="d-side" aria-label="Under the hood">
          <div className="d-side-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "source"} onClick={() => setTab("source")}>
              Model output
            </button>
            <button type="button" role="tab" aria-selected={tab === "events"} onClick={() => setTab("events")}>
              Callbacks{events.length ? <em>{events.length}</em> : null}
            </button>
          </div>
          {tab === "source" ? (
            <div className="d-source">
              <p className="d-side-note">
                What the model actually wrote — plain Markdown with <code>&lt;card&gt;</code> tags. Edit it and the chat updates.
              </p>
              <textarea
                aria-label="Model reply source"
                spellCheck={false}
                value={source}
                onChange={(e) => {
                  clearInterval(timer.current);
                  setSource(e.target.value);
                  setOffset(e.target.value.length);
                  setRecords([]);
                }}
              />
              <div className="d-source-foot">
                <span>{parsed.segments.length} segments · {cards} {cards === 1 ? "card" : "cards"}</span>
                {parsed.issues.length ? <span className="d-warn">{parsed.issues.length} recovered {parsed.issues.length === 1 ? "issue" : "issues"}</span> : <span className="d-ok">valid</span>}
              </div>
              {parsed.issues.length ? (
                <ul className="d-issues">
                  {parsed.issues.map((issue, i) => (
                    <li key={i}><code>{issue.code}</code> {issue.message}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : (
            <div className="d-events">
              <p className="d-side-note">
                Editing a field fires <code>onValuesChange</code> — saved quietly, the model isn't woken. Pressing a button fires <code>onAction</code> with every value, and the card freezes.
              </p>
              {events.length === 0 ? (
                <div className="d-empty">Try a field or button in the chat.</div>
              ) : (
                events.map((ev) => (
                  <div className="d-event" key={ev.id}>
                    <div><b className={ev.kind}>{ev.kind}</b><time>{ev.time}</time></div>
                    <pre>{JSON.stringify(ev.payload, null, 2)}</pre>
                  </div>
                ))
              )}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

const FEATURES = [
  {
    title: "Stays a conversation",
    body: "Cards sit between paragraphs in the order the model wrote them. No tool calls, no generated app — just a reply that happens to have structure.",
  },
  {
    title: "Small models get it right",
    body: "The whole syntax fits in a ~2 KB cheatsheet. Unknown attributes are ignored and unclosed tags close themselves, so a sloppy card still renders.",
  },
  {
    title: "Interaction that respects the turn",
    body: "Changing a field just saves the value. Only a button press sends an answer back to the model — with a snapshot of the whole card.",
  },
];

const COMPONENTS: Array<[string, string]> = [
  ["stat", "Headline numbers with notes and sparklines"],
  ["share", "Donut breakdowns of a total"],
  ["trend", "Line and bar charts, multi-series"],
  ["progress", "Steps or value / total"],
  ["item", "Rows with icon, status and actions"],
  ["table", "Markdown tables with sticky first column"],
  ["timeline", "Time-ordered events"],
  ["callout", "Notes, tips and warnings"],
  ["choice", "Single or multi select, chips or dropdown"],
  ["input · date · toggle", "Form fields that save as you type"],
  ["button", "Submit, secondary or link actions"],
  ["details", "Collapsible extra detail"],
];

const QUICKSTART = `import { InlineCardMessage } from "simple-intelligent-ui/react";
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";
import "simple-intelligent-ui/styles.css";

// 1. Teach the model the syntax
const system = ["You are a helpful assistant.", getCardCheatsheet("en")].join("\\n\\n");

// 2. Render whatever it replies — streaming is fine
<InlineCardMessage
  text={reply}
  streaming={isStreaming}
  onAction={(req) => sendToModel(req)}   // a button was pressed
  onValuesChange={(delta) => save(delta)} // a field changed
/>`;

export function App() {
  const [theme, toggleTheme] = useTheme();
  return (
    <div className="d-page">
      <nav className="d-nav">
        <a className="d-brand" href="#top"><Logo /> simple-intelligent-ui</a>
        <div className="d-nav-links">
          <a href="#start">Docs</a>
          <a href={NPM}>npm</a>
          <a href={REPO}>GitHub</a>
          <button type="button" className="d-icon" onClick={toggleTheme} aria-label={theme === "dark" ? "Light mode" : "Dark mode"}>
            <ThemeIcon dark={theme === "dark"} />
          </button>
        </div>
      </nav>

      <header className="d-hero" id="top">
        <p className="d-eyebrow">Open source · MIT · React renderer, framework-free core</p>
        <h1>Cards that live <br className="d-br" />inside the chat.</h1>
        <p className="d-lede">
          Let your model drop a <code>&lt;card&gt;</code> into an ordinary Markdown reply. It streams in place, between the words,
          and the conversation stays a conversation.
        </p>
        <div className="d-cta">
          <div className="d-install"><span>$</span><code>{INSTALL}</code><CopyButton text={INSTALL} /></div>
          <a className="d-btn" href="#start">Get started</a>
        </div>
      </header>

      <Playground />

      <section className="d-features">
        {FEATURES.map((f) => (
          <div key={f.title}>
            <h3>{f.title}</h3>
            <p>{f.body}</p>
          </div>
        ))}
      </section>

      <section className="d-start" id="start">
        <div className="d-start-text">
          <h2>Two steps to wire it up</h2>
          <p>Add the cheatsheet to your system prompt, then render replies with <code>InlineCardMessage</code>. The core parser has no dependencies, so you can also parse on the server and render anywhere.</p>
          <a className="d-link" href={`${REPO}#readme`}>Read the full guide →</a>
        </div>
        <div className="d-code">
          <div className="d-code-head"><span>chat.tsx</span><CopyButton text={QUICKSTART} /></div>
          <pre><code>{QUICKSTART}</code></pre>
        </div>
      </section>

      <section className="d-components">
        <h2>What a card can hold</h2>
        <ul>
          {COMPONENTS.map(([name, desc]) => (
            <li key={name}><code>&lt;{name.split(" · ")[0]}&gt;</code>{name.includes(" · ") ? <span className="d-more">{name.slice(name.indexOf(" · "))}</span> : null}<p>{desc}</p></li>
          ))}
        </ul>
      </section>

      <footer className="d-foot">
        <span>simple-intelligent-ui · MIT</span>
        <span><a href={REPO}>GitHub</a> · <a href={NPM}>npm</a></span>
      </footer>
    </div>
  );
}
