import { useEffect, useMemo, useRef, useState } from "react";
import type { Card, CardState } from "../src/index.js";
import { CardView, InlineCardMessage, preloadMermaid, ZH_CARD_MESSAGES } from "../src/react/index.js";
import { DIAGRAM_GALLERY_IDS, DIAGRAM_GROUPS, GALLERY, isDiagramsHash, type DiagramGroupId } from "./gallery.js";
import { highlightMarkup, highlightTsx } from "./highlight.js";
import { LifecycleDemo } from "./LifecycleDemo.js";
import { Logo, Preferences, useLang, useTheme } from "./Preferences.js";
import { Playground } from "./Playground.js";
import { Reply, useCardRecords } from "./reply.js";
import { PHOTOS } from "./semantic.js";
import { T, param, type Lang, type Strings } from "./strings.js";

const REPO = "https://github.com/FFatTiger/simple-intelligent-ui";
const NPM = "https://www.npmjs.com/package/simple-intelligent-ui";
const INSTALL = "npm i simple-intelligent-ui";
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

const sections = ["top", "gallery", "lifecycle", "host", "start"] as const;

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
          <Preferences lang={lang} setLang={setLang} dark={dark} toggleTheme={toggleTheme} />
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

const categoryKeys = ["all", "data", "layout", "forms", "media", "diagrams"] as const;
const DIAGRAMS_CATEGORY_INDEX = categoryKeys.indexOf("diagrams");

const categories = [
  components,
  ...[
    ["stat", "share", "trend", "bars", "progress", "table", "computed-trend", "stats-grid", "range-bars", "traffic-channels"],
    ["item", "timeline", "callout", "columns", "tabs", "walkthrough", "accordion", "env-vars"],
    ["choice", "fields", "buttons", "quick", "checklist", "slider", "rating", "paged", "programmatic-paged", "shipping-address", "mobile-chips"],
    ["carousel", "collage", "flashcards"],
    DIAGRAM_GALLERY_IDS,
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
  const [filter, setFilter] = useState(() => {
    const q = param("category")?.toLowerCase();
    const idx = q ? categoryKeys.indexOf(q as (typeof categoryKeys)[number]) : -1;
    if (idx >= 0) return idx;
    if (typeof window !== "undefined" && isDiagramsHash(window.location.hash)) {
      return DIAGRAMS_CATEGORY_INDEX;
    }
    return 0;
  });
  const [diagramGroup, setDiagramGroup] = useState<"all" | DiagramGroupId>(() => {
    const q = param("group")?.toLowerCase();
    return DIAGRAM_GROUPS.some(g => g.id === q) ? (q as DiagramGroupId) : "all";
  });
  const isDiagrams = categoryKeys[filter] === "diagrams";
  const items = useMemo(() => {
    const base = categories[filter];
    if (!isDiagrams || diagramGroup === "all") return base;
    return base.filter(item => "diagramGroup" in item && item.diagramGroup === diagramGroup);
  }, [filter, isDiagrams, diagramGroup]);
  const [selected, setSelected] = useState(() => {
    const qItem = param("item");
    const qCat = param("category")?.toLowerCase();
    const qGroup = param("group")?.toLowerCase();
    const catIdx = qCat
      ? categoryKeys.indexOf(qCat as (typeof categoryKeys)[number])
      : typeof window !== "undefined" && isDiagramsHash(window.location.hash)
        ? DIAGRAMS_CATEGORY_INDEX
        : -1;
    let pool = catIdx >= 0 ? categories[catIdx] : components;
    if (catIdx >= 0 && categoryKeys[catIdx] === "diagrams" && DIAGRAM_GROUPS.some(g => g.id === qGroup)) {
      pool = pool.filter(item => "diagramGroup" in item && item.diagramGroup === qGroup);
    }
    return (qItem && pool.find(item => item.id === qItem)) || pool[0];
  });
  const [grid, setGrid] = useState(() => param("view") === "grid");
  const [open, setOpen] = useState(false);
  const picker = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const onHashChange = () => {
      if (!isDiagramsHash(window.location.hash)) return;
      setOpen(false);
      setFilter(DIAGRAMS_CATEGORY_INDEX);
      setDiagramGroup("all");
      setSelected((prev) =>
        categories[DIAGRAMS_CATEGORY_INDEX].includes(prev)
          ? prev
          : categories[DIAGRAMS_CATEGORY_INDEX][0],
      );
      document.getElementById("gallery")?.scrollIntoView({ behavior: "instant" });
    };
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, []);
  function filterBy(index: number) {
    setOpen(false);
    setFilter(index);
    setDiagramGroup("all");
    if (!categories[index].includes(selected)) setSelected(categories[index][0]);
  }
  function filterGroup(next: "all" | DiagramGroupId) {
    setOpen(false);
    setDiagramGroup(next);
    const pool = next === "all"
      ? categories[filter]
      : categories[filter].filter(item => "diagramGroup" in item && item.diagramGroup === next);
    if (pool.length && !pool.includes(selected)) setSelected(pool[0]);
  }
  const groupedItems = useMemo(() => {
    if (!isDiagrams || diagramGroup !== "all") return null;
    return DIAGRAM_GROUPS.map(g => ({
      group: g,
      items: items.filter(item => "diagramGroup" in item && item.diagramGroup === g.id),
    })).filter(entry => entry.items.length > 0);
  }, [isDiagrams, diagramGroup, items]);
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
      {isDiagrams && (
        <div className="d-subfilters" role="group" aria-label={s.categories[filter]}>
          <button aria-pressed={diagramGroup === "all"} onClick={() => filterGroup("all")}>
            {s.categories[0]} {categories[filter].length}
          </button>
          {DIAGRAM_GROUPS.map(g => {
            const count = categories[filter].filter(item => "diagramGroup" in item && item.diagramGroup === g.id).length;
            return (
              <button key={g.id} aria-pressed={diagramGroup === g.id} onClick={() => filterGroup(g.id)}>
                {g.name[lang]} {count}
              </button>
            );
          })}
        </div>
      )}
      {grid && groupedItems ? (
        <div className="d-grid-groups">
          {groupedItems.map(({ group, items: groupList }) => (
            <div className="d-grid-group" key={group.id} data-diagram-group={group.id}>
              <h3 className="d-grid-group-title">{group.name[lang]}</h3>
              <div className="d-grid">
                {groupList.map(item => (
                  <GalleryTile key={`${lang}-${item.id}`} item={item} s={s} lang={lang} grid />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={grid ? "d-grid" : "d-split"}>
          {!grid && <nav className="d-catalog" aria-label={s.galleryTitle} onKeyDown={e => {
            if (open && e.key === "Escape") { setOpen(false); picker.current?.focus(); }
          }}>
            <button ref={picker} className="d-picker" aria-expanded={open} aria-controls="directory" onClick={() => setOpen(!open)}>
              {selected.name[lang]}<span className="d-arrow" />
            </button>
            <div className="d-directory" id="directory" key={`${filter}-${diagramGroup}`} data-open={open}>
              <div>{groupedItems ? groupedItems.map(({ group, items: groupList }) => (
                <div className="d-directory-section" key={group.id}>
                  <span className="d-directory-heading">{group.name[lang]}</span>
                  {groupList.map(item => <button key={item.id} aria-pressed={item === selected} onClick={() => {
                    setSelected(item);
                    if (open) { setOpen(false); picker.current?.focus(); }
                  }}>{item.name[lang]}</button>)}
                </div>
              )) : items.map(item => <button key={item.id} aria-pressed={item === selected} onClick={() => {
                setSelected(item);
                if (open) { setOpen(false); picker.current?.focus(); }
              }}>{item.name[lang]}</button>)}</div>
            </div>
          </nav>}
          {(grid ? items : [selected]).map(item => (
            <GalleryTile key={`${lang}-${item.id}`} item={item} s={s} lang={lang} grid={grid} />
          ))}
        </div>
      )}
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
  const [lang, setLang] = useLang();
  const s = T[lang];
  // Preload the Mermaid engine and sandboxed iframe during browser idle time.
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout?: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === "function") {
      const id = win.requestIdleCallback(() => {
        void preloadMermaid();
      }, { timeout: 2000 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => {
      void preloadMermaid();
    }, 200);
    return () => clearTimeout(timer);
  }, []);
  // On a cold load, native fragment navigation can run before React creates the sections.
  useEffect(() => {
    const id = location.hash.slice(1);
    if (!id) return;
    const targetId = isDiagramsHash(id) ? "gallery" : id;
    document.getElementById(targetId)?.scrollIntoView({ behavior: "instant" });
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
        <Playground lang={lang} />
        <Gallery s={s} lang={lang} />
        <LifecycleDemo lang={lang} />
        <HostExamples s={s} lang={lang} dark={theme === "dark"} />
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
