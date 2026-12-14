import {CardThemeProvider} from '../src/react/index.js';
import {PHOTOS} from './semantic.js';
import {getCardCheatsheet} from '../src/prompt/index.js';
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { parseReply, prepareCardActions, type Card, type CardActionRequest, type CardState } from "../src/index.js";
import { CardView, InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.js";
import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH, type DemoExample } from "./examples.js";
import { GALLERY } from "./gallery.js";
import { highlightMarkup, highlightTsx } from "./highlight.js";
import { DemoMarkdown } from "./markdown.js";

const REPO = "https://github.com/FFatTiger/simple-intelligent-ui";
const NPM = "https://www.npmjs.com/package/simple-intelligent-ui";
const INSTALL = "npm i simple-intelligent-ui";

type Lang = "en" | "zh";

const T = {
  en: {
    docs: "Docs",
    gallery: "Components",
    eyebrow: "Open source · MIT · React renderer, framework-free core",
    h1a: "Cards that live",
    h1b: "inside the chat.",
    lede: (c: ReactNode) => <>Let your model drop a {c} into an ordinary Markdown reply. It streams in place, between the words, and the conversation stays a conversation.</>,
    start: "Get started",
    copy: "Copy",
    copied: "Copied",
    assistant: "Assistant",
    typing: "typing…",
    online: "online",
    replay: "Replay",
    viewSource: "View source",
    close: "Close",
    composer: "Reply to Assistant…",
    modelOutput: "Model output",
    callbacks: "Callbacks",
    sourceNote: (c: ReactNode) => <>What the model actually wrote — plain Markdown with {c} tags. Edit it and the chat updates.</>,
    segments: (s: number, c: number) => `${s} segments · ${c} ${c === 1 ? "card" : "cards"}`,
    recovered: (n: number) => `${n} recovered ${n === 1 ? "issue" : "issues"}`,
    valid: "valid",
    eventsNote: (a: ReactNode, b: ReactNode) => <>Editing a field fires {a} — saved quietly, the model isn't woken. Pressing a button fires {b} with every value, and the card freezes.</>,
    eventsEmpty: "Try a field or button in the chat.",
    features: [
      ["Stays a conversation", "Cards sit between paragraphs in the order the model wrote them. No tool calls, no generated app — just a reply that happens to have structure."],
      ["Small models get it right", "A bilingual reference covers the common syntax in under 3 KiB per language. Unknown attributes are ignored and unclosed tags close themselves, so a sloppy card still renders."],
      ["Interaction that respects the turn", "Changing a field just saves the value. Only a button press sends an answer back to the model — with a snapshot of the whole card."],
    ],
    galleryTitle: "Every component",
    galleryLede: "Every example below is live. Click a button, change a field — it all works.",
    showSource: "Show markup",
    hideSource: "Hide markup",
    startTitle: "Two steps to wire it up",
    startBody: (c: ReactNode) => <>Add the cheatsheet to your system prompt, then render replies with {c}. The core parser has no dependencies, so you can also parse on the server and render anywhere.</>,
    guide: "Read the full guide →",
    quick: `import { InlineCardMessage } from "simple-intelligent-ui/react";
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";
import "simple-intelligent-ui/styles.css";

// 1. Teach the model the syntax
const system = ["You are a helpful assistant.", getCardCheatsheet("en")].join("\\n\\n");

// 2. Render whatever it replies — streaming is fine
<InlineCardMessage
  text={reply}
  streaming={isStreaming}
  onAction={(req) => sendToModel(req)}     // a button was pressed
  onValuesChange={(delta) => save(delta)}  // a field changed
/>`,
    examples: DEMO_EXAMPLES,
  },
  zh: {
    docs: "文档",
    gallery: "组件",
    eyebrow: "开源 · MIT · React 渲染器，核心不依赖任何框架",
    h1a: "随意在对话中",
    h1b: "组合的卡片",
    lede: (c: ReactNode) => <>让模型在普通的 Markdown 回复里直接写一个 {c}。它边生成边出现在文字之间，对话还是对话，不会变成一个应用。</>,
    start: "开始使用",
    copy: "复制",
    copied: "已复制",
    assistant: "助手",
    typing: "正在输入…",
    online: "在线",
    replay: "重播",
    viewSource: "看原文",
    close: "关闭",
    composer: "回复助手…",
    modelOutput: "模型原文",
    callbacks: "回调",
    sourceNote: (c: ReactNode) => <>模型实际写出来的东西：普通 Markdown 加 {c} 标签。改这里，左边跟着变。</>,
    segments: (s: number, c: number) => `${s} 段 · ${c} 张卡片`,
    recovered: (n: number) => `修复了 ${n} 处问题`,
    valid: "无错误",
    eventsNote: (a: ReactNode, b: ReactNode) => <>改字段触发 {a}：只存值，不叫醒模型。按按钮触发 {b}：带上卡片里所有的值发回去，卡片随即锁定。</>,
    eventsEmpty: "在左边的卡片里改个字段或者按个按钮试试。",
    features: [
      ["还是一段对话", "卡片按模型写的顺序夹在段落之间。不用工具调用，也不生成应用，只是一条恰好带了结构的回复。"],
      ["小模型也写得对", "中英文速查各不到 3 KiB。不认识的属性直接忽略，没闭合的标签自动补上，写得潦草也能显示。"],
      ["交互不抢话", "改字段只是把值存下来；只有按按钮才把答案发回给模型，附上整张卡片的快照。"],
    ],
    galleryTitle: "组件一览",
    galleryLede: "下面每个组件都能直接体验：按钮能按，字段能改。",
    showSource: "查看写法",
    hideSource: "收起写法",
    startTitle: "两步接进你的项目",
    startBody: (c: ReactNode) => <>把速查加进系统提示词，再用 {c} 渲染回复。核心解析器没有任何依赖，也可以在服务端解析、在任何地方渲染。</>,
    guide: "看完整文档 →",
    quick: `import { CardView, InlineCardMessage, ZH_CARD_MESSAGES } from "simple-intelligent-ui/react";
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";
import "simple-intelligent-ui/styles.css";

// 1. 教模型写法
const system = ["你是一个助手。", getCardCheatsheet("zh")].join("\\n\\n");

// 2. 渲染它的回复，流式输出也可以
<InlineCardMessage
  text={reply}
  streaming={isStreaming}
  messages={ZH_CARD_MESSAGES}             // 卡片界面用中文
  onAction={(req) => sendToModel(req)}     // 按了按钮
  onValuesChange={(delta) => save(delta)}  // 改了字段
/>`,
    examples: DEMO_EXAMPLES_ZH,
  },
} as const;

type Strings = (typeof T)[Lang];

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

function useLang() {
  const [lang, setLang] = useState<Lang>(() => {
    const p = param("lang");
    if (p === "zh" || p === "en") return p;
    return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
  });
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = lang === "zh" ? "simple-intelligent-ui · 随意在对话中组合的卡片" : "simple-intelligent-ui — cards that live inside the chat";
  }, [lang]);
  return [lang, setLang] as const;
}

function CopyButton({ text, s }: { text: string; s: Strings }) {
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
      {done ? s.copied : s.copy}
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

/** Editable code with a highlighted layer under a transparent textarea. */
function CodeEditor({ value, onChange, label }: { value: string; onChange: (v: string) => void; label: string }) {
  const pre = useRef<HTMLPreElement>(null);
  return (
    <div className="d-editor">
      <pre ref={pre} aria-hidden="true"><code>{highlightMarkup(value)}{"\n"}</code></pre>
      <textarea
        aria-label={label}
        spellCheck={false}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onScroll={(e) => {
          if (pre.current) {
            pre.current.scrollTop = e.currentTarget.scrollTop;
            pre.current.scrollLeft = e.currentTarget.scrollLeft;
          }
        }}
      />
    </div>
  );
}

/** Card state handling shared by the playground and the gallery tiles. */
function useCardRecords(log?: (kind: EventEntry["kind"], payload: unknown) => void) {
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

function Reply({ text, streaming, lang, cards }: { text: string; streaming?: boolean; lang: Lang; cards: ReturnType<typeof useCardRecords> }) {
  const prepared = useMemo(() => parseReply(text, { streaming }).segments.filter(s => s.type === "card").map(s =>
    s.closed && !s.interactionBroken ? { ...prepareCardActions(s.card), status: "open" as const } : undefined), [text, streaming]);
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

const HOLD_MS = 4500;

/**
 * The hero chat window. It plays the examples one after another (user bubble, then the reply streaming in,
 * a pause, the next one) until the visitor touches something. The markup and callbacks sit in a drawer.
 */
function Playground({ s, lang }: { s: Strings; lang: Lang }) {
  const examples = s.examples;
  const pinned = examples.some((e) => e.id === param("example"));
  const [exampleId, setExampleId] = useState(() => (pinned ? param("example")! : examples[0]!.id));
  const example: DemoExample = examples.find((e) => e.id === exampleId) ?? examples[0]!;
  const [source, setSource] = useState(example.reply);
  const [offset, setOffset] = useState(shouldStream() ? 0 : example.reply.length);
  const [auto, setAuto] = useState(() => shouldStream() && !pinned);
  const [drawer, setDrawer] = useState(() => param("source") === "1");
  const [events, setEvents] = useState<EventEntry[]>([]);
  const [tab, setTab] = useState<"source" | "events">("source");
  const seq = useRef(0);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const scroller = useRef<HTMLDivElement>(null);
  const cards = useCardRecords((kind, payload) =>
    setEvents((prev) => [{ id: ++seq.current, kind, time: new Date().toTimeString().slice(0, 8), payload }, ...prev].slice(0, 30)),
  );

  const streaming = offset < source.length;

  const play = (text: string) => {
    clearInterval(timer.current);
    cards.reset();
    setEvents([]);
    setSource(text);
    if (!shouldStream()) return setOffset(text.length);
    let pos = 0;
    setOffset(0);
    timer.current = setInterval(() => {
      pos = Math.min(text.length, pos + (lang === "zh" ? 3 : 5));
      setOffset(pos);
      if (pos >= text.length) clearInterval(timer.current);
    }, 22);
  };

  // Start (or restart after a language switch) the current example.
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = 0;
    play(example.reply);
    return () => clearInterval(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [example.reply]);

  // Carousel: once a reply has finished, hold it for a moment, then move on.
  useEffect(() => {
    if (!auto || streaming) return;
    const t = setTimeout(() => {
      const i = examples.findIndex((e) => e.id === exampleId);
      setExampleId(examples[(i + 1) % examples.length]!.id);
    }, HOLD_MS);
    return () => clearTimeout(t);
  }, [auto, streaming, exampleId, examples]);

  useEffect(() => {
    const el = scroller.current;
    if (el && streaming) el.scrollTop = el.scrollHeight;
  }, [offset, streaming]);

  const parsed = useMemo(() => parseReply(source), [source]);
  const cardCount = parsed.segments.filter((seg) => seg.type === "card").length;
  const stop = () => setAuto(false);

  return (
    <div className="d-play" data-gallery-id={example.id} data-example-id={example.id}>
      <div className="d-tabs" role="tablist">
        {examples.map((e) => (
          <button
            key={e.id + (e.id === example.id && auto && !streaming ? "-hold" : "")}
            type="button"
            role="tab"
            aria-selected={e.id === example.id}
            className={`d-tab${e.id === example.id && auto && !streaming ? " holding" : ""}`}
            style={{ "--hold": `${HOLD_MS}ms` } as CSSProperties}
            onClick={() => {
              stop();
              if (e.id === example.id) play(e.reply);
              else setExampleId(e.id);
            }}
          >
            {e.label}
          </button>
        ))}
      </div>

      <div className="d-frame">
        <section className="d-chat">
          <header className="d-chat-head">
            <span className="d-avatar" aria-hidden="true"><Logo /></span>
            <div className="d-chat-title">
              <strong>{s.assistant}</strong>
              <span>{streaming ? s.typing : s.online}</span>
            </div>
            <button type="button" className="d-ghost" onClick={() => { stop(); play(source); }} disabled={streaming}>{s.replay}</button>
            <button type="button" className="d-ghost d-code-btn" aria-expanded={drawer} onClick={() => { stop(); setDrawer((d) => !d); }}>
              <span aria-hidden="true">&lt;/&gt;</span> {s.viewSource}
            </button>
          </header>
          <div className="d-chat-body" ref={scroller} onPointerDown={stop}>
            <div className="d-user"><p>{example.prompt}</p></div>
            <div className="d-reply">
              <Reply text={source.slice(0, offset)} streaming={streaming} lang={lang} cards={cards} />
            </div>
          </div>
          <div className="d-composer" aria-hidden="true">
            <span>{s.composer}</span>
            <span className="d-send">↑</span>
          </div>
        </section>

        <aside className={`d-side${drawer ? " open" : ""}`} aria-hidden={!drawer} inert={!drawer || undefined}>
          <div className="d-side-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === "source"} onClick={() => setTab("source")}>{s.modelOutput}</button>
            <button type="button" role="tab" aria-selected={tab === "events"} onClick={() => setTab("events")}>
              {s.callbacks}{events.length ? <em>{events.length}</em> : null}
            </button>
            <button type="button" className="d-close" aria-label={s.close} onClick={() => setDrawer(false)}>×</button>
          </div>
          {tab === "source" ? (
            <div className="d-source">
              <p className="d-side-note">{s.sourceNote(<code>&lt;card&gt;</code>)}</p>
              <CodeEditor
                label={s.modelOutput}
                value={source}
                onChange={(v) => {
                  clearInterval(timer.current);
                  stop();
                  setSource(v);
                  setOffset(v.length);
                  cards.reset();
                  setEvents([]);
                }}
              />
              <div className="d-source-foot">
                <span>{s.segments(parsed.segments.length, cardCount)}</span>
                {parsed.issues.length ? <span className="d-warn">{s.recovered(parsed.issues.length)}</span> : <span className="d-ok">{s.valid}</span>}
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
              <p className="d-side-note">{s.eventsNote(<code>onValuesChange</code>, <code>onAction</code>)}</p>
              {events.length === 0 ? (
                <div className="d-empty">{s.eventsEmpty}</div>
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

function GalleryTile({ item, s, lang }: { item: (typeof GALLERY)[number]; s: Strings; lang: Lang }) {
  const [open, setOpen] = useState(false);
  const cards = useCardRecords();
  const src = item.src[lang];

  return (
    <article className="d-tile" data-gallery-id={item.id}>
      <header>
        <div>
          <h3>{item.name[lang]}</h3>
          <code>{item.tag}</code>
        </div>
        <button type="button" className="d-ghost" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? s.hideSource : s.showSource}
        </button>
      </header>
      <p>{item.desc[lang]}</p>
      {open ? <pre className="d-snippet"><code>{highlightMarkup(src)}</code></pre> : null}
      <div className="d-tile-card"><Reply text={src} lang={lang} cards={cards} /></div>
    </article>
  );
}

function HostExamples({lang}:{lang:Lang}) {
  const zh=lang==='zh';
  const source=`<card title="${zh?'每周计划':'Weekly plan'}">
<slider name="days" label="${zh?'天数':'Days'}" min="1" max="7" default="3"/>
<choice name="time" label="${zh?'时间':'Time'}" options="${zh?'早晨|中午|傍晚|夜间|不限':'AM|Noon|PM|Night|Any'}" display="dropdown"/>
<trend x="days" from="1" to="7" unit="min"><series value="{days*20}"/></trend>
${zh?'练习':'Practice'} · {days*20} min
![${zh?'咖啡':'Coffee'}](${PHOTOS[0]})
<button primary>${zh?'确认':'Confirm'}</button>
</card>`;
  return <section className="d-gallery" id="host">
    <h2>{zh?'宿主设置':'Host settings'}</h2>
    <p className="d-section-lede">{zh?'同一张卡，两套主题。打开菜单、点图或查看曲线，浮层跟随各自的配色。':'One card, two palettes. Try the menu, image and chart tooltip.'}</p>
    <CardThemeProvider value={{messages:zh?ZH_CARD_MESSAGES:undefined,classNames:{title:'d-host-title'},styles:{root:{'--siu-r-card':'16px'}}}}>
      <div className="d-tiles">
        {['#216f61','#99522e'].map((color,i)=><InlineCardMessage key={color} text={source} imagePolicy="click" disabledReason={zh?'示例仅供预览，仍可调整天数。':'Preview only. Adjust the days to explore.'}
          cardStyle={{'--siu-control':color,'--siu-chart-0':color,'--siu-live':color,'--siu-focus':color,'--siu-panel':i?'#271f1c':'#142623','--siu-bg':i?'#fff9f4':'#f6fbfa'}}
          cardStyles={{title:{color},menu:{borderColor:color},tooltip:{borderColor:color}}} />)}
        <InlineCardMessage formulas={false} text={'<card title="'+(zh?'关闭公式':'Formulas off')+'"><slider label="N" name="n" default="8"/> {n*2}</card>'}/>
      </div>
    </CardThemeProvider>
  </section>;
}

export function App() {
  const [theme, toggleTheme] = useTheme();
  const [lang, setLang] = useLang();
  const s = T[lang];
  return (
    <div className="d-page">
      <nav className="d-nav">
        <a className="d-brand" href="#top"><Logo /> simple-intelligent-ui</a>
        <div className="d-nav-links">
          <a href="#gallery">{s.gallery}</a>
          <a href="#start">{s.docs}</a>
          <a href={NPM}>npm</a>
          <a href={REPO} className="d-gh">GitHub</a>
          <div className="d-lang" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "zh"} onClick={() => setLang("zh")}>中</button>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          <button type="button" className="d-icon" onClick={toggleTheme} aria-label={theme === "dark" ? "Light mode" : "Dark mode"}>
            <ThemeIcon dark={theme === "dark"} />
          </button>
        </div>
      </nav>

      <header className="d-hero" id="top">
        <div className="d-hero-text">
        <p className="d-eyebrow">{s.eyebrow}</p>
        <h1>{s.h1a}{lang === "en" ? " " : null}<br className={lang === "en" ? "d-br" : undefined} />{s.h1b}</h1>
        <p className="d-lede">{s.lede(<code>&lt;card&gt;</code>)}</p>
        <div className="d-cta">
          <div className="d-install"><span>$</span><code>{INSTALL}</code><CopyButton text={INSTALL} s={s} /></div>
          <a className="d-btn" href="#start">{s.start}</a>
        </div>
        </div>
        <Playground key={lang} s={s} lang={lang} />
      </header>

      <section className="d-features">
        {s.features.map(([title, body]) => (
          <div key={title}>
            <h3>{title}</h3>
            <p>{body}</p>
          </div>
        ))}
      </section>

      <section className="d-gallery" id="gallery">
        <h2>{s.galleryTitle}</h2>
        <p className="d-section-lede">{s.galleryLede} {GALLERY.length} {lang==='zh'?'项组件':'components'} · {DEMO_EXAMPLES.length} {lang==='zh'?'条回复':'replies'} · {lang==='zh'?'速查':'Cheatsheet'} {new TextEncoder().encode(getCardCheatsheet(lang)).length} B</p>
        <div className="d-tiles">
          {GALLERY.map((item) => <GalleryTile key={`${lang}-${item.id}`} item={item} s={s} lang={lang} />)}
        </div>
        <ProgrammaticForm key={lang} lang={lang} />
      </section>

      <HostExamples lang={lang}/>
      <section className="d-start" id="start">
        <div className="d-start-text">
          <h2>{s.startTitle}</h2>
          <p>{s.startBody(<code>InlineCardMessage</code>)}</p>
          <a className="d-link" href={`${REPO}#readme`}>{s.guide}</a>
        </div>
        <div className="d-code">
          <div className="d-code-head"><span>chat.tsx</span><CopyButton text={s.quick} s={s} /></div>
          <pre><code>{highlightTsx(s.quick)}</code></pre>
        </div>
      </section>

      <footer className="d-foot">
        <span>simple-intelligent-ui · MIT</span>
        <span><a href={REPO}>GitHub</a> · <a href={NPM}>npm</a></span>
      </footer>
    </div>
  );
}

function ProgrammaticForm({ lang }: { lang: Lang }) {
  const zh = lang === "zh";
  const [result, setResult] = useState<CardState["result"]>();
  const card: Card = {
    schema: "2.0", header: { title: zh ? "练习安排" : "Practice schedule" },
    body: { elements: [{ tag: "form", name: "questions", paged: true, elements: [
      { tag: "select_static", name: "q0", label: zh ? "练习内容" : "Topic", allow_custom: true, required: true, options: [
        { text: zh ? "阅读" : "Reading", value: "A" }, { text: zh ? "口语" : "Speaking", value: "B" },
      ] },
      { tag: "input", name: "q1", label: zh ? "分钟数" : "Minutes", input_type: "number", min: 1, max: 90, required: true },
      { tag: "picker_time", name: "q2", label: zh ? "开始时间" : "Start time", required: true },
      { tag: "button", text: zh ? "提交安排" : "Submit schedule", type: "primary_filled", form_action_type: "submit" },
    ] }] },
  };
  return <article className="d-tile d-programmatic" data-gallery-id="programmatic-paged">
    <h3>{zh ? "用 JSON 定义的分页表单" : "Paged form from JSON"}</h3>
    <p>{zh ? "本例在浏览器里保存答案，最后一题填写完整后即可提交。" : "Answers stay in this browser. Complete the final question to submit."}</p>
    <CardView mode="form" disableIncompleteSubmit record={{ card, status: result ? "done" : "open", result }}
      onAction={req => setResult({ action: req.action, values: req.form_value })} messages={zh ? ZH_CARD_MESSAGES : undefined} />
    {result && <button className="d-ghost" onClick={() => setResult(undefined)}>{zh ? "重新填写" : "Start again"}</button>}
  </article>;
}
