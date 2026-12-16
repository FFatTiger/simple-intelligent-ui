import { prepareSankey } from "./sankey.js";
import { SandboxedMermaidIframe } from "./engine-iframe.js";
import {
  MERMAID_LIMITS,
  MermaidEngineError,
  type MermaidErrorCode,
  toSafeEngineError,
  validateDiagramSource,
  validateHostId,
} from "./engine-limits.js";
import { sanitizeSvgToElement } from "./engine-sanitize.js";

export type MermaidLoader = () => Promise<string>;
export type { MermaidErrorCode };
export { MERMAID_LIMITS, MermaidEngineError };

export interface MermaidRenderOptions {
  dark: boolean;
  id: string;
  signal?: AbortSignal;
}

export interface MermaidRenderResult {
  svg: SVGSVGElement;
  family: string;
}

export interface MermaidEngine {
  render(source: string, options: MermaidRenderOptions): Promise<MermaidRenderResult>;
  preload(): Promise<void>;
  dispose(): void;
}

function createAbortError(): MermaidEngineError {
  return new MermaidEngineError("unavailable", "Mermaid render aborted", "AbortError");
}

function isBrowserDomAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof DOMParser !== "undefined" &&
    typeof MessageChannel !== "undefined" &&
    typeof Blob !== "undefined" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  );
}

/**
 * Create an isolated Mermaid rendering engine backed by an on-demand,
 * reused sandboxed iframe (no allow-same-origin, strict CSP) and a
 * host-side whitelist SVG DOM reconstructor.
 */
export function createMermaidEngine(load: MermaidLoader): MermaidEngine {
  let disposed = false;
  let codePromise: Promise<string> | null = null;
  let sandbox: SandboxedMermaidIframe | null = null;
  let queue: Promise<void> = Promise.resolve();
  let activeCount = 0;
  let idleTimer: ReturnType<typeof setTimeout> | null = null;
  const activeAbortHandlers = new Set<() => void>();

  function clearIdleTimer(): void {
    if (idleTimer !== null) {
      clearTimeout(idleTimer);
      idleTimer = null;
    }
  }

  function scheduleIdleRelease(): void {
    clearIdleTimer();
    if (disposed || activeCount > 0 || !sandbox || !sandbox.isAlive) return;
    idleTimer = setTimeout(() => {
      idleTimer = null;
      if (!disposed && activeCount === 0 && sandbox) {
        sandbox.teardown();
      }
    }, MERMAID_LIMITS.idleTtlMs);
  }

  function loadMermaidCode(): Promise<string> {
    if (disposed) {
      return Promise.reject(new MermaidEngineError("unavailable", "Mermaid engine has been disposed"));
    }
    if (typeof load !== "function") {
      return Promise.reject(new MermaidEngineError("unavailable", "Mermaid loader is unavailable"));
    }
    if (!codePromise) {
      codePromise = Promise.resolve()
        .then(() => load())
        .then((code) => {
          if (typeof code !== "string" || code.trim().length === 0) {
            throw new MermaidEngineError("unavailable", "Mermaid loader returned invalid script content");
          }
          return code;
        })
        .catch((err) => {
          codePromise = null;
          throw toSafeEngineError(err, "unavailable");
        });
    }
    return codePromise;
  }

  function getSandbox(): SandboxedMermaidIframe {
    if (!sandbox) {
      sandbox = new SandboxedMermaidIframe();
    }
    return sandbox;
  }

  async function render(source: string, options: MermaidRenderOptions): Promise<MermaidRenderResult> {
    if (disposed) {
      throw new MermaidEngineError("unavailable", "Mermaid engine has been disposed");
    }
    if (!options || typeof options !== "object" || typeof options.dark !== "boolean") {
      throw new MermaidEngineError("invalid", "Invalid Mermaid render options");
    }

    const signal = options.signal;
    if (signal?.aborted) {
      throw createAbortError();
    }

    const hostId = validateHostId(options.id);
    const validSource = validateDiagramSource(source);

    if (!isBrowserDomAvailable()) {
      throw new MermaidEngineError("unavailable", "Mermaid rendering requires a browser DOM environment");
    }

    clearIdleTimer();
    activeCount++;

    let settled = false;
    let rejectOuter!: (err: MermaidEngineError) => void;
    let resolveOuter!: (res: MermaidRenderResult) => void;

    const outerPromise = new Promise<MermaidRenderResult>((resolve, reject) => {
      resolveOuter = resolve;
      rejectOuter = reject;
    });

    const onDisposeOrAbort = (isAbort: boolean) => {
      if (settled) return;
      settled = true;
      cleanupSignal();
      rejectOuter(
        isAbort
          ? createAbortError()
          : new MermaidEngineError("unavailable", "Mermaid engine has been disposed"),
      );
    };

    const onSignalAbort = () => onDisposeOrAbort(true);
    const onDispose = () => onDisposeOrAbort(false);

    const cleanupSignal = () => {
      if (signal) {
        signal.removeEventListener("abort", onSignalAbort);
      }
      activeAbortHandlers.delete(onDispose);
    };

    if (signal) {
      signal.addEventListener("abort", onSignalAbort, { once: true });
    }
    activeAbortHandlers.add(onDispose);

    const task = async () => {
      if (settled || disposed) return;
      if (signal?.aborted) {
        onDisposeOrAbort(true);
        return;
      }

      const code = await loadMermaidCode();
      if (settled || disposed) return;
      if (signal?.aborted) {
        onDisposeOrAbort(true);
        return;
      }

      const currentSandbox = getSandbox();
      const prepared = prepareSankey(validSource);
      const outcome = await currentSandbox.render(code, prepared.source, options.dark);
      if (settled || disposed) return;
      if (signal?.aborted) {
        onDisposeOrAbort(true);
        return;
      }

      const svg = sanitizeSvgToElement(outcome.svg, document, {
        hostId,
        rawRenderId: outcome.rawRenderId,
        family: outcome.family,
        dark: options.dark,
      });

      prepared.restore(svg);
      if (!settled && !disposed) {
        settled = true;
        cleanupSignal();
        resolveOuter({ svg, family: outcome.family });
      }
    };

    queue = queue
      .then(task)
      .catch((err) => {
        if (!settled) {
          settled = true;
          cleanupSignal();
          rejectOuter(toSafeEngineError(err, "invalid"));
        }
      })
      .finally(() => {
        activeCount = Math.max(0, activeCount - 1);
        scheduleIdleRelease();
      });

    return outerPromise;
  }

  async function preload(): Promise<void> {
    if (disposed) {
      throw new MermaidEngineError("unavailable", "Mermaid engine has been disposed");
    }
    clearIdleTimer();
    activeCount++;
    try {
      const code = await loadMermaidCode();
      if (disposed) return;
      if (isBrowserDomAvailable()) {
        const currentSandbox = getSandbox();
        await currentSandbox.boot(code);
      }
    } finally {
      activeCount = Math.max(0, activeCount - 1);
      scheduleIdleRelease();
    }
  }

  function dispose(): void {
    if (disposed) return;
    disposed = true;
    clearIdleTimer();
    codePromise = null;

    for (const handler of [...activeAbortHandlers]) {
      handler();
    }
    activeAbortHandlers.clear();

    if (sandbox) {
      sandbox.dispose();
      sandbox = null;
    }
  }

  return { render, preload, dispose };
}
