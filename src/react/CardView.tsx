import { useStreamMotion } from "./stream-motion.js";
import { StreamDots } from "./StreamDots.js";
import {InstanceTheme,useBeforePaint,useTheme,usePart,usePortalTheme,useMotion,type Appearance,type CardMermaidOption,type ResolvedCardMermaid} from './theme.js';
import { splitMermaidMarkdown } from "./mermaid/fences.js";
import { LazyMermaidDiagram } from "./mermaid/LazyDiagram.js";
import {flattenCard} from '../card-tree.js';
import { rows, niceTrendTicks, type Sample } from '../sampling.js';
import { validFieldValue, compileCard, evaluateCard, staticCard, richText, visible, unavailable as missing } from '../formula.js';
import { fragments,type FragmentToken } from '../fragments.js';
import { badgeToneName } from '../inline-cards.js';
import { Carousel, ImageGroup,MediaPolicy,useImagePolicy,type CardImageOpen } from "./Media.js";
import { rangeLabelIndices } from "./range-axis.js";
import { useChartTooltip } from "./ChartTooltip.js";
import { safeHttps } from "../semantic.js";
import { createPortal } from "react-dom";
import { createContext, useContext, useEffect, useId, useMemo, useRef, useState, Fragment, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from "react";
import type { CardSlider, CardRating, CardChecklist, CardTabs, CardFlashcards, CardCollapsiblePanel, Card, CardActionRequest, CardElement, CardState } from "../types.js";
import { cardButtonAction, cardIsQuickChoice, CUSTOM_OPTION_VALUE, formatShareNumber, prepareBarItems, prepareShareItems, prepareTrendSeries, tidyTrendDomain, trendDomain, trendLabelIndices, trendXPositions } from "../inline-cards.js";
import { cardPhase } from "../lifecycle.js";
import { CardDisclosure } from "./Disclosure.js";
import { useMenu } from "./use-menu.js";
import { CardIcon, isCardIconName, type CardIconName } from "./icons.js";
import { createMessageLookup, type CardMessageKey, type CardMessages, type CardTranslator } from "./messages.js";

export interface CardMarkdownProps {
  text: string;
  className?: string;
  inline?: boolean;
}

export type CardFailure = {
  /** Human-readable error message displayed at the bottom of the card. */
  text: string;
  /** When true, no Retry button is offered (e.g. card already finalized or conflict merged). */
  final: boolean;
};

export type CardValuesOutcome =
  | { ok: true }
  | { ok: false; message: string; final?: boolean };

export type CardActionOutcome =
  | { ok: true }
  | { ok: false; message: string; final?: boolean; conflictRecord?: CardState };

type MsgFn = (key: CardMessageKey, params?: Record<string, string | number>) => string;

interface CardRenderCtx {
  msg: MsgFn;
  title?: string;
  mermaid: ResolvedCardMermaid;
  streaming: boolean;
  renderMarkdown: (props: CardMarkdownProps) => ReactNode;
  markdownBadges?: boolean;
  renderIcon?: (name: string, props: { size: number; w?: number; className?: string }) => ReactNode;
}

function defaultRenderMarkdown({ text, className, inline }: CardMarkdownProps): ReactNode {
  if (inline) return <span className={className}>{text}</span>;
  return <div className={className} style={{ whiteSpace: "pre-wrap" }}>{text}</div>;
}

const CardRenderContext = createContext<CardRenderCtx>({
  msg: createMessageLookup(),
  mermaid: { enabled: true, controls: false },
  streaming: false,
  renderMarkdown: defaultRenderMarkdown,
});

function useCardCtx(): CardRenderCtx {
  return useContext(CardRenderContext);
}

/** Values and badges back into Markdown source. */
function markdownSource(parts: FragmentToken[]): string {
  return parts.map((t) => t.kind === "value" ? t.text.replace(/[\\`*_<~$&]/g, "\\$&") : t.kind === "badge" ? `<badge${t.tone ? ` tone="${t.tone}"` : ""}>${t.text}</badge>` : t.source).join("");
}

function CardMd({parts,...props}: CardMarkdownProps & {parts?:FragmentToken[]}) {
  const part=usePart();
  const { renderMarkdown, markdownBadges, msg, mermaid, streaming } = useCardCtx();
  const subtitle=props.className==='qs';
  const wrapper=subtitle?part('subtitle','qs'):{className:props.className};
  const click=useImagePolicy();
  if (parts && markdownBadges && !click && !props.inline && !parts.some((t) => t.kind === "badge" && /[<>]/.test(t.text))) return <CardMd {...props} text={markdownSource(parts)} />;
  if (!props.inline && !subtitle && !parts && mermaid.enabled) {
    const parsed = splitMermaidMarkdown(props.text, { streaming });
    if (parsed.hasMermaid || parsed.pending) {
      let textIdx = 0;
      let diagramIdx = 0;
      return (
        <div className={props.className ? `siu-mmd-md ${props.className}` : "siu-mmd-md"}>
          {parsed.segments.map((seg) => {
            if (seg.kind === "text") {
              return <CardMd key={`t-${textIdx++}`} text={seg.text} inline={false} />;
            }
            const idx = diagramIdx++;
            const diagramSource = streaming && seg.closed ? `${seg.source}\n` : seg.source;
            const diagramLang = msg("closePreview") === "关闭预览" ? "zh" : "en";
            return (
              <LazyMermaidDiagram
                key={`mmd-${idx}`}
                source={diagramSource}
                loadMermaid={mermaid.loadMermaid}
                controls={mermaid.controls}
                streaming={streaming}
                lang={diagramLang}
              />
            );
          })}
        </div>
      );
    }
  }
  if(click && !parts) parts=fragments(props.text);
  if(!parts) {
    if(subtitle && renderMarkdown===defaultRenderMarkdown)return <span {...wrapper}>{props.text}</span>;
    return subtitle?<span {...wrapper}>{renderMarkdown(props)}</span>:<>{renderMarkdown(props)}</>;
  }
  const Wrapper=props.inline?'span':'div';
  let strong=false,em=false;
  const totals={strong:parts.filter(t=>t.kind==='strong').length,em:parts.filter(t=>t.kind==='em').length};
  return <Wrapper {...wrapper} style={{...("style" in wrapper?wrapper.style:{}),whiteSpace:'pre-wrap'}}>{parts.map((part,i)=>{
    const {kind,text,url}=part;
    let child:ReactNode=part.source;
    if(kind==='strong' && totals.strong-- > (strong?0:1)){strong=!strong;return null}
    if(kind==='em' && totals.em-- > (em?0:1)){em=!em;return null}
    if(kind==='image' && safeHttps(url)) child=<ImageGroup images={[{src:url,alt:text}]} msg={msg} enabled/>;
    if(kind==='value') child=text;
    if(kind==='code') child=<code>{text}</code>;
    if(kind==='link' && safeHttps(url)) child=<a href={url} target="_blank" rel="noopener noreferrer">{text}</a>;
    if(kind==='badge') child=<CardBadgeView badge={{text,tone:badgeToneName(part.tone)}}/>;
    if(em) child=<em>{child}</em>;
    if(strong) child=<strong>{child}</strong>;
    return <Fragment key={i}>{child}</Fragment>;
  })}</Wrapper>;
}

function Icon({ name, size = 16, w = 1.7, className }: { name: string; size?: number; w?: number; className?: string }) {
  const { renderIcon } = useCardCtx();
  if (renderIcon) {
    const custom = renderIcon(name, { size, w, className });
    if (custom !== undefined && custom !== null && custom !== false) return <>{custom}</>;
  }
  if (isCardIconName(name)) {
    return <CardIcon name={name} size={size} w={w} className={className} />;
  }
  return (
    <svg
      className={`i hc-icon-fallback${className ? ` ${className}` : ""}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="3.5" fill="currentColor" />
    </svg>
  );
}

const MASKED_VALUE = "••••••";
/** 数字后面可以跟的单位："1,899 元"、"15 天"、"10.4 元/个" 都当数字列，右对齐、不断行。 */
const NUMERIC_UNIT = "%|‰|元|万元|万|亿|千|单|项|人|次|个|份|分|秒|小时|分钟|天|年|月|周|k|K|M|G|KB|MB|GB|ms|s|km|kg|g|ml|L";
const NUMERIC_CELL_RE = new RegExp(`^[+-]?\\s*(?:[¥$€£]\\s*)?\\d[\\d,]*(?:\\.\\d+)?(?:\\s*\\/\\s*\\d[\\d,]*(?:\\.\\d+)?)?(?:\\s*(?:${NUMERIC_UNIT})(?:\\s*\\/\\s*(?:${NUMERIC_UNIT}))?)?$`);

function isNumericCell(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && NUMERIC_CELL_RE.test(trimmed);
}

function isBadgeValue(value: unknown): value is { tag: "badge"; text: unknown; tone?: string } {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && (value as { tag?: unknown }).tag === "badge");
}

function isTextWithBadges(value: unknown): value is { parts: Array<string | { text: unknown; tone?: string }> } {
  return Boolean(value && typeof value === "object" && !Array.isArray(value) && (value as { tag?: unknown }).tag === "text_with_badges" && Array.isArray((value as { parts?: unknown }).parts));
}

function columnIsNumeric(rows: any[], name: string): boolean {
  let hasValue = false;
  for (const row of rows) {
    const cell = row?.[name];
    if (cell === undefined || cell === null || cell === "") continue;
    if (typeof cell === "boolean" || isBadgeValue(cell)) return false;
    if (!isNumericCell(cell)) return false;
    hasValue = true;
  }
  return hasValue;
}

function cardText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && !Array.isArray(value) && "content" in value) return cardText((value as { content?: unknown }).content);
  return "";
}

import { checkNumericFieldValue, sliderScale } from "../numeric-fields.js";
import { cardElementChildren, isCardField } from "../card-tree.js";

function cardLabel(element: any): string {
  return cardText(element.label) || cardText(element.text) || element.name || "";
}

function CardValue({ value }: { value: unknown }) {
  const { msg } = useCardCtx();
  if (value === undefined || value === null || value === "") return <span className="hc-empty">{msg("empty")}</span>;
  if (typeof value === "boolean") return <span>{value ? msg("on") : msg("off")}</span>;
  if (Array.isArray(value)) return <span>{value.join("、")}</span>;
  return <span>{String(value)}</span>;
}

function initialValues(card: Card): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  const visit = (elements: readonly any[]) => {
    for (const element of elements) {
      if (typeof element.name === "string") {
        if (element.tag === "slider") values[element.name] = element.default_value ?? element.min ?? 0;
        if (element.tag === "rating") values[element.name] = element.default_value ?? "";
        if (element.tag === "input" && element.default_value !== undefined) values[element.name] = element.default_value;
        if (element.tag === "select_static" && element.initial_option !== undefined) values[element.name] = element.initial_option;
        if (element.tag === "multi_select_static" && Array.isArray(element.initial_options)) values[element.name] = [...element.initial_options];
        if (["date_picker", "picker_time", "picker_datetime"].includes(element.tag)) values[element.name] = element.initial_date ?? element.initial_time ?? element.initial_datetime ?? "";
        if (element.tag === "checker") values[element.name] = element.checked === true;
      }
      visit(cardElementChildren(element));
    }
  };
  visit(card.body.elements);
  return values;
}

/** 采集用户屏幕上完整的字段快照，所有空值显式写出来（不留缺键让服务端补旧值）。 */
function collectCardSnapshot(card: Card, values: Record<string, unknown>): Record<string, unknown> {
  const snapshot: Record<string, unknown> = {};
  const visit = (elements: readonly any[]) => {
    for (const element of elements) {
      if (typeof element.name === "string" && element.name) {
        const name = element.name;
        const val = values[name];
        if (element.tag === "checker") {
          snapshot[name] = val === true;
        } else if (element.tag === "slider" || element.tag === "rating") {
          snapshot[name] = val ?? "";
        } else if (element.tag === "multi_select_static") {
          snapshot[name] = Array.isArray(val) ? [...val] : [];
        } else if (element.tag === "select_static") {
          const str = val === undefined || val === null ? "" : String(val);
          snapshot[name] = str;
          if (element.allow_custom && str === CUSTOM_OPTION_VALUE) {
            const custom = values[`${name}__custom`];
            snapshot[`${name}__custom`] = custom === undefined || custom === null ? "" : String(custom);
          }
        } else if (element.tag === "input") {
          if (element.input_type === "number") {
            snapshot[name] = val === undefined || val === null ? "" : val;
          } else {
            snapshot[name] = val === undefined || val === null ? "" : String(val);
          }
        } else if (["overflow", "date_picker", "picker_time", "picker_datetime"].includes(element.tag)) {
          snapshot[name] = val === undefined || val === null ? "" : String(val);
        }
      }
      visit(cardElementChildren(element));
    }
  };
  visit(card.body.elements);
  return snapshot;
}

type CardDoneDisplay = {
  ended: boolean;
  values: Record<string, unknown>;
  unmatchedValues: Record<string, unknown>;
  extraFields: [string, unknown][];
  chosenButton?: any;
  chosenActionId?: string;
  unmatchedButtonText?: string;
};

function buttonCallbackValue(element: any): Record<string, unknown> | undefined {
  if (!Array.isArray(element?.behaviors)) return undefined;
  const callback = element.behaviors.find((behavior: any) => behavior?.type === "callback" && behavior.value && typeof behavior.value === "object");
  return callback?.value;
}

function buttonMatchesResult(element: any, result: NonNullable<CardState["result"]>): boolean {
  if (cardButtonAction(element).kind !== "action") return false;
  const action = result.action ?? {};
  const callbackValue = buttonCallbackValue(element);
  if (callbackValue && Object.keys(callbackValue).length > 0) {
    const matchesCallback = Object.entries(callbackValue).every(([key, value]) => action[key] === value);
    if (matchesCallback) {
      if (element.form_action_type === "submit" && result.buttonText && result.buttonText !== cardText(element.text)) return false;
      return true;
    }
    if (element.form_action_type === "submit" && action.tag === "form" && result.fields !== undefined) {
      return !action.elicitation_action || action.elicitation_action === callbackValue.elicitation_action;
    }
    return false;
  }
  if (typeof element.element_id === "string" && action.element_id === element.element_id) return true;
  const text = cardText(element.text);
  if (element.form_action_type === "submit") {
    if (action.tag !== "button" && action.tag !== "form" && action.kind !== "questions") return false;
    return !result.buttonText || result.buttonText === text;
  }
  return action.tag === "button" && Boolean(result.buttonText) && result.buttonText === text;
}

function collectButtons(elements: readonly any[], out: any[] = []): any[] {
  for (const element of elements) {
    if (element?.tag === "button") out.push(element);
    collectButtons(cardElementChildren(element), out);
  }
  return out;
}

function findChosenButton(elements: readonly any[], result: NonNullable<CardState["result"]>): any | undefined {
  const buttons = collectButtons(elements);
  if (typeof result.actionId === "string" && result.actionId) {
    return buttons.find((button) => button.action_id === result.actionId && cardButtonAction(button).kind === "action");
  }
  const matches = buttons.filter((button) => buttonMatchesResult(button, result));
  return matches.length === 1 ? matches[0] : undefined;
}

function resolveOptionValue(options: any[], raw: unknown): string | undefined {
  if (raw === undefined || raw === null || raw === "") return undefined;
  const text = String(raw);
  const byValue = options.find((option: any) => option.value === text);
  if (byValue) return byValue.value;
  const byLabel = options.find((option: any) => cardText(option.text) === text);
  if (byLabel) return byLabel.value;
  return undefined;
}

function resolveCardDoneState(card: Card, result?: CardState["result"]): CardDoneDisplay {
  if (!result || result.action?.kind==="ended") {
    return {
      ended: true,
      values: {},
      unmatchedValues: {},
      extraFields: [],
    };
  }
  const values: Record<string, unknown> = {};
  const unmatchedValues: Record<string, unknown> = {};
  const consumedFieldKeys = new Set<string>();
  const fieldsObj = result.fields ?? {};
  const valuesObj = result.values ?? {};
  const rawLookup = { ...fieldsObj, ...valuesObj };
  const labelByName = new Map<string, string>();

  const visit = (elements: readonly any[]) => {
    for (const element of elements) {
      if (typeof element.name === "string" && isCardField(element as CardElement)) {
        const name = element.name;
        const label = cardLabel(element);
        if (label) labelByName.set(name, label);
        let hasRaw = false;
        let raw: unknown;
        if (Object.prototype.hasOwnProperty.call(valuesObj, name)) {
          hasRaw = true;
          raw = valuesObj[name];
          consumedFieldKeys.add(name);
        } else if (Object.prototype.hasOwnProperty.call(fieldsObj, name)) {
          hasRaw = true;
          raw = fieldsObj[name];
          consumedFieldKeys.add(name);
        } else if (label && Object.prototype.hasOwnProperty.call(fieldsObj, label)) {
          hasRaw = true;
          raw = fieldsObj[label];
          consumedFieldKeys.add(label);
        }
        consumedFieldKeys.add(`${name}__custom`);

        if (element.input_type === "password" && label) consumedFieldKeys.add(label);
        if (hasRaw) {
          if (element.tag === "select_static" || element.tag === "overflow") {
            const options = element.options ?? [];
            if (raw === CUSTOM_OPTION_VALUE) {
              values[name] = CUSTOM_OPTION_VALUE;
              values[`${name}__custom`] = rawLookup[`${name}__custom`] ?? "";
            } else {
              const matched = resolveOptionValue(options, raw);
              if (matched !== undefined) {
                values[name] = matched;
              } else if (raw !== undefined && raw !== null && raw !== "") {
                if (element.tag === "select_static" && element.allow_custom && String(raw) !== MASKED_VALUE) {
                  values[name] = CUSTOM_OPTION_VALUE;
                  values[`${name}__custom`] = String(raw);
                } else {
                  unmatchedValues[name] = raw;
                }
              }
            }
          } else if (element.tag === "multi_select_static") {
            const options = element.options ?? [];
            if (Array.isArray(raw)) {
              const matchedList: string[] = [];
              const missingList: unknown[] = [];
              for (const item of raw) {
                const matched = resolveOptionValue(options, item);
                if (matched !== undefined) matchedList.push(matched);
                else if (item !== undefined && item !== null && item !== "") missingList.push(item);
              }
              values[name] = matchedList;
              if (missingList.length) unmatchedValues[name] = missingList;
            } else if (raw !== undefined && raw !== null && raw !== "") {
              const matched = resolveOptionValue(options, raw);
              if (matched !== undefined) values[name] = [matched];
              else unmatchedValues[name] = raw;
            }
          } else if (element.tag === "checker") {
            if (typeof raw === "boolean") values[name] = raw;
            else if (raw === "true" || raw === "false") values[name] = raw === "true";
            else if (raw !== undefined && raw !== null && raw !== "") unmatchedValues[name] = raw;
          } else if (element.tag === "slider" || element.tag === "rating") {
            if (!checkNumericFieldValue(element, raw, { strict: false })) values[name] = raw;
            else if (typeof raw === "string" && raw) unmatchedValues[name] = raw;
          } else if (raw !== undefined && raw !== null) {
            values[name] = raw;
          }
        }
      }
      visit(cardElementChildren(element));
    }
  };
  visit(card.body.elements);

  const extraFields: [string, unknown][] = Object.entries(fieldsObj)
    .filter(([key]) => !consumedFieldKeys.has(key))
    .map(([key, value]) => [labelByName.get(key) ?? key, value]);

  const chosenButton = findChosenButton(card.body.elements, result);
  const chosenActionId = typeof result.actionId === "string" && result.actionId ? result.actionId : undefined;
  const unmatchedButtonText = !chosenButton && result.buttonText
    ? (result.itemTitle ? `${result.itemTitle} · ${result.buttonText}` : result.buttonText)
    : undefined;
  return {
    ended: false,
    values,
    unmatchedValues,
    extraFields,
    chosenButton,
    chosenActionId,
    unmatchedButtonText,
  };
}

function fieldDefinitions(card: Card): Map<string, { signature: string; initial: unknown }> {
  const result = new Map<string, { signature: string; initial: unknown }>();
  const visit = (elements: readonly any[]) => {
    for (const element of elements) {
      if (typeof element.name === "string" && isCardField(element as CardElement)) {
        const initial = initialValues({ body: { elements: [element] } } as Card)[element.name];
        result.set(element.name, { signature: JSON.stringify(element), initial });
      }
      visit(cardElementChildren(element));
    }
  };
  visit(card.body.elements);
  return result;
}

function isFieldEmpty(element: any, values: Record<string, unknown>): boolean {
  const value = values[element.name];
  if (element.tag === "select_static" && value === CUSTOM_OPTION_VALUE) {
    return String(values[`${element.name}__custom`] ?? "").trim() === "";
  }
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function isFormComplete(elements: readonly any[], values: Record<string, unknown>): boolean {
  return !Object.keys(validateElements(elements, values, key => key)).length;
}

function validateElements(elements: readonly any[], values: Record<string, unknown>, msg: MsgFn, strict = true): Record<string, string> {
  const errors: Record<string, string> = Object.create(null);
  const visit = (children: readonly any[]) => {
    for (const e of children) {
      visit(cardElementChildren(e));
      if (!e.name || e.tag === "form") continue;
      const key = e.name, value = values[key];
      if (e.tag === "slider" || e.tag === "rating") {
        const reason = checkNumericFieldValue(e, value, { strict });
        if (reason) errors[key] = msg(reason === "required" ? "required" : reason === "step" ? "invalidStep" : "invalidValue");
        continue;
      }
      if (isFieldEmpty(e, values)) {
        if (strict && (e.required || value === CUSTOM_OPTION_VALUE)) errors[key] = msg("required");
        continue;
      }
      const length = typeof value === "string" ? [...value].length : 0;
      if (length < e.min_length) errors[key] = msg("minLength", { count: e.min_length });
      if (length > e.max_length) errors[key] = msg("maxLength", { count: e.max_length });
      if (e.input_type === "number") {
        const n = typeof value === "string" ? Number(value) : value;
        if (typeof n !== "number" || !Number.isFinite(n)) errors[key] = msg("invalidValue");
        else if (n < e.min) errors[key] = msg("minValue", { value: e.min });
        else if (n > e.max) errors[key] = msg("maxValue", { value: e.max });
      }
      if (e.tag === "checker" && typeof value !== "boolean") errors[key] = msg("invalidValue");
      if (Array.isArray(e.options)) {
        const selected = e.tag === "multi_select_static" ? value : [value];
        if (!Array.isArray(selected) || selected.some(v => !(e.allow_custom && v === CUSTOM_OPTION_VALUE) && !e.options.some((o: any) => o.value === v))) errors[key] = msg("invalidValue");
      }
      if (["date_picker", "picker_time", "picker_datetime"].includes(e.tag)) {
        const [date, time] = e.tag === "picker_time" ? ["", String(value)] : String(value).split(/[T ]/);
        const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;
        const validTime = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time);
        if ((e.tag !== "picker_time" && !validDate) || (e.tag !== "date_picker" && !validTime) || (e.tag === "date_picker" && date !== value)) errors[key] = msg("invalidValue");
      }
    }
  };
  visit(elements);
  return errors;
}

function formatDateValue(value: string, msg: MsgFn): string {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  const lang = globalThis.document?.documentElement.lang || globalThis.navigator?.language || "zh-CN";
  if (lang.toLowerCase().startsWith("zh")) {
    const weekday = new Intl.DateTimeFormat("zh-CN", { weekday: "short" }).format(date);
    return msg("dateMonthDayWeekday", { month: date.getMonth() + 1, day: date.getDate(), weekday });
  }
  return new Intl.DateTimeFormat(lang, { month: "short", day: "numeric", weekday: "short" }).format(date);
}

function isNarrowViewport(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(max-width: 767px)").matches);
}

interface ChoiceOption {
  value: string;
  text: string;
  isCustom?: boolean;
  /** 建记录时分配的动作标识，定格后按它标出选中的那一项（票 425） */
  action_id?: string;
}

/** 统一生成单选/多选/下拉的选项列表（允许「自己写」时追加自定义项）。 */
function buildSelectOptions(element: any, msg: MsgFn): ChoiceOption[] {
  const options: ChoiceOption[] = (element.options ?? []).map((option: any) => ({
    value: String(option.value),
    text: cardText(option.text),
    ...(typeof option.action_id === "string" ? { action_id: option.action_id } : {}),
  }));
  if (element.tag === "select_static" && element.allow_custom) {
    options.push({ value: CUSTOM_OPTION_VALUE, text: msg("customOption"), isCustom: true, ...(typeof element.custom_action_id === "string" ? { action_id: element.custom_action_id } : {}) });
  }
  return options;
}

/** 统一生成「自己写」输入框：快捷单选带行内提交按钮，普通单选（下拉/胶囊/选项行）复用同一个输入框。 */
function CardCustomInput({
  element,
  value,
  disabled,
  quickChoice,
  onChange,
  onSubmit,
}: {
  element: any;
  value: unknown;
  disabled: boolean;
  quickChoice?: boolean;
  onChange?: (value: string) => void;
  onSubmit?: () => void;
}) {
  const part=usePart();
  const { msg } = useCardCtx();
  const placeholder = cardText(element.custom_placeholder) || msg("customPlaceholder");
  const ariaLabel = cardLabel(element) ? `${cardLabel(element)} - ${msg("customOption")}` : placeholder;
  if (disabled) {
    return <div className="hc-input hc-custom-input hc-custom-readonly">{value === undefined || value === "" ? <span className="hc-empty">{msg("empty")}</span> : String(value)}</div>;
  }
  if (quickChoice) {
    return <div className="hc-inline-form hc-custom-input">
      <div className="hc-inline-input">
        <input
          {...part("input","hc-input")}
          type="text"
          aria-label={ariaLabel}
          disabled={disabled}
          autoFocus
          placeholder={placeholder}
          value={value === undefined ? "" : String(value)}
          onChange={(event) => onChange?.(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter" && !event.nativeEvent.isComposing && String(value ?? "").trim()) { event.preventDefault(); onSubmit?.(); } }}
        />
      </div>
      <button type="button" className="hob-btn hob-btn-primary" disabled={!String(value ?? "").trim()} onClick={() => onSubmit?.()}>{msg("submit")}</button>
    </div>;
  }
  return <input
    {...part("input","hc-input hc-custom-input")}
    type="text"
    aria-label={ariaLabel}
    disabled={disabled}
    autoFocus
    placeholder={placeholder}
    value={value === undefined ? "" : String(value)}
    onChange={(event) => onChange?.(event.target.value)}
  />;
}

/** 单选组键盘导航：方向键 / Home / End 在选项之间移动焦点。 */
function onRadioGroupKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
  const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"];
  if (!keys.includes(event.key)) return;
  const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]:not([disabled])')];
  if (!items.length) return;
  const current = items.indexOf(document.activeElement as HTMLElement);
  event.preventDefault();
  let nextIndex = 0;
  if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = items.length - 1;
  else if (event.key === "ArrowDown" || event.key === "ArrowRight") nextIndex = current < 0 ? 0 : (current + 1) % items.length;
  else nextIndex = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
  items[nextIndex]?.focus();
}

function findFormSubmitButton(elements: readonly any[]): any | undefined {
  for (const el of elements) {
    if (!el) continue;
    if (el.tag === "button" && el.form_action_type === "submit") return el;
    const hit = findFormSubmitButton(cardElementChildren(el));
    if (hit) return hit;
  }
  return undefined;
}

function CardMenuField({
  element,
  options: providedOptions,
  value,
  fallbackValue,
  onChange,
  disabled,
  labelId,
}: {
  element: any;
  options?: ChoiceOption[];
  value: unknown;
  fallbackValue?: unknown;
  onChange: (value: unknown) => void;
  disabled: boolean;
  labelId?: string;
}) {
  const part=usePart();
  const { msg } = useCardCtx();
  const menu = useMenu();
  const [sheetOpen, setSheetOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const maskRef=useRef<HTMLDivElement>(null);
  const menuPart=usePortalTheme('menu',menu.box,menu.menu?.anchor,'amenu hc-card-menu');
  const sheetPart=usePortalTheme('sheet',maskRef,triggerRef.current,'hc-sheet-mask');
  const wasOpenRef = useRef(false);
  const restoreFocusRef = useRef(true);
  const valueId = useId();
  const sheetTitleId = useId();
  const multi = element.tag === "multi_select_static";
  const options = providedOptions ?? buildSelectOptions(element, msg);
  const selected: string[] | string = multi ? (Array.isArray(value) ? value.map(String) : []) : String(value ?? "");
  const labels = (Array.isArray(selected) ? selected : [selected]).map((item: string) => options.find((option) => option.value === item)?.text).filter(Boolean) as string[];
  const fallbackText = fallbackValue !== undefined && fallbackValue !== null && fallbackValue !== ""
    ? (Array.isArray(fallbackValue) ? fallbackValue.join("、") : String(fallbackValue))
    : "";
  const displayText = labels.length ? labels.join("、") : fallbackText;
  const label = displayText ? <span id={valueId}>{displayText}</span> : <span id={valueId} className="hc-empty">{cardText(element.placeholder) || msg("choose")}</span>;
  const title = cardLabel(element) || msg("choose");

  const closeSheet = (restoreFocus: boolean) => {
    restoreFocusRef.current = restoreFocus;
    setSheetOpen(false);
  };

  // 另一台设备把卡片提交/锁定时，立刻关掉打开的弹层和菜单
  useEffect(() => {
    if (!disabled) return;
    if (sheetOpen) closeSheet(false);
    if (menu.menu) menu.close();
  }, [disabled, sheetOpen]);

  // 打开手机弹层时聚焦当前选项，限制焦点在弹层内，关掉后还给触发按钮
  useEffect(() => {
    if (sheetOpen) {
      wasOpenRef.current = true;
      const sheet = sheetRef.current;
      if (sheet) {
        const activeOpt = sheet.querySelector<HTMLElement>('.hc-sheet-opt[aria-checked="true"]:not([disabled])');
        const firstOpt = sheet.querySelector<HTMLElement>(".hc-sheet-opt:not([disabled])");
        (activeOpt ?? firstOpt ?? sheet.querySelector<HTMLElement>(".hc-sheet-close"))?.focus();
      }
      const onKey = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closeSheet(true);
          return;
        }
        if (event.key !== "Tab") return;
        const container = sheetRef.current;
        if (!container) return;
        const focusables = [...container.querySelectorAll<HTMLElement>('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')];
        if (!focusables.length) {
          event.preventDefault();
          return;
        }
        const first = focusables[0]!;
        const last = focusables[focusables.length - 1]!;
        const active = document.activeElement as HTMLElement | null;
        if (!active || !container.contains(active)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        } else if (event.shiftKey && active === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && active === last) {
          event.preventDefault();
          first.focus();
        }
      };
      window.addEventListener("keydown", onKey, true);
      return () => window.removeEventListener("keydown", onKey, true);
    }
    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      const shouldRestore = restoreFocusRef.current;
      restoreFocusRef.current = true;
      if (shouldRestore && !disabled) triggerRef.current?.focus();
    }
  }, [sheetOpen, disabled]);

  const toggleOption = (optionValue: string, closeAfter: boolean) => {
    if (Array.isArray(selected)) {
      const active = selected.includes(optionValue);
      onChange(active ? selected.filter((item: string) => item !== optionValue) : [...selected, optionValue]);
    } else {
      onChange(optionValue);
      if (closeAfter) {
        menu.close();
        closeSheet(optionValue !== CUSTOM_OPTION_VALUE);
      }
    }
  };

  return <>
    <button
      ref={triggerRef}
      type="button"
      {...part("input",`hc-select-button${disabled && displayText ? " has-value" : ""}`)}
      disabled={disabled}
      aria-labelledby={labelId ? `${labelId} ${valueId}` : undefined}
      aria-label={labelId ? undefined : title}
      aria-expanded={sheetOpen || menu.menu?.id === element.name}
      onClick={(event) => {
        if (isNarrowViewport()) setSheetOpen(true);
        else menu.toggle(element.name || element.tag, event.currentTarget);
      }}
    >{label}<Icon name="down" size={15} /></button>
    {menu.menu ? createPortal(<div {...menuPart} ref={menu.box} role="menu" aria-label={title}>
      {options.map((option) => {
        const active = Array.isArray(selected) ? selected.includes(option.value) : selected === option.value;
        return <button
          type="button"
          role={multi ? "menuitemcheckbox" : "menuitemradio"}
          aria-checked={active}
          className={active ? "selected" : ""}
          key={option.value}
          onClick={() => toggleOption(option.value, true)}
        >{active ? <Icon name="check" size={14} /> : option.isCustom ? <Icon name="edit" size={13} /> : <span className="hc-menu-empty" />}{option.text}</button>;
      })}
    </div>, document.body) : null}
    {sheetOpen ? createPortal(
      <div ref={maskRef} {...sheetPart} role="dialog" aria-modal="true" aria-labelledby={sheetTitleId} onPointerDown={(event) => { if (event.target === event.currentTarget) closeSheet(true); }}>
        <div className="hc-sheet" ref={sheetRef}>
          <div className="hc-sheet-handle" aria-hidden="true" />
          <div className="hc-sheet-head">
            <div className="hc-sheet-title" id={sheetTitleId}>
              <span>{title}</span>
              {multi && Array.isArray(selected) && selected.length ? <small>{msg("selectedCount", { count: selected.length })}</small> : null}
            </div>
            <button type="button" className="hc-sheet-close" onClick={() => closeSheet(true)}>{multi ? msg("done") : msg("cancel")}</button>
          </div>
          <div
            className="hc-sheet-list"
            role={multi ? "group" : "radiogroup"}
            aria-labelledby={sheetTitleId}
            onKeyDown={multi ? undefined : onRadioGroupKeyDown}
          >
            {options.map((option) => {
              const active = Array.isArray(selected) ? selected.includes(option.value) : selected === option.value;
              return <button
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={active}
                className={`hc-sheet-opt${active ? " active" : ""}`}
                key={option.value}
                onClick={() => toggleOption(option.value, !multi)}
              >
                <span className={multi ? `hc-check-box${active ? " on" : ""}` : `hc-radio-dot${active ? " on" : ""}`} aria-hidden="true">
                  {multi && active ? <Icon name="check" size={12} w={2.4} /> : null}
                </span>
                <span className="hc-sheet-opt-text">{option.isCustom ? <span className="hc-option-custom-label"><Icon name="edit" size={13} />{option.text}</span> : option.text}</span>
              </button>;
            })}
          </div>
        </div>
      </div>,
      document.body,
    ) : null}
  </>;
}

function CardDateControl({ element, value, onChange, disabled }: { element: any; value: unknown; onChange: (value: unknown) => void; disabled: boolean }) {
  const part=usePart();
  const { msg } = useCardCtx();
  const text = value === undefined ? "" : String(value);
  const formatted = formatDateValue(text, msg);
  // 透明的原生日期框盖住整格：电脑上点文字区只会聚焦，要点它看不见的日历小图标才弹出，所以点哪里都直接打开选择器
  return <span className="hc-date">{formatted ? <span>{formatted}</span> : <span className="hc-empty">{cardText(element.placeholder) || msg("selectDate")}</span>}<Icon name="cal" size={15} /><input aria-label={cardLabel(element)} {...part("input","hc-date-native")} type="date" disabled={disabled} value={text} onClick={(event) => { if (disabled) return; try { event.currentTarget.showPicker(); } catch { /* 不支持或不在用户操作里：退回浏览器默认 */ } }} onChange={(event) => onChange(event.target.value)} /></span>;
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to legacy textarea copy
  }
  try {
    if (typeof document === "undefined" || !document.body) return false;
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = typeof document.execCommand === "function" ? document.execCommand("copy") : false;
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

function CardKvItem({ element, streaming }: { element: any; streaming?: boolean }) {
  const part = usePart();
  const { msg } = useCardCtx();
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<number | undefined>(undefined);
  useEffect(() => () => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
  }, []);

  const title = cardText(element.title);
  const desc = element.description ? cardText(element.description) : "";
  const iconName = typeof element.icon === "string" && element.icon.trim() ? element.icon.trim() : undefined;
  const hasValue = element.value !== undefined;
  const valueText = hasValue ? cardText(element.value) : "";
  const isSecret = Boolean(element.secret);
  const canCopy = element.copy === true || (typeof element.copy === "string" && element.copy.length > 0);
  const copyPayload = typeof element.copy === "string" ? element.copy : (hasValue ? valueText : title);
  const displayValue = hasValue ? (isSecret && !revealed ? "••••••••" : valueText) : "";
  const disabled = Boolean(streaming);

  const handleCopy = async () => {
    if (disabled || !canCopy) return;
    const ok = await copyTextToClipboard(copyPayload);
    if (!ok) return;
    setCopied(true);
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopied(false), 1600);
  };

  const single = !title;
  return (
    <div {...part("item", `hc-item hc-kv${single ? " hc-kv-single" : ""}${isSecret ? " hc-kv-secret" : ""}`)}>
      {iconName ? <span className="hc-item-ic"><Icon name={iconName} size={16} /></span> : null}
      {!single ? (
        <div className="hc-kv-key">
          <div className="hc-item-title">{title}</div>
          {desc ? <div className="hc-item-desc">{element[richText] ? <CardMd inline text={desc} parts={element[richText]} /> : desc}</div> : null}
        </div>
      ) : null}
      {hasValue ? (
        <span
          className={`hc-kv-val${isSecret && !revealed ? " is-masked" : ""}`}
          title={!isSecret || revealed ? valueText : undefined}
        >
          {displayValue}
        </span>
      ) : null}
      <div className="hc-kv-actions">
        {isSecret && hasValue ? (
          <button
            type="button"
            className="hc-kv-btn"
            aria-label={revealed ? msg("hideValue") : msg("showValue")}
            aria-pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed((prev) => !prev)}
          >
            <Icon name={revealed ? "eyeOff" : "eye"} size={15} />
          </button>
        ) : null}
        {canCopy ? (
          <button
            type="button"
            className={`hc-kv-btn${copied ? " is-copied" : ""}`}
            aria-label={copied ? msg("copied") : msg("copy")}
            disabled={disabled}
            onClick={() => { void handleCopy(); }}
          >
            <Icon name={copied ? "check" : "copy"} size={15} />
          </button>
        ) : null}
      </div>
      <span className="sr-only" aria-live="polite">{copied ? msg("copied") : ""}</span>
    </div>
  );
}

function CardBadgeView({ badge }: { badge: { text: unknown; tone?: string } }) {
  const part=usePart();
  const tone = badge.tone === "success" || badge.tone === "active" || badge.tone === "warning" || badge.tone === "danger" || badge.tone === "neutral"
    ? badge.tone
    : "neutral";
  return <span {...part("badge",`hc-badge hc-badge-${tone}`)}>{cardText(badge.text)}</span>;
}

/** Chart width before anything can be measured; static rendering sets it. */
export const LayoutWidth = createContext(0);

function useElementWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(useContext(LayoutWidth));
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => setWidth(el.clientWidth);
    apply();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, width] as const;
}

/** 关键数字下面的小走势线：只有点数够（≥ 3）时才画。 */
function Sparkline({ values, tone }: { values: number[]; tone: string }) {
  if (values.length < 3 || values.some((value) => !Number.isFinite(value))) return null;
  const width = 76;
  const height = 22;
  const pad = 2;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const coords = values.map((value, index) => {
    const x = pad + (index / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - ((value - min) / span) * (height - pad * 2);
    return [x, y] as const;
  });
  const last = coords[coords.length - 1]!;
  // SVG colors are also written as attributes: image renderers do not apply stylesheets inside an SVG.
  const color = tone === "good" ? "var(--_siu-ok)" : tone === "bad" ? "var(--_siu-danger)" : "var(--_siu-text3)";
  return <svg className={`hc-spark hc-spark-${tone}`} viewBox={`0 0 ${width} ${height}`} width={width} height={height} aria-hidden="true">
    <path d={coords.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ")} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx={last[0].toFixed(1)} cy={last[1].toFixed(1)} r="2" fill={color} />
  </svg>;
}

function CardStatView({ element }: { element: any }) {
  const part=usePart();
  const tone = element.tone === "good" || element.tone === "bad" ? element.tone : "neutral";
  const unit = element.unit ? cardText(element.unit) : "";
  const note = element.note ? cardText(element.note) : "";
  const trend = Array.isArray(element.trend) ? element.trend.filter((value: unknown) => typeof value === "number") as number[] : [];
  const iconName = typeof element.icon === "string" && element.icon.trim() ? element.icon.trim() : undefined;
  return <div {...part("stat","hc-stat")}>
    <div className="hc-stat-label">{iconName && <Icon name={iconName} size={16} />}<span>{cardText(element.label)}</span>{element.badge && <CardBadgeView badge={element.badge} />}</div>
    <div className="hc-stat-main">
      <span className={`hc-stat-value hc-stat-${tone}`}>{cardText(element.value)}</span>
      {unit ? <span className="hc-stat-unit">{unit}</span> : null}
    </div>
    {trend.length >= 3 ? <div className="hc-stat-spark"><Sparkline values={trend} tone={tone} /></div> : null}
    {note ? <div className="hc-stat-note">{note}</div> : null}
  </div>;
}

function CardProgressView({ element }: { element: any }) {
  const label = element.label ? cardText(element.label) : "";
  if (Array.isArray(element.steps) && element.steps.length) {
    const steps: { label: unknown; status: string }[] = element.steps;
    const doneCount = steps.filter((step) => step.status === "done").length;
    const vertical = steps.length > 4;
    return <div className={`hc-progress hc-progress-steps${vertical ? " vertical" : ""}`}>
      {label ? <div className="hc-progress-head"><span className="hc-progress-label">{label}</span><span className="hc-progress-count"><b>{doneCount}</b> / {steps.length}</span></div> : null}
      <div className="hc-steps" role="list">
        {steps.map((step, index) => {
          const status = step.status === "done" || step.status === "current" ? step.status : "todo";
          return <div className={`hc-step hc-step-${status}`} role="listitem" key={index}>
            <span className="hc-step-dot" aria-hidden="true">{status === "done" ? <Icon name="check" size={11} w={2.4} /> : null}</span>
            <span className="hc-step-label">{cardText(step.label)}</span>
          </div>;
        })}
      </div>
    </div>;
  }
  const current = typeof element.current === "number" ? element.current : 0;
  const total = typeof element.total === "number" && element.total > 0 ? element.total : 1;
  const clamped = Math.max(0, Math.min(current, total));
  const unit = element.unit ? cardText(element.unit) : "";
  const segmented = total <= 12;
  return <div className="hc-progress hc-progress-count-mode">
    <div className="hc-progress-head">
      {label ? <span className="hc-progress-label">{label}</span> : <span />}
      <span className="hc-progress-count"><b>{clamped}</b> / {total}{unit ? <span className="hc-progress-unit">{unit}</span> : null}</span>
    </div>
    {segmented ? (
      <div className="hc-progress-segs" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => <span key={index} className={index < clamped ? "on" : ""} />)}
      </div>
    ) : (
      <div className="hc-progress-track" aria-hidden="true">
        <span style={{ width: `${(clamped / total) * 100}%` }} />
      </div>
    )}
  </div>;
}

const faint = (percent: number) => `color-mix(in srgb, var(--_siu-text) ${percent}%, transparent)`;

export const SHARE_COLORS = [
  "var(--share-c0)",
  "var(--share-c1)",
  "var(--share-c2)",
  "var(--share-c3)",
  "var(--share-c4)",
  "var(--share-c5)",
  "var(--share-c6)",
  "var(--share-c7)",
] as const;

function CardShareView({ element }: { element: any }) {
  const part=usePart();
  const { msg } = useCardCtx();
  const rawItems = Array.isArray(element.items) ? element.items : [];

  const title = element.title ? cardText(element.title) : "";
  const unit = element.unit ? cardText(element.unit) : undefined;
  const totalLabel = element.total_label ? cardText(element.total_label) : msg("total");
  const style: "ring" | "bar" = element.style === "bar" ? "bar" : "ring";
  const { display, total, totalText } = prepareShareItems(rawItems, unit, msg("other"));
  const probe = useChartTooltip(display.length, i => {
    const row = display[i];
    return <><TipDot index={i} />{row.label} · {row.valueText}{row.valueText !== row.pctText && ` (${row.pctText})`}
      {row.mergedCount && <div>{msg("otherItems", { count: row.mergedCount })}</div>}</>;
  });
  if (total <= 0) return null;

  if (style === "bar") {
    return <div {...part("chart","hc-share hc-share-bar")}>{probe.tip}
      {title ? <div className="hc-share-title">{title}</div> : null}
      <div className="hc-share-bar-track" role="img" aria-label={title || msg("total")}>
        {display.map((item, idx) => item.value > 0 ? (
          <span
            key={idx}
            className="hc-share-bar-seg"
            style={{ "--_siu-flex": `${item.value} 1 0%`, "--_siu-color": SHARE_COLORS[idx % SHARE_COLORS.length] } as React.CSSProperties}
            {...probe.mark(idx)}
          />
        ) : null)}
      </div>
      <div className="hc-share-legend">
        {display.map((item, idx) => {
          const note = item.merged && item.mergedCount ? msg("otherItems", { count: item.mergedCount }) : item.note;
          return <div className="hc-share-row" key={idx} {...probe.control(idx)}>
            <span className="hc-share-dot" style={{ "--_siu-color": SHARE_COLORS[idx % SHARE_COLORS.length] } as React.CSSProperties} aria-hidden="true" />
            <div className="hc-share-info">
              <div className="hc-share-name">{item.label}</div>
              {note ? <div className="hc-share-sub">{note}</div> : null}
            </div>
            <div className="hc-share-nums hc-share-nums-stack">
              <span className="hc-share-pct-main">{item.pctText}</span>
              {item.valueText !== item.pctText ? <span className="hc-share-val-sub">{item.valueText}</span> : null}
            </div>
          </div>;
        })}
      </div>
    </div>;
  }

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const positiveCount = display.filter((item) => item.value > 0).length;
  let offset = 0;

  return <div {...part("chart","hc-share hc-share-ring")}>{probe.tip}
    {title ? <div className="hc-share-title">{title}</div> : null}
    <div className="hc-share-ring-body">
      <div className="hc-share-donut" role="img" aria-label={`${totalLabel} ${totalText}`}>
        <svg viewBox="0 0 132 132" aria-hidden="true">
          <circle className="hc-share-donut-bg" cx="66" cy="66" r={radius} fill="none" stroke={faint(7)} strokeWidth="18" />
          {display.map((item, idx) => {
            if (item.value <= 0) return null;
            const segLen = (item.value / total) * circumference;
            const gap = positiveCount > 1 ? Math.min(2, segLen * 0.25) : 0;
            const dash = Math.max(1.5, segLen - gap);
            const currentOffset = offset;
            offset += segLen;
            return <circle
              key={idx}
              {...probe.mark(idx)}
              cx="66"
              cy="66"
              r={radius}
              fill="none"
              stroke={SHARE_COLORS[idx % SHARE_COLORS.length]}
              strokeWidth="18"
              strokeDasharray={`${dash} ${circumference}`}
              strokeDashoffset={-currentOffset}
              transform="rotate(-90 66 66)"
            />;
          })}
        </svg>
        <div className="hc-share-center">
          <span className={`hc-share-total${totalText.length >= 6 ? " hc-share-total-sm" : ""}`}>{totalText}</span>
          <span className="hc-share-total-label">{totalLabel}</span>
        </div>
      </div>
      <div className="hc-share-legend">
        {display.map((item, idx) => {
          const note = item.merged && item.mergedCount ? msg("otherItems", { count: item.mergedCount }) : item.note;
          return <div className="hc-share-row" key={idx} {...probe.control(idx)}>
            <span className="hc-share-dot" style={{ "--_siu-color": SHARE_COLORS[idx % SHARE_COLORS.length] } as React.CSSProperties} aria-hidden="true" />
            <div className="hc-share-info">
              <div className="hc-share-name">{item.label}</div>
              {note ? <div className="hc-share-sub">{note}</div> : null}
            </div>
            <div className="hc-share-nums">
              <span className="hc-share-val">{item.valueText}</span>
              {item.valueText !== item.pctText ? <span className="hc-share-pct">{item.pctText}</span> : null}
            </div>
          </div>;
        })}
      </div>
    </div>
  </div>;
}

function CardBarsView({ element }: { element: any }) {
  const part=usePart();
  const { msg } = useCardCtx();
  const items = Array.isArray(element.items) ? element.items : [];
  const title = element.title ? cardText(element.title) : "";
  const unit = element.unit ? cardText(element.unit) : undefined;
  const sort = element.sort === "asc" || element.sort === "desc" ? element.sort : undefined;
  const { display, span, zeroAt } = prepareBarItems(items, unit, sort);
  const probe = useChartTooltip(display.length, i => <><TipDot index={display[i].value < 0 ? 4 : 0} />{display[i].label} · {display[i].valueText}</>);
  if (span <= 0) return null;
  const hasNegative = display.some((item) => item.value < 0);
  return <div {...part("chart","hc-bars")} role="group" aria-label={title ? (unit ? `${title} (${unit})` : title) : (unit ? `${msg("barChart")} (${unit})` : msg("barChart"))}>
    {probe.tip}{title ? <div className="hc-bars-title">{title}</div> : null}
    <div className="hc-bars-list" role="list">
      {display.map((item, index) => <div className="hc-bars-row" role="listitem" key={index} {...probe.control(index)}>
        <div className="hc-bars-head">
          <span className="hc-bars-name">{item.label}</span>
          <span className="hc-bars-value">{item.valueText}</span>
        </div>
        {item.note ? <div className="hc-bars-note">{item.note}</div> : null}
        <div className="hc-bars-track" aria-hidden="true">
          {hasNegative && zeroAt > 0 && zeroAt < 1 ? <span className="hc-bars-zero" style={{ left: `${zeroAt * 100}%` }} /> : null}
          <span
            className={`hc-bars-fill${item.value < 0 ? " neg" : ""}`}
            style={{ left: `${item.start * 100}%`, width: `${Math.max(item.ratio * 100, item.value === 0 ? 0 : 0.8)}%` }}
          />
        </div>
      </div>)}
    </div>
  </div>;
}

function CardTimelineView({ element }: { element: any }) {
  const events = Array.isArray(element.events) ? element.events : [];
  if (!events.length) return null;
  const title = element.title ? cardText(element.title) : "";
  return <div className="hc-timeline">
    {title ? <div className="hc-timeline-title">{title}</div> : null}
    <div className="hc-timeline-list" role="list">
      {events.map((event: any, index: number) => {
        const tone = ["success", "active", "warning", "danger"].includes(event.tone) ? event.tone : "neutral";
        return <div className={`hc-tl-event hc-tl-${tone}`} role="listitem" key={index}>
          <div className="hc-tl-time">{cardText(event.time)}</div>
          <div className="hc-tl-rail" aria-hidden="true"><span className="hc-tl-dot" /></div>
          <div className="hc-tl-body">
            <div className="hc-tl-title">{cardText(event.title)}</div>
            {event.note ? <div className="hc-tl-note">{cardText(event.note)}</div> : null}
          </div>
        </div>;
      })}
    </div>
  </div>;
}

function CardTrendView({ element }: { element: any }) {
  const { msg } = useCardCtx();
  const rawSeries: any[] = Array.isArray(element.series) ? element.series : [];
  const series = rawSeries.filter((item) => Array.isArray(item?.points) && item.points.length);
  if (!series.length || !series.some(s=>s.points.some((p:any)=>p.value!==null))) return <div className="hc-empty">—</div>;
  return <TrendPlot element={element} series={series} />;
}
function TrendPlot({element,series}:{element:any;series:any[]}) {
  const part=usePart();
  const {msg}=useCardCtx();
  const samples:Sample[]|undefined=element[rows]??element.samples;
  const current=samples?.findIndex(r=>r.current)??-1;
  const title = element.title ? cardText(element.title) : "";
  const unit = element.unit ? cardText(element.unit) : undefined;
  const style = element.style === "bar" ? "bar" : "line";
  const prepared = prepareTrendSeries(series, unit);
  const domain = tidyTrendDomain(trendDomain(prepared, style));
  if(!Number.isFinite(domain.min) || !Number.isFinite(domain.max) || !Number.isFinite(domain.max-domain.min)) {
    domain.min=-Number.MAX_VALUE/2;domain.max=Number.MAX_VALUE/2;
  }
  const span = domain.max - domain.min || 1;
  const maxPoints = Math.max(...prepared.map((item) => item.points.length));
  const allZero = prepared.every((item) => item.points.every((point) => point.value === null || point.value === 0));
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const chartWidth = width || 340;
  const narrow = chartWidth < 420;
  const ticks = samples?niceTrendTicks(domain.max,domain.min,5):[domain.max, (domain.max + domain.min) / 2, domain.min];
  const tickTexts = ticks.map((tick, index) => `${formatShareNumber(tick)}${index === 0 && unit ? ` ${unit}` : ""}`);
  // 纵轴标签靠左边留白放：先量出最长那一格（带单位的那格）有多宽，再定留白，手机上不会顶到卡片边框
  const probeRef = useRef<HTMLSpanElement | null>(null);
  const widestTick = tickTexts.reduce((longest, text) => (text.length > longest.length ? text : longest), "");
  const [labelWidth, setLabelWidth] = useState(0);
  useEffect(() => {
    const el = probeRef.current;
    if (el) setLabelWidth(el.clientWidth);
  }, [widestTick, chartWidth]);
  const gutter = Math.min(76, Math.max(narrow ? 40 : Math.min(58, Math.max(44, Math.round(chartWidth * 0.14))), labelWidth ? labelWidth + 12 : 0));
  const rightPad = 4;
  const plotWidth = Math.max(40, chartWidth - gutter - rightPad);
  const height = 168;
  const padTop = samples ? 26 : 12;
  const padBottom = 10;
  const plotHeight = height - padTop - padBottom;
  const xAt = (index:number)=>gutter+xPositions[index];
  const yAt = (value: number) => padTop + (1 - (Math.max(domain.min,Math.min(domain.max,value)) - domain.min) / span) * plotHeight;
  const zeroY = domain.min < 0 && domain.max > 0 ? yAt(0) : undefined;
  const labelIdx = new Set(trendLabelIndices(maxPoints, narrow ? 4 : 6));
  const xLabels = prepared.reduce((longest, item) => (item.points.length > longest.points.length ? item : longest), prepared[0]!).points;
  const xPositions = samples && style==='line'?samples.map(r=>(r.x-samples[0].x)/(samples.at(-1)!.x-samples[0].x)*plotWidth):trendXPositions(maxPoints, plotWidth, style);
  const [measure,setMeasure]=useState<number[]>([]);
  useEffect(()=>{
    const root=ref.current;
    if(!samples || !root)return;
    const measureLabels=()=>{
      const canvas=document.createElement('canvas').getContext('2d');
      if(!canvas)return;
      const label=root.querySelector('.hc-trend-xlabel');
      canvas.font=getComputedStyle(label??root).font;
      setMeasure(samples.map(r=>canvas.measureText(r.label).width+2));
    };
    measureLabels();document.fonts?.addEventListener('loadingdone',measureLabels);
    return ()=>document.fonts?.removeEventListener('loadingdone',measureLabels);
  },[samples,chartWidth]);
  const compact=!!samples && ((measure[0]??0)+(measure.at(-1)??0)+8>plotWidth);
  const xText=(i:number)=>compact && samples?samples[i].x.toLocaleString('en-US',{notation:'compact',maximumSignificantDigits:3}):xLabels[i].label;
  if(samples){
    const candidates=[0,maxPoints-1,...labelIdx];labelIdx.clear();
    const intervals:number[][]=[];
    for(const i of candidates){
      const w=compact?xText(i).length*8:measure[i]??samples[i].label.length*7;
      const x=xPositions[i]-(i===0?0:i===maxPoints-1?w:w/2);
      if(intervals.every(([a,b])=>a>=x+w+8||x>=b+8)){labelIdx.add(i);intervals.push([x,x+w])}
    }
  }
  const zeroPct = ((0 - domain.min) / span) * 100;
  const showDots = maxPoints <= 12;
  const probe = useChartTooltip(maxPoints, i => <><strong>{xLabels[i].label}</strong>{prepared.map((s, k) => <div key={k}><TipDot index={k} />{s.label} {s.points[i]?.valueText ?? "—"}</div>)}</>);
  const nearest = (x: number) => xPositions.reduce((best, pos, i) => Math.abs(pos + gutter - x) < Math.abs(xPositions[best] + gutter - x) ? i : best, 0);

  const plot = style === "bar" ? <div className="hc-trend-cols" data-hovering={probe.active >= 0 ? "true" : undefined} aria-hidden="true" style={{ left: gutter, width: plotWidth, top: padTop, height: plotHeight }}>
    <div className="hc-trend-bar-grid">
      {ticks.map((tick, index) => <span key={index} className="hc-trend-bar-gridline" style={{ top: `${yAt(tick) - padTop}px` }} />)}
    </div>
    {(domain.min < 0 && domain.max >= 0) || allZero ? <span className="hc-trend-bar-zero" style={{ bottom: `${zeroPct}%` }} /> : null}
    {Array.from({ length: maxPoints }, (_, index) => <div className={`hc-trend-col-slot${probe.active === index ? " is-active" : ""}`} data-active={probe.active === index ? "true" : undefined} key={index}>
      <div className={`hc-trend-col-group${prepared.length === 1 ? " single" : ""}`}>
        {prepared.map((item, seriesIndex) => {
          const point = item.points[index];
          if (!point || point.value === null) return <span className="hc-trend-col-track" key={seriesIndex} />;
          const ratio = Math.abs(point.value) / span;
          const rawPct = point.value === 0 ? 0 : Math.max(ratio * 100, 1);
          const barPct = point.value >= 0 ? Math.min(rawPct, 100 - zeroPct) : Math.min(rawPct, zeroPct);
          const bottom = point.value >= 0 ? zeroPct : zeroPct - barPct;
          return <span className="hc-trend-col-track" key={seriesIndex}>
            <span
              className={`hc-trend-col${point.value < 0 ? " neg" : ""}`}
              style={{
                bottom: `${bottom}%`,
                height: `${barPct}%`,
                "--_siu-color": SHARE_COLORS[seriesIndex % SHARE_COLORS.length],
                "--_siu-bar-delay": `${Math.min(index * 28, 220)}ms`,
              } as React.CSSProperties}
            />
          </span>;
        })}
      </div>
    </div>)}
  </div> : <svg className="hc-trend-svg" width={chartWidth} height={height} viewBox={`0 0 ${chartWidth} ${height}`} aria-hidden="true">
    {ticks.map((tick, index) => <line key={index} className="hc-trend-gridline" stroke={faint(13)} strokeDasharray="3 4" x1={gutter} x2={gutter + plotWidth} y1={yAt(tick)} y2={yAt(tick)} />)}
    {zeroY !== undefined ? <line className="hc-trend-zeroline" stroke={faint(7)} strokeDasharray="3 3" x1={gutter} x2={gutter + plotWidth} y1={zeroY} y2={zeroY} /> : null}
    <g className="hc-trend-data">
      {samples && current>=0 && <line className="hc-trend-current-line" stroke={faint(40)} strokeDasharray="4 3" x1={xAt(current)} x2={xAt(current)} y1={padTop} y2={height-padBottom}/>}
      {prepared.map((item, seriesIndex) => {
        const color = prepared.length === 1 ? SHARE_COLORS[0] : SHARE_COLORS[seriesIndex % SHARE_COLORS.length];
        const runs: Array<Array<{ index: number; value: number }>> = [];
        let current: Array<{ index: number; value: number }> = [];
        item.points.forEach((point, index) => {
          if (point.value === null) {
            if (current.length) runs.push(current);
            current = [];
          } else {
            current.push({ index, value: point.value });
          }
        });
        if (current.length) runs.push(current);
        return <g key={seriesIndex}>
          {runs.map((run, runIndex) => run.length > 1 ? <path
            key={runIndex}
            d={run.map((pt, idx) => `${idx ? "L" : "M"}${xAt(pt.index).toFixed(1)} ${yAt(pt.value).toFixed(1)}`).join(" ")}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          /> : null)}
          {runs.flatMap((run) => (showDots || run.length === 1) ? run.map((pt) => (
            <circle key={pt.index} cx={xAt(pt.index).toFixed(1)} cy={yAt(pt.value).toFixed(1)} r="2.6" fill={color} />
          )) : [])}
        </g>;
      })}
      {samples && current>=0 && samples[current].values.map((y,i)=>y===null?null:<circle className="hc-trend-current-dot" stroke="var(--_siu-card)" strokeWidth="2" key={i} cx={xAt(current)} cy={yAt(y)} r="4" fill={SHARE_COLORS[i]} />)}
    </g>
  </svg>;

  const trendLabel = title ? (unit ? `${title} (${unit})` : title) : (unit ? `${msg("trendChart")} (${unit})` : msg("trendChart"));
  return <div {...part("chart",`hc-trend hc-trend-${style}`)} data-computed={samples ? "true" : undefined} ref={ref} role="group" aria-label={trendLabel}>
    {title ? <div className="hc-trend-title">{title}</div> : null}
    {probe.tip}
    <div className="hc-trend-body" role="group" aria-label={trendLabel} {...probe.control(0, nearest)} style={{ "--_siu-height": `${height}px` } as React.CSSProperties}>
      {samples && current>=0 && style==='bar' && <span className="hc-bar-current" style={{left:xAt(current)}}/>}
      {samples && current>=0 && <span className="hc-trend-current-label" style={{left:`clamp(36px, ${xAt(current)}px, 100% - 36px)`}}>{samples[current].label}</span>}
      {style === "line" && probe.active >= 0 && probe.active!==current && <span className="hc-probe-line" style={{ left: gutter + xPositions[probe.active] }} />}
      {plot}
      <div className="hc-trend-yaxis" style={{ width: gutter }}>
        <span ref={probeRef} className="hc-trend-probe" style={{ top: 0 }}>{widestTick}</span>
        {ticks.map((tick, index) => <span key={index} className={index === 1 ? "mid" : undefined} style={{ top: `${yAt(tick)}px` }}>{tickTexts[index]}</span>)}
      </div>
    </div>
    <div className="hc-trend-xaxis" aria-hidden="true" style={{ marginLeft: gutter }}>
      {xLabels.map((point, index) => labelIdx.has(index) ? <span
        key={index}
        className={`hc-trend-xlabel${style === "line" && index === 0 ? " first" : style === "line" && index === xLabels.length - 1 ? " last" : ""}`}
        style={{ left: `${xPositions[index] ?? 0}px` }}
      >{xText(index)}</span> : null)}
    </div>
    {prepared.length > 1 ? <div className="hc-trend-legend" aria-hidden="true">
      {prepared.map((item, index) => <span className="hc-trend-legend-item" key={index}>
        <span className="hc-share-dot" style={{ "--_siu-color": SHARE_COLORS[index % SHARE_COLORS.length] } as React.CSSProperties} aria-hidden="true" />
        <span>{item.label ?? `${index + 1}`}</span>
      </span>)}
    </div> : null}
    <div className="sr-only">{prepared.length === 1 ? <ul>
      {prepared[0]!.points.map((point, index) => <li key={index}>{point.label}：{point.valueText}</li>)}
    </ul> : <table>
      <caption>{trendLabel}</caption>
      <thead>
        <tr>
          <th scope="col" />
          {prepared.map((item, idx) => <th scope="col" key={idx}>{item.label ?? `${idx + 1}`}</th>)}
        </tr>
      </thead>
      <tbody>
        {xLabels.map((point, rowIdx) => <tr key={rowIdx}>
          <th scope="row">{point.label}</th>
          {prepared.map((item, sIdx) => <td key={sIdx}>{item.points[rowIdx]?.valueText ?? "—"}</td>)}
        </tr>)}
      </tbody>
    </table>}</div>
  </div>;
}

function CardCalloutView({ element, children }: { element: any; children?: ReactNode }) {
  const part=usePart();
  const tone = ["success", "warning", "danger"].includes(element.tone) ? element.tone : "info";
  const icon: CardIconName = tone === "info" ? "info" : tone === "success" ? "check" : "alert";
  const title = element.title ? cardText(element.title) : "";
  const content = cardText(element.content);
  const body = <CardMd parts={element[richText]} className="hc-callout-text" text={content} inline={!content.includes("\n")} />;
  const badge = element.badge && <CardBadgeView badge={element.badge} />;
  return <div {...part("callout",`hc-callout hc-callout-${tone}`)}>
    <span className="hc-callout-ic"><Icon name={icon} size={16} /></span>
    <div className="hc-callout-body">
      {title ? <>
        <div className="hc-callout-line"><div className="hc-callout-title">{title}</div>{badge}</div>
        {content && body}
      </> : <div className="hc-callout-line">{body}{badge}</div>}
      {children}
    </div>
  </div>;
}

/** 格子里的文字：<br> 是换行，行内的加粗、代码、链接照样画出来。 */
function CardCellText({ text }: { text: string }) {
  const source = text.replace(/[ \t]*<br\s*\/?>[ \t]*/gi, "\n");
  return /[\n`*[]/.test(source) ? <CardMd inline text={source} parts={fragments(source)} /> : <>{source}</>;
}

function CardTableValue({ value, disabled }: { value: unknown; disabled?: boolean }) {
  const [checked, setChecked] = useState(typeof value === "boolean" ? value : false);
  if (typeof value === "boolean") return <button type="button" className={`hc-table-switch${checked ? " on" : ""}`} role="switch" aria-checked={checked} disabled={disabled} onClick={() => setChecked((current) => !current)}><span /></button>;
  if (isBadgeValue(value)) return <CardBadgeView badge={value} />;
  // 文字和徽标混写：文字照旧，徽标画成胶囊，和前面的字同一行
  if (isTextWithBadges(value)) return <>{value.parts.map((part, index) => <Fragment key={index}>{index ? " " : null}{typeof part === "string" ? <CardCellText text={part} /> : <CardBadgeView badge={part} />}</Fragment>)}</>;
  if (value === undefined || value === null || value === "") return <span className="hc-empty">—</span>;
  return <span><CardCellText text={String(value)} /></span>;
}

/** 表格：宽了就在框里左右滑，右边还有内容时压一层渐隐，看得出可以往右滑。 */
function CardTableView({ columns, rows, disabled }: { columns: any[]; rows: any[]; disabled?: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = () => setEdges({ left: el.scrollLeft > 1, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 1 });
    apply();
    el.addEventListener("scroll", apply, { passive: true });
    if (typeof ResizeObserver === "undefined") return () => el.removeEventListener("scroll", apply);
    const observer = new ResizeObserver(apply);
    observer.observe(el);
    return () => { el.removeEventListener("scroll", apply); observer.disconnect(); };
  }, []);
  const numericCols = new Set(columns.filter((column) => columnIsNumeric(rows, column.name)).map((column) => column.name));
  return <div className={`hc-table-shell${edges.left ? " more-left" : ""}${edges.right ? " more-right" : ""}`}>
    <div className={`hc-table-wrap${columns.length >= 4 ? " hc-table-sticky" : ""}`} ref={ref}>
      <table className="hc-table">
        <thead><tr>{columns.map((column: any) => <th key={column.name} className={numericCols.has(column.name) ? "num" : undefined}>{cardText(column.display_name)}</th>)}</tr></thead>
        <tbody>{rows.map((row: any, index: number) => <tr key={index}>{columns.map((column: any) => <td key={column.name} className={numericCols.has(column.name) ? "num" : undefined}><CardTableValue value={row[column.name]} disabled={disabled} /></td>)}</tr>)}</tbody>
      </table>
    </div>
  </div>;
}

function generatedPassword(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*";
  const bytes = new Uint8Array(20);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("");
}

function CardInputControl({
  element,
  value,
  unmatchedValue,
  onChange,
  disabled,
  isDone,
  quickChoice = false,
  chosenActionId,
  onCommit,
  customValue,
  onCustomChange,
  onCustomSubmit,
  labelId,
  inputId,
}: {
  element: any;
  value: unknown;
  unmatchedValue?: unknown;
  onChange: (value: unknown) => void;
  disabled: boolean;
  isDone: boolean;
  quickChoice?: boolean;
  chosenActionId?: string;
  onCommit?: () => void;
  customValue?: unknown;
  onCustomChange?: (value: string) => void;
  onCustomSubmit?: () => void;
  labelId?: string;
  inputId?: string;
}) {
  const part=usePart();
  const { msg } = useCardCtx();
  const [show, setShow] = useState(false);
  const text = value === undefined ? "" : String(value);
  const fallbackDisplay = unmatchedValue !== undefined && unmatchedValue !== null && unmatchedValue !== ""
    ? <div className="hc-result hc-fallback-answer"><Icon name="check" size={14} /><span>{Array.isArray(unmatchedValue) ? unmatchedValue.join("、") : String(unmatchedValue)}</span></div>
    : null;
  if (element.tag === "checker") {
    const rowText = cardText(element.text) || cardText(element.label) || element.name || "";
    if (unmatchedValue !== undefined && unmatchedValue !== null && unmatchedValue !== "") {
      return <div className="hc-checker"><span>{rowText}</span><span className="hc-empty">{String(unmatchedValue)}</span></div>;
    }
    return <label className="hc-checker"><span>{rowText}{element.hint && <small className="hc-hint">{cardText(element.hint)}</small>}</span><input type="checkbox" checked={Boolean(isDone ? value : (value ?? element.checked))} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /></label>;
  }
  if (element.tag === "select_static") {
    const presetOptions = element.options ?? [];
    const choiceOptions = buildSelectOptions(element, msg);
    const selected = String(value ?? "");
    const allowCustom = Boolean(element.allow_custom);
    const customSelected = allowCustom && selected === CUSTOM_OPTION_VALUE;
    const customNode = customSelected ? <CardCustomInput
      element={element}
      value={customValue}
      disabled={disabled}
      quickChoice={quickChoice}
      onChange={onCustomChange}
      onSubmit={onCustomSubmit}
    /> : null;
    const groupAria = labelId ? { "aria-labelledby": labelId } : { "aria-label": cardLabel(element) || msg("choose") };
    if (quickChoice) {
      const totalChars = choiceOptions.reduce((sum, option) => sum + option.text.length, 0);
      const hasLong = choiceOptions.some((option) => option.text.length > 10);
      const stack = choiceOptions.length > 4 || hasLong || totalChars > 26;
      return <>
        <div className={`hc-quick-choices${stack ? " stack" : ""}`} role="radiogroup" {...groupAria} onKeyDown={onRadioGroupKeyDown}>
          {choiceOptions.map((option) => {
            const active = selected === option.value;
            const chosen = isDone && (chosenActionId ? option.action_id === chosenActionId : active);
            return <button
              type="button"
              {...part("button",`hob-btn${chosen ? " hc-btn-chosen" : ""}`,element.type==="primary_filled")}
              role="radio"
              aria-checked={active}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              key={option.action_id ?? option.value}
            >{option.isCustom && !chosen ? <Icon name="edit" size={13} /> : null}{option.text}</button>;
          })}
        </div>
        {customNode}
        {fallbackDisplay}
      </>;
    }
    if (element.display === "dropdown" || (element.display !== "chips" && presetOptions.length > 5)) {
      return <>
        <CardMenuField
          element={element}
          options={choiceOptions}
          value={value}
          fallbackValue={unmatchedValue}
          onChange={onChange}
          disabled={disabled}
          labelId={labelId}
        />
        {customNode}
        {fallbackDisplay}
      </>;
    }
    const short = element.display === "chips" || presetOptions.every((option: any) => cardText(option.text).length <= 8);
    if (short) {
      return <>
        <div className="hc-options" role="radiogroup" {...groupAria} onKeyDown={onRadioGroupKeyDown}>
          {choiceOptions.map((option) => {
            const active = selected === option.value;
            return <button
              type="button"
              role="radio"
              aria-checked={active}
              className={`hob-chip${active ? " on" : ""}`}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              key={option.value}
            >{option.isCustom && !(isDone && active) ? <Icon name="edit" size={12} /> : null}{option.text}</button>;
          })}
        </div>
        {customNode}
        {fallbackDisplay}
      </>;
    }
    return <>
      <div className="hc-option-rows" role="radiogroup" {...groupAria} onKeyDown={onRadioGroupKeyDown}>
        {choiceOptions.map((option) => {
          const active = selected === option.value;
          return <button
            type="button"
            role="radio"
            aria-checked={active}
            className={`hc-option-row${option.isCustom ? " hc-option-custom" : ""}${active ? " active" : ""}`}
            disabled={disabled}
            onClick={() => onChange(option.value)}
            key={option.value}
          ><span className="hc-option-row-main"><span className={`hc-radio-dot${active ? " on" : ""}`} aria-hidden="true" />{option.isCustom ? <span className="hc-option-custom-label"><Icon name="edit" size={13} />{option.text}</span> : <span>{option.text}</span>}</span></button>;
        })}
      </div>
      {customNode}
      {fallbackDisplay}
    </>;
  }
  if (element.tag === "multi_select_static") {
    const options = element.options ?? [];
    const compact = element.display === "chips" || (element.display !== "dropdown" && options.length <= 6 && options.every((option: any) => cardText(option.text).length <= 8));
    if (compact) {
      const selected = Array.isArray(value) ? value.map(String) : [];
      return <>
        <div className="hc-options" role="group" aria-labelledby={labelId} aria-label={labelId ? undefined : cardLabel(element)}>{options.map((option: any) => { const active = selected.includes(option.value); return <button type="button" className={`hob-chip${active ? " on" : ""}`} disabled={disabled} aria-pressed={active} onClick={() => onChange(active ? selected.filter((item) => item !== option.value) : [...selected, option.value])} key={option.value}>{cardText(option.text)}</button>; })}</div>
        {fallbackDisplay}
      </>;
    }
    return <CardMenuField element={element} value={value} fallbackValue={unmatchedValue} onChange={onChange} disabled={disabled} labelId={labelId} />;
  }
  if (element.tag === "overflow") return <CardMenuField element={element} value={value} fallbackValue={unmatchedValue} onChange={onChange} disabled={disabled} labelId={labelId} />;
  if (["date_picker", "picker_time", "picker_datetime"].includes(element.tag)) {
    if (disabled && text === MASKED_VALUE) return <input {...part("input","hc-input")} type="text" disabled value={MASKED_VALUE} />;
    return element.tag === "date_picker" ? <CardDateControl element={element} value={value} onChange={onChange} disabled={disabled} /> : <input {...part("input","hc-input")} type={element.tag === "picker_time" ? "time" : "datetime-local"} disabled={disabled} value={text} onChange={(event) => onChange(event.target.value)} />;
  }
  if (element.input_type === "number") {
    if (disabled && text !== "" && !Number.isFinite(Number(text))) return <input {...part("input","hc-input")} id={inputId} type="text" disabled value={text} />;
    return <span className="hc-number"><button type="button" disabled={disabled || (element.min !== undefined && Number(value || 0) <= element.min)} onClick={() => onChange(Math.max(element.min ?? -Infinity, Number(value || 0) - 1))}>−</button><input {...part("input","hc-input")} id={inputId} disabled={disabled} type="number" step="any" placeholder={cardText(element.placeholder)} value={text} min={element.min} max={element.max} onChange={(event) => onChange(event.target.value === "" ? "" : Number(event.target.value))} /><button type="button" disabled={disabled || (element.max !== undefined && Number(value || 0) >= element.max)} onClick={() => onChange(Math.min(element.max ?? Infinity, Number(value || 0) + 1))}>＋</button></span>;
  }
  if (element.input_type === "multiline_text") return <textarea {...part("input","hc-input hc-area")} disabled={disabled} value={text} placeholder={cardText(element.placeholder)} maxLength={element.max_length} onChange={(event) => onChange(event.target.value)} />;
  const password = element.input_type === "password";
  if (!password && element.tag === "input" && element.name === "to" && text.includes("<") && text.endsWith(">")) return <div className="hc-input hc-recipient"><span>{text}</span><Icon name="close" size={13} /></div>;
  const field = <span className="hc-input-wrap"><input {...part("input","hc-input")} id={inputId} disabled={disabled} type={password && (disabled || !show) ? "password" : "text"} value={password && disabled && text ? MASKED_VALUE : text} placeholder={cardText(element.placeholder)} maxLength={element.max_length} onChange={(event) => onChange(event.target.value)} onBlur={onCommit} onKeyDown={(event) => { if (event.key !== "Enter") return; if (event.nativeEvent.isComposing) { event.preventDefault(); return; } if (onCommit) { event.preventDefault(); onCommit(); } }} />{password ? <button type="button" className="hc-eye" disabled={disabled} aria-label={msg("showPassword")} onClick={() => setShow((current) => !current)}><Icon name="eye" size={16} /></button> : null}</span>;
  // 「生成」是输入框旁边独立的按钮（效果图 1），不在输入框里面
  if (password && element.generate) return <span className="hc-input-row">{field}<button type="button" className="hc-generate" disabled={disabled} onClick={() => onChange(generatedPassword())}><Icon name="dice" size={15} />{msg("generate")}</button></span>;
  return field;
}

/** 白底的行：连着的几行并成一组（列表、结果行） */
const isRow = (element: any) => element?.tag === "interactive_container" || (element?.tag === "column_set" && element.background_style && element.background_style !== "default");

type Submit = (element?: any, formElements?: any[], directValue?: unknown, actionId?: string) => void;

type ElementProps = { edited?: boolean; streaming?: boolean; waitingForReply?: boolean; settledFromStream?: boolean; blocked?:boolean; readOnly?: boolean; expired?: boolean; applyDelta: (delta: Record<string, unknown>) => void; values: Record<string, unknown>; unmatchedValues: Record<string, unknown>; setValue: (name: string, value: unknown) => void; errors: Record<string, string>; disabled: boolean; canNavigate: boolean; isDone: boolean; keepSubmitOnDone?: boolean; quickChoice?: boolean; chosenButton?: any; chosenActionId?: string; submit: Submit; openUrl: (url: string) => void; formElements?: any[]; formIncomplete?: boolean; disableIncompleteSubmit?: boolean };
function CardElementList({ elements, ...props }: ElementProps & { elements: any[] }) {
  const part=usePart();
  const { isDone, keepSubmitOnDone } = props;
  const { msg } = useCardCtx();
  const result: ReactNode[] = [];
  for (let index = 0; index < elements.length;) {
    const start = index;
    if (props.streaming && elements[index]?.tag === "collage") {
      const images = elements[index++].images.map((e: any) => ({ src: e.src, alt: cardText(e.alt) }));
      result.push(<ImageGroup key={`images-${start}`} streaming images={images} msg={msg} enabled={false} />);
      continue;
    }
    if (elements[index]?.tag === "img" && safeHttps(elements[index].src)) {
      const images = [];
      while (elements[index]?.tag === "img" && safeHttps(elements[index].src) && images.length < 12) {
        const image = elements[index++];
        images.push({ src: image.src, alt: cardText(image.alt) });
      }
      result.push(<ImageGroup key={`images-${start}`} images={images} streaming={props.streaming} msg={msg} enabled={props.canNavigate} />);
      continue;
    }
    if (elements[index]?.tag === "stat") {
      const stats: any[] = [];
      while (elements[index]?.tag === "stat") stats.push(elements[index++]);
      result.push(<div className="hc-stats" data-count={stats.length} key={`stats-${start}`}>{stats.map((element, statIndex) => <CardStatView key={element.element_id ?? statIndex} element={element} />)}</div>);
      continue;
    }
    if (elements[index]?.tag === "item") {
      const items: any[] = [];
      while (elements[index]?.tag === "item") items.push(elements[index++]);
      result.push(<div className="hc-items" key={`items-${start}`}>{items.map((element, itemIndex) => <CardElementView key={element.element_id ?? itemIndex} element={element} {...props} />)}</div>);
      continue;
    }
    if (elements[index]?.tag === "button") {
      const buttons: any[] = [];
      // 结束后提交按钮不再显示：答案已经填在各项里，留着只会像还能点；助手问题卡和密钥卡保留提交按钮用于展示按下的按钮
      while (elements[index]?.tag === "button") { const button = elements[index++]; if (!(isDone && !keepSubmitOnDone && button.form_action_type === "submit")) buttons.push(button); }
      if (!buttons.length) continue;
      // 三个以上、或字多到一行放不下的按钮：竖着排成一列，不让它们折成参差的两行
      const textLength = buttons.reduce((sum, element) => sum + String(typeof element.text === "string" ? element.text : element.text?.content ?? "").length, 0);
      result.push(<div {...part("actions",`hc-actions${buttons.length >= 3 || textLength > 20 ? " stack" : ""}`)} key={`actions-${start}`}>{buttons.map((element, buttonIndex) => <CardElementView key={element.action_id ?? element.element_id ?? buttonIndex} element={element} {...props} />)}</div>);
      continue;
    }
    if (elements[index]?.tag === "collapsible_panel") {
      while (elements[index]?.tag === "collapsible_panel") index++;
      result.push(<PanelGroup key={`panels-${start}`} panels={elements.slice(start, index)} {...props} />);
      continue;
    }
    if (isRow(elements[index])) {
      const rows: any[] = [];
      while (isRow(elements[index]) || elements[index]?.tag === "collapsible_panel") rows.push(elements[index++]);
      result.push(<div className="hc-group" key={`group-${start}`}>{rows.map((element, rowIndex) => <CardElementView key={element.element_id ?? rowIndex} element={element} {...props} />)}</div>);
      continue;
    }
    const element = elements[index++];
    const definition = element.tag === "when" ? element.test :
      !props.streaming && ["tabs", "flashcards", "carousel", "collage"].includes(element.tag) ? JSON.stringify(element) : "";
    result.push(<CardElementView key={`${element.element_id ?? index}:${definition}`} element={element} {...props} />);
  }
  return <>{result}</>;
}

function CardCollapse({ title, expanded, children }: { title: string; expanded: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(expanded);
  return <CardDisclosure className="hc-collapse" label={title} open={open} onToggle={() => setOpen((value) => !value)} keepMounted><div className="hc-collapse-body">{children}</div></CardDisclosure>;
}

function actionFor(element: any, value?: unknown): Record<string, unknown> {
  const callback = Array.isArray(element.behaviors)
    ? element.behaviors.find((behavior: any) => behavior?.type === "callback" && behavior.value && typeof behavior.value === "object")?.value
    : undefined;
  const action: Record<string, unknown> = { ...(callback ?? {}), tag: element.tag, ...(element.name ? { name: element.name } : {}), ...(element.element_id ? { element_id: element.element_id } : {}) };
  if (element.tag === "checker") action.checked = Boolean(value);
  else if (["select_static", "date_picker", "picker_time", "picker_datetime", "overflow"].includes(element.tag)) action.option = value;
  else if (element.tag === "multi_select_static") action.options = Array.isArray(value) ? value : [];
  else if (value !== undefined) action.value = value;
  return action;
}

function ConditionalContent(props: ElementProps & { elements: CardElement[] }) {
  // A visible branch already present at mount must not animate on its first edit,
  // unless it just materialized when a streaming card closed and evaluated formulas.
  const [enter] = useState(() => props.edited ? "edit" : props.settledFromStream ? "stream" : undefined);
  const content = <CardElementList {...props} />;
  return enter ? <div className="hc-when-enter" data-entry={enter}>{content}</div> : content;
}

function CardElementView({ element, ...props }: ElementProps & { element: any }) {
  const part=usePart();
  const { values, unmatchedValues, setValue, errors, disabled, canNavigate, isDone, keepSubmitOnDone, quickChoice, chosenButton, chosenActionId, submit, openUrl, formElements, formIncomplete, disableIncompleteSubmit } = props;
  const { msg } = useCardCtx();
  const labelId = useId();
  const field = typeof element.name === "string" ? element.name : undefined;
  const click=useImagePolicy();
  const interactive: boolean = isCardField(element);
  const inForm = Boolean(formElements);
  if (element.tag === "checklist") return <Checklist element={element} {...props} />;
  if (element.tag === "slider" || element.tag === "rating") return <NumericControl element={element} {...props} />;
  if (element.tag === "form" && element.paged && isDone) return <div className="hc-form hc-receipt">
    {element.elements.map((q: any, i: number) => {
      if (["slider", "rating", "button"].includes(q.tag)) return <CardElementView key={i} element={q} {...props} />;
      const answer = props.expired ? "" : (unmatchedValues[q.name] ?? values[q.name]);
      const display = (v: unknown) => v === CUSTOM_OPTION_VALUE ? values[`${q.name}__custom`] : cardText(q.options?.find((o: any) => o.value === v)?.text) || v;
      return <div className="hc-field" key={i}><strong>{cardLabel(q)}</strong><CardValue value={Array.isArray(answer) ? answer.map(display) : display(answer)} /></div>;
    })}
  </div>;
  if (element.tag === "form" && element.paged && !isDone && !props.readOnly) return <PagedForm fields={element.elements} {...props} />;
  if (element.tag==='steps') return <TabViews {...props} initial={(element.initial_step??1)-1} element={{tag:'tabs', tabs:element.steps.map((s:any)=>({label:s.title,elements:s.elements}))}} />;
  if (element.tag === "tabs") return <TabViews element={element} {...props} />;
  if (element.tag === "flashcards") return <Study element={element} enabled={canNavigate} />;
  // A closed card still defers computed values while the reply is streaming.
  if ((props.streaming || props.waitingForReply) && element.tag === "trend" && element.x_field) return (
    <div {...part("chart", "hc-trend hc-pending-curve")}>
      {element.title && <div className="hc-trend-title">{cardText(element.title)}</div>}
      <div className="hc-trend-guides" aria-hidden="true"><i /><i /><i /><i /></div>
    </div>
  );
  if(element[missing]) return <div className="hc-empty">—</div>;
  if(element.tag==='calc')return null;
  if (element.tag === "when") return element[visible] ? <ConditionalContent elements={element.elements} {...props} /> : null;
  if (element.tag === "markdown") return <CardMd parts={element[richText]} className="hc-md" text={cardText(element.content)} />;
  if (element.tag === "div") {
    // icon 是 Hob 的扩展：check 画成结果行（勾 + 灰字），file / doc 画成文件行
    if (element.icon === "check") return <div className="hc-result"><Icon name="check" size={15} /><span>{cardText(element.text)}</span></div>;
    if (element.icon) return <div className="hc-file-row"><Icon name={element.icon === "file" ? "file" : "doc"} size={15} /><span>{cardText(element.text)}</span></div>;
    return <div className="hc-div">{cardText(element.text)}</div>;
  }
  if (element.tag === "hr") return <hr className="hc-hr" />;
  if (element.tag === "img" || element.tag === "collage") {
    if (element.tag === "img" && !safeHttps(element.src)) return <div className="hc-div">{cardText(element.alt)}</div>;
    const images = (element.images ?? [element]).map((e: any) => ({ src: e.src, alt: cardText(e.alt) }));
    return <ImageGroup images={images} msg={msg} enabled={canNavigate} />;
  }
  if (element.tag === "carousel") {
    const slides: import("../types.js").CardSlide[] = element.slides;
    const images = slides.map(s => ({ src: s.cover, alt: cardText(s.alt) || cardText(s.title) }));
    const selected = isDone ? slides.findIndex(s => s.button && (chosenActionId ? s.button.action_id === chosenActionId : chosenButton === s.button)) : -1;
    return <section>{element.title && <strong>{cardText(element.title)}</strong>}
      <Carousel images={images} enabled={canNavigate} msg={msg} selected={selected} render={(i, cover) => {
        const slide = slides[i];
        return <>{cover(cardText(slide.source))}
          <div className="hc-slide-content">
            <div className="hc-between"><strong>{cardText(slide.title)}</strong>{slide.badge && <CardBadgeView badge={slide.badge} />}</div>
            {slide.subtitle && <small>{cardText(slide.subtitle)}</small>}
            {slide.points && <ul>{slide.points.map((point, k) => <li key={k}>{cardText(point)}</li>)}</ul>}
            <div className="hc-between"><strong>{cardText(slide.value)}</strong>{slide.rating !== undefined && <Score value={slide.rating} />}</div>
            {slide.button && <EmbeddedButton button={slide.button} {...props} />}
          </div></>;
      }} />
    </section>;
  }
  if (element.tag === "badge") return <div className="hc-badge-line"><CardBadgeView badge={element} /></div>;
  if (element.tag === "stat") return <div className="hc-stats" data-count={1}><CardStatView element={element} /></div>;
  if (element.tag === "progress") return <CardProgressView element={element} />;
  if (element.tag === "share") return <CardShareView element={element} />;
  if (element.tag === "trend") return <CardTrendView element={element} />;
  if (element.tag === "bars") return <CardBarsView element={element} />;
  if (element.tag === "timeline") return <CardTimelineView element={element} />;
  if (element.tag === "range_bars") return <RangeView element={element} />;
  if (element.tag === "stats") return <div className="hc-stats-grid">{element.elements.map((e: any, i: number) => <CardStatView key={i} element={e} />)}</div>;
  if (element.tag === "callout") return <CardCalloutView element={element}>{element.button && <EmbeddedButton button={element.button} {...props} />}</CardCalloutView>;
  if (element.tag === "item") {
    if (element.copy || element.secret) return <CardKvItem element={element} streaming={props.streaming} />;
    const desc = element.description ? cardText(element.description) : "";
    const urlBehavior = element.behaviors?.find((behavior: any) => behavior.type === "open_url")?.default_url;
    const hasClick = urlBehavior ? canNavigate : !disabled && !props.blocked && Boolean(element.behaviors?.length);
    const onItemClick = () => {
      if (!hasClick) return;
      if (urlBehavior) openUrl(urlBehavior);
      else submit(element, formElements);
    };
    const iconName = typeof element.icon === "string" && element.icon.trim() ? element.icon.trim() : undefined;
    return <div {...part("item",`hc-item${hasClick ? " hc-clickable" : ""}`)} onClick={hasClick ? onItemClick : undefined}>
      {safeHttps(element.thumb) ? <ImageGroup thumb images={[{ src: element.thumb, alt: cardText(element.title) }]} msg={msg} enabled={canNavigate} /> : !click && typeof element.thumb === "string" && /^data:image\/(?:png|gif|webp|jpeg|jpg);/i.test(element.thumb) ? <img referrerPolicy="no-referrer" className="hc-item-thumb" src={element.thumb} alt="" /> : iconName ? <span className="hc-item-ic"><Icon name={iconName} size={17} /></span> : null}
      <div className="hc-item-main">
        <div className="hc-item-title">{cardText(element.title)}</div>
        {desc ? <div className="hc-item-desc">{element[richText]?<CardMd inline text={desc} parts={element[richText]}/>:desc}</div> : null}
      </div>
      {element.badge ? <div className="hc-item-aside"><CardBadgeView badge={element.badge} /></div> : element.value !== undefined ? <div className="hc-item-aside"><span className={`hc-item-value hc-stat-${element.value_tone ?? "neutral"}`}>{cardText(element.value)}</span>{element.value_sub && <small>{cardText(element.value_sub)}</small>}</div> : element.rating !== undefined ? <div className="hc-item-aside"><Score value={element.rating} /></div> : element.button ? <div className="hc-item-aside" onClick={(event) => event.stopPropagation()}><CardElementView element={element.button.tag === "button" ? element.button : { ...element.button, tag: "button" }} {...props} /></div> : null}
    </div>;
  }
  if (element.tag === "table") return <CardTableView columns={element.columns ?? []} rows={element.rows ?? []} disabled={disabled} />;
  if (element.tag === "form") {
    const children: any[] = element.elements ?? [];
    const submitButton = findFormSubmitButton(children);
    const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (disabled || !submitButton) return;
      const url = submitButton.behaviors?.find((behavior: any) => behavior.type === "open_url")?.default_url;
      if (url) openUrl(url);
      else submit(submitButton, children);
    };
    const incomplete = Boolean(disableIncompleteSubmit && !isFormComplete(children, values));
    const inlineForm = children.length === 2
      && children[0]?.tag === "input"
      && !children[0]?.label
      && children[1]?.tag === "button"
      && children[1]?.form_action_type === "submit";
    if (inlineForm) {
      const inputEl = children[0];
      const btnEl = children[1];
      const inputName = typeof inputEl.name === "string" ? inputEl.name : "text";
      return (
        <form className="hc-form hc-inline-form" onSubmit={handleFormSubmit}>
          <div className="hc-inline-input">
            <CardInputControl element={inputEl} value={values[inputName]} unmatchedValue={unmatchedValues[inputName]} onChange={(value) => setValue(inputName, value)} disabled={disabled} isDone={isDone} />
          </div>
          <CardElementView element={btnEl} {...props} formElements={children} formIncomplete={incomplete} />
        </form>
      );
    }
    return <form className="hc-form" onSubmit={handleFormSubmit}><CardElementList elements={children} {...props} formElements={children} formIncomplete={incomplete} /></form>;
  }
  if (element.tag === "column_set") {
    const columns: any[] = element.columns ?? [];
    const hasFields = columns.some((column) => (column.elements ?? []).some(isCardField));
    return <div className={`hc-columns${hasFields ? " hc-columns-fields" : ""}`}>{columns.map((column: any, index: number) => <div className="hc-column" key={index} style={typeof column.weight === "number" && column.weight > 0 ? { "--_siu-weight":column.weight } as React.CSSProperties : undefined}><CardElementList elements={column.elements ?? []} {...props} /></div>)}</div>;
  }
  if (element.tag === "collapsible_panel") return <CardCollapse title={cardText(element.header?.title)} expanded={Boolean(element.expanded)}><CardElementList elements={element.elements ?? []} {...props} /></CardCollapse>;
  // 整块可点的容器才有手型光标；只是拿它拼一行的（两行字 + 右侧小字）没有 behaviors，不像能点
  if (element.tag === "interactive_container") {
    const urlBehavior = element.behaviors?.find((behavior: any) => behavior.type === "open_url")?.default_url;
    const clickable = urlBehavior ? canNavigate : !disabled && !props.blocked && Boolean(element.behaviors?.length);
    return <div className={`hc-interactive${clickable ? " hc-clickable" : ""}`} onClick={() => { if (!clickable) return; if (urlBehavior) openUrl(urlBehavior); }}>{(element.elements ?? []).map((child: any, index: number) => <CardElementView key={child.element_id ?? index} element={child} {...props} />)}</div>;
  }
  if (element.tag === "button") {
    const btnAction = cardButtonAction(element);
    if (btnAction.kind === "invalid_link") {
      const reason = msg("invalidLink");
      return (
        <span className="hc-invalid-link" aria-disabled="true" title={btnAction.rawUrl ? msg("invalidLinkTitle", { url: btnAction.rawUrl }) : reason}>
          <span>{cardText(element.text)}</span>
          <span className="hc-invalid-link-note">{reason}</span>
        </span>
      );
    }
    const buttonTypeClass = element.type === "primary_filled"
      ? " hob-btn-primary"
      : element.type === "danger"
        ? " hob-btn-danger"
        : element.type === "text"
          ? " hob-btn-ghost"
          : "";
    const hint = !isDone && cardText(element.hint);
    const wrap = (node: ReactNode) => hint ? <div className="hc-btn-wrap">{node}<small className="hc-hint" id={labelId}>{hint}</small></div> : node;
    if (btnAction.kind === "link") {
      return wrap(<button aria-describedby={hint ? labelId : undefined} type="button" {...part("button",`hob-btn${buttonTypeClass}`,element.type==="primary_filled")} disabled={!canNavigate} onClick={(event) => { event.preventDefault(); if (!canNavigate) return; openUrl(btnAction.url); }}>{cardText(element.text)}</button>);
    }
    if (isDone && !keepSubmitOnDone && element.form_action_type === "submit") return null;
    const buttonDisabled = disabled || props.blocked || Boolean(element.form_action_type === "submit" && formIncomplete);
    const chosen = isDone && (chosenActionId ? element.action_id === chosenActionId : chosenButton === element);
    return wrap(<button aria-describedby={hint ? labelId : undefined} type={element.form_action_type === "submit" ? "submit" : "button"} {...part("button",`hob-btn${buttonTypeClass}${chosen ? " hc-btn-chosen" : ""}`,element.type==="primary_filled")} disabled={buttonDisabled} aria-pressed={chosen ? true : undefined} onClick={(event) => { event.preventDefault(); if (disabled) return; submit(element, formElements); }}>{cardText(element.text)}</button>);
  }
  if (interactive && field) {
    const isQuickSelect = Boolean(quickChoice && element.tag === "select_static");
    const change = (value: unknown) => {
      setValue(field, value);
      if (isQuickSelect) {
        if (value !== CUSTOM_OPTION_VALUE) {
          const optActionId = Array.isArray(element.options) ? element.options.find((opt: any) => opt.value === value)?.action_id : undefined;
          submit({ ...element, value: undefined }, undefined, value, typeof optActionId === "string" ? optActionId : undefined);
        }
        return;
      }
      if (!inForm && element.tag !== "input" && !(element.tag === "select_static" && value === CUSTOM_OPTION_VALUE)) submit({ ...element, value: undefined }, undefined, value);
    };
    const commit = inForm || isQuickSelect ? undefined : () => { if (element.tag === "input") submit({ ...element, value: undefined }, undefined, values[field]); };
    const isChoiceGroup = element.tag === "select_static" || element.tag === "multi_select_static" || element.tag === "overflow" || element.tag === "checker";
    // An implicit label would activate the first button in a compound input.
    const inputId = element.tag === "input" && (element.input_type === "number" || element.input_type === "password")
      ? `${labelId}-input` : undefined;
    const Wrapper = isChoiceGroup || inputId ? "div" : "label";
    const Label = inputId ? "label" : "span";
    const hint = element.hint ? cardText(element.hint) : "";
    const fieldLabel = element.tag === "checker" ? cardText(element.label) : cardLabel(element);
    const checkerRowText = element.tag === "checker" ? (cardText(element.text) || fieldLabel || element.name || "") : "";
    const showLabel = element.tag === "checker" ? Boolean(fieldLabel && fieldLabel !== checkerRowText) : true;
    return <Wrapper className={`hc-field${errors[field] ? " has-error" : ""}`}>
      {showLabel ? <Label className="hc-label" id={labelId} htmlFor={inputId}>
        <span>{fieldLabel}{element.required && !isDone && !isQuickSelect ? <b>*</b> : null}</span>
        {element.min_length !== undefined ? <span className="hc-aside">{msg("minCharsHint", { count: element.min_length })}</span> : element.tag === "multi_select_static" ? <span className="hc-aside">{msg("multipleAllowed")}</span> : null}
      </Label> : null}
      {hint && element.tag !== "checker" ? <span className="hc-hint">{hint}</span> : null}
      <CardInputControl
        element={element}
        value={values[field]}
        unmatchedValue={unmatchedValues[field]}
        onChange={change}
        disabled={disabled || !!(isQuickSelect && props.blocked)}
        isDone={isDone}
        quickChoice={isQuickSelect}
        chosenActionId={isQuickSelect ? chosenActionId : undefined}
        onCommit={commit}
        customValue={values[`${field}__custom`]}
        onCustomChange={(value) => setValue(`${field}__custom`, value)}
        onCustomSubmit={isQuickSelect ? () => submit({ ...element, value: undefined }, undefined, CUSTOM_OPTION_VALUE, typeof element.custom_action_id === "string" ? element.custom_action_id : undefined) : undefined}
        labelId={showLabel ? labelId : undefined}
        inputId={inputId}
      />
      {errors[field] ? <span className="hc-error" role="alert"><Icon name="alert" size={13} /><span>{errors[field]}</span></span> : null}
    </Wrapper>;
  }
  return null;
}

export interface CardViewProps extends Appearance {
  /** Shorthand: pass a parsed Card directly (defaults to an open CardState). */
  card?: Card;
  /** Stateful card record (status, values, result, feedback, version, processing). */
  record?: CardState;
  /** Called when field values change (debounced 250ms, flushed with keepalive on page hide/unload). */
  onValuesChange?: (
    delta: Record<string, unknown>,
    options?: { keepalive?: boolean },
  ) => Promise<CardValuesOutcome | void> | CardValuesOutcome | void;
  /** Called when the user triggers an action button or quick-choice option. */
  onAction?: (request: CardActionRequest) => Promise<CardActionOutcome | void> | CardActionOutcome | void;
  /** "assistant" (default): whole-card snapshot & auto quick-choice. "form": explicit <form> scoping. */
  mode?: "assistant" | "form";
  /** Keep submit buttons visible when status === "done" (defaults to mode === "assistant"). */
  keepSubmitOnDone?: boolean;
  /** Include record.version in CardActionRequest (for optimistic concurrency). */
  includeVersion?: boolean;
  disableIncompleteSubmit?: boolean;
  /** Render as read-only (disables all interactive controls). */
  readOnly?: boolean;
  /** Render a stable, read-only preview while the card is streaming. */
  skeleton?: boolean;
  className?: string;
  /** Optional banner rendered above the card header. */
  sourceHeader?: ReactNode;
  /** Seed validated, declared fields once, before persisted values. */
  initialValues?: Record<string, unknown>;
  /** Non-empty text disables replies and explains why. */
  disabledReason?: string;
  /** Require per-URL consent before loading card media. */
  imagePolicy?: "auto" | "click";
  /** Open card images in the host's own viewer instead of the built-in lightbox. */
  onOpenImage?: (detail: CardImageOpen) => void;
  /** Set false to replay literal templates. */
  formulas?: boolean;
  /** Hide extra result keys and exclude them from the calculation scope. */
  hiddenExtraFieldKeys?: readonly string[];
  /** Custom Markdown renderer for card markdown blocks, subtitles, and callouts. */
  renderMarkdown?: (props: CardMarkdownProps) => ReactNode;
  /**
   * Set when `renderMarkdown` draws `<badge tone="…">text</badge>` itself. Text with badges or calculated
   * values then goes through it too; otherwise it is shown line by line, with list and heading marks as written.
   */
  markdownBadges?: boolean;
  /** Optional custom icon renderer override. */
  renderIcon?: (name: string, props: { size: number; w?: number; className?: string }) => ReactNode;
  /** Partial UI message overrides (English by default). */
  messages?: Partial<CardMessages>;
  /** Optional host i18n translator function. */
  t?: CardTranslator;
  /** Optional custom link handler (defaults to window.open). */
  onOpenUrl?: (url: string) => void;
}

export function CardView(props: CardViewProps) {
  return <CardRenderer {...props} />;
}

export function CardRenderer(props: CardViewProps & { streamingReply?: boolean; hideHeader?: boolean }) {
  const { id, source } = props.record ?? {};
  const sourceCard=props.record?.card??props.card;
  const plan = useMemo(() => compileCard(sourceCard ?? { body: { elements: [] } }, {
    formulas: props.formulas, hiddenExtraFieldKeys: props.hiddenExtraFieldKeys,
  }, props.skeleton), [sourceCard, props.formulas, props.hiddenExtraFieldKeys, props.skeleton]);
  const identity = useMemo(() => {
    if (id && id !== "inline") return id;
    if (source) return `${source.itemId}-${source.cardIndex}-${source.digest}`;
    return props.skeleton ? "streaming" : `local-${JSON.stringify(plan.card)}`;
  }, [id, source, plan, props.skeleton]);
  const { part, renderers, motion, mermaid } = useTheme(props);
  const root = useRef<HTMLDivElement>(null);
  const { settled, interrupt, beforeDetach } = useStreamMotion(root, !!props.skeleton, !!props.streamingReply, identity, motion);
  return <InstanceTheme.Provider value={{ part, root, motion }}>
    <CardInstance key={identity} {...props} {...renderers} resolvedMermaid={mermaid} cardRef={root} settledFromStream={settled}
      interrupt={interrupt} beforeDetach={beforeDetach} plan={plan} />
  </InstanceTheme.Provider>;
}

function CardInstance({
  cardRef, settledFromStream, plan, interrupt, beforeDetach, streamingReply, hideHeader = false, resolvedMermaid,
  card,
  record: providedRecord,
  onValuesChange,
  onAction,
  mode = "assistant",
  keepSubmitOnDone: keepSubmitProp,
  includeVersion = false,
  disableIncompleteSubmit = false,
  readOnly = false,
  skeleton = false,
  className = "",
  sourceHeader,
  initialValues: draft, disabledReason, imagePolicy, onOpenImage, hiddenExtraFieldKeys,
  renderMarkdown,
  markdownBadges,
  renderIcon,
  messages,
  t: translate,
  onOpenUrl,
}: CardViewProps & {
  plan: ReturnType<typeof compileCard>;
  cardRef: React.RefObject<HTMLDivElement | null>;
  streamingReply?: boolean;
  hideHeader?: boolean;
  resolvedMermaid: ResolvedCardMermaid;
  interrupt: () => void;
  beforeDetach: () => void;
  settledFromStream: boolean;
}) {
  const part = usePart();
  useBeforePaint(() => beforeDetach, []);
  readOnly = readOnly || skeleton || plan.invalid;
  const record: CardState = plan.invalid?{status:'open',card:plan.card}:providedRecord ?? { card: card ?? { body: { elements: [] } }, status: "open" };
  const msg = useMemo(() => createMessageLookup(messages, translate), [messages, translate]);
  const ctxValue = useMemo<CardRenderCtx>(
    () => ({ msg, title: cardText(record.card.header?.title), mermaid: resolvedMermaid, streaming: skeleton, renderMarkdown: renderMarkdown ?? defaultRenderMarkdown, markdownBadges, renderIcon }),
    [msg, resolvedMermaid, skeleton, renderMarkdown, markdownBadges, renderIcon, record.card.header?.title],
  );
  const isAssistantMode = mode === "assistant";
  const isQuickChoice = isAssistantMode && cardIsQuickChoice(record.card);
  const persistValues = isAssistantMode && Boolean(onValuesChange) && !readOnly && !isQuickChoice;
  const blocked=!!disabledReason?.trim();
  const [values, setValues] = useState<Record<string, unknown>>(() => {
    const initial=record.status==="done"?{} as Record<string,unknown>:initialValues(record.card);
    if(record.status==='open' && draft) for(const field of flattenCard(record.card.body.elements)) {
      if(!isCardField(field)||!field.name||!Object.hasOwn(draft,field.name)||hiddenExtraFieldKeys?.includes(field.name))continue;
      const v=draft[field.name];
      if(validFieldValue(field,v) && v!==CUSTOM_OPTION_VALUE)initial[field.name]=v;
    }
    return record.status==="done"?{}:{...initial,...record.values};
  });
  const [errors, setErrors] = useState<Record<string, string>>(record.feedback?.errors ?? {});
  const [busy, setBusy] = useState(false);
  const [saveFailure, setSaveFailure] = useState<CardFailure | null>(null);
  const [submitFailure, setSubmitFailure] = useState<CardFailure | null>(null);

  const previousCard = useRef(record.card);
  const pendingDirtyRef = useRef<Record<string, unknown>>({});
  const editSeqRef = useRef(0);
  const fieldEditSeqRef = useRef<Record<string, number>>({});
  const unsavedRef = useRef<Record<string, unknown>>({});
  const saveRetryRef = useRef<(() => void) | null>(null);
  const submitRetryRef = useRef<(() => void) | null>(null);
  const saveTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSyncedAtRef = useRef<string | undefined>(record.valuesUpdatedAt);
  const lastSyncedVersionRef = useRef<number>(record.version ?? 0);
  const lastServerValuesRef = useRef<Record<string, unknown>>({ ...(record.values ?? {}) });
  const recordRef = useRef(record);
  recordRef.current = record;
  const onValuesChangeRef = useRef(onValuesChange);
  onValuesChangeRef.current = onValuesChange;
  const onActionRef = useRef(onAction);
  onActionRef.current = blocked || readOnly || skeleton || record.processing?undefined:onAction;

  /** Merge server values on version conflict: overwrite fields changed remotely, preserve local edits to other fields. */
  const applyConflictCard = (latest: CardState) => {
    const prevSyncedAt = lastSyncedAtRef.current ?? "";
    const prevServer = lastServerValuesRef.current;
    const latestServer = latest.values ?? {};
    const maxEditedAt = latest.valuesUpdatedAt ?? "";
    lastSyncedVersionRef.current = Math.max(lastSyncedVersionRef.current, latest.version ?? 0);
    lastSyncedAtRef.current = latest.valuesUpdatedAt;
    lastServerValuesRef.current = { ...latestServer };
    setValues((current) => {
      const next = { ...current };
      for (const [k, v] of Object.entries(latestServer)) {
        const editedAt = latest.valuesEditedAt?.[k] ?? "";
        const changedOnServer =
          JSON.stringify(prevServer[k]) !== JSON.stringify(v) ||
          (Boolean(editedAt) && (editedAt > prevSyncedAt || (Boolean(maxEditedAt) && editedAt >= maxEditedAt)));
        if (changedOnServer) {
          next[k] = v;
          delete fieldEditSeqRef.current[k];
          delete pendingDirtyRef.current[k];
          delete unsavedRef.current[k];
        } else if (
          !Object.prototype.hasOwnProperty.call(fieldEditSeqRef.current, k) &&
          !Object.prototype.hasOwnProperty.call(pendingDirtyRef.current, k) &&
          !Object.prototype.hasOwnProperty.call(unsavedRef.current, k)
        ) {
          next[k] = v;
        }
      }
      return next;
    });
  };

  /** Persist pending value changes via onValuesChange; keep a retry banner on failure without clearing submit errors. */
  const saving = useRef(false);
  const submitting = useRef(false);
  const persist = (delta: Record<string, unknown>, options?: { keepalive?: boolean }) => {
    const handler = onValuesChangeRef.current;
    if (!handler) return;
    if (submitting.current || (saving.current && !options?.keepalive)) {
      pendingDirtyRef.current = { ...delta, ...pendingDirtyRef.current };
      return;
    }
    const merged = { ...unsavedRef.current, ...delta };
    const keys = Object.keys(merged);
    if (!keys.length) return;
    const sentSeq: Record<string, number> = {};
    for (const name of keys) {
      sentSeq[name] = fieldEditSeqRef.current[name] ?? 0;
      delete unsavedRef.current[name];
    }
    if (!options?.keepalive) saving.current = true;
    void Promise.resolve()
      .then(() => handler(merged, options))
      .then(
        (res): CardValuesOutcome => (res && typeof res === "object" && "ok" in res ? res : { ok: true }),
        (error): CardValuesOutcome => ({ ok: false, message: error instanceof Error ? error.message : String(error), final: false }),
      )
      .then((result) => {
        if (recordRef.current.status !== "open") return;
        if (result.ok) {
          for (const name of keys) {
            if (fieldEditSeqRef.current[name] === sentSeq[name]) {
              delete fieldEditSeqRef.current[name];
              delete unsavedRef.current[name];
            }
          }
          if (Object.keys(unsavedRef.current).length) return;
          saveRetryRef.current = null;
          setSaveFailure(null);
          return;
        }
        let keptAny = false;
        for (const name of keys) {
          if (fieldEditSeqRef.current[name] === sentSeq[name]) {
            unsavedRef.current[name] = merged[name];
            keptAny = true;
          }
        }
        if (!keptAny) return;
        const next: CardFailure = { text: result.message, final: Boolean(result.final) };
        saveRetryRef.current = next.final ? null : () => persist({ ...unsavedRef.current });
        setSaveFailure(next);
      }).finally(() => {
        if (options?.keepalive) return;
        saving.current = false;
        if (!submitting.current && !saveTimerRef.current && Object.keys(pendingDirtyRef.current).length) flushPendingRef.current(false);
      });
  };

  /** Flush queued debounced and failed value edits immediately (with keepalive on page hide/unload). */
  const flushPendingRef = useRef<(keepalive: boolean) => void>(() => {});
  flushPendingRef.current = (keepalive: boolean) => {
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    const delta = { ...unsavedRef.current, ...pendingDirtyRef.current };
    if (Object.keys(delta).length && persistValues && recordRef.current.status === "open") {
      pendingDirtyRef.current = {};
      persist(delta, keepalive ? { keepalive: true } : undefined);
    }
  };

  /** Dispatch a card action via onAction; keep a retry banner on failure without clearing save errors. */
  const sendAction = async (request: CardActionRequest): Promise<boolean> => {
    const handler = onActionRef.current;
    if (!handler || submitting.current || recordRef.current.status !== "open") return false;
    submitting.current = true;
    setBusy(true);
    try {
      let result: CardActionOutcome;
      try {
        const raw = await handler(request);
        result = raw && typeof raw === "object" && "ok" in raw ? raw : { ok: true };
      } catch (error) {
        result = { ok: false, message: error instanceof Error ? error.message : String(error), final: false };
      }
      if (result.ok) {
        fieldEditSeqRef.current = {};
        pendingDirtyRef.current = {};
        unsavedRef.current = {};
        saveRetryRef.current = null;
        submitRetryRef.current = null;
        setSaveFailure(null);
        setSubmitFailure(null);
        return true;
      }
      if (result.conflictRecord) {
        applyConflictCard(result.conflictRecord);
      }
      const next: CardFailure = { text: result.message, final: Boolean(result.final) };
      submitRetryRef.current = next.final || result.conflictRecord ? null : () => { void sendAction(request); };
      setSubmitFailure(next);
      return false;
    } finally {
      submitting.current = false;
      setBusy(false);
      if (Object.keys(pendingDirtyRef.current).length) flushPendingRef.current(false);
    }
  };

  useEffect(() => {
    const previous = fieldDefinitions(previousCard.current);
    const next = fieldDefinitions(record.card);
    const changed = [...new Set([...previous.keys(), ...next.keys()])].filter((name) => previous.get(name)?.signature !== next.get(name)?.signature);
    if (changed.length) {
      setValues((current) => {
        const nextValues = { ...current };
        for (const name of changed) {
          const field = next.get(name);
          if (!field) delete nextValues[name];
          else if (record.values && Object.prototype.hasOwnProperty.call(record.values, name)) nextValues[name] = record.values[name];
          else if (field.initial === undefined) delete nextValues[name];
          else nextValues[name] = field.initial;
        }
        return nextValues;
      });
    }
    previousCard.current = record.card;
  }, [record.card]);

  // Sync field values updated externally without overwriting in-flight local edits or regressing version.
  useEffect(() => {
    if (!record.values) return;
    const incomingVer = record.version ?? 0;
    if (incomingVer > 0) {
      if (incomingVer < lastSyncedVersionRef.current) return;
      if (incomingVer === lastSyncedVersionRef.current && record.valuesUpdatedAt === lastSyncedAtRef.current) return;
      lastSyncedVersionRef.current = incomingVer;
    } else if (record.valuesUpdatedAt === lastSyncedAtRef.current) {
      return;
    }
    lastSyncedAtRef.current = record.valuesUpdatedAt;
    lastServerValuesRef.current = { ...record.values };
    setValues((current) => {
      const next = { ...current };
      for (const [k, v] of Object.entries(record.values!)) {
        if (
          !Object.prototype.hasOwnProperty.call(fieldEditSeqRef.current, k) &&
          !Object.prototype.hasOwnProperty.call(pendingDirtyRef.current, k) &&
          !Object.prototype.hasOwnProperty.call(unsavedRef.current, k)
        ) {
          next[k] = v;
        }
      }
      return next;
    });
  }, [record.values, record.valuesUpdatedAt, record.version]);

  // Flush debounced changes with keepalive when the page hides or unloads.
  useEffect(() => {
    if (!persistValues) return;
    const onUnload = () => flushPendingRef.current(true);
    const onVisibilityChange = () => {
      if (document.visibilityState === "hidden") flushPendingRef.current(true);
    };
    window.addEventListener("pagehide", onUnload);
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => {
      window.removeEventListener("pagehide", onUnload);
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      flushPendingRef.current(true);
    };
  }, [persistValues]);

  useEffect(() => { setErrors(record.feedback?.errors ?? {}); }, [record.feedback?.errors]);
  useEffect(() => {
    if (record.status === "open") return;
    clearTimeout(saveTimerRef.current);
    fieldEditSeqRef.current = {};
    pendingDirtyRef.current = {};
    unsavedRef.current = {};
    saveRetryRef.current = null;
    submitRetryRef.current = null;
    setSaveFailure(null);
    setSubmitFailure(null);
  }, [record.status]);

  const title = cardText(record.card.header?.title) || msg("untitled");
  const subtitle = cardText(record.card.header?.subtitle);
  const phase = cardPhase(undefined, record, { streaming: skeleton });
  const isDone = record.status === "done";
  const disabled = phase === "streaming" || readOnly || busy || isDone || Boolean(record.processing);
  const canNavigate = phase !== "streaming" && !streamingReply && !plan.invalid;
  const snapshot=useMemo(()=>plan.enabled?evaluateCard(plan,isDone ? (record.result?.action?.kind==='ended'?{}:record.result?.values??record.result?.fields??{}) : values):staticCard(plan),[plan,isDone,record.result,values]);
  const doneState = isDone ? resolveCardDoneState(snapshot.card, record.result) : undefined;
  const displayValues = doneState ? doneState.values : values;
  const unmatchedValues = doneState ? doneState.unmatchedValues : {};
  const openUrl = (url: string) => {
    if (!/^https?:\/\//i.test(url)) return;
    if (onOpenUrl) onOpenUrl(url);
    else window.open(url, "_blank", "noopener,noreferrer");
  };
  const [edited, setEdited] = useState(false);
  const handleSetValue = (name: string, value: unknown) => applyFieldDelta({ [name]: value });
  const applyFieldDelta = (delta: Record<string, unknown>) => {
    if (disabled || submitting.current) return;
    setEdited(true);
    if (submitRetryRef.current || submitFailure) {
      submitRetryRef.current = null;
      setSubmitFailure(null);
    }
    const entries = Object.entries(delta);
    const clear = entries.filter(([key, value]) => !key.endsWith("__custom") && value !== CUSTOM_OPTION_VALUE).map(([key]) => `${key}__custom`);
    setValues(current => {
      const next = { ...current, ...delta };
      for (const key of clear) delete next[key];
      return next;
    });
    setErrors(current => {
      const next = { ...current };
      for (const [key] of entries) delete next[key.replace(/__custom$/, "")];
      return next;
    });
    if (persistValues && record.status === "open") {
      for (const [key, value] of entries) {
        fieldEditSeqRef.current[key] = ++editSeqRef.current;
        delete unsavedRef.current[key];
        pendingDirtyRef.current[key] = value;
      }
      for (const key of clear) {
        delete fieldEditSeqRef.current[key];
        delete unsavedRef.current[key];
        delete pendingDirtyRef.current[key];
      }
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
      saveTimerRef.current = setTimeout(() => {
        saveTimerRef.current = undefined;
        const delta = pendingDirtyRef.current;
        pendingDirtyRef.current = {};
        if (Object.keys(delta).length && recordRef.current.status === "open") persist(delta);
      }, 250);
    }
  };
  const submit: Submit = async (element, formElements, directValue, explicitActionId) => {
    if (disabled || submitting.current) return;
    if(blocked)return;
    if (disableIncompleteSubmit && element?.form_action_type === "submit" && formElements && !isFormComplete(formElements, values)) return;
    const shouldValidate = !element || element.tag === "form" || element.form_action_type === "submit";
    const validation = { ...errors, ...validateElements(formElements ?? [], values, msg, shouldValidate) };
    if (Object.keys(validation).length) {
      setErrors((current) => ({ ...current, ...validation }));
      window.requestAnimationFrame?.(() => {
        const field = cardRef.current?.querySelector(".hc-field.has-error");
        field?.scrollIntoView?.({ block: "center" });
        field?.querySelector<HTMLElement>("input, textarea, button:not(:disabled)")?.focus();
      });
      return;
    }
    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
      saveTimerRef.current = undefined;
    }
    const nextValues = element?.name && directValue !== undefined ? { ...values, [element.name]: directValue } : values;
    if (element && directValue !== undefined) setValues(nextValues);
    const actionElement = element ?? { tag: "button" };
    const action = actionFor(actionElement, directValue);
    const actionId = explicitActionId ?? (typeof element?.action_id === "string" ? element.action_id : undefined);
    let formValue: Record<string, unknown> | undefined;
    if (isAssistantMode) {
      if (isQuickChoice && element?.name && directValue !== undefined) {
        formValue = directValue === CUSTOM_OPTION_VALUE
          ? { [element.name]: CUSTOM_OPTION_VALUE, [`${element.name}__custom`]: String(nextValues[`${element.name}__custom`] ?? "") }
          : { [element.name]: directValue };
      } else {
        const snapshot = collectCardSnapshot(recordRef.current.card, nextValues);
        formValue = Object.keys(snapshot).length ? snapshot : undefined;
      }
    } else {
      formValue = Object.keys(nextValues).length ? nextValues : undefined;
    }
    const request: CardActionRequest = {
      action,
      ...(actionId ? { action_id: actionId } : {}),
      ...(includeVersion && typeof recordRef.current.version === "number" ? { version: recordRef.current.version } : {}),
      form_value: formValue,
      button_text: element?.tag === "button" ? cardText(element.text) : undefined,
    };
    await sendAction(request);
  };
  const elements = snapshot.card.body.elements.filter(e=>e.tag!=='calc' && (e.tag!=='when'||(e as any)[visible]));
  const bodyForm = isAssistantMode && !isQuickChoice ? elements : undefined;
  const keepSubmitOnDone = keepSubmitProp ?? isAssistantMode;
  const unavailable = record.feedback?.unavailable;
  const showTopUnavailable = !isDone && phase === "frozen";
  const showEndedReason = Boolean(isDone && phase === "frozen" && unavailable && unavailable !== msg("ended"));
  const hiddenKeys = hiddenExtraFieldKeys?.length ? new Set(hiddenExtraFieldKeys) : undefined;
  const visibleExtraFields = (doneState?.extraFields ?? []).filter(([key]) => !hiddenKeys?.has(key) && !hiddenKeys?.has(key.replace(/__custom$/,"")));
  const errorCount = Object.keys(errors).length;
  const showSubmittedBadge = !readOnly && phase === "submitted";

  const rootPart = part("root",`hc${disabled ? " hc-disabled" : ""}${skeleton ? " hc-skeleton" : ""}${className ? ` ${className}` : ""}`);
  return (
    <MediaPolicy click={imagePolicy==="click"} openImage={onOpenImage}><CardRenderContext.Provider value={ctxValue}>
      <div ref={cardRef} onClickCapture={e => {
        if (skeleton || streamingReply) { e.preventDefault(); e.stopPropagation(); return; }
        interrupt();
        e.currentTarget.dataset.interacted = "true";
      }} onKeyDownCapture={e => { interrupt(); e.currentTarget.dataset.interacted = "true"; }}
        onInputCapture={interrupt} data-streaming={skeleton ? "true" : undefined} aria-busy={skeleton || undefined} {...rootPart}>
        {sourceHeader}
        {hideHeader ? null : (
        <div {...part("header","hc-head")}>
          <div {...part("title","qt")} tabIndex={-1}>{skeleton && !record.card.header?.title ? <span className="hc-skeleton-title" aria-label={msg("writingCard")} /> : title}</div>
          {showSubmittedBadge ? <span className="hc-badge hc-badge-success hc-done-badge">{msg("submitted")}</span> : record.card.header?.badge ? <CardBadgeView badge={record.card.header.badge} /> : null}
          {doneState?.ended ? <span className="hob-tag hc-ended-tag">{msg("ended")}</span> : null}
        </div>
        )}
        {subtitle ? <CardMd className="qs" text={subtitle} inline /> : null}
        {blocked && !isDone && <div className="hc-unavailable" role="status">{disabledReason!.trim()}</div>}
        {showTopUnavailable ? <div className="hc-unavailable">{unavailable}</div> : null}
        <div {...part("body","hc-elements")}>
          <CardElementList edited={edited} streaming={skeleton} waitingForReply={streamingReply} settledFromStream={settledFromStream} blocked={blocked} elements={elements} applyDelta={applyFieldDelta} expired={doneState?.ended} readOnly={readOnly} values={displayValues} unmatchedValues={unmatchedValues} setValue={handleSetValue} errors={errors} disabled={disabled} canNavigate={canNavigate} isDone={isDone} keepSubmitOnDone={keepSubmitOnDone} quickChoice={isQuickChoice} chosenButton={doneState?.chosenButton} chosenActionId={doneState?.chosenActionId} submit={submit} openUrl={openUrl} formElements={bodyForm} formIncomplete={Boolean(bodyForm && disableIncompleteSubmit && !isFormComplete(bodyForm, values))} disableIncompleteSubmit={disableIncompleteSubmit} />
        </div>
        {skeleton && <StreamDots />}
        {!isDone && errorCount > 0 ? <div className="hc-error-summary" role="alert"><Icon name="alert" size={14} /><span>{msg("errorsSummary", { count: errorCount })}</span></div> : null}
        {visibleExtraFields.length ? <div className="hc-result-list">{visibleExtraFields.map(([key, value]) => <div className="hc-result-row" key={key}><span>{key}</span><b><CardValue value={value} /></b></div>)}</div> : null}
        {doneState?.unmatchedButtonText ? <div className="hc-result hc-done-result"><Icon name="check" size={15} /><span>{doneState.unmatchedButtonText}</span></div> : null}
        {showEndedReason ? <div className="hc-unavailable">{unavailable}</div> : null}
        {submitFailure ? <div className="hc-fail hc-fail-submit" role="alert">
          <Icon name="alert" size={14} />
          <span className="hc-fail-text">{submitFailure.text}</span>
          {submitFailure.final ? null : <button type="button" className="hc-fail-retry" disabled={busy||blocked||disabled} onClick={() => submitRetryRef.current?.()}>{msg("retry")}</button>}
        </div> : null}
        {saveFailure ? <div className="hc-fail hc-fail-save" role="alert">
          <Icon name="alert" size={14} />
          <span className="hc-fail-text">{saveFailure.text}</span>
          {saveFailure.final ? null : <button type="button" className="hc-fail-retry" disabled={busy} onClick={() => saveRetryRef.current?.()}>{msg("retry")}</button>}
        </div> : null}
        {record.feedback?.toast ? <div className={`hc-toast ${record.feedback.toast.type}`}>{record.feedback.toast.content}</div> : null}
        {busy ? <div className="hc-loading"><Icon name="spin" className="spin" size={14} />{msg("processing")}</div> : null}
      </div>
    </CardRenderContext.Provider></MediaPolicy>
  );
}

// A mounted card has no direction. Only an actual change starts panel motion.
function useDirectionalIndex(initial: number) {
  const [position, setPosition] = useState<{ index: number; direction?: "forward" | "back" }>({ index: initial });
  const move = (index: number) => setPosition(old => old.index === index ? old : {
    index, direction: index > old.index ? "forward" : "back",
  });
  return [position.index, move, position.direction] as const;
}

function NavigationFooter({ index, total, previous, onPrevious, disabled, children }: {
  index: number; total: number; previous: string; onPrevious: () => void; disabled: boolean; children: ReactNode;
}) {
  const part = usePart();
  const { msg } = useCardCtx();
  return <div {...part("footer", "hc-step-footer")}>
    <button type="button" className="hob-btn" disabled={!index || disabled} onClick={onPrevious}>{previous}</button>
    <span aria-live="polite">{msg("pageOf", { page: index + 1, total })}</span>
    {children}
  </div>;
}

function TabViews({ element, initial, ...props }: ElementProps & { element: CardTabs;initial?:number }) {
  const part=usePart();
  const { msg, title } = useCardCtx();
  const id = useId();
  const steps=initial!==undefined;
  const [index, select, direction] = useDirectionalIndex(initial ?? 0);
  const list = useRef<HTMLDivElement>(null);
  const { interactions } = useMotion();
  const animated = interactions.enabled && interactions.duration > 0;
  useBeforePaint(() => {
    const bar = list.current;
    if (!animated && bar) bar.scrollTo?.({ left: bar.scrollLeft, behavior: "instant" });
  }, [animated]);
  const [pill, setPill] = useState<{ x: number; width: number }>();
  const count = element.tabs.length;
  const active=Math.min(index,count-1);
  useBeforePaint(() => {
    const bar = list.current;
    if (!bar || steps || props.streaming) return;
    const selected = bar.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!selected) return;
    const measure = () => {
      const x = selected.offsetLeft, width = selected.offsetWidth;
      setPill(old => old?.x === x && old.width === width ? old : width ? { x, width } : undefined);
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(bar);
    bar.querySelectorAll('[role="tab"]').forEach(tab => observer.observe(tab));
    return () => observer.disconnect();
  }, [active, count, props.streaming, steps]);
  function revealTab(button: HTMLElement | null) {
    button?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: animated ? "auto" : "instant" });
  }
  function move(i: number) {
    select(i);
    revealTab(document.getElementById(`${id}-t${i}`));
  }
  return <div {...part(steps?"stepper":"tabs",steps?"hc-stepper":"hc-tabs")}>
    <div ref={list} className="hc-tablist" role="tablist" data-measured={pill ? true : undefined} data-siu-gesture="" aria-label={cardText(element.label) || title || msg("tabsLabel")}>
      {pill && <span aria-hidden="true" className="hc-tab-pill" style={{ width: pill.width, transform: `translateX(${pill.x}px)` }} />}
      {element.tabs.map(({ label }, i) => <button type="button" role="tab" {...part("tab")} data-reached={steps?i<=active:undefined} key={i} id={`${id}-t${i}`}
        tabIndex={active === i ? 0 : -1} aria-selected={active === i} aria-controls={`${id}-p${i}`}
        disabled={!props.canNavigate} onClick={() => move(i)} onFocus={e => revealTab(e.currentTarget)}
        onKeyDown={e => {
          const next = { Home: 0, End: count - 1, ArrowRight: (i + 1) % count, ArrowLeft: (i + count - 1) % count }[e.key];
          if (next === undefined) return;
          e.preventDefault(); select(next);
          document.getElementById(`${id}-t${next}`)?.focus();
        }}>{steps && <span>{i+1}</span>}{cardText(label)}</button>)}
    </div>
    {element.tabs.map((tab, i) => <div role="tabpanel" key={i} id={`${id}-p${i}`} tabIndex={0} aria-labelledby={`${id}-t${i}`} hidden={active !== i}>
      {active === i && <div className="hc-elements" data-direction={direction}><CardElementList {...props} elements={tab.elements} disabled /></div>}
    </div>)}
    {steps && <NavigationFooter index={active} total={count} previous={msg("previousStep")}
      onPrevious={() => move(active - 1)} disabled={!props.canNavigate}>
      <button type="button" className="hob-btn hob-btn-primary" disabled={active === count - 1 || !props.canNavigate}
        onClick={() => move(active + 1)}>{msg("nextStep")}</button>
    </NavigationFooter>}
  </div>;
}

function Study({ element, enabled }: { element: CardFlashcards; enabled: boolean }) {
  const part=usePart();
  const { msg } = useCardCtx();
  const [marks, setMarks] = useState<boolean[]>([]);
  const [motion, setMotion] = useState<"front" | "back" | "deal">();
  const back = motion === "back";
  const [hint, show] = useState(false);
  const face = useRef<HTMLButtonElement>(null);
  const index = marks.length, total = element.cards.length, current = element.cards[index];
  const review = element.cards.filter((_, i) => marks[i] === false);
  const hintId = useId();
  const reviewId = useId();
  const reset = () => { setMarks([]); setMotion("deal"); show(false); };
  const mark = (known: boolean) => {
    if (!back) return;
    setMarks([...marks, known]); setMotion("deal"); show(false);
    face.current?.focus();
  };
  return <section {...part("flashcards","hc-study")}>
    <div className="hc-between"><strong>{cardText(element.title)}</strong><span>{msg("pageOf", { page: Math.min(index + 1, total), total })}</span></div>
    <div className="hc-meter" role="progressbar" aria-valuemin={0} aria-valuenow={index} aria-valuemax={total} aria-label={msg("summary")}>
      <div style={{ width: `${100 * index / total}%` }} />
    </div>
    {current ? <>
      <div className="hc-deck">
        <button ref={face} type="button" disabled={!enabled} className="hc-face" data-motion={motion}
          onClick={() => setMotion(back ? "front" : "back")}>
          <span aria-live="polite">{cardText(back ? current.back : current.front)}</span><small>{msg("flip")}</small>
        </button>
      </div>
      {!back && current.hint && hint && <div className="hc-study-hint" id={hintId}>{cardText(current.hint)}</div>}
      {back && <div {...part("actions","hc-actions")}>{[false, true].map(k => <button type="button" key={String(k)} disabled={!enabled} className={k ? "hob-btn hob-btn-primary" : "hob-btn"} onClick={() => mark(k)}>{msg(k ? "known" : "learning")}</button>)}</div>}
    </> : <div className="hc-study-summary" role="status">
      <strong>{msg("summary")}</strong>
      <p>{msg("known")} {total - review.length} · {msg("learning")} {review.length}</p>
      {review.length > 0 && <>
        <strong id={reviewId}>{msg("reviewAgain")}</strong>
        <ul aria-labelledby={reviewId}>{review.map((card, i) => <li key={i}>{cardText(card.front)}</li>)}</ul>
      </>}
    </div>}
    <div className="hc-between hc-study-controls">
      {!back && current?.hint && <button type="button" className="hc-local" disabled={!enabled} aria-expanded={hint}
        aria-controls={hint ? hintId : undefined} onClick={() => show(!hint)}>{msg("showHint")}</button>}
      <button type="button" disabled={!enabled} className="hc-local" onClick={reset}>{msg("restart")}</button>
    </div>
  </section>;
}

function PanelGroup({ panels, ...props }: ElementProps & { panels: CardCollapsiblePanel[] }) {
  const { msg } = useCardCtx();
  const [open, setOpen] = useState(() => panels.map(p => !!p.expanded));
  const all = open.every(Boolean);
  const hasError = (e: CardElement): boolean => ("name" in e && !!e.name && !!props.errors[e.name]) || cardElementChildren(e).some(hasError);
  const failed = panels.findIndex(p => p.elements.some(hasError));
  useEffect(() => {
    if (failed >= 0) setOpen(prev => prev.map((v, i) => v || i === failed));
  }, [failed, props.errors]);
  return <div className="hc-accordion">
    {panels.length > 1 && panels[0].controls && <button type="button" disabled={!props.canNavigate} className="hc-local" onClick={() => setOpen(panels.map(() => !all))}>{msg(all ? "collapseAll" : "expandAll")}</button>}
    <div className="hc-accordion-items">
      {panels.map((p, i) => <CardDisclosure key={p.element_id ?? i} className="hc-collapse" open={open[i]} disabled={!props.canNavigate}
        label={<>{cardText(p.header.title)}{p.subtitle && <small>{cardText(p.subtitle)}</small>}</>} keepMounted
        onToggle={() => setOpen(open.map((v, j) => j === i ? !v : v))}>
        <div className="hc-collapse-body"><CardElementList elements={p.elements} {...props} /></div>
      </CardDisclosure>)}
    </div>
  </div>;
}

function Checklist({ element, ...props }: ElementProps & { element: CardChecklist }) {
  const { msg } = useCardCtx();
  const items = element.elements;
  const count = items.filter(e => props.values[e.name] === true).length;
  const total = items.length;
  const changed = items.some(e => (props.values[e.name] === true) !== !!e.checked);
  return <section className="hc-list">
    <div className="hc-between"><strong>{cardText(element.title)}</strong>
      {!props.expired && <span>{count === total && <Icon name="check" />} {count}/{total} · {Math.round(100 * count / total)}%</span>}
    </div>
    {!props.expired && <div className="hc-meter" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={count}
      aria-label={cardText(element.title) || msg("checklistProgress", { count, total })} aria-valuetext={msg("checklistProgress", { count, total })}>
      <div style={{ width: `${100 * count / total}%` }} />
    </div>}
    <CardElementList elements={items} {...props} />
    {!props.isDone && !props.readOnly && element.reset !== false && <button type="button" className="hc-local" disabled={props.disabled || !changed}
      onClick={() => props.applyDelta(Object.fromEntries(items.map(e => [e.name, !!e.checked])))}>{msg("restoreChecks")}</button>}
  </section>;
}

function NumericControl({ element: e, values, unmatchedValues, errors, setValue, disabled, isDone }: ElementProps & { element: CardSlider | CardRating }) {
  const part=usePart();
  const { msg } = useCardCtx();
  const id = useId();
  const [hover, setHover] = useState(0);
  const group = useRef<HTMLDivElement>(null);
  const raw = values[e.name];
  const value = typeof raw === "number" && !checkNumericFieldValue(e, raw, { strict: false }) ? raw : undefined;
  const error = errors[e.name], hint = cardText(e.hint);
  const aria = { "aria-labelledby": id, "aria-describedby": [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined,
    "aria-invalid": !!error, "aria-required": e.required };
  const change = (v: number | "") => { if (!disabled && v !== raw) setValue(e.name, v); };
  let control: ReactNode;
  if (e.tag === "slider") {
    const scale = sliderScale(e);
    if (!scale) return null;
    const { min, max, precision, steps } = scale;
    const index = value === undefined ? 0 : scale.index(value);
    const business = value?.toFixed(precision);
    const unit = cardText(e.unit);
    control = <>
      <div className="hc-reading">{business ?? msg("empty")} {business && <small>{unit}</small>}</div>
      {isDone ? value !== undefined && <div className="hc-meter"><div style={{ "--_siu-percent": `${100 * index / steps}%` } as React.CSSProperties} /></div> :
        <input type="range" style={{"--_siu-percent":`${100*index/steps}%`} as React.CSSProperties} {...aria} min={0} max={steps} step={1} disabled={disabled} value={index} aria-valuetext={`${business ?? ""} ${unit}`.trim()}
          onChange={ev => change(scale.value(ev.target.valueAsNumber))} onKeyDown={ev => {
            const page = Math.max(1, Math.round(steps / 10));
            const next = { Home: 0, End: steps, PageUp: index + page, PageDown: index - page, ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1 }[ev.key];
            if (next !== undefined) { ev.preventDefault(); change(scale.value(Math.min(steps, Math.max(0, next)))); }
          }} />}
      <div className="hc-between hc-hint"><span>{min.toFixed(precision)}</span><span>{max.toFixed(precision)}</span></div>
    </>;
  } else {
    const focus = (n: number) => group.current?.querySelectorAll("button")[n - 1]?.focus();
    control = <div className="hc-between hc-rating">
      <div {...(!isDone ? { ...aria, role: "radiogroup" } : {})} ref={group} className="hc-stars" onPointerLeave={() => setHover(0)}>
        {[1, 2, 3, 4, 5].map(n => {
          const star = <span aria-hidden="true" className={n <= (hover || value || 0) ? "filled" : ""}><Icon name="star" size={24} /></span>;
          return isDone ? <Fragment key={n}>{star}</Fragment> : <button type="button" key={n} role="radio" aria-checked={value === n}
            aria-label={msg("stars", { count: n })} disabled={disabled} tabIndex={(value ?? 1) === n ? 0 : -1}
            onPointerEnter={ev => { if (!disabled && ev.pointerType === "mouse") setHover(n); }} onClick={() => change(n)} onKeyDown={ev => {
              const next = { Home: 1, End: 5, ArrowRight: n % 5 + 1, ArrowDown: n % 5 + 1, ArrowLeft: (n + 3) % 5 + 1, ArrowUp: (n + 3) % 5 + 1 }[ev.key];
              if (next) { ev.preventDefault(); setHover(0); change(next); focus(next); }
            }}>{star}</button>;
        })}
      </div>
      <span className="hc-hint">{value ? `${value}/5` : msg("notRated")}</span>
      {!isDone && value && <button type="button" className="hc-local" disabled={disabled} onClick={() => { setHover(0); change(""); focus(1); }}>{msg("clearRating")}</button>}
    </div>;
  }
  return <div {...part(e.tag,`hc-field hc-numeric${error ? " has-error" : ""}`)}>
    <span className="hc-label" id={id}><span>{cardText(e.label)}{e.required && !isDone && <b>*</b>}</span></span>
    {hint && <span id={`${id}-hint`} className="hc-hint">{hint}</span>}{control}
    {unmatchedValues[e.name] !== undefined && <CardValue value={unmatchedValues[e.name]} />}
    {error && <span className="hc-error" id={`${id}-error`} role="alert">{error}</span>}
  </div>;
}

function PagedForm({ fields, ...props }: ElementProps & { fields: any[] }) {
  const { msg } = useCardCtx();
  const [page, go, direction] = useDirectionalIndex(0);
  const [attempted, attempt] = useState(false);
  const question = useRef<HTMLDivElement>(null);
  const pages = fields.slice(0, -1);
  const total = pages.length, current = pages[page], last = page === total - 1;
  const errors = { ...validateElements(pages, props.values, msg), ...props.errors };
  const firstError = pages.findIndex(q => errors[q.name]);
  const focus = () => question.current?.querySelector<HTMLElement>(".hc-custom-input,input,textarea,button:not(:disabled)")?.focus();
  const mounted = useRef(false);
  useEffect(() => {
    if (mounted.current) focus();
    mounted.current = true;
  }, [page]);
  useEffect(() => {
    const index = pages.findIndex(q => props.errors[q.name]);
    if (index >= 0) { go(index); attempt(true); }
  }, [props.errors]);
  const move = (i: number) => { go(i); attempt(false); };
  const advance = () => {
    if (props.disabled || !current) return;
    const invalid = last ? firstError : errors[current.name] ? page : -1;
    if (invalid >= 0) { go(invalid); attempt(true); requestAnimationFrame(focus); return; }
    if (last) props.submit(fields.at(-1), fields);
    else move(page + 1);
  };
  if (!current) return null;
  const issue = attempted && errors[current.name];
  return <form className="hc-form hc-pages" noValidate onSubmit={ev => { ev.preventDefault(); advance(); }}
    onKeyDown={ev => {
      if (ev.key !== "Enter" || ev.defaultPrevented || ev.nativeEvent.isComposing || !(ev.target instanceof HTMLInputElement) || ["checkbox", "range"].includes(ev.target.type)) return;
      ev.preventDefault(); advance();
    }}>
    <div ref={question} key={page} data-direction={direction}>
      <CardElementView element={current} {...props} formElements={fields} errors={issue ? { [current.name]: issue } : props.errors} />
    </div>
    {last && firstError >= 0 && firstError < page && <button type="button" className="hc-local" onClick={() => { go(firstError); attempt(true); }}>{msg("fixPage", { page: firstError + 1 })}</button>}
    <NavigationFooter index={page} total={total} previous={msg("previous")} onPrevious={() => move(page - 1)} disabled={props.disabled}>
      {last ? <CardElementView element={fields.at(-1)} {...props} submit={advance} formElements={fields} formIncomplete={props.disableIncompleteSubmit && firstError >= 0} /> :
        <button type="button" className="hob-btn hob-btn-primary" disabled={props.disabled} onClick={advance}>{msg("next")}</button>}
    </NavigationFooter>
  </form>;
}

function EmbeddedButton({ button, ...props }: ElementProps & { button: any }) {
  const action = cardButtonAction(button);
  const invalid = (action.kind === "link" && (!safeHttps(action.url) || button.form_action_type || button.action_id)) ||
    button.behaviors?.length > 1 || button.behaviors?.some((b: any) => b.type === "open_url" && !safeHttps(b.default_url));
  return <CardElementView element={invalid ? { ...button, invalid_url: "" } : button} {...props} openUrl={url => { if (safeHttps(url)) props.openUrl(url); }} />;
}
function Score({ value }: { value: number }) {
  return <span className="hc-score"><Icon name="star" size={15} /> {value}/5</span>;
}
function TipDot({ index }: { index: number }) {
  return <span className="hc-tip-dot" style={{ "--_siu-color": SHARE_COLORS[index % SHARE_COLORS.length] } as React.CSSProperties} />;
}
function RangeView({ element }: { element: import("../types.js").CardRangeBars }) {
  const part=usePart();
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const { items } = element;
  let min = Math.min(...items.map(row => row.min)), max = Math.max(...items.map(row => row.max));
  if (min === max) { const pad = Math.max(1, Math.abs(min) * .05); min -= pad; max += pad; }
  const domain = tidyTrendDomain({ min, max });
  const span = domain.max - domain.min;
  const position = (x: number) => `${100 * (x - domain.min) / span}%`;
  const rough = (max - min) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 5, 10].find(n => n * power >= rough)! * power;
  const length = Math.round(span / step) + 1;
  const ticks = Array.from({ length }, (_, i) => Number((domain.min + i * step).toPrecision(12)));
  const indices = rangeLabelIndices(ticks, width);
  const value = (i: number) => `${items[i].min} – ${items[i].max} ${cardText(element.unit)}`.trim();
  const probe = useChartTooltip(items.length, i => <><TipDot index={0} />{cardText(items[i].label)} · {value(i)}</>);
  return <div {...part("chart","hc-bars hc-range")} ref={ref}>
    {probe.tip}{element.title && <div className="hc-bars-title">{cardText(element.title)}</div>}
    <div className="hc-bars-list">{items.map((row, i) => <div className="hc-bars-row" key={i} {...probe.control(i)}>
      <div className="hc-bars-head"><span className="hc-bars-name">{cardText(row.label)}</span><span className="hc-bars-value">{value(i)}</span></div>
      {row.note && <div className="hc-bars-note">{cardText(row.note)}</div>}
      <div className="hc-bars-track">
        {domain.min < 0 && domain.max > 0 && <span className="hc-bars-zero" style={{ left: position(0) }} />}
        <span className={`hc-bars-fill${row.min === row.max ? " hc-range-point" : ""}`} style={{ left: position(row.min), width: `${100 * (row.max - row.min) / span}%` }} />
      </div>
    </div>)}</div>
    <div className="hc-range-axis">{indices.map(i => <span key={i}
      style={i === length - 1 ? { right: 0 } : { left: `${i * 100 / (length - 1)}%` }}>{ticks[i]}</span>)}</div>
  </div>;
}
