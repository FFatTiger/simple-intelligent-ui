import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { T, param, type Lang } from "./strings.js";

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

export function useTheme() {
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

export function useLang() {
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

export function Logo() {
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

export function Preferences({ lang, setLang, dark, toggleTheme }: {
  lang: Lang; setLang: (lang: Lang) => void; dark: boolean; toggleTheme: () => void;
}) {
  const s = T[lang];
  return <>
    <div className="d-lang" role="group" aria-label="Language">
      <button type="button" aria-pressed={lang === "zh"} onClick={() => setLang("zh")}>中</button>
      <span aria-hidden="true">/</span>
      <button type="button" aria-pressed={lang === "en"} onClick={() => setLang("en")}>EN</button>
    </div>
    <button type="button" className="d-icon" onClick={toggleTheme} aria-pressed={dark} aria-label={dark ? s.light : s.dark} title={dark ? s.light : s.dark}>
      <ThemeIcon dark={dark} />
    </button>
  </>;
}
