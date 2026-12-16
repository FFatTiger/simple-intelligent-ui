import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles.css';
import '../demo.css';
import './preview.css';
import { DEFAULT_CARD_MESSAGES, InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { MermaidDiagram } from '../../src/react/mermaid/index.js';
import { Logo, useTheme } from '../Preferences.js';
import { samples } from './examples.js';
import { getDiagram } from './engine.js';
import { animate } from './motion.js';
import { complex, isComplex, type Sample } from './catalog.js';
import { LargeDiagram } from './Viewer.js';
import { escCardAttr, SAFE_CARD_SLOT, StreamPreview, type ActiveDiagram } from './StreamPreview.js';
import { library, type DiagramExample } from './library.js';
import { loadMermaid } from './mermaid-loader.js';
import { DiagramCatalog } from './DiagramCatalog.js';
import { SourceEditor } from './SourceEditor.js';
import {
  CUSTOM_STARTER,
  familyMeta,
  normalizeFamilyKey,
  UI_TEXT,
  type DiagramLang,
} from './i18n.js';

const LANG_KEY = 'siu-diagram-lang';

const paths = {
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  replay: 'M3 4v6h6M3.4 10A9 9 0 1 1 5 18',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
  expand: 'M9 4H4v5m0-5 6 6m5 10h5v-5m0 5-6-6',
  close: 'M5 5l14 14M19 5 5 19',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
};

function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

function useDiagramLang() {
  const [lang, setLangState] = useState<DiagramLang>(() => {
    const q = new URLSearchParams(location.search).get('lang');
    if (q === 'zh' || q === 'en') return q;
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved === 'zh' || saved === 'en') return saved;
    } catch {}
    return 'zh';
  });

  useEffect(() => {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    document.title = UI_TEXT[lang].pageTitle;
  }, [lang]);

  const toggleLang = useCallback(() => {
    setLangState((prev) => {
      const next: DiagramLang = prev === 'zh' ? 'en' : 'zh';
      try {
        localStorage.setItem(LANG_KEY, next);
      } catch {}
      try {
        const url = new URL(location.href);
        if (url.searchParams.has('lang')) {
          url.searchParams.delete('lang');
          history.replaceState(history.state, '', url);
        }
      } catch {}
      return next;
    });
  }, []);

  return [lang, toggleLang] as const;
}

type HashResolution =
  | { kind: 'none' }
  | { kind: 'legacy'; index: number }
  | { kind: 'library'; example: DiagramExample }
  | { kind: 'custom' };

function resolveHashTarget(rawHash: string): HashResolution {
  let clean = rawHash.replace(/^#/, '');
  try {
    clean = decodeURIComponent(clean);
  } catch {}
  clean = clean.trim();
  if (!clean) return { kind: 'none' };

  const legacyIdx = samples.findIndex((s) => s.id === clean);
  if (legacyIdx !== -1) return { kind: 'legacy', index: legacyIdx };

  if (clean.toLowerCase() === 'custom') return { kind: 'custom' };

  const normalizedTarget = clean.replace(/^family\//i, '');
  const exactId = library.find(
    (item) => item.id === clean || item.id === normalizedTarget,
  );
  if (exactId) return { kind: 'library', example: exactId };

  const targetKey = normalizeFamilyKey(normalizedTarget);
  const familyMatch = library.find((item) => {
    const itemKey = normalizeFamilyKey(item.family);
    const meta = familyMeta(item.family);
    return (
      itemKey === targetKey ||
      meta.groupKey === targetKey ||
      meta.zh.toLowerCase() === normalizedTarget.toLowerCase() ||
      meta.en.toLowerCase() === normalizedTarget.toLowerCase()
    );
  });
  if (familyMatch) return { kind: 'library', example: familyMatch };

  return { kind: 'none' };
}

function updateUrlHash(hash: string) {
  try {
    const url = new URL(location.href);
    url.hash = hash;
    history.replaceState(history.state, '', url);
  } catch {}
}

function Chart({
  sample,
  lang,
  onApplyCustom,
}: {
  sample: Sample;
  lang: DiagramLang;
  onApplyCustom: (source: string) => void;
}) {
  const t = UI_TEXT[lang];
  const [sourceOpen, setSourceOpen] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [open, setOpen] = useState(false);
  const [art, setArt] = useState('');
  const [error, setError] = useState(false);
  const [run, setRun] = useState(0);
  const view = useRef<HTMLDivElement>(null);
  const modal = useRef<HTMLDialogElement>(null);
  const skipReplay = useRef(false);

  useEffect(() => {
    let live = true;
    getDiagram(sample)
      .then((svg) => {
        if (live) setArt(svg);
      })
      .catch((e) => {
        console.error(e);
        if (live) setError(true);
      });
    return () => {
      live = false;
    };
  }, [sample]);

  useLayoutEffect(() => {
    if (!view.current || !art) return;
    view.current.innerHTML = art;
    if (open || skipReplay.current) {
      skipReplay.current = open;
      return;
    }
    return animate(view.current);
  }, [run, art, open]);

  useLayoutEffect(() => {
    if (open && !modal.current?.open) modal.current?.showModal();
  }, [open]);

  const artwork = (
    <div className="dg-stage" style={open ? { width: `${zoom * 100}%` } : undefined} ref={view} />
  );

  if (error) {
    return (
      <SourceEditor
        source={sample.source}
        isCustom={false}
        hasOrigin={false}
        lang={lang}
        onApply={onApplyCustom}
      />
    );
  }

  return (
    <div className="dg-chart" data-sample={sample.id}>
      <div className="dg-art" aria-busy={!art}>
        {!open && artwork}
      </div>
      <div className="dg-controls">
        <button aria-expanded={sourceOpen} onClick={() => setSourceOpen(!sourceOpen)}>
          <Icon name="code" />
          {sourceOpen ? t.hideSource : t.showSource}
        </button>
        <button
          title={t.replay}
          aria-label={t.replay}
          disabled={!art}
          onClick={() => setRun((r) => r + 1)}
        >
          <Icon name="replay" />
        </button>
        <button
          title={t.expand}
          aria-label={t.expand}
          disabled={!art}
          onClick={() => {
            setZoom(1);
            setOpen(true);
          }}
        >
          <Icon name="expand" />
        </button>
      </div>
      {sourceOpen && (
        <SourceEditor
          source={sample.source}
          isCustom={false}
          hasOrigin={false}
          lang={lang}
          onApply={onApplyCustom}
        />
      )}
      <dialog
        className="dg-viewer"
        ref={modal}
        aria-label={sample.title}
        onClose={() => setOpen(false)}
      >
        <header>
          <strong>{sample.title}</strong>
          <button aria-label={t.zoomOut} disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)}>
            <Icon name="minus" />
          </button>
          <button aria-label={t.zoomReset} onClick={() => setZoom(1)}>
            {zoom * 100}%
          </button>
          <button aria-label={t.zoomIn} disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)}>
            <Icon name="plus" />
          </button>
          <button aria-label={t.close} onClick={() => modal.current?.close()}>
            <Icon name="close" />
          </button>
        </header>
        <div className="dg-scroll">{open && artwork}</div>
      </dialog>
    </div>
  );
}

function Example({
  sample,
  lang,
  onApplyCustom,
  onEditAsCustom,
}: {
  sample: Sample;
  lang: DiagramLang;
  onApplyCustom: (source: string) => void;
  onEditAsCustom: (sample: Sample) => void;
}) {
  const t = UI_TEXT[lang];
  const [complexSourceOpen, setComplexSourceOpen] = useState(false);
  const fence = '```mermaid\n' + sample.source + '\n```';
  const message = `<card title="${sample.title}" badge="${sample.label}">\n${fence}\n</card>`;

  return (
    <article
      className="dg-example"
      onClickCapture={(e) => {
        if (!isComplex(sample)) return;
        const btn = (e.target as HTMLElement | null)?.closest('.dg-controls button[aria-expanded]');
        if (btn) {
          setComplexSourceOpen(btn.getAttribute('aria-expanded') !== 'true');
        }
      }}
    >
      <div className="d-user">{sample.prompt}</div>
      <div className="d-reply">
        <InlineCardMessage
          text={message}
          messages={ZH_CARD_MESSAGES}
          renderMarkdown={({ text }) =>
            text.trim() !== fence ? (
              <span>{text}</span>
            ) : isComplex(sample) ? (
              <LargeDiagram sample={sample} />
            ) : (
              <Chart sample={sample} lang={lang} onApplyCustom={onApplyCustom} />
            )
          }
        />
      </div>
      {isComplex(sample) && complexSourceOpen && (
        <div className="dg-complex-edit-bar">
          <button
            type="button"
            className="dg-btn-ghost"
            onClick={() => onEditAsCustom(sample)}
          >
            {t.editAsCustom}
          </button>
        </div>
      )}
    </article>
  );
}

function GenericStaticCard({
  diagram,
  lang,
  dark,
  initialShowCode,
  onApplyCustom,
  onResetCustom,
}: {
  diagram: Extract<ActiveDiagram, { kind: 'library' | 'custom' }>;
  lang: DiagramLang;
  dark: boolean;
  initialShowCode: boolean;
  onApplyCustom: (source: string) => void;
  onResetCustom: () => void;
}) {
  const t = UI_TEXT[lang];
  const [sourceOpen, setSourceOpen] = useState(initialShowCode);
  useEffect(() => {
    if (initialShowCode) setSourceOpen(true);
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
  const cardShell = `<card title="${escCardAttr(title)}">\n${SAFE_CARD_SLOT}\n</card>`;

  return (
    <article className="dg-example dg-generic-example" data-diagram-kind={diagram.kind}>
      <div className="d-user">{prompt}</div>
      <div className="d-reply">
        <InlineCardMessage
          text={cardShell}
          streaming={false}
          messages={lang === 'zh' ? ZH_CARD_MESSAGES : DEFAULT_CARD_MESSAGES}
          renderMarkdown={({ text }) =>
            text.trim() !== SAFE_CARD_SLOT ? (
              <span>{text}</span>
            ) : (
              <div className="dg-chart dg-generic-chart" data-sample={sampleId}>
                <MermaidDiagram
                  source={source}
                  loadMermaid={loadMermaid}
                  dark={dark}
                  lang={lang}
                  className="dg-mermaid-host"
                  sourceControl={
                    <button
                      type="button"
                      className="siu-mmd-btn siu-mmd-btn-icon"
                      aria-expanded={sourceOpen}
                      aria-label={sourceOpen ? t.hideSource : t.showSource}
                      title={sourceOpen ? t.hideSource : t.showSource}
                      onClick={() => setSourceOpen(prev => !prev)}
                    >
                      <Icon name="code" size={14} />
                    </button>
                  }
                />
                {sourceOpen && (
                  <SourceEditor
                    source={source}
                    isCustom={diagram.kind === 'custom'}
                    hasOrigin={diagram.kind === 'custom' && Boolean(diagram.origin)}
                    lang={lang}
                    autoFocus={initialShowCode}
                    onApply={onApplyCustom}
                    onReset={onResetCustom}
                  />
                )}
              </div>
            )
          }
        />
      </div>
    </article>
  );
}

function App() {
  const [theme, toggleTheme] = useTheme();
  const [lang, toggleLang] = useDiagramLang();
  const t = UI_TEXT[lang];
  const dark = theme === 'dark';

  const [advanced, setAdvanced] = useState(
    () => new URLSearchParams(location.search).get('level') !== 'basic',
  );
  const [stream, setStream] = useState(
    () => new URLSearchParams(location.search).get('mode') !== 'preview',
  );
  const [small, setSmall] = useState(() => matchMedia('(max-width: 1050px)').matches);

  const [initialHash] = useState(() => resolveHashTarget(location.hash));
  const [selected, setSelected] = useState<number>(() =>
    initialHash.kind === 'legacy' ? initialHash.index : -1,
  );
  const [selectionMode, setSelectionMode] = useState<'legacy' | 'library' | 'custom'>(() => {
    if (initialHash.kind === 'library') return 'library';
    if (initialHash.kind === 'custom') return 'custom';
    return 'legacy';
  });
  const [libraryExample, setLibraryExample] = useState<DiagramExample | null>(() =>
    initialHash.kind === 'library' ? initialHash.example : null,
  );
  const [customState, setCustomState] = useState<{
    source: string;
    origin?: { kind: 'legacy'; sample: Sample } | { kind: 'library'; example: DiagramExample };
    revision: number;
    openEditor: boolean;
  } | null>(() =>
    initialHash.kind === 'custom'
      ? { source: CUSTOM_STARTER[lang], revision: 1, openEditor: true }
      : null,
  );
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = matchMedia('(max-width: 1050px)');
    const f = () => setSmall(mq.matches);
    mq.addEventListener('change', f);
    return () => mq.removeEventListener('change', f);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const resolved = resolveHashTarget(location.hash);
      if (resolved.kind === 'legacy') {
        setSelectionMode('legacy');
        setSelected(resolved.index);
        setCustomState(null);
      } else if (resolved.kind === 'library') {
        setSelectionMode('library');
        setLibraryExample(resolved.example);
        setCustomState(null);
      } else if (resolved.kind === 'custom') {
        setSelectionMode('custom');
        setCustomState((prev) => ({
          source: prev?.source ?? CUSTOM_STARTER[lang],
          revision: (prev?.revision ?? 0) + 1,
          openEditor: true,
        }));
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [lang]);

  const scrollStageIfNeeded = useCallback(() => {
    requestAnimationFrame(() => {
      const el = stageRef.current;
      if (!el) return;
      const top = el.getBoundingClientRect().top;
      if (top > window.innerHeight * 0.72) {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
        el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
      }
    });
  }, []);

  const activeLegacyIndex = (small || advanced || stream) && selected === -1 ? 0 : selected;
  const legacyList = advanced ? complex : samples;

  const activeDiagram: ActiveDiagram =
    selectionMode === 'custom' && customState
      ? { kind: 'custom', source: customState.source, origin: customState.origin }
      : selectionMode === 'library' && libraryExample
        ? { kind: 'library', example: libraryExample }
        : {
            kind: 'legacy',
            sample: legacyList[Math.max(0, activeLegacyIndex)]!,
          };

  function selectLegacy(index: number, nextAdvanced = advanced) {
    setAdvanced(nextAdvanced);
    setSelectionMode('legacy');
    setSelected(index);
    setCustomState(null);
    updateUrlHash(index >= 0 ? `#${samples[index]!.id}` : '');
    scrollStageIfNeeded();
  }

  function selectLibraryExample(example: DiagramExample) {
    setSelectionMode('library');
    setLibraryExample(example);
    setCustomState(null);
    updateUrlHash(`#${example.id}`);
    scrollStageIfNeeded();
  }

  function openStandaloneCustom() {
    setSelectionMode('custom');
    setCustomState((prev) => ({
      source: CUSTOM_STARTER[lang],
      revision: (prev?.revision ?? 0) + 1,
      openEditor: true,
    }));
    updateUrlHash('#custom');
    scrollStageIfNeeded();
  }

  function applyCustomFromSample(source: string, originSample: Sample) {
    setSelectionMode('custom');
    setCustomState((prev) => ({
      source,
      origin: { kind: 'legacy', sample: originSample },
      revision: (prev?.revision ?? 0) + 1,
      openEditor: false,
    }));
  }

  function openCustomEditorForComplex(originSample: Sample) {
    setSelectionMode('custom');
    setCustomState((prev) => ({
      source: originSample.source,
      origin: { kind: 'legacy', sample: originSample },
      revision: (prev?.revision ?? 0) + 1,
      openEditor: true,
    }));
  }

  function applyCustomFromActive(nextSource: string) {
    if (activeDiagram.kind === 'legacy') {
      applyCustomFromSample(nextSource, activeDiagram.sample);
      return;
    }
    if (activeDiagram.kind === 'library') {
      setSelectionMode('custom');
      setCustomState((prev) => ({
        source: nextSource,
        origin: { kind: 'library', example: activeDiagram.example },
        revision: (prev?.revision ?? 0) + 1,
        openEditor: false,
      }));
      return;
    }
    setSelectionMode('custom');
    setCustomState((prev) => ({
      source: nextSource,
      origin: prev?.origin,
      revision: (prev?.revision ?? 0) + 1,
      openEditor: Boolean(prev?.openEditor),
    }));
  }

  function resetCustom() {
    if (selectionMode !== 'custom' || !customState) return;
    const origin = customState.origin;
    if (!origin) {
      setCustomState((prev) => ({
        source: CUSTOM_STARTER[lang],
        revision: (prev?.revision ?? 0) + 1,
        openEditor: true,
      }));
      return;
    }
    if (origin.kind === 'legacy') {
      const idx = samples.findIndex((s) => s.id === origin.sample.id);
      setAdvanced(isComplex(origin.sample));
      setSelectionMode('legacy');
      if (idx !== -1) setSelected(idx);
      setCustomState(null);
      return;
    }
    setSelectionMode('library');
    setLibraryExample(origin.example);
    setCustomState(null);
  }

  return (
    <div className="dg-page">
      <header className="dg-top">
        <div className="d-brand">
          <Logo />
          simple-intelligent-ui
        </div>
        <div className="st-switch dg-mode-switch" role="group" aria-label={t.modeLabel}>
          <button type="button" aria-pressed={stream} onClick={() => setStream(true)}>
            {t.streamMode}
          </button>
          <button type="button" aria-pressed={!stream} onClick={() => setStream(false)}>
            {t.previewMode}
          </button>
        </div>
        <div className="dg-opts">
          <button
            type="button"
            className="dg-lang-btn"
            aria-label={t.switchLang}
            title={t.switchLang}
            onClick={toggleLang}
          >
            {t.langButton}
          </button>
          <button
            type="button"
            className="dg-theme"
            aria-label={dark ? t.lightMode : t.darkMode}
            onClick={toggleTheme}
          >
            <Icon name={dark ? 'sun' : 'moon'} />
          </button>
        </div>
      </header>

      <DiagramCatalog
        library={library}
        selectionMode={selectionMode}
        activeLegacyIndex={activeLegacyIndex}
        advanced={advanced}
        showBasicAll={!stream && !small}
        activeLibraryId={activeDiagram.kind === 'library' ? activeDiagram.example.id : null}
        lang={lang}
        onSelectLegacy={selectLegacy}
        onSelectExample={selectLibraryExample}
        onSelectCustom={openStandaloneCustom}
      />

      <div ref={stageRef} className="dg-stage-anchor">
        {stream ? (
          <StreamPreview
            diagram={activeDiagram}
            lang={lang}
            dark={dark}
            revision={customState?.revision ?? 0}
            openEditor={activeDiagram.kind === 'custom' ? Boolean(customState?.openEditor) : false}
            key={
              activeDiagram.kind === 'legacy'
                ? `${advanced ? 'large-' : 'small-'}${activeLegacyIndex}`
                : activeDiagram.kind === 'library'
                  ? `lib-${activeDiagram.example.id}`
                  : `custom-${customState?.revision ?? 0}`
            }
            onApplyCustom={applyCustomFromActive}
            onResetCustom={resetCustom}
          />
        ) : activeDiagram.kind === 'legacy' ? (
          <main className={advanced ? 'dg-expanded' : activeLegacyIndex < 0 ? 'dg-all' : 'dg-single'}>
            {legacyList.map((s, i) =>
              activeLegacyIndex < 0 || activeLegacyIndex === i ? (
                <Example
                  sample={s}
                  lang={lang}
                  key={(advanced ? 'large-' : 'small-') + s.id}
                  onApplyCustom={(src) => applyCustomFromSample(src, s)}
                  onEditAsCustom={openCustomEditorForComplex}
                />
              ) : null,
            )}
          </main>
        ) : (
          <main className="dg-single dg-generic-main">
            <GenericStaticCard
              diagram={activeDiagram}
              lang={lang}
              dark={dark}
              initialShowCode={activeDiagram.kind === 'custom' ? Boolean(customState?.openEditor) : false}
              onApplyCustom={applyCustomFromActive}
              onResetCustom={resetCustom}
            />
          </main>
        )}
      </div>
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
