import { useMemo } from 'react';
import { samples } from './examples.js';
import type { DiagramExample } from './library.js';
import {
  CATEGORIES,
  familyLabel,
  familyMeta,
  UI_TEXT,
  type CategoryKey,
  type DiagramLang,
} from './i18n.js';

interface DiagramCatalogProps {
  library: readonly DiagramExample[];
  selectionMode: 'legacy' | 'library' | 'custom';
  activeLegacyIndex: number;
  advanced: boolean;
  showBasicAll: boolean;
  activeLibraryId: string | null;
  lang: DiagramLang;
  onSelectLegacy: (index: number, isAdvanced: boolean) => void;
  onSelectExample: (example: DiagramExample) => void;
  onSelectCustom: () => void;
}

const LIBRARY_CATEGORIES: readonly CategoryKey[] = ['flow', 'arch', 'data', 'spec'];

export function DiagramCatalog({
  library,
  selectionMode,
  activeLegacyIndex,
  advanced,
  showBasicAll,
  activeLibraryId,
  lang,
  onSelectLegacy,
  onSelectExample,
  onSelectCustom,
}: DiagramCatalogProps) {
  const t = UI_TEXT[lang];

  const grouped = useMemo(() => {
    const map = new Map<CategoryKey, DiagramExample[]>();
    for (const cat of LIBRARY_CATEGORIES) map.set(cat, []);
    for (const item of library) {
      const cat = familyMeta(item.family).category;
      map.get(cat)?.push(item);
    }
    return LIBRARY_CATEGORIES.map((key) => {
      const catMeta = CATEGORIES.find((c) => c.key === key)!;
      return {
        key,
        label: lang === 'en' ? catMeta.en : catMeta.zh,
        items: map.get(key) ?? [],
      };
    });
  }, [library, lang]);

  const legacyName = (sample: (typeof samples)[number]) =>
    lang === 'en' ? familyLabel(sample.id, 'en') : sample.label;

  return (
    <nav className="dg-flat" aria-label={t.navLabel}>
      <div className="dg-flat-row">
        <span className="dg-flat-label">{t.curated}</span>
        <div className="dg-flat-chips">
          {samples.map((s, i) => (
            <button
              key={`adv-${s.id}`}
              type="button"
              className="dg-chip"
              aria-pressed={selectionMode === 'legacy' && advanced && activeLegacyIndex === i}
              onClick={() => onSelectLegacy(i, true)}
            >
              {`${legacyName(s)} · ${t.advanced}`}
            </button>
          ))}
          {samples.map((s, i) => (
            <button
              key={`bas-${s.id}`}
              type="button"
              className="dg-chip"
              aria-pressed={selectionMode === 'legacy' && !advanced && activeLegacyIndex === i}
              onClick={() => onSelectLegacy(i, false)}
            >
              {`${legacyName(s)} · ${t.basic}`}
            </button>
          ))}
          {showBasicAll && (
            <button
              type="button"
              className="dg-chip"
              aria-pressed={selectionMode === 'legacy' && !advanced && activeLegacyIndex === -1}
              onClick={() => onSelectLegacy(-1, false)}
            >
              {t.basicAll}
            </button>
          )}
          <span className="dg-flat-sep" aria-hidden="true" />
          <button
            type="button"
            className="dg-chip dg-chip-custom"
            aria-pressed={selectionMode === 'custom'}
            title={t.customPrompt}
            onClick={onSelectCustom}
          >
            <svg
              width="13"
              height="13"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
            </svg>
            <span>{t.customTitle}</span>
          </button>
        </div>
      </div>

      {grouped.map((group) => (
        <div className="dg-flat-row" key={group.key}>
          <span className="dg-flat-label">{group.label}</span>
          <div className="dg-flat-chips">
            {group.items.map((item) => {
              const label = lang === 'en' ? item.en : item.zh;
              const question = lang === 'en' ? item.questionEn : item.question;
              return (
                <button
                  key={item.id}
                  type="button"
                  className="dg-chip"
                  data-diagram-id={item.id}
                  aria-pressed={selectionMode === 'library' && activeLibraryId === item.id}
                  title={question}
                  onClick={() => onSelectExample(item)}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}
