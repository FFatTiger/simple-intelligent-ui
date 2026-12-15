import {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from "react";
import { createPortal } from "react-dom";
import { InstanceTheme, portalVariables, useBeforePaint } from "../theme.js";
import { getMermaidMessages, type MermaidLang } from "./messages.js";

export interface MermaidViewerProps {
  svg: SVGSVGElement;
  title?: string;
  dark: boolean;
  lang: MermaidLang;
  trigger: HTMLElement | null;
  anchor?: HTMLElement | null;
  onClose: () => void;
}

const ZOOM_STEPS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 2.5, 3, 4] as const;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;

function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readSvgDimensions(svg: SVGSVGElement): { width: number; height: number } {
  const vb = svg.viewBox?.baseVal;
  if (vb && vb.width > 0 && vb.height > 0) {
    return { width: vb.width, height: vb.height };
  }
  const attrW = parseFloat(svg.getAttribute("width") || "");
  const attrH = parseFloat(svg.getAttribute("height") || "");
  if (Number.isFinite(attrW) && attrW > 0 && Number.isFinite(attrH) && attrH > 0) {
    return { width: attrW, height: attrH };
  }
  const rect = svg.getBoundingClientRect?.();
  if (rect && rect.width > 0 && rect.height > 0) {
    return { width: rect.width, height: rect.height };
  }
  return { width: 640, height: 400 };
}

export function cloneDiagram(sourceSvg: SVGSVGElement, nextId: string): SVGSVGElement {
  const clone = sourceSvg.cloneNode(true) as SVGSVGElement;
  const origId = sourceSvg.getAttribute("id");
  if (!origId) return clone;

  const idPrefixPattern = new RegExp(`\\b${escapeRegExp(origId)}(?=[\\s"'),.:;\\]]|$)`, "g");
  const hashPattern = new RegExp(`#${escapeRegExp(origId)}\\b`, "g");

  const rewriteNode = (el: Element) => {
    for (const attr of Array.from(el.attributes)) {
      if (attr.name === "id") {
        if (attr.value === origId || attr.value.startsWith(`${origId}-`)) {
          el.setAttribute("id", `${nextId}${attr.value.slice(origId.length)}`);
        }
      } else if (attr.value.includes(origId)) {
        const replaced = attr.value
          .replace(hashPattern, `#${nextId}`)
          .replace(idPrefixPattern, nextId);
        if (replaced !== attr.value) {
          el.setAttribute(attr.name, replaced);
        }
      }
    }
    if (el.localName === "style" && el.textContent && el.textContent.includes(origId)) {
      el.textContent = el.textContent.replace(hashPattern, `#${nextId}`);
    }
    for (const child of Array.from(el.children)) {
      rewriteNode(child);
    }
  };

  rewriteNode(clone);
  return clone;
}

export function cloneSvgForViewer(sourceSvg: SVGSVGElement, suffix = "viewer"): SVGSVGElement {
  const clone = cloneDiagram(sourceSvg, `${sourceSvg.id}-${suffix}`);
  clone.style.maxWidth = "none";
  clone.style.width = "100%";
  clone.style.height = "auto";
  return clone;
}

function ViewerIcon({ name }: { name: "minus" | "plus" | "close" }) {
  const d =
    name === "minus"
      ? "M5 12h14"
      : name === "plus"
        ? "M5 12h14M12 5v14"
        : "M6 6l12 12M18 6L6 18";
  return (
    <svg
      width="16"
      height="16"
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

export function MermaidViewer({
  svg,
  title,
  dark,
  lang,
  trigger,
  anchor,
  onClose,
}: MermaidViewerProps) {
  const msg = getMermaidMessages(lang);
  const instance = useContext(InstanceTheme);
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  // null means "Fit" mode; a positive number is explicit zoom ratio (1 = 100%).
  const [zoom, setZoom] = useState<number | null>(null);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });
  const [dragging, setDragging] = useState(false);

  const dragRef = useRef<{
    id: number;
    x: number;
    y: number;
    left: number;
    top: number;
  } | null>(null);

  const pinchRef = useRef<{
    dist: number;
    startZoom: number;
  } | null>(null);

  const dims = useMemo(() => readSvgDimensions(svg), [svg]);
  const viewerSvg = useMemo(() => cloneSvgForViewer(svg), [svg]);

  // Bridge SIU theme variables into the portal when hosted inside a card.
  useBeforePaint(() => {
    const el = rootRef.current;
    const source = anchor?.isConnected
      ? anchor
      : trigger?.isConnected
        ? trigger
        : instance?.root.current;
    if (!el || !source) return;
    const copied = new Set<string>();
    const set = (name: string, value: string) => {
      if (!value) return;
      el.style.setProperty(name, value);
      copied.add(name);
    };
    const sync = () => {
      for (const k of copied) el.style.removeProperty(k);
      copied.clear();
      const css = getComputedStyle(source);
      if (css.fontFamily) set("font-family", css.fontFamily);
      portalVariables(css, set);
    };
    sync();
    return () => {
      for (const k of copied) el.style.removeProperty(k);
    };
  }, [anchor, trigger, instance, dark]);

  // Mount cloned SVG into the viewer stage.
  useBeforePaint(() => {
    const stage = stageRef.current;
    if (!stage) return;
    stage.replaceChildren(viewerSvg);
    return () => {
      stage.replaceChildren();
    };
  }, [viewerSvg]);

  // Measure viewport dimensions for clean Fit calculations.
  useBeforePaint(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const updateSize = () => {
      const w = Math.max(0, vp.clientWidth - 24);
      const h = Math.max(0, vp.clientHeight - 24);
      setViewportSize((prev) =>
        prev.width === w && prev.height === h ? prev : { width: w, height: h },
      );
    };
    updateSize();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateSize);
    ro.observe(vp);
    return () => ro.disconnect();
  }, []);

  // Lock body scroll, inert siblings, and restore focus on close.
  useEffect(() => {
    if (typeof document === "undefined") return;
    const el = rootRef.current;
    const siblings = Array.from(document.body.children).filter(
      (node): node is HTMLElement =>
        node !== el && node instanceof HTMLElement && !node.hasAttribute("inert"),
    );
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    for (const sib of siblings) {
      sib.setAttribute("inert", "");
    }
    closeBtnRef.current?.focus({ preventScroll: true });

    return () => {
      document.body.style.overflow = prevOverflow;
      for (const sib of siblings) {
        sib.removeAttribute("inert");
      }
      if (trigger && trigger.isConnected) {
        trigger.focus({ preventScroll: true });
      }
    };
  }, [trigger]);

  const effectiveFitScale = useMemo(() => {
    if (viewportSize.width <= 0 || viewportSize.height <= 0) return 1;
    const ratioFit = Math.min(
      viewportSize.width / dims.width,
      viewportSize.height / dims.height,
    );
    const maxUpscale = Math.min(viewportSize.width / dims.width, 2);
    return clampZoom(Math.min(ratioFit, Math.max(1, maxUpscale)));
  }, [viewportSize.width, viewportSize.height, dims.width, dims.height]);

  const currentScale = zoom ?? effectiveFitScale;

  const applyZoomPreservingCenter = useCallback(
    (nextZoom: number | null) => {
      const vp = viewportRef.current;
      if (!vp || nextZoom === null) {
        setZoom(nextZoom);
        if (vp && nextZoom === null) {
          vp.scrollLeft = 0;
          vp.scrollTop = 0;
        }
        return;
      }
      const centerRatioX =
        (vp.scrollLeft + vp.clientWidth / 2) / Math.max(1, vp.scrollWidth);
      const centerRatioY =
        (vp.scrollTop + vp.clientHeight / 2) / Math.max(1, vp.scrollHeight);
      const atTop = vp.scrollTop < 4;
      setZoom(clampZoom(nextZoom));
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => {
          if (!vp.isConnected) return;
          vp.scrollLeft = Math.max(0, centerRatioX * vp.scrollWidth - vp.clientWidth / 2);
          vp.scrollTop = atTop
            ? 0
            : Math.max(0, centerRatioY * vp.scrollHeight - vp.clientHeight / 2);
        });
      }
    },
    [],
  );

  const stepZoom = useCallback(
    (direction: 1 | -1) => {
      const base = zoom ?? effectiveFitScale;
      if (direction > 0) {
        const next = ZOOM_STEPS.find((s) => s > base + 0.01) ?? MAX_ZOOM;
        applyZoomPreservingCenter(next);
      } else {
        const prev =
          [...ZOOM_STEPS].reverse().find((s) => s < base - 0.01) ?? MIN_ZOOM;
        applyZoomPreservingCenter(prev);
      }
    },
    [zoom, effectiveFitScale, applyZoomPreservingCenter],
  );

  const handleKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key === "Tab") {
      const root = rootRef.current;
      if (!root) return;
      const focusable = Array.from(
        root.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((node) => {
        if (node.hasAttribute("hidden")) return false;
        const style = typeof getComputedStyle === "function" ? getComputedStyle(node) : null;
        return !style || (style.display !== "none" && style.visibility !== "hidden");
      });
      if (!focusable.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    if (e.key === "+" || e.key === "=") {
      e.preventDefault();
      stepZoom(1);
    } else if (e.key === "-" || e.key === "_") {
      e.preventDefault();
      stepZoom(-1);
    } else if (e.key === "0") {
      e.preventDefault();
      applyZoomPreservingCenter(null);
    }
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    const vp = viewportRef.current;
    if (!vp || e.pointerType !== "mouse" || e.button !== 0) return;
    if (vp.scrollWidth <= vp.clientWidth && vp.scrollHeight <= vp.clientHeight) return;
    vp.setPointerCapture?.(e.pointerId);
    dragRef.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      left: vp.scrollLeft,
      top: vp.scrollTop,
    };
    setDragging(true);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const vp = viewportRef.current;
    if (!drag || !vp || drag.id !== e.pointerId) return;
    vp.scrollLeft = drag.left + (drag.x - e.clientX);
    vp.scrollTop = drag.top + (drag.y - e.clientY);
  };

  const endDrag = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.id === e.pointerId) {
      dragRef.current = null;
      setDragging(false);
    }
  };

  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      const t0 = e.touches[0]!;
      const t1 = e.touches[1]!;
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      pinchRef.current = { dist, startZoom: currentScale };
    }
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current && pinchRef.current.dist > 0) {
      e.preventDefault();
      const t0 = e.touches[0]!;
      const t1 = e.touches[1]!;
      const dist = Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);
      const next = clampZoom(pinchRef.current.startZoom * (dist / pinchRef.current.dist));
      setZoom(next);
    }
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null;
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    applyZoomPreservingCenter((zoom ?? effectiveFitScale) * factor);
  };

  if (typeof document === "undefined") return null;

  const isFit = zoom === null;
  const displayPercent = `${Math.round(currentScale * 100)}%`;
  const stageWidth =
    isFit && viewportSize.width <= 0
      ? `min(100%, ${dims.width}px)`
      : `${Math.round(dims.width * currentScale)}px`;

  return createPortal(
    <div
      ref={rootRef}
      className="siu-mmd-viewer"
      role="dialog"
      aria-modal="true"
      aria-label={title || msg.viewerLabel}
      data-theme={dark ? "dark" : "light"}
      onKeyDown={handleKeyDown}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="siu-mmd-viewer-card">
        <header className="siu-mmd-viewer-head">
          <div className="siu-mmd-viewer-title">{title || msg.viewerLabel}</div>
          <div className="siu-mmd-viewer-tools" role="toolbar" aria-label={msg.viewerLabel}>
            <button
              type="button"
              className="siu-mmd-vbtn"
              aria-pressed={isFit}
              onClick={() => applyZoomPreservingCenter(null)}
            >
              {msg.fit}
            </button>
            <button
              type="button"
              className="siu-mmd-vbtn"
              aria-pressed={zoom === 1}
              onClick={() => applyZoomPreservingCenter(1)}
            >
              {msg.actualSize}
            </button>
            <span className="siu-mmd-vsep" aria-hidden="true" />
            <button
              type="button"
              className="siu-mmd-vbtn siu-mmd-vbtn-icon"
              aria-label={msg.zoomOut}
              title={msg.zoomOut}
              disabled={currentScale <= MIN_ZOOM}
              onClick={() => stepZoom(-1)}
            >
              <ViewerIcon name="minus" />
            </button>
            <span className="siu-mmd-zoom-readout" aria-live="polite">
              {displayPercent}
            </span>
            <button
              type="button"
              className="siu-mmd-vbtn siu-mmd-vbtn-icon"
              aria-label={msg.zoomIn}
              title={msg.zoomIn}
              disabled={currentScale >= MAX_ZOOM}
              onClick={() => stepZoom(1)}
            >
              <ViewerIcon name="plus" />
            </button>
            <span className="siu-mmd-vsep" aria-hidden="true" />
            <button
              ref={closeBtnRef}
              type="button"
              className="siu-mmd-vbtn siu-mmd-vbtn-icon siu-mmd-vbtn-close"
              aria-label={msg.closeViewer}
              title={msg.closeViewer}
              onClick={onClose}
            >
              <ViewerIcon name="close" />
            </button>
          </div>
        </header>
        <div
          ref={viewportRef}
          className="siu-mmd-viewport"
          tabIndex={0}
          data-fit={isFit ? "true" : "false"}
          data-dragging={dragging ? "true" : undefined}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onLostPointerCapture={endDrag}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onWheel={handleWheel}
        >
          <div
            ref={stageRef}
            className="siu-mmd-viewer-stage"
            style={{ width: stageWidth }}
          />
        </div>
      </div>
    </div>,
    document.body,
  );
}
