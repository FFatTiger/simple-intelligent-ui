import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Card, CardState } from "../src/index.js";
import { CardThemeProvider, CardView, InlineCardMessage, ZH_CARD_MESSAGES } from "../src/react/index.js";
import { GALLERY } from "./gallery.js";
import { highlightMarkup, highlightTsx } from "./highlight.js";
import { initialMotion } from "./MotionPanel.js";
import { Playground } from "./Playground.js";
import { Reply, useCardRecords } from "./reply.js";
import { PHOTOS } from "./semantic.js";
import { T, param, type Lang, type Strings } from "./strings.js";

const REPO = "https://github.com/FFatTiger/simple-intelligent-ui";
const NPM = "https://www.npmjs.com/package/simple-intelligent-ui";
const INSTALL = "npm i simple-intelligent-ui";
const THEME_KEY = "siu-demo-theme";
const LANG_KEY = "siu-demo-lang";

function readStorage(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string | null): boolean {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function getSystemTheme(): "light" | "dark" {
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function clearQueryParam(name: string) {
  if (!param(name)) return;
  try {
    const url = new URL(window.location.href);
    url.searchParams.delete(name);
    window.history.replaceState(window.history.state, "", url);
  } catch {}
}

function applyThemeToDom(theme: "light" | "dark") {
  document.documentElement.dataset.theme = theme;
  document.documentElement.classList.toggle("dark", theme === "dark");
}

function useTheme() {
  const [override, setOverride] = useState<"light" | "dark" | null>(() => {
    const p = param("theme");
    if (p === "dark" || p === "light") return p;
    const saved = readStorage(THEME_KEY);
    if (saved === "dark" || saved === "light") return saved;
    return null;
  });
  const [sys, setSys] = useState<"light" | "dark">(getSystemTheme);

  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-color-scheme: dark)");
    if (!mq) return;
    const syncSystem = (matches: boolean) => {
      const next: "light" | "dark" = matches ? "dark" : "light";
      setSys(next);
      // If system changes to match a previous manual override, resume following system.
      setOverride((prev) => {
        if (prev && prev === next && !param("theme")) {
          writeStorage(THEME_KEY, null);
          return null;
        }
        return prev;
      });
    };
    const onChange = (e: MediaQueryListEvent) => syncSystem(e.matches);
    const onVisible = () => { if (!document.hidden) setSys(getSystemTheme()); };
    const onStorage = (e: StorageEvent) => {
      if (e.key !== THEME_KEY) return;
      setOverride(e.newValue === "dark" || e.newValue === "light" ? e.newValue : null);
    };
    if (typeof mq.addEventListener === "function") mq.addEventListener("change", onChange);
    else mq.addListener(onChange);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("storage", onStorage);
    return () => {
      if (typeof mq.removeEventListener === "function") mq.removeEventListener("change", onChange);
      else mq.removeListener(onChange);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const theme: "light" | "dark" = override ?? sys;

  useLayoutEffect(() => {
    applyThemeToDom(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    const currentSys = getSystemTheme();
    applyThemeToDom(next);
    setSys(currentSys);
    if (next === currentSys) {
      setOverride(null);
      writeStorage(THEME_KEY, null);
    } else {
      setOverride(next);
      writeStorage(THEME_KEY, next);
    }
    clearQueryParam("theme");
  }, [theme]);

  return [theme, toggleTheme] as const;
}

function useLang() {
  const [lang, setLangState] = useState<Lang>(() => {
    const p = param("lang");
    if (p === "zh" || p === "en") return p;
    const saved = readStorage(LANG_KEY);
    if (saved === "zh" || saved === "en") return saved;
    return navigator.language?.toLowerCase().startsWith("zh") ? "zh" : "en";
  });
  useEffect(() => {
    document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
    document.title = lang === "zh" ? "simple-intelligent-ui · 让卡片在对话中生长" : "simple-intelligent-ui — cards that live inside the chat";
  }, [lang]);
  const setLang = useCallback((next: Lang) => {
    setLangState(next);
    writeStorage(LANG_KEY, next);
    clearQueryParam("lang");
  }, []);
  return [lang, setLang] as const;
}

function CopyButton({ text, s }: { text: string; s: Strings }) {
  const [notice, setNotice] = useState("");
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(s.copied);
    } catch {
      setNotice(s.copyFailed);
    }
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 1600);
  }
  return (
    <button type="button" className="d-copy" onClick={copy} aria-label={notice || s.copy} title={notice || s.copy} aria-live="polite">
      <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
        {notice ? <path d={notice === s.copied ? "M3 10l5 5 9-10" : "M4 4l12 12M16 4 4 16"} /> : <>
          <rect x="7" y="7" width="10" height="11" rx="2" /><path d="M4.5 13A2 2 0 0 1 3 11V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2" />
        </>}
      </svg>
    </button>
  );
}

function Logo() {
  return (
    <svg className="d-logo" viewBox="0 0 24 24" aria-hidden="true">
      <rect x="1" y="3" width="22" height="18" rx="5" fill="currentColor" />
      <path d="M6 9h12M6 14h7" fill="none" stroke="var(--d-bg)" strokeWidth="2" strokeLinecap="round" />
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

const sections = ["top", "gallery", "host", "start"] as const;

function Navigation({ lang, setLang, dark, toggleTheme }: {
  lang: Lang; setLang: (lang: Lang) => void; dark: boolean; toggleTheme: () => void;
}) {
  const s = T[lang];
  const [active, setActive] = useState<string>("top");
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const anchors = sections.map(id => document.getElementById(id)!);
    function update() {
      const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
      const current = anchors.findLast(el => el.getBoundingClientRect().top <= 90);
      setActive(bottom ? "start" : current?.id ?? "top");
      setScrolled(window.scrollY > 1);
    }
    update();
    const resize = new ResizeObserver(update);
    anchors.forEach(anchor => resize.observe(anchor));
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!nav.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
    };
  }, [open]);
  return (
    <header className="d-bar" data-scrolled={scrolled}>
      <nav className="d-wrap d-nav" aria-label={s.menu} ref={nav} onKeyDown={e => {
        if (open && e.key === "Escape") { setOpen(false); toggle.current?.focus(); }
      }}>
        <a className="d-brand" href="#top" onClick={() => setOpen(false)}><Logo />simple-intelligent-ui</a>
        <button type="button" className="d-icon d-menu" aria-label={s.menu} aria-expanded={open} aria-controls="sections"
          onClick={() => setOpen(!open)} ref={toggle}>
          <svg viewBox="0 0 20 20" aria-hidden="true" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
            <path d={open ? "M4 4l12 12M16 4 4 16" : "M2 6.5h16M2 13.5h16"} />
          </svg>
        </button>
        <div id="sections" className="d-nav-links" data-open={open}>
          {sections.map(id => <a href={`#${id}`} aria-current={active === id ? "location" : undefined}
            onClick={() => setOpen(false)} key={id}>{id === "top" ? s.play : s[id]}</a>)}
        </div>
        <div className="d-settings">
          <div className="d-lang" role="group" aria-label="Language">
            <button type="button" aria-pressed={lang === "zh"} onClick={() => setLang("zh")}>中</button>
            <span aria-hidden="true">/</span>
            <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
          </div>
          <button type="button" className="d-icon" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? s.light : s.dark} title={dark ? s.light : s.dark}>
            <ThemeIcon dark={dark} />
          </button>
          <a className="d-repo" href={REPO} aria-label="GitHub"><span>GitHub</span>
            <svg viewBox="0 0 24 24" fill="currentColor" width="18" height="18" aria-hidden="true">
              <path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.69 1.13 1.69 1.13.98 1.68 2.58 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.14-2.96-.11-.28-.5-1.4.11-2.92 0 0 .93-.3 3.03 1.12a10.5 10.5 0 0 1 5.5 0c2.1-1.42 3.02-1.12 3.02-1.12.61 1.52.22 2.64.11 2.92a4.3 4.3 0 0 1 1.14 2.96c0 4.23-2.58 5.16-5.03 5.43.4.34.75 1 .75 2.04v3.01c0 .3.2.64.76.53A11 11 0 0 0 12 1Z" />
            </svg>
          </a>
        </div>
      </nav>
    </header>
  );
}

function scheduleCard(lang: Lang): Card {
  const zh = lang === "zh";
  return {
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
}

const components = [...GALLERY, {
  id: "programmatic-paged",
  name: { zh: "JSON 分页表单", en: "JSON paged form" },
  desc: { zh: "在浏览器里保存答案，填完最后一题即可提交。", en: "Answers stay in this browser. Complete the final question to submit." },
}];

const categories = [
  components,
  ...[
    ["stat", "share", "trend", "bars", "progress", "table", "computed-trend", "stats-grid", "range-bars"],
    ["item", "timeline", "callout", "columns", "tabs", "walkthrough", "accordion"],
    ["choice", "fields", "buttons", "quick", "checklist", "slider", "rating", "paged", "programmatic-paged"],
    ["carousel", "collage", "flashcards"],
  ].map(ids => components.filter(item => ids.includes(item.id))),
];

function GalleryTile({ item, s, lang, grid }: { item: (typeof components)[number]; s: Strings; lang: Lang; grid: boolean }) {
  const [open, setOpen] = useState(false);
  const cards = useCardRecords();
  const [result, setResult] = useState<CardState["result"]>();
  const card = useMemo(() => "src" in item ? null : scheduleCard(lang), [item, lang]);
  const src = "src" in item ? item.src[lang] : JSON.stringify(card, null, 2);
  const zh = lang === "zh";
  return (
    <article className="d-tile" data-gallery-id={item.id}>
      {grid && <h3>{item.name[lang]}</h3>}
      <header>
        <p>{item.desc[lang]}</p>
        <button className="d-more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? s.hideSource : s.showSource}
        </button>
      </header>
      {open && <pre className="d-snippet"><code>{card ? src : highlightMarkup(src)}</code></pre>}
      {card ? (
        <CardView key={result ? "receipt" : "form"} mode="form" disableIncompleteSubmit record={{ card, status: result ? "done" : "open", result }}
          onAction={req => setResult({ action: req.action, values: req.form_value })} messages={zh ? ZH_CARD_MESSAGES : undefined} />
      ) : <Reply text={src} lang={lang} cards={cards} />}
      {result && <button className="d-reset" onClick={() => setResult(undefined)}>{zh ? "重新填写" : "Start again"}</button>}
    </article>
  );
}

function Gallery({ s, lang }: { s: Strings; lang: Lang }) {
  const [filter, setFilter] = useState(0);
  const [selected, setSelected] = useState(components[0]);
  const [grid, setGrid] = useState(false);
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLButtonElement>(null);
  const items = categories[filter];
  function filterBy(index: number) {
    setOpen(false);
    setFilter(index);
    if (!categories[index].includes(selected)) setSelected(categories[index][0]);
  }
  return (
    <section className="d-section d-gallery" id="gallery">
      <header className="d-gallery-head">
        <h2>{s.galleryTitle}</h2>
        <div className="d-filters">
          {s.categories.map((label, i) => (
            <button key={i} aria-pressed={filter === i} onClick={() => filterBy(i)}>
              {label}{i === 0 && ` ${components.length}`}
            </button>
          ))}
        </div>
        <div className="d-mode">
          <button aria-pressed={!grid} onClick={() => setGrid(false)}>{s.single}</button>
          <span aria-hidden="true">/</span>
          <button aria-pressed={grid} onClick={() => { setOpen(false); setGrid(true); }}>{s.grid}</button>
        </div>
      </header>
      <div className={grid ? "d-grid" : "d-split"}>
        {!grid && <nav className="d-catalog" aria-label={s.galleryTitle} onKeyDown={e => {
          if (open && e.key === "Escape") { setOpen(false); picker.current?.focus(); }
        }}>
          <button ref={picker} className="d-picker" aria-expanded={open} aria-controls="directory" onClick={() => setOpen(!open)}>
            {selected.name[lang]}<span className="d-arrow" />
          </button>
          <div className="d-directory" id="directory" key={filter} data-open={open}>
            <div>{items.map(item => <button key={item.id} aria-pressed={item === selected} onClick={() => {
              setSelected(item);
              if (open) { setOpen(false); picker.current?.focus(); }
            }}>{item.name[lang]}</button>)}</div>
          </div>
        </nav>}
        {(grid ? items : [selected]).map(item => (
          <GalleryTile key={`${lang}-${item.id}`} item={item} s={s} lang={lang} grid={grid} />
        ))}
      </div>
    </section>
  );
}

function HostExamples({ lang, s, dark }: { lang: Lang; s: Strings; dark: boolean }) {
  const [mode, setMode] = useState(0);
  const zh = lang === "zh";
  const clay = mode === 1;
  const color = dark ? (clay ? "#dfa784" : "#83c9b4") : (clay ? "#99522e" : "#216f61");
  const surface = dark ? (clay ? "#271f1c" : "#142623") : (clay ? "#fff9f4" : "#f6fbfa");
  const source = `<card title="${zh ? "每周计划" : "Weekly plan"}">
<slider name="days" label="${zh ? "天数" : "Days"}" min="1" max="7" default="3"/>
<choice name="time" label="${zh ? "时间" : "Time"}" options="${zh ? "早晨|中午|傍晚|夜间|不限" : "AM|Noon|PM|Night|Any"}" display="dropdown"/>
<trend x="days" from="1" to="7" unit="min"><series value="{days*20}"/></trend>
${zh ? "练习" : "Practice"} · {days*20} min
![${zh ? "咖啡" : "Coffee"}](${PHOTOS[0]})
</card>`;
  return (
    <section className="d-section d-split" id="host">
      <div className="d-notes">
        <h2>{s.hostTitle}</h2>
        {s.hostBody}
      </div>
      <div>
        <div className="d-palettes">
          {s.palettes.map((name, i) => <button key={i} aria-pressed={mode === i} onClick={() => setMode(i)}>{name}</button>)}
        </div>
        {mode === 2 ? (
          <InlineCardMessage formulas={false} messages={zh ? ZH_CARD_MESSAGES : undefined}
            text={`<card title="${s.palettes[2]}"><slider label="N" name="n" default="8"/> {n*2}</card>`} />
        ) : (
          <InlineCardMessage text={source} imagePolicy="click" messages={zh ? ZH_CARD_MESSAGES : undefined}
            cardStyle={{ "--siu-control": color, "--siu-chart-0": color, "--siu-live": color, "--siu-focus": color,
              "--siu-panel": surface, "--siu-bg": surface, "--siu-surface": surface }}
            cardStyles={{ title: { color }, menu: { borderColor: color }, tooltip: { borderColor: color } }} />
        )}
      </div>
    </section>
  );
}

export function App() {
  const [theme, toggleTheme] = useTheme();
  const [motion, setMotion] = useState(initialMotion);
  const cardTheme = useMemo(() => ({ motion }), [motion]);
  const [lang, setLang] = useLang();
  const s = T[lang];
  // On a cold load, native fragment navigation can run before React creates the sections.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (id) document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, []);
  return (
    <div className="d-page" id="top">
      <Navigation lang={lang} setLang={setLang} dark={theme === "dark"} toggleTheme={toggleTheme} />
      <main className="d-wrap">
        <header className="d-hero">
          <p>simple-intelligent-ui <span>·</span> React</p>
          <h1>{s.headline}</h1>
          <p className="d-lede">{s.lede}</p>
        </header>
        <CardThemeProvider value={cardTheme}>
          <Playground lang={lang} options={motion} changeMotion={setMotion} />
          <Gallery s={s} lang={lang} />
          <HostExamples s={s} lang={lang} dark={theme === "dark"} />
        </CardThemeProvider>
        <section className="d-section d-split" id="start">
          <div className="d-notes">
            <h2>{s.startTitle}</h2>
            <p>{s.startBody}</p>
            <div className="d-install"><code><span>$ </span>{INSTALL}</code><CopyButton text={INSTALL} s={s} /></div>
            <a className="d-more" href={`${REPO}#readme`}>{s.guide}</a>
          </div>
          <div className="d-code">
            <div className="d-code-head"><span>chat.tsx</span><CopyButton text={s.quick} s={s} /></div>
            <pre><code>{highlightTsx(s.quick)}</code></pre>
          </div>
        </section>
      </main>
      <footer className="d-wrap"><div className="d-foot">
        <span>simple-intelligent-ui · MIT</span>
        <a href={REPO}>GitHub</a>
        <a href={NPM}>npm</a>
      </div></footer>
    </div>
  );
}
