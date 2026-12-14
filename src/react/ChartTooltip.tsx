import { useEffect, useId, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";

export function inheritPalette(from: Element, to: HTMLElement) {
  const styles = getComputedStyle(from);
  for (const prop of ["--hc-surface", "--siu-z-lightbox", ...["text", "text2", "bg", "panel", "shadow", "z-sheet"].map(k => `--_siu-${k}`), ...Array.from({ length: 8 }, (_, i) => `--share-c${i}`)]) {
    const value = styles.getPropertyValue(prop);
    if (value) to.style.setProperty(prop, value);
  }
}

type Probe = { index: number; target: Element; x: number; y: number };
function ChartTooltip({ id, probe, children }: { id: string; probe: Probe; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    inheritPalette(probe.target, el);
    const { width, height } = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    const inset = (edge: string) => parseFloat(style.getPropertyValue(`--safe-${edge}`)) || 0;
    const clamp = (x: number, end: number, start: string, finish: string) => Math.max(8 + inset(start), Math.min(x, end - 8 - inset(finish)));
    el.style.left = `${clamp(probe.x - width / 2, document.documentElement.clientWidth - width, "left", "right")}px`;
    el.style.top = `${clamp(probe.y > height + 20 ? probe.y - height - 12 : probe.y + 16, innerHeight - height, "top", "bottom")}px`;
    el.style.visibility = "visible";
  }, [probe, children]);
  return createPortal(<div ref={ref} className="hc-chart-tip" role="tooltip" id={id}>{children}</div>, document.body);
}

/** One active datum across the plot and legend. SVG marks never enter the tab order. */
export function useChartTooltip(count: number, render: (index: number) => ReactNode) {
  const id = useId();
  const [probe, set] = useState<Probe>();
  const active = probe?.index ?? -1;
  const close = () => set(undefined);
  useEffect(() => {
    if (active < 0) return;
    const outside = (event: Event) => {
      if (!(event.target as Element)?.closest?.(`[data-siu-plot="${id}"]`)) close();
    };
    const escape = (ev: globalThis.KeyboardEvent) => { if (ev.key === "Escape") close(); };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [active >= 0, id]);
  const show = (target: Element, index: number) => {
    const rect = target.getBoundingClientRect();
    set({ index, target, x: rect.left + rect.width / 2, y: rect.top });
  };
  function mark(index: number, nearest?: (x: number) => number) {
    const pointer = (ev: PointerEvent, tap = false) => {
      const target = ev.currentTarget;
      if (target.closest(".hc-skeleton")) return;
      const i = nearest ? nearest(ev.clientX - target.getBoundingClientRect().left) : index;
      if (tap && active === i) close();
      else set({ target, index: i, x: ev.clientX, y: ev.clientY });
    };
    return {
      "data-siu-gesture": "", "data-siu-plot": id, "data-active": active === index ? "true" : undefined,
      onPointerMove: (ev: PointerEvent) => { if (ev.pointerType === "mouse") pointer(ev); },
      onPointerLeave: (ev: PointerEvent) => { if (ev.pointerType === "mouse") close(); },
      onPointerDown: (ev: PointerEvent) => { if (ev.pointerType !== "mouse") { ev.preventDefault(); pointer(ev, true); } },
    };
  }
  function control(index: number, nearest?: (x: number) => number) {
    return {
      ...mark(index, nearest), tabIndex: 0, "data-siu-point": index,
      "aria-describedby": probe && (nearest || index === active) ? id : undefined,
      onFocus: (ev: React.FocusEvent) => show(ev.currentTarget, index), onBlur: close,
      onKeyDown: (ev: KeyboardEvent) => {
        const i = active < 0 ? index : active;
        const next = { Home: 0, End: count - 1, ArrowRight: (i + 1) % count, ArrowLeft: (i + count - 1) % count }[ev.key];
        if (next === undefined) return;
        ev.preventDefault();
        const target = nearest ? ev.currentTarget : document.querySelector<HTMLElement>(`[data-siu-plot="${id}"][data-siu-point="${next}"]`);
        if (target) { (target as HTMLElement).focus({ preventScroll: true }); show(target, next); }
      },
    };
  }
  return { active, mark, control, tip: probe && active < count ? <ChartTooltip id={id} probe={probe}>{render(active)}</ChartTooltip> : null };
}
