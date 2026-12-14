import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import type { CardViewProps } from "./CardView.js";

export type CardSlot =
  | "root"
  | "header"
  | "title"
  | "subtitle"
  | "badge"
  | "body"
  | "footer"
  | "actions"
  | "button"
  | "primaryButton"
  | "input"
  | "slider"
  | "rating"
  | "tabs"
  | "tab"
  | "stepper"
  | "callout"
  | "stat"
  | "item"
  | "chart"
  | "carousel"
  | "collage"
  | "flashcards"
  | "menu"
  | "sheet"
  | "lightbox"
  | "tooltip";
export type CardStyle = CSSProperties & Partial<Record<`--siu-${string}`, string | number>>;
export type CardClassNames = Partial<Record<CardSlot, string>>;
export type CardStyles = Partial<Record<CardSlot, CardStyle>>;
export interface Appearance {
  style?: CardStyle;
  classNames?: CardClassNames;
  styles?: CardStyles;
}
export type CardTheme = Pick<CardViewProps, "classNames" | "styles" | "renderMarkdown" | "renderIcon" | "messages">;
const Themes = createContext<readonly CardTheme[]>([]);
export function CardThemeProvider({ value, children }: { value: CardTheme; children: ReactNode }) {
  const parents = useContext(Themes);
  return <Themes.Provider value={[...parents, value]}>{children}</Themes.Provider>;
}
export function useTheme(props: CardViewProps) {
  const layers = [...useContext(Themes), props];
  const renderers: CardTheme = {};
  for (const layer of layers) {
    if (layer.renderMarkdown) renderers.renderMarkdown = layer.renderMarkdown;
    if (layer.renderIcon) renderers.renderIcon = layer.renderIcon;
    if (layer.messages) renderers.messages = { ...renderers.messages, ...layer.messages };
  }
  function part(slot: CardSlot, base = "", primary = false) {
    const classes = [base],
      style: CardStyle = {};
    const keys: CardSlot[] = primary ? [slot, "primaryButton"] : [slot];
    for (const layer of layers)
      for (const key of keys) {
        classes.push(layer.classNames?.[key] ?? "");
        Object.assign(style, layer.styles?.[key]);
      }
    if (slot === "root") Object.assign(style, props.style);
    return {
      className: classes.filter(Boolean).join(" "),
      style: Object.keys(style).length ? style : undefined,
      "data-siu-part": slot,
      "data-variant": primary ? "primary" : undefined,
    };
  }
  return { part, renderers };
}
type Part = ReturnType<typeof useTheme>["part"];
export const InstanceTheme = createContext<{ part: Part; root: RefObject<HTMLElement | null> } | null>(null);
export const usePart = (): Part =>
  useContext(InstanceTheme)?.part ??
  ((slot, base = "") => ({ className: base, style: undefined, "data-siu-part": slot, "data-variant": undefined }));
const tokens =
  `bg panel card field track sel line divider inner-line inner-radius surface border inner-bg input-bg text text2 text3 user utext fs-xs fs-sm fs-md fs-base fs-lg sp-1 sp-2 sp-3 sp-4 sp-5 sp-6 sp-7 sp-8 sp-9 r-sm r-md r-lg r-xl r-card r-pill font-family fs-reading card-width accent ok live warn danger tint-1 tint-2 tint-3 control slider-track slider-fill slider-thumb focus chart-0 chart-1 chart-2 chart-3 chart-4 chart-5 chart-6 chart-7 shadow card-shadow overlay-shadow t-fast t-mid t-slow ease-in ease-out z-menu z-sheet z-lightbox z-tooltip`.split(
    " ",
  );
export const useBeforePaint = typeof document === "undefined" ? useEffect : useLayoutEffect;
/** Bridge only SIU variables. Never mutate the document's theme. */
export function usePortalTheme(
  slot: "menu" | "sheet" | "lightbox" | "tooltip",
  ref: RefObject<HTMLElement | null>,
  anchor: Element | null | undefined,
  base: string,
) {
  const { root, part } = useContext(InstanceTheme)!;
  const props = part(slot, base);
  useBeforePaint(() => {
    const el = ref.current,
      source = anchor?.isConnected ? anchor : root.current;
    if (!source || !el) return;
    const copied = new Set<string>();
    function clear() {
      for (const key of copied) if (!Object.hasOwn(props.style ?? {}, key)) el!.style.removeProperty(key);
      copied.clear();
    }
    const sync = () => {
      clear();
      const css = getComputedStyle(source);
      const set = (key: string, value: string) => {
        if (value && !Object.hasOwn(props.style ?? {}, key)) {
          el.style.setProperty(key, value);
          copied.add(key);
        }
      };
      const theme = source.closest("[data-theme],.dark");
      el.dataset.theme = theme?.getAttribute("data-theme") ?? (theme?.classList.contains("dark") ? "dark" : "light");
      el.dir = css.direction;
      if (!props.style?.fontFamily) set("font-family", css.fontFamily);
      portalVariables(css, set);
    };
    sync();
    const observer = new MutationObserver(sync);
    for (let el: Element | null = source; el; el = el.parentElement)
      observer.observe(el, { attributes: true, attributeFilter: ["class", "style", "data-theme", "dir"] });
    const query = window.matchMedia?.("(prefers-color-scheme: dark)");
    query?.addEventListener("change", sync);
    return () => {
      observer.disconnect();
      query?.removeEventListener("change", sync);
      clear();
    };
  });
  return props;
}

export function portalVariables(
  css: Pick<CSSStyleDeclaration, "getPropertyValue">,
  set: (name: string, value: string) => void,
) {
  for (const key of tokens) {
    const name = `--siu-${key}`,
      internal = `--_siu-${key}`;
    set(name, css.getPropertyValue(name));
    const resolved = css.getPropertyValue(internal);
    if (resolved) set(internal, `var(${name},${resolved})`);
  }
  const surface = css.getPropertyValue("--hc-surface");
  if (surface) set("--hc-surface", `var(--siu-surface,${surface})`);
  for (let i = 0; i < 8; i++) {
    const v = css.getPropertyValue(`--share-c${i}`);
    if (v) set(`--share-c${i}`, `var(--siu-chart-${i},${v})`);
  }
}
