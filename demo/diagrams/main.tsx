import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles.css';
import '../demo.css';
import './preview.css';
import { DEFAULT_CARD_MESSAGES, InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { MermaidDiagram } from '../../src/react/mermaid/index.js';
import { Logo, useLang, useTheme } from '../Preferences.js';
import { samples } from './examples.js';
import { complex, isComplex, type Sample } from './catalog.js';
import { escCardAttr, SAFE_CARD_SLOT, StreamPreview, type ActiveDiagram } from './StreamPreview.js';
import { library, type DiagramExample } from './library.js';
import { DiagramCatalog } from './DiagramCatalog.js';
import { SourceEditor } from './SourceEditor.js';
import {
  CUSTOM_STARTER,
  familyMeta,
  normalizeFamilyKey,
  UI_TEXT,
  type DiagramLang,
} from './i18n.js';

const paths = {
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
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

function StaticDiagramCard({
  diagram,
  lang,
  dark,
  initialShowCode,
  onApplyCustom,
  onResetCustom,
}: {
  diagram: ActiveDiagram;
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

  const badgeAttr = badge ? ` badge="${escCardAttr(badge)}"` : '';
  const cardShell = `<card title="${escCardAttr(title)}"${badgeAttr}>\n${SAFE_CARD_SLOT}\n</card>`;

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
                      onClick={() => setSourceOpen((prev) => !prev)}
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
  const [lang, setLang] = useLang();
  const t = UI_TEXT[lang];
  const dark = theme === 'dark';
  const home = `./?lang=${lang}&theme=${theme}`;
  const back = lang === 'zh' ? '返回演示页' : 'Back to demo';

  useEffect(() => {
    document.title = t.pageTitle;
  }, [t.pageTitle]);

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
        <a className="d-brand" href={home} aria-label={back}>
          <Logo />
          simple-intelligent-ui
        </a>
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
            onClick={() => setLang(lang === 'zh' ? 'en' : 'zh')}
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
          <a className="dg-back" href={home}>
            {back} ↗
          </a>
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
                <StaticDiagramCard
                  diagram={{ kind: 'legacy', sample: s }}
                  lang={lang}
                  dark={dark}
                  initialShowCode={false}
                  key={(advanced ? 'large-' : 'small-') + s.id}
                  onApplyCustom={(src) => applyCustomFromSample(src, s)}
                  onResetCustom={resetCustom}
                />
              ) : null,
            )}
          </main>
        ) : (
          <main className="dg-single dg-generic-main">
            <StaticDiagramCard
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
