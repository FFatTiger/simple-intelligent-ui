import { useEffect, useRef, useState } from "react";
import { useBeforePaint } from "./theme.js";

/** Anchored floating menu hook for card dropdowns. */
export function useMenu(align: "left" | "right" = "left") {
  const [menu, setMenu] = useState<{ id: string; anchor: HTMLElement } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useBeforePaint(() => {
    const panel = box.current;
    if (!menu || !panel) return;
    const position = () => {
      const anchor = menu.anchor.getBoundingClientRect();
      const width = Math.min(anchor.width, window.innerWidth - 16);
      const x = align === "left" ? anchor.left : anchor.right - width;
      panel.style.width = `${width}px`;
      panel.style.left = `${Math.max(8, Math.min(x, window.innerWidth - width - 8))}px`;
      // Measure after wrapping, independent of the popup's entrance scale.
      const height = panel.offsetHeight;
      const below = anchor.bottom + 4 + height <= window.innerHeight - 8;
      panel.style.top = `${below ? anchor.bottom + 4 : Math.max(8, anchor.top - height - 4)}px`;
    };
    position();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(position);
    observer?.observe(menu.anchor);
    observer?.observe(panel);
    window.addEventListener("resize", position);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", position);
    };
  }, [menu, align]);
  useEffect(() => {
    if (!menu) return;
    const outside = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node) && !menu.anchor.contains(e.target as Node)) setMenu(null);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); setMenu(null); }
    };
    const at = menu.anchor.getBoundingClientRect();
    const scroll = (e: Event) => {
      if (box.current?.contains(e.target as Node)) return;
      const now = menu.anchor.getBoundingClientRect();
      if (now.top !== at.top || now.left !== at.left) setMenu(null);
    };
    document.addEventListener("pointerdown", outside, true);
    window.addEventListener("keydown", escape, true);
    document.addEventListener("scroll", scroll, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      window.removeEventListener("keydown", escape, true);
      document.removeEventListener("scroll", scroll, true);
    };
  }, [menu]);
  return {
    menu,
    box,
    close: () => setMenu(null),
    toggle: (id: string, anchor: HTMLElement) => setMenu((current) => (current?.id === id ? null : { id, anchor })),
  };
}
