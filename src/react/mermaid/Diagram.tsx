import {
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
} from "react";
import type { CardViewProps } from "../CardView.js";
import { resolveCardMotion, resolveMotionLayers, type CardMotion } from "../motion.js";
import { InstanceTheme, prefersReducedMotion, useBeforePaint, useTheme } from "../theme.js";
import { defaultLoadMermaid } from "./default-loader.js";
import type { MermaidLoader } from "./engine.js";
import { mountMermaidMotion } from "./motion.js";
import { getMermaidErrorText, getMermaidMessages, type MermaidLang } from "./messages.js";
import { acquireMermaidEngine, storeHandoffFrame, takeHandoffFrame } from "./pool.js";
import {
  createMermaidScheduler,
  type MermaidSchedulerSnapshot,
} from "./scheduler.js";
import { MermaidViewer, cloneDiagram } from "./viewer.js";

export interface MermaidDiagramProps {
  source: string;
  loadMermaid?: MermaidLoader;
  streaming?: boolean;
  dark?: boolean;
  lang?: MermaidLang;
  motion?: CardMotion;
  title?: string;
  /** Show built-in source toggle and expand buttons on the card (default: false). */
  controls?: boolean;
  /** Replace the built-in source toggle with a host editor action. */
  sourceControl?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(sync: () => void) {
  if (typeof window === "undefined") return () => {};
  const media = window.matchMedia?.(REDUCED_MOTION_QUERY);
  if (!media) return () => {};
  if (media.addEventListener) {
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }
  media.addListener?.(sync);
  return () => media.removeListener?.(sync);
}

function detectDarkFromElement(el: Element | null): boolean {
  if (!el) return false;
  const themed = el.closest("[data-theme], .dark");
  if (!themed) return false;
  const attr = themed.getAttribute("data-theme");
  if (attr === "dark") return true;
  if (attr === "light") return false;
  return themed.classList.contains("dark");
}

function isSafeLinkHref(href: string | null): boolean {
  if (!href) return false;
  const trimmed = href.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("#")) return true;
  return /^https?:\/\//i.test(trimmed);
}

function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

function DiagramIcon({ name }: { name: "code" | "expand" | "alert" }) {
  if (name === "alert") {
    return (
      <svg
        width="15"
        height="15"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M12 8v5M12 16h.01" />
      </svg>
    );
  }
  const d =
    name === "code"
      ? "m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18"
      : "M9 4H4v5m0-5 6 6m5 10h5v-5m0 5-6-6";
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export function MermaidDiagram({
  source,
  loadMermaid = defaultLoadMermaid,
  streaming = false,
  dark,
  lang,
  motion,
  title,
  controls = false,
  className,
  sourceControl,
  style,
}: MermaidDiagramProps) {
  const rawReactId = useId();
  const diagramId = useMemo(
    () => `siuMmd${rawReactId.replace(/[^A-Za-z0-9]/g, "") || "0"}`,
    [rawReactId],
  );

  const rootRef = useRef<HTMLElement>(null);
  const entryRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewerTriggerRef = useRef<HTMLElement | null>(null);

  const instanceTheme = useContext(InstanceTheme);
  const cardTheme = useTheme({ motion } as CardViewProps);
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    prefersReducedMotion,
    () => false,
  );

  const resolvedMotion = useMemo(() => {
    if (reducedMotion) return resolveCardMotion({ preset: "none" });
    if (instanceTheme) {
      return motion
        ? resolveMotionLayers([instanceTheme.motion, motion]).motion
        : instanceTheme.motion;
    }
    return cardTheme.motion;
  }, [reducedMotion, instanceTheme, cardTheme.motion, motion]);

  const resolvedLang: MermaidLang = useMemo(() => {
    if (lang === "zh" || lang === "en") return lang;
    if (cardTheme.renderers.messages?.closePreview === "关闭预览") return "zh";
    return "en";
  }, [lang, cardTheme.renderers.messages?.closePreview]);

  const msg = getMermaidMessages(resolvedLang);

  const [inferredDark, setInferredDark] = useState<boolean>(false);
  const resolvedDark = typeof dark === "boolean" ? dark : inferredDark;

  useBeforePaint(() => {
    if (typeof dark === "boolean") return;
    const root = rootRef.current;
    if (!root) return;
    const sync = () => setInferredDark(detectDarkFromElement(root));
    sync();
    if (typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(sync);
    for (let el: Element | null = root; el; el = el.parentElement) {
      observer.observe(el, {
        attributes: true,
        attributeFilter: ["class", "data-theme"],
      });
    }
    return () => observer.disconnect();
  }, [dark]);

  const [showSource, setShowSource] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  const seedAnimateSkipRef = useRef(false);
  const seedSchedulerRef = useRef<{
    source: string;
    dark: boolean;
    svg: SVGSVGElement;
    family: string;
  } | null>(null);
  const wasStreamingRef = useRef(streaming);
  if (streaming) wasStreamingRef.current = true;

  const [snap, setSnap] = useState<MermaidSchedulerSnapshot>(() => {
    const trimmed = source.trim();
    if (!trimmed) {
      return {
        status: streaming ? "idle" : "empty",
        svg: null,
        family: "",
        renderedSource: "",
        renderedDark: typeof dark === "boolean" ? dark : false,
        errorCode: null,
        settled: !streaming,
      };
    }
    if (typeof document !== "undefined") {
      const initialDark = typeof dark === "boolean" ? dark : false;
      const candidate = streaming
        ? (() => {
            const norm = source.replace(/\r\n?/g, "\n");
            const nl = norm.lastIndexOf("\n");
            return nl >= 0 ? norm.slice(0, nl) : "";
          })()
        : source;
      if (candidate.trim()) {
        const cached = takeHandoffFrame(loadMermaid, initialDark, candidate);
        if (cached) {
          const copy = cloneDiagram(cached.svg, `siu-m-${diagramId}`);
          seedAnimateSkipRef.current = true;
          if (!cached.exact) wasStreamingRef.current = true;
          seedSchedulerRef.current = {
            source: cached.renderedSource,
            dark: initialDark,
            svg: copy,
            family: cached.family,
          };
          return {
            status: "ready",
            svg: copy,
            family: cached.family,
            renderedSource: cached.renderedSource,
            renderedDark: initialDark,
            errorCode: null,
            settled: !streaming && cached.exact,
          };
        }
      }
    }
    return {
      status: streaming ? "idle" : "rendering",
      svg: null,
      family: "",
      renderedSource: "",
      renderedDark: typeof dark === "boolean" ? dark : false,
      errorCode: null,
      settled: false,
    };
  });

  const loaderRef = useRef(loadMermaid);
  loaderRef.current = loadMermaid;
  const engineRef = useRef<{
    loader: MermaidLoader;
    handle: ReturnType<typeof acquireMermaidEngine>;
  } | null>(null);
  const schedulerRef = useRef<ReturnType<typeof createMermaidScheduler> | null>(null);
  const motionCtrlRef = useRef<ReturnType<typeof mountMermaidMotion> | null>(null);
  const appliedSvgRef = useRef<SVGSVGElement | null>(null);
  const latestSnapRef = useRef(snap);
  latestSnapRef.current = snap;

  // Close interactive panels if component transitions back into streaming.
  useEffect(() => {
    if (streaming) {
      setViewerOpen(false);
      setShowSource(false);
    }
  }, [streaming]);

  // Manage motion controller lifecycle on the visible stage element.
  const stageMounted = snap.status !== "failed" && snap.status !== "empty";
  useBeforePaint(() => {
    if (!stageMounted) {
      motionCtrlRef.current?.dispose();
      motionCtrlRef.current = null;
      appliedSvgRef.current = null;
      return;
    }
    const stage = stageRef.current;
    if (!stage || typeof document === "undefined") return;
    const ctrl = mountMermaidMotion(stage);
    motionCtrlRef.current = ctrl;
    appliedSvgRef.current = null;
    return () => {
      ctrl.dispose();
      if (motionCtrlRef.current === ctrl) {
        motionCtrlRef.current = null;
      }
      appliedSvgRef.current = null;
    };
  }, [stageMounted]);

  // Apply new SVG frames synchronously before paint so card heights grow smoothly.
  useBeforePaint(() => {
    const ctrl = motionCtrlRef.current;
    if (!ctrl || !snap.svg || snap.status !== "ready") return;
    if (appliedSvgRef.current === snap.svg) return;
    appliedSvgRef.current = snap.svg;

    const motionEnabled =
      !reducedMotion &&
      resolvedMotion.preset !== "none" &&
      resolvedMotion.intensity > 0;
    const shouldAnimate =
      motionEnabled && !seedAnimateSkipRef.current && (streaming || wasStreamingRef.current);
    seedAnimateSkipRef.current = false;

    // Reconciliation moves children into the existing display tree. The viewer
    // and subsequent renders need the entire final diagram, even mid-animation.
    ctrl.update(snap.svg.cloneNode(true) as SVGSVGElement, {
      family: snap.family,
      animate: shouldAnimate,
      motion: resolvedMotion,
    });
    storeHandoffFrame(
      loaderRef.current,
      snap.renderedDark,
      snap.renderedSource,
      snap.svg,
      snap.family,
    );
  }, [
    snap.svg,
    snap.status,
    snap.family,
    snap.renderedDark,
    snap.renderedSource,
    reducedMotion,
    resolvedMotion,
    streaming,
  ]);

  useBeforePaint(() => {
    if (!streaming && snap.settled) wasStreamingRef.current = false;
  }, [streaming, snap.settled]);

  // Manage scheduler & pooled engine lifecycle on client only.
  useEffect(() => {
    if (typeof document === "undefined") return;

    const scheduler = createMermaidScheduler({
      id: diagramId,
      render(src, opts) {
        const currentLoader = loaderRef.current;
        if (!engineRef.current) {
          engineRef.current = {
            loader: currentLoader,
            handle: acquireMermaidEngine(currentLoader),
          };
        }
        return engineRef.current.handle.engine.render(src, opts);
      },
      onUpdate(next) {
        if (next.status !== "ready") {
          seedAnimateSkipRef.current = false;
        }
        setSnap(next);
      },
    });

    if (seedSchedulerRef.current) {
      scheduler.seedReady({
        ...seedSchedulerRef.current,
        streaming,
      });
      seedSchedulerRef.current = null;
    }

    schedulerRef.current = scheduler;
    return () => {
      const current = latestSnapRef.current;
      if (current.status === "ready" && current.svg) {
        storeHandoffFrame(
          loaderRef.current,
          current.renderedDark,
          current.renderedSource,
          current.svg,
          current.family,
        );
      }
      scheduler.dispose();
      schedulerRef.current = null;
      if (engineRef.current) {
        engineRef.current.handle.release();
        engineRef.current = null;
      }
    };
  }, [diagramId]);

  // Handle explicit loader swap when unavailable or outside active streaming.
  useEffect(() => {
    if (
      engineRef.current &&
      engineRef.current.loader !== loadMermaid &&
      (snap.errorCode === "unavailable" || (!streaming && snap.status !== "ready"))
    ) {
      engineRef.current.handle.release();
      engineRef.current = null;
      schedulerRef.current?.reset();
    }
  }, [loadMermaid, snap.errorCode, snap.status, streaming]);

  // Schedule updates when source, theme, or streaming status changes.
  useEffect(() => {
    schedulerRef.current?.update({
      source,
      dark: resolvedDark,
      streaming,
    });
  }, [source, resolvedDark, streaming, loadMermaid]);

  if (snap.status === "empty") {
    return null;
  }

  const openViewerFrom = (triggerEl: HTMLElement | null) => {
    if (streaming || snap.status !== "ready" || !snap.svg) return;
    viewerTriggerRef.current = triggerEl;
    setViewerOpen(true);
  };

  const handleStageClick = (e: ReactMouseEvent<HTMLDivElement>) => {
    if (streaming || snap.status !== "ready") return;
    const target = e.target instanceof Element ? e.target : null;
    const anchor = target?.closest("a");
    if (anchor) {
      const href =
        anchor.getAttribute("href") ?? anchor.getAttribute("xlink:href");
      if (!isSafeLinkHref(href)) {
        e.preventDefault();
      }
      return;
    }
    if (typeof window !== "undefined") {
      const selection = window.getSelection?.()?.toString();
      if (selection && selection.trim().length > 0) return;
    }
    openViewerFrom(entryRef.current);
  };

  const handleStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (streaming || snap.status !== "ready") return;
    if (e.target !== e.currentTarget) return;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openViewerFrom(entryRef.current);
    }
  };

  const themeAttr = typeof dark === "boolean" ? (dark ? "dark" : "light") : undefined;
  const safeDisplaySource =
    source.length > 50_000 ? `${source.slice(0, 50_000)}\n…` : source;

  if (snap.status === "failed" && !streaming) {
    return (
      <figure
        ref={rootRef}
        className={cx("siu-mmd", "siu-mmd-failed", className)}
        style={style}
        data-theme={themeAttr}
        data-state="failed"
        aria-label={title || msg.diagramLabel}
      >
        {title ? <figcaption className="siu-mmd-title">{title}</figcaption> : null}
        <div className="siu-mmd-error" role="status">
          <DiagramIcon name="alert" />
          <span>{getMermaidErrorText(msg, snap.errorCode)}</span>
        </div>
        {sourceControl === undefined ? (
          <pre className="siu-mmd-src" tabIndex={0}>
            <code>{safeDisplaySource}</code>
          </pre>
        ) : sourceControl}
      </figure>
    );
  }

  const isReady = snap.status === "ready" && snap.svg !== null;
  const interactive = !streaming && isReady && snap.settled &&
    snap.renderedDark === resolvedDark && snap.renderedSource === source.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
  const hasHostSourceControl =
    sourceControl !== undefined && sourceControl !== null && sourceControl !== false;
  const showBar = controls || hasHostSourceControl;

  return (
    <figure
      ref={rootRef}
      className={cx("siu-mmd", className)}
      style={style}
      data-theme={themeAttr}
      data-state={snap.status}
      data-streaming={streaming ? "true" : undefined}
      aria-busy={streaming || !isReady ? "true" : undefined}
      aria-label={title || msg.diagramLabel}
    >
      {title ? <figcaption className="siu-mmd-title">{title}</figcaption> : null}
      <div className={cx("siu-mmd-canvas", showBar && "siu-mmd-has-bar")}>
        <div
          ref={entryRef}
          className={cx("siu-mmd-entry", interactive && "is-interactive")}
          role={interactive ? "button" : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-haspopup={interactive ? "dialog" : undefined}
          aria-label={
            interactive
              ? title
                ? `${msg.expandDiagram}: ${title}`
                : msg.expandDiagram
              : undefined
          }
          onClick={interactive ? handleStageClick : undefined}
          onKeyDown={interactive ? handleStageKeyDown : undefined}
        >
          {!isReady ? (
            <div className="siu-mmd-placeholder" data-loading="true" aria-hidden="true">
              <div className="siu-mmd-skeleton">
                <span className="siu-mmd-skel-node" />
                <span className="siu-mmd-skel-edge" />
                <span className="siu-mmd-skel-node is-wide" />
                <span className="siu-mmd-skel-edge" />
                <span className="siu-mmd-skel-node" />
              </div>
              <span className="siu-mmd-placeholder-label">
                <span className="siu-mmd-spinner" />
                <span>{msg.rendering}</span>
              </span>
            </div>
          ) : null}
          <div ref={stageRef} className="siu-mmd-stage" />
        </div>
        {showBar ? (
          <div className="siu-mmd-bar">
            {sourceControl !== undefined ? (
              sourceControl
            ) : controls ? (
              <button
                type="button"
                className="siu-mmd-btn siu-mmd-btn-icon"
                disabled={streaming}
                aria-expanded={showSource}
                aria-label={showSource ? msg.hideSource : msg.viewSource}
                title={showSource ? msg.hideSource : msg.viewSource}
                onClick={() => setShowSource((prev) => !prev)}
              >
                <DiagramIcon name="code" />
              </button>
            ) : null}
            {controls ? (
              <button
                type="button"
                className="siu-mmd-btn siu-mmd-btn-icon"
                disabled={!interactive}
                aria-label={msg.expandDiagram}
                aria-haspopup="dialog"
                title={msg.expandDiagram}
                onClick={(e) => openViewerFrom(e.currentTarget)}
              >
                <DiagramIcon name="expand" />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
      {controls && sourceControl === undefined && showSource && !streaming ? (
        <pre className="siu-mmd-src" tabIndex={0}>
          <code>{safeDisplaySource}</code>
        </pre>
      ) : null}
      {viewerOpen && isReady && snap.svg ? (
        <MermaidViewer
          svg={snap.svg}
          source={safeDisplaySource}
          title={title}
          dark={resolvedDark}
          lang={resolvedLang}
          trigger={viewerTriggerRef.current}
          anchor={rootRef.current}
          onClose={() => setViewerOpen(false)}
        />
      ) : null}
    </figure>
  );
}
