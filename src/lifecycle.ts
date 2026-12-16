import { flattenCard, isCardField } from "./card-tree.js";
import { cardIsQuickChoice, CUSTOM_OPTION_VALUE, type ReplySegment } from "./inline-cards.js";
import { checkNumericFieldValue } from "./numeric-fields.js";
import type {
  Card,
  CardActionDescriptor,
  CardActionRequest,
  CardActionResult,
  CardElement,
  CardState,
  CardValuesRequest,
} from "./types.js";
import { describeCardActions } from "./validate.js";

/** Lifecycle phase of a parsed/rendered card. */
export type CardPhase = "streaming" | "editable" | "submitted" | "frozen" | "degraded";

/** Minimal card segment shape accepted by `cardPhase`. */
export type CardPhaseSegment = Pick<
  Extract<ReplySegment, { type: "card" }>,
  "streaming" | "closed" | "interactionBroken" | "degraded" | "replyStreaming"
>;

export interface CardPhaseOptions {
  /** True while the surrounding reply is still streaming. */
  streaming?: boolean;
  /** True while the host holds this card in its streaming look (e.g. during repair). */
  held?: boolean;
  /** Zero-based card indices held by the host; paired with `cardIndex`. */
  holdCards?: readonly number[];
  /** Zero-based card index within the reply, used together with `holdCards`. */
  cardIndex?: number;
}

/**
 * Determines the current lifecycle phase of a card from its parsed segment,
 * optional stateful record, and streaming/hold options.
 */
export function cardPhase(
  segment: CardPhaseSegment | null | undefined,
  record?: (Partial<CardState> & Pick<CardState, "status">) | null,
  options?: CardPhaseOptions,
): CardPhase {
  const held = Boolean(
    options?.held ||
    (options?.cardIndex !== undefined && options.holdCards?.includes(options.cardIndex)),
  );
  if (held || options?.streaming || segment?.streaming || segment?.replyStreaming) {
    return "streaming";
  }
  if (segment?.degraded || segment?.interactionBroken) {
    return "degraded";
  }
  const unavailable = Boolean(record?.feedback?.unavailable?.trim());
  if (record?.status === "done") {
    if (!record.result || record.result.action?.kind === "ended" || unavailable) {
      return "frozen";
    }
    return "submitted";
  }
  if (unavailable) {
    return "frozen";
  }
  return "editable";
}

function isRecordObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cardText(value: unknown): string {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && !Array.isArray(value) && typeof (value as { content?: unknown }).content === "string") {
    return (value as { content: string }).content;
  }
  return "";
}

function cardElements(card: Card): CardElement[] {
  return flattenCard(card.body.elements);
}

function cardField(card: Card, name: string | undefined): { label: string; element?: CardElement } | undefined {
  if (!name) return undefined;
  const element = cardElements(card).find((item) => isCardField(item) && item.name === name);
  if (!element) return undefined;
  const raw = element as unknown as { label?: unknown; text?: unknown };
  return { label: cardText(raw.label) || cardText(raw.text) || name, element };
}

function cardOption(card: Card, name: string | undefined, selected: unknown, locale: "zh" | "en" = "zh"): string {
  const field = cardField(card, name)?.element as unknown as { options?: { text?: unknown; value?: unknown }[] } | undefined;
  const values = Array.isArray(field?.options) ? field.options : [];
  const selectedValues = Array.isArray(selected) ? selected : [selected];
  const sep = locale === "en" ? ", " : "、";
  const empty = locale === "en" ? "(empty)" : "（没填）";
  const labels = selectedValues
    .map((value) => values.find((option) => option.value === value)?.text)
    .map(cardText)
    .filter(Boolean);
  return labels.length
    ? labels.join(sep)
    : selectedValues.map((value) => (value == null ? empty : String(value))).join(sep);
}

function cardDefaultValues(card: Card): Record<string, unknown> {
  const values: Record<string, unknown> = {};
  for (const element of cardElements(card)) {
    const raw = element as unknown as Record<string, unknown>;
    if (typeof raw.name !== "string" || !raw.name) continue;
    if (element.tag === "input" && raw.default_value !== undefined) values[raw.name] = raw.default_value;
    else if (element.tag === "select_static" && raw.initial_option !== undefined) values[raw.name] = raw.initial_option;
    else if (element.tag === "multi_select_static" && Array.isArray(raw.initial_options)) values[raw.name] = [...raw.initial_options];
    else if (element.tag === "date_picker" || element.tag === "picker_time" || element.tag === "picker_datetime") {
      const init = raw.initial_date ?? raw.initial_time ?? raw.initial_datetime;
      if (init !== undefined) values[raw.name] = init;
    } else if (element.tag === "checker") values[raw.name] = element.checked ?? false;
    else if (element.tag === "slider") values[raw.name] = element.default_value ?? element.min ?? 0;
    else if (element.tag === "rating") values[raw.name] = element.default_value ?? "";
  }
  return values;
}

/** Clear stale `<field>__custom` values once a single-select leaves `__custom__`. */
function pruneStaleCustomValues(card: Card, values: Record<string, unknown>, editedAt?: Record<string, string>): boolean {
  let removed = false;
  for (const element of cardElements(card)) {
    if (element.tag !== "select_static" || !element.allow_custom || typeof element.name !== "string" || !element.name) continue;
    const customKey = `${element.name}__custom`;
    if (values[element.name] !== CUSTOM_OPTION_VALUE) {
      if (Object.prototype.hasOwnProperty.call(values, customKey)) {
        delete values[customKey];
        removed = true;
      }
      if (editedAt && Object.prototype.hasOwnProperty.call(editedAt, customKey)) {
        delete editedAt[customKey];
      }
    }
  }
  return removed;
}

function isFieldValueEmpty(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === "string") return value.trim() === "";
  if (Array.isArray(value)) return value.length === 0;
  return false;
}

function isValidDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return dt.getUTCFullYear() === year && dt.getUTCMonth() === month - 1 && dt.getUTCDate() === day;
}

function isValidTime(value: string): boolean {
  const match = /^(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(value);
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = match[3] !== undefined ? Number(match[3]) : 0;
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59 && second >= 0 && second <= 59;
}

function isValidDateTime(value: string): boolean {
  const match = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)$/.exec(value);
  if (!match) return false;
  return isValidDate(match[1]!) && isValidTime(match[2]!);
}

function validateCardFieldValue(card: Card, name: string, value: unknown, options: { strict?: boolean } = {}): string | undefined {
  const strict = Boolean(options.strict);
  if (name.endsWith("__custom")) {
    const baseName = name.slice(0, -8);
    const base = cardField(card, baseName)?.element;
    if (!base || base.tag !== "select_static" || !base.allow_custom) return `Field "${name}" does not exist`;
    if (typeof value !== "string") return `Field "${name}" must be a string`;
    return undefined;
  }
  const element = cardField(card, name)?.element;
  if (!element) return `Field "${name}" does not exist`;
  switch (element.tag) {
    case "slider":
    case "rating": {
      const error = checkNumericFieldValue(element, value, { strict });
      if (!error) return undefined;
      const reasons = {
        required: "is required",
        number: "must be a number",
        range: "is out of range",
        step: "is not on a valid step",
      };
      return `Field "${name}" ${reasons[error]}`;
    }
    case "checker":
      if (typeof value !== "boolean") return `Field "${name}" must be a boolean`;
      return undefined;
    case "multi_select_static": {
      if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
        return `Field "${name}" must be an array of strings`;
      }
      const allowed = new Set(element.options.map((opt) => opt.value));
      for (const item of value) {
        if (!allowed.has(item)) return `Field "${name}" contains invalid option: ${item}`;
      }
      if (strict && element.required && value.length === 0) return `Field "${name}" is required`;
      return undefined;
    }
    case "select_static":
    case "overflow": {
      if (typeof value !== "string") return `Field "${name}" must be a string`;
      if (value === "") {
        if (strict && element.tag === "select_static" && element.required) return `Field "${name}" is required`;
        return undefined;
      }
      if (value === CUSTOM_OPTION_VALUE) {
        if (element.tag === "select_static" && element.allow_custom) return undefined;
        return `Field "${name}" does not allow custom options`;
      }
      if (!element.options.some((opt) => opt.value === value)) {
        return `Field "${name}" has no option: ${value}`;
      }
      return undefined;
    }
    case "date_picker":
      if (typeof value !== "string") return `Field "${name}" must be a string`;
      if (value === "") return strict && element.required ? `Field "${name}" is required` : undefined;
      if (!isValidDate(value)) return `Field "${name}" must be a valid date (YYYY-MM-DD)`;
      return undefined;
    case "picker_time":
      if (typeof value !== "string") return `Field "${name}" must be a string`;
      if (value === "") return strict && element.required ? `Field "${name}" is required` : undefined;
      if (!isValidTime(value)) return `Field "${name}" must be a valid time (HH:MM)`;
      return undefined;
    case "picker_datetime":
      if (typeof value !== "string") return `Field "${name}" must be a string`;
      if (value === "") return strict && element.required ? `Field "${name}" is required` : undefined;
      if (!isValidDateTime(value)) return `Field "${name}" must be a valid datetime`;
      return undefined;
    case "input":
      if (element.input_type === "number") {
        if (value === "") return strict && element.required ? `Field "${name}" is required` : undefined;
        let num: number;
        if (typeof value === "number") num = value;
        else if (typeof value === "string" && value.trim() !== "") num = Number(value);
        else return `Field "${name}" must be a number`;
        if (!Number.isFinite(num)) return `Field "${name}" must be a number`;
        if (element.min !== undefined && num < element.min) return `Field "${name}" must be at least ${element.min}`;
        if (element.max !== undefined && num > element.max) return `Field "${name}" must be at most ${element.max}`;
        return undefined;
      }
      if (typeof value !== "string") return `Field "${name}" must be a string`;
      if (value.trim() === "") return strict && element.required ? `Field "${name}" is required` : undefined;
      if (element.max_length !== undefined && [...value].length > element.max_length) {
        return `Field "${name}" must be at most ${element.max_length} characters`;
      }
      if (strict && element.min_length !== undefined && [...value].length < element.min_length) {
        return `Field "${name}" must be at least ${element.min_length} characters`;
      }
      return undefined;
    default:
      return `Field "${name}" cannot be modified`;
  }
}

function validateCardSubmitRequired(card: Card, combined: Record<string, unknown>): string | undefined {
  for (const element of cardElements(card).filter(isCardField)) {
    const raw = element as unknown as { name?: unknown; required?: boolean };
    if (typeof raw.name !== "string" || !raw.name) continue;
    const name = raw.name;
    const val = combined[name];
    if (element.tag === "select_static" && val === CUSTOM_OPTION_VALUE) {
      if (raw.required && isFieldValueEmpty(combined[`${name}__custom`])) {
        return `Field "${name}" requires custom text`;
      }
    }
    if (val === undefined) {
      if (raw.required) return `Field "${name}" is required`;
      continue;
    }
    const err = validateCardFieldValue(card, name, val, { strict: true });
    if (err) return err;
  }
  return undefined;
}

function resolveCardAction(
  card: Card,
  record: Pick<CardState, "actions">,
  input: CardActionRequest,
  overrideActions?: readonly CardActionDescriptor[],
): CardActionDescriptor | undefined {
  const actions = overrideActions ?? record.actions ?? describeCardActions(card);
  const action = input.action;
  const requestedId =
    typeof input.action_id === "string" && input.action_id.trim()
      ? input.action_id.trim()
      : typeof action.action_id === "string" && action.action_id.trim()
        ? action.action_id.trim()
        : undefined;
  if (requestedId) return actions.find((item) => item.id === requestedId);

  const tag = typeof action.tag === "string" ? action.tag : "";
  if (tag === "button") {
    const buttons = actions.filter((item) => item.kind === "button");
    if (!buttons.length) return undefined;
    const actionName = typeof action.action === "string" && action.action.trim() ? action.action.trim() : undefined;
    const elementId = typeof action.element_id === "string" && action.element_id.trim() ? action.element_id.trim() : undefined;
    const buttonText =
      typeof input.button_text === "string" && input.button_text.trim()
        ? input.button_text.trim()
        : typeof action.text === "string" && action.text.trim()
          ? action.text.trim()
          : undefined;
    let matches = buttons;
    if (elementId) matches = matches.filter((item) => item.elementId === elementId);
    if (actionName) matches = matches.filter((item) => item.actionName === actionName);
    if (buttonText) matches = matches.filter((item) => item.label === buttonText);
    return matches.length === 1 ? matches[0] : undefined;
  }
  if (tag === "select_static") {
    const name = typeof action.name === "string" ? action.name : undefined;
    const rawValue = action.option ?? action.value;
    if (typeof rawValue !== "string") return undefined;
    return actions.find((item) => item.kind === "choice" && (!name || item.fieldName === name) && item.optionValue === rawValue);
  }
  return undefined;
}

export interface ApplyCardValuesOptions {
  /** ISO timestamp for `valuesUpdatedAt`, `valuesEditedAt`, and `updatedAt`. Defaults to `new Date().toISOString()`. */
  now?: string;
}

export type ApplyCardValuesResult =
  | { record: CardState }
  | { conflict: CardState };

/**
 * Applies a silent draft field update (`onValuesChange`) to an open card record.
 * Returns `{ conflict: record }` if the card is already done or its version has moved ahead.
 */
export function applyCardValues(
  record: CardState,
  card: Card,
  req: CardValuesRequest,
  options?: ApplyCardValuesOptions,
): ApplyCardValuesResult {
  if (record.status !== "open") return { conflict: record };
  const currentVersion = record.version ?? 0;
  if (req.version !== undefined && req.version !== currentVersion) {
    return { conflict: record };
  }
  const now = options?.now ?? new Date().toISOString();
  const nextValues: Record<string, unknown> = { ...(record.values ?? {}) };
  const nextEditedAt: Record<string, string> = { ...(record.valuesEditedAt ?? {}) };

  if (isRecordObject(req.values)) {
    for (const [key, value] of Object.entries(req.values)) {
      if (validateCardFieldValue(card, key, value, { strict: false }) !== undefined) continue;
      nextValues[key] = value;
      nextEditedAt[key] = now;
    }
  }
  pruneStaleCustomValues(card, nextValues, nextEditedAt);

  const nextRecord: CardState = {
    ...record,
    version: currentVersion + 1,
    values: nextValues,
    valuesUpdatedAt: now,
    valuesEditedAt: nextEditedAt,
    updatedAt: now,
  };
  return { record: nextRecord };
}

export interface ApplyCardActionOptions {
  /** ISO timestamp for `valuesSeenAt` and `updatedAt`. Defaults to `new Date().toISOString()`. */
  now?: string;
  /** Optional precomputed action descriptors (defaults to `record.actions ?? describeCardActions(card)`). */
  actions?: readonly CardActionDescriptor[];
  /**
   * Optional predicate allowing a host to accept an older client version when every
   * intermediate version came from the same `clientId`.
   */
  isSameClientVersion?: (clientVersion: number, currentVersion: number, clientId?: string) => boolean;
}

export type ApplyCardActionResult =
  | { record: CardState }
  | { conflict: CardState }
  | { error: string };

/**
 * Validates and applies a user action (`onAction`) to an open card record,
 * transitioning it to `status: "done"` with the resolved `result` and `version + 1`.
 */
export function applyCardAction(
  record: CardState,
  card: Card,
  req: CardActionRequest,
  options?: ApplyCardActionOptions,
): ApplyCardActionResult {
  if (record.status !== "open") return { conflict: record };
  if (!req || !isRecordObject(req.action)) return { error: "Invalid card action" };
  if (req.form_value !== undefined && !isRecordObject(req.form_value)) return { error: "Invalid card field values" };
  if (req.action_id !== undefined && typeof req.action_id !== "string") return { error: "Invalid card action_id" };
  if (req.version !== undefined && (typeof req.version !== "number" || !Number.isInteger(req.version) || req.version < 0)) {
    return { error: "Invalid card version" };
  }

  const currentVersion = record.version ?? 0;
  if (req.version !== undefined && req.version !== currentVersion) {
    const clientId = typeof req.clientId === "string" && req.clientId.trim() ? req.clientId.trim() : undefined;
    if (!options?.isSameClientVersion?.(req.version, currentVersion, clientId)) {
      return { conflict: record };
    }
  }

  const action = req.action;
  const tag = typeof action.tag === "string" ? action.tag : "";
  const name = typeof action.name === "string" ? action.name : undefined;
  const fields = req.form_value;
  const descriptor = resolveCardAction(card, record, req, options?.actions);
  if (!descriptor) return { error: "Card action does not exist" };
  if (descriptor.kind === "button" && tag && tag !== "button") return { error: "Invalid card action type" };
  if (descriptor.kind === "choice") {
    if (tag && tag !== "select_static") return { error: "Invalid card action type" };
    if (name && descriptor.fieldName && name !== descriptor.fieldName) return { error: "Card action field does not exist" };
    const givenOpt = action.option ?? action.value;
    if (givenOpt !== undefined && givenOpt !== descriptor.optionValue) return { error: "Card action option does not match" };
  }

  if (fields) {
    for (const [fieldName, fieldVal] of Object.entries(fields)) {
      const err = validateCardFieldValue(card, fieldName, fieldVal, { strict: false });
      if (err) return { error: err };
    }
  }

  const now = options?.now ?? new Date().toISOString();
  const hasExplicitActions = Boolean(record.actions || options?.actions);
  let result: CardActionResult;
  let mergedValues: Record<string, unknown> | undefined = record.values;

  if (descriptor.kind === "button") {
    const buttonText = descriptor.label || "提交";
    const defaults = cardDefaultValues(card);
    // When version and a full form_value snapshot are supplied, trust the client's visible snapshot.
    const combined: Record<string, unknown> =
      req.version !== undefined && fields !== undefined
        ? { ...fields }
        : { ...defaults, ...(record.values ?? {}), ...(fields ?? {}) };
    pruneStaleCustomValues(card, combined);
    if (descriptor.submit) {
      const submitError = validateCardSubmitRequired(card, combined);
      if (submitError) return { error: submitError };
    }
    const hasFields = Object.keys(combined).length > 0 || cardElements(card).some(isCardField);
    const resultMeta = {
      ...(hasExplicitActions ? { actionId: descriptor.id } : {}),
      buttonText,
      ...(descriptor.itemTitle ? { itemTitle: descriptor.itemTitle } : {}),
      ...(descriptor.actionName ? { actionName: descriptor.actionName } : {}),
    };
    if (hasFields) {
      mergedValues = combined;
      result = { action, ...resultMeta, fields: combined, values: combined };
    } else {
      result = { action, ...resultMeta };
    }
  } else if (descriptor.kind === "choice" && cardIsQuickChoice(card)) {
    const fieldName = descriptor.fieldName ?? name;
    const field = cardField(card, fieldName);
    if (!field) return { error: "Card action field does not exist" };
    const rawValue = descriptor.optionValue!;
    const isCustom = rawValue === CUSTOM_OPTION_VALUE;
    const customRaw =
      isCustom && fieldName
        ? fields && Object.prototype.hasOwnProperty.call(fields, `${fieldName}__custom`)
          ? fields[`${fieldName}__custom`]
          : record.values?.[`${fieldName}__custom`]
        : undefined;
    const customText = typeof customRaw === "string" ? customRaw.trim() : "";
    if (isCustom && !customText) return { error: "Custom option text is required" };
    const selected = isCustom ? customText : cardOption(card, fieldName, rawValue, "zh");
    const nextVals: Record<string, unknown> = { ...(record.values ?? {}) };
    if (fieldName) {
      nextVals[fieldName] = rawValue;
      if (isCustom) nextVals[`${fieldName}__custom`] = customText;
      else delete nextVals[`${fieldName}__custom`];
    }
    mergedValues = fieldName ? nextVals : record.values;
    result = {
      action,
      ...(hasExplicitActions ? { actionId: descriptor.id } : {}),
      fields: fieldName ? { [fieldName]: selected } : undefined,
      values: fieldName
        ? isCustom
          ? { [fieldName]: CUSTOM_OPTION_VALUE, [`${fieldName}__custom`]: customText }
          : { [fieldName]: rawValue }
        : undefined,
    };
  } else {
    return { error: "Invalid card action type" };
  }

  const nextRecord: CardState = {
    ...record,
    version: currentVersion + 1,
    status: "done",
    ...(mergedValues ? { values: mergedValues } : {}),
    valuesSeenAt: now,
    result,
    updatedAt: now,
  };
  return { record: nextRecord };
}
