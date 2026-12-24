import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from "react";
import { playbackTime, resolveCardMotion, resolveMotionLayers, type CardMotion, type ResolvedCardMotion } from "./motion.js";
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
  motion?: CardMotion;
  /** Enable or configure built-in Mermaid diagram rendering (default: true). */
  mermaid?: CardMermaidOption;
  style?: CardStyle;
  classNames?: CardClassNames;
  styles?: CardStyles;
}
export type CardMermaidLoader = () => Promise<string>;
export type CardMermaidOption =
  | boolean
  | {
      enabled?: boolean;
      loadMermaid?: CardMermaidLoader;
      controls?: boolean;
    };
export interface ResolvedCardMermaid {
  enabled: boolean;
  loadMermaid?: CardMermaidLoader;
  controls: boolean;
}
export function resolveMermaidLayers(layers: readonly (CardMermaidOption | undefined)[]): ResolvedCardMermaid {
  let enabled = true;
  let loadMermaid: CardMermaidLoader | undefined;
  let controls = false;
  for (const layer of layers) {
    if (layer === undefined) continue;
    if (typeof layer === "boolean") {
      enabled = layer;
    } else {
      if (layer.enabled !== undefined) enabled = layer.enabled;
      if (layer.loadMermaid !== undefined) loadMermaid = layer.loadMermaid;
      if (layer.controls !== undefined) controls = layer.controls;
    }
  }
  return { enabled, loadMermaid, controls };
}
export type CardTheme = Pick<CardViewProps, "motion" | "mermaid" | "classNames" | "styles" | "renderMarkdown" | "markdownBadges" | "renderIcon" | "messages">;
const Themes = createContext<readonly CardTheme[]>([]);
export function useMermaid(override?: CardMermaidOption): ResolvedCardMermaid {
  const parents = useContext(Themes);
  return resolveMermaidLayers([...parents.map((layer) => layer.mermaid), override]);
}
export function CardThemeProvider({ value, children }: { value: CardTheme; children: ReactNode }) {
  const parents = useContext(Themes);
  return <Themes.Provider value={[...parents, value]}>{children}</Themes.Provider>;
}
const reduceQuery = "(prefers-reduced-motion: reduce)";
export const prefersReducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.(reduceQuery)?.matches;
function subscribeMotion(sync: () => void) {
  const media = window.matchMedia?.(reduceQuery);
  if (!media) return () => {};
  if (media.addEventListener) {
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }
  media.addListener?.(sync);
  return () => media.removeListener?.(sync);
}

// Portal roots receive their own switches and timings. They must not depend on
// an ancestor .hc or on globals written by a different instance.
function motionProps({ motion, customEase, customTime }: ReturnType<typeof resolveMotionLayers>, streaming: boolean) {
  const { preset, speed, intensity, reveal, charts, interactions, parts } = motion;
  const ui = interactions.enabled && interactions.duration > 0;
  const buttons = parts.button.interactions && interactions.duration > 0;
  const ms = (n: number) => `${playbackTime(n, speed)}ms`;
  const vars: Record<string, string | number> = {};
  if (customEase) vars["--_siu-easing"] = customEase;
  if (customTime) vars["--_siu-ui-time"] = ms(interactions.duration);
  if (speed !== 1) vars["--_siu-rate"] = 1 / speed;
  if (intensity !== 1) vars["--_siu-intensity"] = intensity;
  if (intensity !== 1 || interactions.pressScale !== 0.97) {
    vars["--_siu-press"] = 1 + (interactions.pressScale - 1) * intensity;
  }
  if (streaming) {
    vars["--_siu-enter-time"] = ms(reveal.duration);
    vars["--_siu-enter-delay"] = ms(reveal.delay);
    vars["--_siu-enter-distance"] = `${intensity * reveal.distance}px`;
    vars["--_siu-enter-opacity"] = intensity === 1 ? reveal.opacity : Math.max(0, 1 - intensity * (1 - reveal.opacity));
    vars["--_siu-enter-scale"] = reveal.distance === 0 ? 1 : 1 - intensity * 0.015;
    vars["--_siu-pop-scale"] = reveal.distance === 0 ? 1 : 1 - intensity * (preset === "signature" ? 0.04 : 0.015);
    if (!showReveal(motion)) vars["--_siu-enter"] = "none";
    vars["--_siu-draw-time"] = ms(charts.duration);
    vars["--_siu-draw-delay"] = ms(charts.delay);
    if (!charts.enabled || !charts.duration) vars["--_siu-guides"] = "none";
    if (charts.direction === "right-to-left") {
      vars["--_siu-draw-start"] = "inset(0 0 0 100%)";
      vars["--_siu-grid-origin"] = "right";
    }
  }
  return {
    vars,
    attrs: {
      "data-siu-motion": preset === "none" || !intensity ? "none" : preset,
      "data-siu-ui": ui ? undefined : "off",
      "data-siu-buttons": buttons ? undefined : "off",
    },
  };
}
function showReveal(motion: ResolvedCardMotion) {
  return motion.reveal.enabled && motion.reveal.duration > 0;
}

export function useTheme(props: CardViewProps) {
  const layers = [...useContext(Themes), props];
  const mermaid = resolveMermaidLayers(layers.map((layer) => layer.mermaid));
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => false);
  const settings = resolveMotionLayers(reduced ? [{ preset: "none" }] : layers.map(layer => layer.motion));
  const { motion } = settings;
  const rootMotion = motionProps(settings, true);
  const overlayMotion = motionProps(settings, false);
  const renderers: CardTheme = {};
  for (const layer of layers) {
    if (layer.renderMarkdown) Object.assign(renderers, { renderMarkdown: layer.renderMarkdown, markdownBadges: layer.markdownBadges });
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
    const scope = slot === "root" ? rootMotion :
      slot === "menu" || slot === "sheet" || slot === "lightbox" || slot === "tooltip" ? overlayMotion : undefined;
    if (scope) Object.assign(style, scope.vars);
    if (slot === "stat" || slot === "item" || slot === "chart") {
      const enabled = motion.parts[slot].reveal && motion.reveal.duration > 0;
      if (enabled !== showReveal(motion)) Object.assign(style, { "--_siu-enter": enabled ? "initial" : "none" });
    }
    return {
      className: classes.filter(Boolean).join(" "),
      style: Object.keys(style).length ? style : undefined,
      "data-siu-part": slot,
      "data-variant": primary ? "primary" : undefined,
      ...scope?.attrs,
    };
  }
  return { part, renderers, motion, mermaid };
}
type Part = ReturnType<typeof useTheme>["part"];
export const InstanceTheme = createContext<{ part: Part; motion: ResolvedCardMotion; root: RefObject<HTMLElement | null> } | null>(null);
const defaults = resolveCardMotion();
export const useMotion = () => useContext(InstanceTheme)?.motion ?? defaults;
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
