import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createElement, type CSSProperties } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { measure, render, type FontLoader, type MeasuredNode } from "takumi-js";
import { isCardField } from "./card-tree.js";
import { resolveCard } from "./expand.js";
import type { Policy } from "./formula.js";
import { CardRenderer, LayoutWidth } from "./react/CardView.js";
import type { CardMessages } from "./react/messages.js";
import type { Card, CardElement, CardText } from "./types.js";
import { cardTitle } from "./validate.js";

export interface CardImageOptions extends Policy {
  /** Fonts to draw with; `fontsource()` reads them from an installed Fontsource package. */
  fonts: FontLoader[];
  values?: Record<string, unknown>;
  theme?: "light" | "dark";
  /** Theme overrides, such as `{ "--siu-card": "#fffaf3" }`. */
  tokens?: Record<`--siu-${string}`, string>;
  messages?: Partial<CardMessages>;
  /** Markdown to HTML. The built-in one knows bold, code, links, headings and bullets. */
  markdown?: (text: string, inline: boolean) => string;
  /** Card images by URL. Nothing is downloaded: an image missing here shows its alt text. */
  images?: Record<string, Uint8Array>;
  /** Width of the picture in CSS pixels. Default 384; tables grow it up to `maxWidth`. */
  width?: number;
  maxWidth?: number;
  /** Device pixels per CSS pixel. Default 2. */
  scale?: number;
}

/**
 * Draws a card as a PNG without a browser. The picture is for reading: fields and buttons are left
 * out (send them separately), and everything folded, tabbed or paged is laid out in full.
 */
export async function cardImage(source: Card, options: CardImageOptions): Promise<Uint8Array> {
  const { theme = "light", tokens = {}, scale = 2, maxWidth = 760, images = {}, markdown = basicMarkdown } = options;
  const card = stillCard(resolveCard(source, options.values, { ...options, badge: (token) => `<badge${token.tone ? ` tone="${token.tone}"` : ""}>${token.text}</badge>` }));
  const css = styles();
  const color = palette(css, theme, tokens);
  const page = (width: number) => {
    const html = renderToStaticMarkup(
      <div data-theme={theme} style={{ "--siu-card-width": "100%", ...tokens, boxSizing: "border-box", display: "block", width, padding: MARGIN, background: color("--_siu-panel"), fontFamily: "card" } as CSSProperties}>
        <LayoutWidth.Provider value={width - INSET}>
          <CardRenderer card={card} hideHeader={!cardTitle(card) && !card.header?.badge} formulas={false} mermaid={false} motion={{ preset: "none" }} messages={options.messages}
            renderMarkdown={({ text, className, inline }) => createElement(inline ? "span" : "div", { className, dangerouslySetInnerHTML: { __html: markdown(text, Boolean(inline)) } })} />
        </LayoutWidth.Provider>
      </div>,
    );
    return html
      .replace(/<svg[\s\S]*?<\/svg>/g, (svg) => svg.replace(/"((?:var|color-mix)\([^"]*)"/g, (_, value: string) => `"${color(value)}"`))
      .replace(/<img\b[^>]*>/g, (img) => (images[attribute(img, "src")] ? img : `<span class="hc-image-alt">${attribute(img, "alt")}</span>`));
  };
  const setup = {
    css: [css, STILL_CSS],
    fonts: options.fonts,
    // Never reach the network: no emoji set, no remote images.
    emoji: false as const,
    images: { sources: Object.entries(images).map(([src, data]) => ({ src, data })), throwOnError: false, fetch: async () => new Response(null, { status: 404 }) },
    devicePixelRatio: scale,
  };
  let { width = 384 } = options;
  if (JSON.stringify(card).includes('"tag":"table"')) {
    const right = (node: MeasuredNode): number => (node.children.length ? Math.max(...node.children.map(right)) : node.transform[4] + node.width);
    const extent = async (css: string[]) => Math.max(width, Math.ceil(right(await measure(page(width), { ...setup, css })) / scale) + INSET / 2);
    width = Math.min(maxWidth, await extent([...setup.css, ".hc .hc-table { width: max-content; }"]));
    // Even with its cells wrapped a table can stay wider than that; a bigger picture beats a cut-off one.
    if (width === maxWidth) width = await extent(setup.css);
  }
  return render(page(width), { ...setup, width: Math.round(width * scale), format: "png" });
}

const MARGIN = 12;
/** Page margin, card border and card padding on both sides. */
const INSET = 2 * (MARGIN + 1 + 16);

const STILL_CSS = `
.hc { padding: 16px; }
.hc .hc-local, .hc .hc-kv-actions, .hc .hc-table-shell::before, .hc .hc-table-shell::after { display: none !important; }
.hc .hc-table-sticky :is(th, td):first-child { box-shadow: none; }
.hc .hc-table-sticky td:not(:first-child) { min-width: 0; }
.hc .hc-table-wrap { overflow: visible; }
.hc .hc-table .hc-badge { white-space: nowrap; }
.hc .hc-md > * { margin: 0; }
.hc .hc-md > * + * { margin-top: 6px; }
.hc .hc-media-img.loading { opacity: 1; }
.hc pre, .hc code { font-family: card; font-size: 12px; }
.hc .hc-kv-val { font-family: card; }
.hc .hc-share-total { overflow: visible; }
.hc pre { padding: 8px 10px; border-radius: 8px; background: var(--_siu-field); white-space: pre-wrap; }
.hc-image-alt { color: var(--_siu-text2); font-size: 12px; }
`;

const text = (value: CardText | undefined) => (typeof value === "string" ? value : String(value?.content ?? ""));
const heading = (value: CardText | undefined): CardElement[] => (text(value) ? [{ tag: "markdown", content: `### ${text(value)}` }] : []);

/** The same card with nothing to click: fields and buttons dropped, tabs, steps, slides and folds opened. */
function stillCard(card: Card): Card {
  const open = (elements: readonly CardElement[]): CardElement[] => elements.flatMap((element): CardElement[] => {
    if (isCardField(element)) return [];
    switch (element.tag) {
      case "button":
      case "checklist":
        return [];
      case "form":
      case "interactive_container":
        return open(element.elements);
      case "column_set":
        return [{ ...element, columns: element.columns.map((column) => ({ ...column, elements: open(column.elements) })) }];
      case "collapsible_panel":
        return [{ ...element, expanded: true, elements: open(element.elements) }];
      case "tabs":
        return [...heading(element.label), ...element.tabs.flatMap((tab) => [...heading(tab.label), ...open(tab.elements)])];
      case "steps":
        return element.steps.flatMap((step, index) => [...heading(`${index + 1}. ${text(step.title)}`), ...open(step.elements)]);
      case "collage": {
        // The web view folds the fifth image and up into "+n"; a picture has nowhere to open them.
        const { images } = element;
        const rows = Array.from({ length: images.length > 4 ? Math.ceil(images.length / 3) : 1 }, (_, row) => (images.length > 4 ? images.slice(row * 3, row * 3 + 3) : images));
        return rows.map((row) => (row.length > 1 ? { ...element, images: row } : row[0]!));
      }
      case "carousel":
        return [...heading(element.title), ...element.slides.map((slide): CardElement => ({
          tag: "item",
          thumb: slide.cover,
          title: slide.title,
          description: [slide.subtitle, ...(slide.points ?? [])].map(text).filter(Boolean).join(" · "),
          value: slide.value,
          rating: slide.rating,
          badge: slide.badge,
        }))];
      case "flashcards":
        return [...heading(element.title), ...element.cards.map((flash): CardElement => ({ tag: "item", title: flash.front, description: flash.back }))];
      case "item":
      case "callout": {
        const { button, ...rest } = element;
        return [rest];
      }
      default:
        return [element];
    }
  });
  return { ...card, body: { ...card.body, elements: open(card.body.elements) } };
}

let cached: string | undefined;
// Takumi logs a warning for each property it does not know; these two change nothing here.
const styles = () => (cached ??= readFileSync(new URL("../styles.css", import.meta.url), "utf8").replace(/(?<=[\s{;])(?:clip|scrollbar-width):[^;}]+;?/g, ""));

/** Resolves the few CSS values used inside SVG, where Takumi applies neither rules nor variables. */
function palette(css: string, theme: "light" | "dark", tokens: Record<string, string>) {
  const color = (value: string): string => {
    if (value.startsWith("--")) {
      if (tokens[value]) return tokens[value];
      // Every token is declared for light first, then for dark.
      const declared = [...css.matchAll(new RegExp(`${value}:\\s*([^;]+);`, "g"))].map((match) => match[1]!);
      return color((theme === "dark" && declared[1]) || declared[0] || "transparent");
    }
    const mixed = /^color-mix\(in srgb, (.+) (\d+)%, transparent\)$/.exec(value);
    if (mixed) {
      const base = color(mixed[1]!);
      const hex = /^#([\da-f]{3}|[\da-f]{6})$/i.exec(base)?.[1];
      return hex ? `#${hex.length === 3 ? hex.replace(/./g, "$&$&") : hex}${Math.round(Number(mixed[2]) * 2.55).toString(16).padStart(2, "0")}` : base;
    }
    const variable = /^var\((--[\w-]+)(?:,\s*(.+))?\)$/.exec(value);
    if (!variable) return value;
    return variable[2] ? tokens[variable[1]!] ?? color(variable[2]) : color(variable[1]!);
  };
  return color;
}

const attribute = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1]?.replace(/&amp;/g, "&") ?? "";
const escape = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ponytail: enough for the short text inside cards; hosts with lists or tables in Markdown pass their own.
function basicMarkdown(source: string, inline: boolean): string {
  const spans = (line: string) => escape(line)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1");
  if (inline) return spans(source);
  return source.split(/^```[^\n]*\n([\s\S]*?)^```[^\n]*$/m).map((block, index) => (index % 2 ? `<pre>${escape(block.trimEnd())}</pre>` : block.split("\n").filter((line) => line.trim()).map((line) => {
    const title = /^#{1,6}\s+(.*)/.exec(line);
    return title ? `<h4>${spans(title[1]!)}</h4>` : `<p>${spans(line.replace(/^(\s*)[-*]\s+/, "$1• "))}</p>`;
  }).join(""))).join("");
}

/** Fonts of an installed Fontsource package, loaded only when a card needs their characters. Pass the path of its CSS file. */
export function fontsource(cssFile: string): FontLoader[] {
  const css = readFileSync(cssFile, "utf8");
  return [...css.matchAll(/@font-face\s*{([^}]*)}/g)].flatMap(([, face]) => {
    const file = /url\(([^)]+\.woff2)\)/.exec(face!)?.[1];
    if (!file) return [];
    const unicodeRange = /unicode-range:\s*([^;]+)/.exec(face!)?.[1]?.split(",").map((range): [number, number] => {
      const [from, to] = range.trim().slice(2).split("-") as [string, string?];
      return [parseInt(from.replace(/\?/g, "0"), 16), parseInt((to ?? from).replace(/\?/g, "F"), 16)];
    });
    return [{ name: "card", data: () => readFileSync(join(dirname(cssFile), file)), unicodeRange }];
  });
}
