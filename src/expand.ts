import { isCardField, type CardField } from "./card-tree.js";
import {
  cardButtonAction,
  cardIsQuickChoice,
  computeSharePercentages,
  CUSTOM_OPTION_VALUE,
  formatSharePercent,
  formatShareValue,
  prepareBarItems,
  prepareShareItems,
  prepareTrendSeries,
} from "./inline-cards.js";
import { compileCard, defaults, evaluateCard, richText, unavailable, visible, type Policy } from "./formula.js";
import type { FragmentToken } from "./fragments.js";
import { cardPhase } from "./lifecycle.js";
import { rows, type Sample } from "./sampling.js";
import type {
  Card,
  CardActionResult,
  CardBadgeTone,
  CardBadgeValue,
  CardButton,
  CardElement,
  CardState,
  CardText,
} from "./types.js";
import { describeCardActions } from "./validate.js";

/**
 * Hosts without a DOM (chat platforms, native apps, terminals) draw a card from this tree.
 * Everything is one of a few basic blocks, or a `component` that carries its own `fallback`
 * made of basic blocks: draw the components you know, descend into `fallback` for the rest.
 */
export type CardNode =
  | { type: "text"; role?: "heading" | "note"; spans: CardSpan[] }
  /** Markdown as the model wrote it; parse it with whatever the host uses for replies. */
  | { type: "markdown"; text: string }
  | { type: "list"; ordered?: boolean; items: { thumb?: string; nodes: CardNode[] }[] }
  | { type: "table"; columns: { title: string; align?: "right" }[]; rows: CardSpan[][][] }
  | { type: "image"; src: string; alt: string }
  | { type: "quote"; tone?: "info" | CardBadgeTone; nodes: CardNode[] }
  | { type: "details"; title: string; open?: boolean; nodes: CardNode[] }
  | { type: "divider" }
  | { type: "field"; field: CardFieldNode }
  | { type: "actions"; actions: CardActionNode[] }
  | {
      type: "component";
      /** Tag of the card element, such as "trend" or "timeline". */
      tag: CardElement["tag"];
      /** The element with formulas already evaluated. */
      element: CardElement;
      /** Read by shape or position (charts, timelines): better as a picture where there is no native equivalent. */
      visual?: true;
      fallback: CardNode[];
    };

export interface CardSpan {
  text: string;
  bold?: true;
  href?: string;
  tone?: CardBadgeTone;
}

export interface CardFieldNode {
  name: string;
  kind: "choice" | "choices" | "toggle" | "text" | "number" | "date" | "time" | "datetime";
  label: string;
  hint?: string;
  placeholder?: string;
  required?: true;
  value?: unknown;
  options?: { label: string; value: string }[];
  /** `choice` only: the user may write an answer; send `__custom__` plus `<name>__custom`. */
  allowCustom?: true;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  minLength?: number;
  maxLength?: number;
  multiline?: true;
  /** Passwords and keys: never collect these where a third party stores the conversation. */
  secret?: true;
}

export interface CardActionNode {
  label: string;
  /** Stable action id to send back as `action_id`; absent on links. */
  id?: string;
  url?: string;
  style?: "primary" | "danger";
  /** Required fields must be filled before this one is sent. */
  submit?: true;
  /** Small print under the button. */
  hint?: string;
  confirm?: { title: string; text: string };
  /** Quick choice only: which option this is. `__custom__` needs text from the user first. */
  choice?: { field: string; value: string };
}

export interface ExpandedCard {
  state: "open" | "submitted" | "expired";
  title?: string;
  subtitle?: string;
  badge?: { text: string; tone?: CardBadgeTone };
  nodes: CardNode[];
  /** Holds a password field or a masked value: keep it out of third-party chats. */
  secret?: true;
}

export interface ExpandCardOptions extends Policy {
  values?: Record<string, unknown>;
  /** The stored card, when there is one: its values, answer and expiry win over `values`. */
  record?: Pick<CardState, "status" | "values" | "result" | "feedback" | "actions">;
  locale?: "en" | "zh";
}

const WORDS = {
  en: { answer: "Answer", none: "(empty)", now: "Latest", high: "high", low: "low", item: "Item", value: "Value", share: "Share", total: "Total", min: "From", max: "To", current: "in progress", on: "On", off: "Off", sep: ", ", colon: ": ", visit: "Open link", custom: "Something else", open: " (", close: ")" },
  zh: { answer: "已选", none: "（没填）", now: "最新", high: "最高", low: "最低", item: "项目", value: "数值", share: "占比", total: "合计", min: "从", max: "到", current: "进行中", on: "开", off: "关", sep: "，", colon: "：", visit: "打开链接", custom: "自己写", open: "（", close: "）" },
} as const;

const str = (value: unknown): string =>
  typeof value === "string" ? value : value && typeof value === "object" && "content" in value ? str((value as { content?: unknown }).content) : "";

/**
 * Evaluates formulas against the current field values and returns an ordinary card without any:
 * `when` is resolved, `calc` is gone, computed charts are plain series.
 */
export function resolveCard(card: Card, values?: Record<string, unknown>, policy: Policy & { badge?: (token: FragmentToken) => string } = {}): Card {
  const plan = compileCard(card, policy);
  const { card: evaluated } = evaluateCard(plan, { ...defaults(plan.card), ...values });
  const badge = policy.badge ?? ((token) => token.text);
  const walk = (value: any): any => {
    if (Array.isArray(value)) {
      return value.flatMap((item) => {
        if (item?.tag === "calc") return [];
        if (item?.tag === "when") return item[visible] ? walk(item.elements) : [];
        return [item?.[unavailable] ? { tag: "div", text: "—" } : walk(item)];
      });
    }
    if (!value || typeof value !== "object") return value;
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) if (!/_formula$|^formula_series$|^x_(field|from|to|points)$/.test(key)) out[key] = walk(item);
    const tokens = value[richText] as FragmentToken[] | undefined;
    if (value[rows]) out.samples = value[rows];
    if (tokens) out["content" in value ? "content" : "description"] = tokens.map((token) => (token.kind === "badge" ? badge(token) : token.kind === "value" ? token.text : token.source)).join("");
    return out;
  };
  return walk(evaluated);
}

/** Splits a card into basic blocks. Works without React or a DOM. */
export function expandCard(source: Card, options: ExpandCardOptions = {}): ExpandedCard {
  const word = WORDS[options.locale ?? "en"];
  const { record } = options;
  const state = record ? ({ submitted: "submitted", frozen: "expired" } as Record<string, "submitted" | "expired">)[cardPhase(undefined, record)] ?? "open" : "open";
  const answers = state === "submitted" ? { ...record?.values, ...record?.result?.fields, ...record?.result?.values } : record?.values ?? options.values;
  const card = resolveCard(source, answers, options);
  const values: Record<string, unknown> = state === "submitted" ? { ...answers } : { ...defaults(card), ...answers };
  const hidden = new Set(options.hiddenExtraFieldKeys);
  const quick = cardIsQuickChoice(source);
  // Only `when` disappears while resolving, and it holds no actions, so ids stay in step with the walk.
  const actions = [...(record?.actions ?? describeCardActions(source))];
  let secret = false;

  const line = (...spans: (CardSpan | string | false | undefined)[]): CardNode => ({
    type: "text",
    spans: spans.flatMap((span) => (!span ? [] : typeof span === "string" ? [{ text: span }] : span.text ? [span] : [])),
  });
  const bold = (text: string): CardSpan => ({ text, bold: true });
  const heading = (text: unknown): CardNode[] => (str(text) ? [{ type: "text", role: "heading", spans: [{ text: str(text) }] }] : []);
  const paren = (text: string) => text && `${word.open}${text}${word.close}`;
  const badgeSpans = (badge: CardBadgeValue | undefined): CardSpan[] => (badge && str(badge.text) ? [{ text: " · " }, { text: str(badge.text), ...(badge.tone ? { tone: badge.tone } : {}) }] : []);
  const link = (behaviors: CardButton["behaviors"]) => {
    const url = behaviors?.find((behavior) => behavior.type === "open_url")?.default_url;
    return url && /^https?:\/\//i.test(url) ? url : undefined;
  };
  const component = (element: CardElement, fallback: CardNode[], visual?: true): CardNode => ({ type: "component", tag: element.tag, element, ...(visual ? { visual } : {}), fallback });
  const bullets = (items: CardNode[]): CardNode => ({ type: "list", items: items.map((node) => ({ nodes: [node] })) });

  const button = (element: CardButton): CardNode[] => {
    const act = cardButtonAction(element);
    const label = str(element.text);
    if (act.kind === "link") return [{ type: "actions", actions: [{ label: label || act.url, url: act.url }] }];
    if (act.kind === "invalid_link") return label ? [line(label)] : [];
    const action = actions.shift();
    if (state !== "open" || !action) return [];
    return [{
      type: "actions",
      actions: [{
        id: action.id,
        label: label || action.label,
        ...(element.type === "primary_filled" ? { style: "primary" as const } : element.type === "danger" ? { style: "danger" as const } : {}),
        ...(element.form_action_type === "submit" ? { submit: true as const } : {}),
        ...(str(element.hint) ? { hint: str(element.hint) } : {}),
        ...(element.confirm ? { confirm: { title: str(element.confirm.title), text: str(element.confirm.text) } } : {}),
      }],
    }];
  };

  const answered = (field: CardFieldNode): string => {
    const value = values[field.name];
    if (value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)) return word.none;
    if (field.secret) return "••••••";
    if (value === CUSTOM_OPTION_VALUE) return String(values[`${field.name}__custom`] ?? "").trim() || word.none;
    if (typeof value === "boolean") return value ? word.on : word.off;
    const label = (item: unknown) => field.options?.find((option) => option.value === String(item))?.label ?? String(item);
    return Array.isArray(value) ? value.map(label).join(word.sep) : `${label(value)}${field.unit ? ` ${field.unit}` : ""}`;
  };

  const field = (element: CardField): CardNode[] => {
    if (!element.name || hidden.has(element.name)) return [];
    const node = fieldNode(element, values[element.name]);
    if (node.secret) secret = true;
    if (state === "open" && quick && element.tag === "select_static") {
      const choices = [...element.options.map((option) => ({ label: str(option.text) || option.value, value: option.value })), ...(element.allow_custom ? [{ label: "", value: CUSTOM_OPTION_VALUE }] : [])];
      return [
        ...heading(element.label),
        ...(node.hint ? [{ type: "text" as const, role: "note" as const, spans: [{ text: node.hint }] }] : []),
        {
          type: "actions",
          actions: choices.map(({ label, value }) => {
            const action = actions.shift();
            return { id: action?.id, label: label || node.placeholder || word.custom, choice: { field: node.name, value } };
          }),
        },
      ];
    }
    if (state === "open") return [{ type: "field", field: node }];
    if (state === "expired" && !record?.values) return [];
    return [bullets([line(bold(node.label), `${word.colon}${answered(node)}`)])];
  };

  const expand = (element: CardElement): CardNode[] => {
    if (isCardField(element)) return field(element);
    switch (element.tag) {
      case "markdown": {
        const text = str(element.content).trim();
        return text ? [{ type: "markdown", text }] : [];
      }
      case "div":
        return str(element.text) ? [line(str(element.text))] : [];
      case "hr":
        return [{ type: "divider" }];
      case "img":
        return [{ type: "image", src: element.src, alt: str(element.alt) }];
      case "badge":
        return [line({ text: str(element.text), ...(element.tone ? { tone: element.tone } : {}) })];
      case "form":
        return walk(element.elements);
      case "interactive_container": {
        const url = link(element.behaviors);
        return [...walk(element.elements), ...(url ? [{ type: "actions" as const, actions: [{ label: word.visit, url }] }] : [])];
      }
      case "column_set":
        return element.columns.flatMap((column) => walk(column.elements));
      case "collapsible_panel":
        return [{ type: "details", title: [str(element.header.title), str(element.subtitle)].filter(Boolean).join(" · "), ...(element.expanded ? { open: true } : {}), nodes: walk(element.elements) }];
      case "button":
        return button(element);
      case "table":
        return [{
          type: "table",
          columns: element.columns.map((column) => ({ title: str(column.display_name).trim(), ...((column as { align?: string }).align === "right" ? { align: "right" as const } : {}) })),
          rows: element.rows.map((row) => element.columns.map((column) => cell(row[column.name]))),
        }];
      case "item": {
        if (element.secret) secret = true;
        const url = link(element.behaviors);
        const title = str(element.title);
        const value = element.secret ? "••••••••" : str(element.value);
        const description = str(element.description);
        const sub = element.secret ? "" : str(element.value_sub);
        const href = url ? { href: url } : {};
        const thumb = str(element.thumb);
        return [
          { type: "list", items: [{ ...(thumb ? { thumb } : {}), nodes: [line(
            title ? { ...bold(title), ...href } : { text: description, ...href },
            title && description && `${word.colon}${description}`,
            value && `${title || description ? " · " : ""}${value}${paren(sub)}`,
            element.rating !== undefined && ` · ★ ${element.rating}/5`,
            ...badgeSpans(element.badge),
          )] }] },
          ...(element.button ? button(element.button) : []),
        ];
      }
      case "stat":
        return [component({ tag: "stats", elements: [element] }, [bullets([stat(element)])])];
      case "stats":
        return [component(element, [bullets(element.elements.map(stat))])];
      case "progress": {
        const label = str(element.label);
        const text = element.steps?.length
          ? element.steps.map((step) => `${str(step.label)}${step.status === "done" ? " ✓" : step.status === "current" ? paren(word.current) : ""}`).join(" → ")
          : `${element.current ?? 0} / ${element.total ?? 0}${str(element.unit) ? ` ${str(element.unit)}` : ""}`;
        return [component(element, [line(label && bold(label), label && word.colon, text)], true)];
      }
      case "callout":
        return [{
          type: "quote",
          tone: element.tone ?? "info",
          nodes: [
            ...(str(element.title) || element.badge ? [line(bold(str(element.title)), ...badgeSpans(element.badge))] : []),
            ...(str(element.content).trim() ? [{ type: "markdown" as const, text: str(element.content).trim() }] : []),
            ...(element.button ? button(element.button) : []),
          ],
        }];
      case "share": {
        const unit = str(element.unit) || undefined;
        const shares = computeSharePercentages(element.items.map((item) => item.value));
        return [component(element, [
          ...heading(element.title),
          numbers(element.items.map((item, index) => [str(item.label), formatShareValue(item, unit), formatSharePercent(shares[index]!, item.value), str(item.note)]), [word.item, word.value, word.share, ""]),
          line(bold(str(element.total_label) || word.total), ` ${prepareShareItems(element.items, unit, "").totalText}`),
        ], true)];
      }
      case "bars": {
        const { display } = prepareBarItems(element.items, str(element.unit) || undefined, element.sort);
        return [component(element, [...heading(element.title), numbers(display.map((item) => [item.label, item.valueText, item.note ?? ""]), [word.item, word.value, ""])], true)];
      }
      case "range_bars": {
        const unit = str(element.unit) && ` ${str(element.unit)}`;
        return [component(element, [...heading(element.title), numbers(element.items.map((item) => [str(item.label), `${item.min}${unit}`, `${item.max}${unit}`, str(item.note)]), [word.item, word.min, word.max, ""])], true)];
      }
      case "trend": {
        const series = prepareTrendSeries(element.series, str(element.unit) || undefined);
        // A computed curve is sampled densely for drawing; as text, the current point and a few others say it all.
        const samples = (element as { samples?: Sample[] }).samples;
        const every = Math.ceil((samples?.length ?? 0) / 8);
        const shown = (index: number) => !samples || samples[index]!.current || index % every === 0 || index === samples.length - 1;
        const labels = series.reduce<(typeof series)[number]["points"]>((longest, item) => (item.points.length > longest.length ? item.points : longest), []);
        const points = series.length === 1 ? series[0]!.points.filter((point) => point.value !== null) : [];
        const by = (pick: (a: number, b: number) => boolean) => points.reduce((best, point) => (pick(point.value!, best.value!) ? point : best));
        const [last, high, low] = !samples && element.style !== "bar" && points.length > 2 ? [points.at(-1)!, by((a, b) => a > b), by((a, b) => a < b)] : [];
        return [component(element, [
          ...heading(element.title),
          ...(last && high && low ? [line(`${word.now} ${last.valueText}${word.sep}${word.high} ${high.valueText}${paren(high.label)}${word.sep}${word.low} ${low.valueText}${paren(low.label)}`)] : []),
          numbers(labels.flatMap((label, index) => (shown(index) ? [[`${samples?.[index]!.current ? "▸ " : ""}${label.label}`, ...series.map((item) => item.points[index]?.valueText ?? "—")]] : [])), [word.item, ...series.map((item) => item.label || word.value)]),
        ], true)];
      }
      case "timeline":
        return [component(element, [
          ...heading(element.title),
          bullets(element.events.map((event) => line(bold(str(event.time)), ` ${str(event.title)}`, str(event.note) && `${word.sep}${str(event.note)}`))),
        ], true)];
      case "tabs":
        return [component(element, [...heading(element.label), ...element.tabs.flatMap((tab) => [...heading(tab.label), ...walk(tab.elements)])])];
      case "steps":
        return [component(element, element.steps.flatMap((step, index) => [...heading(`${index + 1}. ${str(step.title)}`), ...walk(step.elements)]))];
      case "checklist":
        return [component(element, [...heading(element.title), ...walk(element.elements)])];
      case "collage":
        return [component(element, walk(element.images))];
      case "carousel":
        return [component(element, [
          ...heading(element.title),
          ...element.slides.flatMap((slide): CardNode[] => [
            { type: "image", src: slide.cover, alt: str(slide.alt) || str(slide.title) },
            line(
              bold(str(slide.title)),
              [slide.subtitle, ...(slide.points ?? []), slide.value, slide.rating === undefined ? "" : `★ ${slide.rating}/5`, slide.source].map(str).filter(Boolean).map((text) => ` · ${text}`).join(""),
              ...badgeSpans(slide.badge),
            ),
            ...(slide.button ? button(slide.button) : []),
          ]),
        ])];
      case "flashcards":
        return [component(element, [
          ...heading(element.title),
          ...element.cards.map((flash): CardNode => ({ type: "details", title: `${str(flash.front)}${paren(str(flash.hint))}`, nodes: [{ type: "markdown", text: str(flash.back) }] })),
        ])];
      case "calc":
      case "when":
        return [];
      default:
        // A new element without a fallback fails to compile here.
        return element satisfies never;
    }
  };

  const stat = (element: Extract<CardElement, { tag: "stat" }>): CardNode =>
    line(bold(str(element.label)), str(element.label) && word.colon, `${str(element.value)}${str(element.unit) ? ` ${str(element.unit)}` : ""}${paren(str(element.note))}`, ...badgeSpans(element.badge));

  const numbers = (rows: string[][], titles: string[]): CardNode => {
    const used = titles.map((_, index) => rows.some((row) => row[index]));
    const keep = <T,>(cells: T[]) => cells.filter((_, index) => used[index]);
    return { type: "table", columns: keep(titles).map((title, index) => ({ title, ...(index ? { align: "right" as const } : {}) })), rows: rows.map((row) => keep(row).map((text) => [{ text: text ?? "" }])) };
  };

  function walk(elements: readonly CardElement[]): CardNode[] {
    return merge(elements.flatMap(expand));
  }

  const nodes = walk(card.body.elements);
  const answer = state === "submitted" ? record?.result : undefined;
  if (answer && !quick) nodes.push(...receipt(answer, word.answer + word.colon));
  const title = str(card.header?.title), subtitle = str(card.header?.subtitle), headBadge = card.header?.badge;
  return {
    state,
    ...(title ? { title } : {}),
    ...(subtitle ? { subtitle } : {}),
    ...(headBadge && str(headBadge.text) ? { badge: { text: str(headBadge.text), ...(headBadge.tone ? { tone: headBadge.tone } : {}) } } : {}),
    nodes,
    ...(secret ? { secret } : {}),
  };
}

const receipt = (result: CardActionResult, prefix: string): CardNode[] =>
  result.buttonText ? [{ type: "text", role: "note", spans: [{ text: `${prefix}${[result.itemTitle, result.buttonText].filter(Boolean).join(" · ")}` }] }] : [];

/** Neighbouring lists, stats and button rows belong together. */
function merge(nodes: CardNode[]): CardNode[] {
  const out: CardNode[] = [];
  for (const node of nodes) {
    const last = out.at(-1);
    if (node.type === "list" && last?.type === "list" && !node.ordered && !last.ordered) last.items.push(...node.items);
    else if (node.type === "actions" && last?.type === "actions") last.actions.push(...node.actions);
    else if (node.type === "component" && node.element.tag === "stats" && last?.type === "component" && last.element.tag === "stats" && node.element.elements.length === 1) {
      last.element = { ...last.element, elements: [...last.element.elements, ...node.element.elements] };
      last.fallback = merge([...last.fallback, ...node.fallback]);
    } else out.push(node);
  }
  return out;
}

function cell(value: unknown): CardSpan[] {
  if (value === null || value === undefined) return [{ text: "" }];
  if (typeof value !== "object") return [{ text: String(value) }];
  const item = value as { tag?: string; text?: CardText; tone?: CardBadgeTone; parts?: unknown[] };
  if (item.tag === "text_with_badges") return (item.parts ?? []).flatMap((part, index) => [...(index ? [{ text: " " }] : []), ...cell(part)]);
  return [{ text: str(item.text) || str(value), ...(item.tone ? { tone: item.tone } : {}) }];
}

function fieldNode(element: CardField, value: unknown): CardFieldNode {
  const e = element as CardField & { hint?: CardText; placeholder?: CardText; label?: CardText; required?: boolean };
  const base = {
    name: element.name!,
    label: str(e.label) || (element.tag === "checker" ? str(element.text) : "") || element.name!,
    ...(str(e.hint) ? { hint: str(e.hint) } : {}),
    ...(str(e.placeholder) ? { placeholder: str(e.placeholder) } : {}),
    ...(e.required ? { required: true as const } : {}),
    ...(value !== undefined && value !== "" ? { value } : {}),
  };
  const range = (from: { min?: number; max?: number; step?: number }) => ({
    ...(from.min !== undefined ? { min: from.min } : {}),
    ...(from.max !== undefined ? { max: from.max } : {}),
    ...(from.step !== undefined ? { step: from.step } : {}),
  });
  switch (element.tag) {
    case "select_static":
    case "overflow":
    case "multi_select_static":
      return {
        ...base,
        kind: element.tag === "multi_select_static" ? "choices" : "choice",
        options: element.options.map((option) => ({ label: str(option.text) || option.value, value: option.value })),
        ...(element.tag === "select_static" && element.allow_custom ? { allowCustom: true, ...(str(element.custom_placeholder) ? { placeholder: str(element.custom_placeholder) } : {}) } : {}),
      };
    case "checker":
      return { ...base, kind: "toggle", ...(str(element.label) && str(element.text) && str(element.label) !== str(element.text) ? { hint: str(element.text) } : {}) };
    case "slider":
      return { ...base, kind: "number", ...range({ min: element.min ?? 0, max: element.max ?? 100, step: element.step ?? 1 }), ...(str(element.unit) ? { unit: str(element.unit) } : {}) };
    case "rating":
      return { ...base, kind: "number", min: 1, max: 5, step: 1 };
    case "date_picker":
      return { ...base, kind: "date" };
    case "picker_time":
      return { ...base, kind: "time" };
    case "picker_datetime":
      return { ...base, kind: "datetime" };
    case "input":
      return {
        ...base,
        kind: element.input_type === "number" ? "number" : "text",
        ...range(element),
        ...(element.input_type === "multiline_text" ? { multiline: true } : {}),
        ...(element.input_type === "password" ? { secret: true } : {}),
        ...(element.min_length !== undefined ? { minLength: element.min_length } : {}),
        ...(element.max_length !== undefined ? { maxLength: element.max_length } : {}),
      };
  }
}

/** Every field in the tree, including the ones inside components: use it to check nothing is left out. */
export function cardFields(nodes: readonly CardNode[]): CardFieldNode[] {
  return nodes.flatMap((node) =>
    node.type === "field" ? [node.field]
    : node.type === "component" ? cardFields(node.fallback)
    : node.type === "details" || node.type === "quote" ? cardFields(node.nodes)
    : node.type === "list" ? node.items.flatMap((item) => cardFields(item.nodes))
    : []);
}
