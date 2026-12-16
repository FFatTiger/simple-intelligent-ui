import { defaultLoadMermaid } from "./default-loader.js";
import { createMermaidEngine, type MermaidLoader } from "./engine.js";

export type MermaidEngineInstance = ReturnType<typeof createMermaidEngine>;

interface PoolEntry {
  engine: MermaidEngineInstance;
  refCount: number;
  preloaded: boolean;
  preloadPromise: Promise<void> | null;
  disposeTimer: ReturnType<typeof setTimeout> | null;
}

const enginePool = new WeakMap<MermaidLoader, PoolEntry>();

export function acquireMermaidEngine(load: MermaidLoader): {
  engine: MermaidEngineInstance;
  release: () => void;
} {
  let entry = enginePool.get(load);
  if (entry) {
    if (entry.disposeTimer !== null) {
      clearTimeout(entry.disposeTimer);
      entry.disposeTimer = null;
    }
    entry.refCount += 1;
  } else {
    entry = {
      engine: createMermaidEngine(load),
      refCount: 1,
      preloaded: false,
      preloadPromise: null,
      disposeTimer: null,
    };
    enginePool.set(load, entry);
  }

  let released = false;
  return {
    engine: entry.engine,
    release() {
      if (released) return;
      released = true;
      const current = enginePool.get(load);
      if (!current || current !== entry) return;
      current.refCount = Math.max(0, current.refCount - 1);
      if (current.refCount === 0 && !current.preloaded && current.disposeTimer === null) {
        const timer = setTimeout(() => {
          const latest = enginePool.get(load);
          if (latest === current && latest.refCount === 0 && !latest.preloaded) {
            enginePool.delete(load);
            try {
              latest.engine.dispose();
            } catch {
              // ignore dispose errors
            }
          }
        }, 16);
        if (typeof timer === "object" && timer !== null && "unref" in timer) {
          (timer as { unref?: () => void }).unref?.();
        }
        current.disposeTimer = timer;
      }
    },
  };
}

/**
 * Preload the Mermaid runtime source and warm up its sandboxed rendering iframe
 * ahead of the first diagram. Repeated calls deduplicate work; failures never
 * reject to the caller so a later preload or render retries cleanly.
 */
export function preloadMermaid(loader: MermaidLoader = defaultLoadMermaid): Promise<void> {
  if (typeof loader !== "function") {
    return Promise.resolve();
  }
  let entry = enginePool.get(loader);
  if (!entry) {
    entry = {
      engine: createMermaidEngine(loader),
      refCount: 0,
      preloaded: true,
      preloadPromise: null,
      disposeTimer: null,
    };
    enginePool.set(loader, entry);
  } else {
    entry.preloaded = true;
    if (entry.disposeTimer !== null) {
      clearTimeout(entry.disposeTimer);
      entry.disposeTimer = null;
    }
  }

  if (entry.preloadPromise) {
    return entry.preloadPromise;
  }

  const current = entry;
  const pending = current.engine
    .preload()
    .catch(() => {
      if (enginePool.get(loader) === current && current.refCount === 0) {
        current.preloaded = false;
        enginePool.delete(loader);
        try {
          current.engine.dispose();
        } catch {
          // ignore dispose errors
        }
      }
    })
    .finally(() => {
      if (current.preloadPromise === pending) {
        current.preloadPromise = null;
      }
    });

  current.preloadPromise = pending;
  return pending;
}

interface HandoffEntry {
  dark: boolean;
  source: string;
  svg: SVGSVGElement;
  family: string;
  timestamp: number;
}

const MAX_HANDOFF_ENTRIES = 16;
const HANDOFF_TTL_MS = 1000;
const handoffCache = new WeakMap<MermaidLoader, Map<string, HandoffEntry>>();

function normalizeSource(source: string): string {
  return source.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
}

function handoffKey(dark: boolean, source: string): string {
  return `${dark ? "1" : "0"}:${normalizeSource(source)}`;
}

export function storeHandoffFrame(
  load: MermaidLoader,
  dark: boolean,
  source: string,
  svg: SVGSVGElement,
  family: string,
): void {
  if (typeof document === "undefined") return;
  let map = handoffCache.get(load);
  if (!map) {
    map = new Map();
    handoffCache.set(load, map);
  }
  const norm = normalizeSource(source);
  const key = handoffKey(dark, norm);
  if (map.has(key)) map.delete(key);
  // The controller animates a separate tree. The pristine frame is immutable.
  const entry: HandoffEntry = { dark, source: norm, svg, family, timestamp: Date.now() };
  map.set(key, entry);
  const timer = setTimeout(() => {
    if (map?.get(key) === entry) map.delete(key);
  }, HANDOFF_TTL_MS);
  if (typeof timer === "object" && timer !== null && "unref" in timer) {
    (timer as { unref?: () => void }).unref?.();
  }
  while (map.size > MAX_HANDOFF_ENTRIES) {
    const oldest = map.keys().next().value;
    if (oldest !== undefined) map.delete(oldest);
    else break;
  }
}

export function takeHandoffFrame(
  load: MermaidLoader,
  dark: boolean,
  source: string,
): { svg: SVGSVGElement; family: string; renderedSource: string; exact: boolean } | null {
  if (typeof document === "undefined") return null;
  const map = handoffCache.get(load);
  if (!map) return null;
  const now = Date.now();
  const norm = normalizeSource(source);
  const key = handoffKey(dark, norm);
  const exact = map.get(key);
  if (exact) {
    if (now - exact.timestamp <= HANDOFF_TTL_MS) {
      return { svg: exact.svg, family: exact.family, renderedSource: exact.source, exact: true };
    }
    map.delete(key);
  }
  // When CardInstance transitions from streaming to settled at the exact instant
  // the last line arrives, reuse the longest live prefix frame so height never
  // collapses to an empty placeholder while the final line renders.
  let best: HandoffEntry | null = null;
  for (const [entryKey, entry] of map) {
    if (now - entry.timestamp > HANDOFF_TTL_MS) {
      map.delete(entryKey);
      continue;
    }
    if (entry.dark !== dark || !entry.source) continue;
    if (
      norm.startsWith(entry.source) &&
      (norm.length === entry.source.length || norm[entry.source.length] === "\n") &&
      (!best || entry.source.length > best.source.length)
    ) {
      best = entry;
    }
  }
  if (!best) return null;
  return { svg: best.svg, family: best.family, renderedSource: best.source, exact: false };
}
