import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { UI_TEXT, type DiagramLang } from './i18n.js';

interface SourceEditorProps {
  source: string;
  liveText?: string;
  streaming?: boolean;
  isCustom: boolean;
  hasOrigin: boolean;
  lang: DiagramLang;
  autoFocus?: boolean;
  className?: string;
  onApply: (nextSource: string) => void;
  onReset?: () => void;
}

export function SourceEditor({
  source,
  liveText,
  streaming = false,
  isCustom,
  hasOrigin,
  lang,
  autoFocus = false,
  className,
  onApply,
  onReset,
}: SourceEditorProps) {
  const t = UI_TEXT[lang];
  const [dirty, setDirty] = useState(false);
  const [draft, setDraft] = useState(source);
  const [emptyError, setEmptyError] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    setDirty(false);
    setDraft(source);
    setEmptyError(false);
  }, [source]);

  useEffect(() => {
    if (autoFocus) textareaRef.current?.focus();
  }, [autoFocus]);

  const displayed = dirty ? draft : streaming && liveText !== undefined ? liveText : source;

  useLayoutEffect(() => {
    if (streaming && !dirty && textareaRef.current) {
      textareaRef.current.scrollTop = textareaRef.current.scrollHeight;
    }
  }, [displayed, streaming, dirty]);

  function handleApply() {
    const value = dirty ? draft : source;
    if (!value.trim()) {
      setEmptyError(true);
      textareaRef.current?.focus();
      return;
    }
    setEmptyError(false);
    setDirty(false);
    onApply(value);
  }

  function handleReset() {
    setEmptyError(false);
    if (dirty && !isCustom) {
      setDirty(false);
      setDraft(source);
      return;
    }
    if (onReset) {
      setDirty(false);
      onReset();
    } else {
      setDirty(false);
      setDraft(source);
    }
  }

  const showReset = dirty || isCustom || hasOrigin;

  return (
    <div className={className ? `dg-editor-wrap ${className}` : 'dg-editor-wrap'}>
      <textarea
        ref={textareaRef}
        className="dg-editor-input"
        aria-label={t.sourceEditorLabel}
        spellCheck={false}
        rows={Math.min(12, Math.max(5, displayed.split('\n').length + 1))}
        value={displayed}
        onChange={(e) => {
          setDirty(true);
          setDraft(e.target.value);
          if (emptyError && e.target.value.trim()) setEmptyError(false);
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
            e.preventDefault();
            handleApply();
          }
        }}
      />
      {emptyError && (
        <p className="dg-editor-error" role="alert">
          {t.emptySourceError}
        </p>
      )}
      <div className="dg-editor-actions">
        <button type="button" className="dg-btn-primary" onClick={handleApply}>
          {t.applySource}
        </button>
        {showReset && (
          <button type="button" className="dg-btn-ghost" onClick={handleReset}>
            {t.resetSource}
          </button>
        )}
        {isCustom && (
          <button
            type="button"
            className="dg-btn-ghost"
            onClick={() => {
              setDirty(true);
              setDraft('');
              setEmptyError(false);
              textareaRef.current?.focus();
            }}
          >
            {t.clearSource}
          </button>
        )}
      </div>
    </div>
  );
}
