import { FIELD_TAGS } from "./card-tree.js";
import { decimal, sliderScale, checkNumericFieldValue } from "./numeric-fields.js";

export const CARD_ICONS = [
  "check", "alert", "clock", "user", "doc", "file", "star", "info",
  "folder", "table", "code", "globe", "mail", "cal", "bell", "lock", "key", "server", "chart", "tasks", "image", "dl", "retry", "book", "term", "bulb", "layers", "archive", "storage", "backup",
] as const;
export const MAX_CARD_BYTES = 100 * 1024;
export const MAX_CARD_ELEMENTS = 200;
export const extensions = ["tabs", "carousel", "collage", "flashcards", "stats", "checklist", "range_bars", "slider", "rating"];
const display = new Set(["markdown", "div", "hr", "img", "table", "badge", "stat", "stats", "progress", "share", "trend", "bars", "range_bars", "timeline", "item", "callout"]);

export function safeHttps(value: unknown): value is string {
  if (typeof value !== "string" || !/^https:\/\/[^/?#]/i.test(value) || /[\s\\\x00-\x1f\x7f-\x9f]/.test(value) || /^https:\/\/[^/?#]*@/i.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch { return false; }
}
export function validName(name: unknown): name is string {
  return typeof name === "string" && !!name && name.trim() === name && [...name].length <= 64 &&
    !/[\x00-\x1f\x7f-\x9f]|__custom$/.test(name) && !["__proto__", "constructor", "prototype"].includes(name);
}
export const validScore = (n: unknown): n is number => decimal(n, 1) && n >= 0 && n <= 5;

type Obj = Record<string, any>;
const object = (x: unknown): x is Obj => !!x && typeof x === "object" && !Array.isArray(x);
const text = (x: unknown) => typeof x === "string" ? x : object(x) && ["plain_text", "lark_md"].includes(x.tag) && typeof x.content === "string" ? x.content as string : undefined;
const short = (x: unknown, limit = Infinity) => !!text(x)?.trim() && [...text(x)!].length <= limit;
const only = (obj: Obj, keys: string) => Object.keys(obj).every(k => keys.split(" ").includes(k));
const isDisplay = (v: Obj) => display.has(v?.tag) && v.button === undefined && v.behaviors === undefined;
const badge = (v: unknown) => object(v) && short(v.text) && (v.tone === undefined || ["active", "success", "neutral", "warning", "danger"].includes(v.tone));
const cell = (v: unknown) => v == null || ["string", "number", "boolean"].includes(typeof v) || (object(v) && (
  text(v) !== undefined || (v.tag === "badge" && badge(v)) || (v.tag === "text_with_badges" && Array.isArray(v.parts) && v.parts.every((p: any) => typeof p === "string" || (p?.tag === "badge" && badge(p))))));

/** Context and resource checks shared by the tolerant reader and the JSON validator.
 * Old leaf formats still go through validateElement in validate.ts. */
export function checkExtensions(elements: unknown[], plugin = false) {
  let count = 0;
  const names = new Map<string, boolean>();
  const ids = new Set<string>();
  const fail = (path: string, code = "invalid_nesting") => ({ path, code });
  type Problem = ReturnType<typeof fail> | undefined;
  const id = (v: unknown) => {
    if (v === undefined) return true;
    if (typeof v !== "string" || !v.trim() || ids.has(v.trim())) return false;
    ids.add(v.trim());
    return true;
  };
  function embedded(v: any, path: string): Problem {
    if (!object(v) || v.tag !== "button" || !short(v.text) || (v.form_action_type !== undefined && v.form_action_type !== "submit")) return fail(path);
    if (v.invalid_url !== undefined && (typeof v.invalid_url !== "string" || v.behaviors !== undefined || v.form_action_type !== undefined || v.action_id !== undefined)) return fail(path);
    if (v.behaviors !== undefined) {
      if (!Array.isArray(v.behaviors) || v.behaviors.length > 1) return fail(path + ".behaviors");
      if (v.behaviors.length) {
        const b = v.behaviors[0];
        if (b?.type === "open_url") {
          if (!safeHttps(b.default_url)) return fail(path + ".behaviors[0].default_url", "invalid_url");
          if (!only(b, "type default_url") || v.action_id !== undefined || v.form_action_type !== undefined) return fail(path);
        } else if (b?.type !== "callback" || !only(b, "type value") || (b.value !== undefined && !object(b.value))) return fail(path + ".behaviors[0]");
      }
    }
  }
  function walk(v: unknown, path: string, parent = "", depth = 1): Problem {
    if (++count > MAX_CARD_ELEMENTS) return fail(path, "limit_exceeded");
    if (!object(v)) return;
    const tag = v.tag;
    const root = !parent;
    const paged = tag === "form" && v.paged === true;
    const action = tag === "callout" && v.button !== undefined;
    const numeric = tag === "slider" || tag === "rating";
    const field = numeric || parent === "checklist" || parent === "paged";
    if ((extensions.includes(tag) || paged || action || v.controls !== undefined || (tag === "collapsible_panel" && v.subtitle !== undefined)) && depth > 4) return fail(path, "limit_exceeded");
    if (["tabs", "carousel", "collage", "flashcards"].includes(tag) && !root) return fail(path);
    if (tag === "stats" && !root && parent !== "tab") return fail(path);
    if (tag === "checklist" && !root && !(parent === "form" && depth === 2)) return fail(path);
    if ((numeric || action) && !root && !(depth === 2 && ["form", "paged", "collapsible_panel"].includes(parent))) return fail(path);
    if (plugin && (numeric || tag === "checklist") && parent !== "form") return fail(path);
    if (FIELD_TAGS.has(tag)) {
      if (field && !validName(v.name)) return fail(path + ".name", "invalid_field_name");
      if (v.name !== undefined) {
        if (names.has(v.name) && (field || names.get(v.name))) return fail(path + ".name", "invalid_field_name");
        names.set(v.name, field);
      }
      if (field && !short(tag === "checker" ? v.text : v.label)) return fail(path + ".label");
    }
    if (tag === "button" && !id(v.action_id)) return fail(path + ".action_id");
    if (tag === "select_static" && Array.isArray(v.options) && (!id(v.custom_action_id) || v.options.some((o: any) => !id(o?.action_id)))) return fail(path + ".options");
    if (v.hint !== undefined && (text(v.hint) === undefined || [...text(v.hint)!].length > 160)) return fail(path + ".hint");
    if (extensions.includes(tag)) {
      for (const key of ["title", "unit", "label"]) if (v[key] !== undefined && text(v[key]) === undefined) return fail(path + "." + key);
    }
    if (numeric) {
      const code = tag === "rating" ? "invalid_rating" : "invalid_slider";
      if (!only(v, "tag element_id name label hint default_value required" + (tag === "slider" ? " min max step unit" : "")) ||
          (v.required !== undefined && typeof v.required !== "boolean") || (tag === "slider" && !sliderScale(v)) ||
          (v.default_value !== undefined && (typeof v.default_value !== "number" || checkNumericFieldValue({ tag, ...v }, v.default_value, { strict: true })))) return fail(path, code);
    }
    if ((tag === "stat" || tag === "callout") && v.badge !== undefined && !badge(v.badge)) return fail(path + ".badge");
    if (tag === "stat" && v.icon !== undefined && !CARD_ICONS.includes(v.icon)) return fail(path + ".icon");
    if (tag === "item") {
      if (v.rating !== undefined && (!validScore(v.rating) || [v.button, v.value, v.badge].some(x => x !== undefined))) return fail(path + ".rating", "invalid_rating");
      if ((v.value_sub !== undefined && (text(v.value_sub) === undefined || v.value === undefined)) ||
          (v.value_tone !== undefined && (!['good','bad','neutral'].includes(v.value_tone) || v.value === undefined))) return fail(path + ".value");
      if (v.button && !id(v.button.action_id)) return fail(path + ".button.action_id");
    }
    if (action) return embedded(v.button, path + ".button") ?? walk(v.button, path + ".button", tag, depth + 1);
    if (tag === "collapsible_panel" && ((v.controls !== undefined && typeof v.controls !== "boolean") || (v.subtitle !== undefined && text(v.subtitle) === undefined))) return fail(path);
    if (tag === "form" && v.paged !== undefined && typeof v.paged !== "boolean") return fail(path + ".paged", "invalid_paging");
    if (paged) {
      const pages = v.elements;
      if (!root || elements.at(-1) !== v || !elements.slice(0, -1).every(e => isDisplay(e as Obj)) || !Array.isArray(pages) || pages.length < 3 || pages.length > 21 || !short(v.name)) return fail(path, "invalid_paging");
      const last = pages.at(-1);
      if (last?.form_action_type !== "submit" || embedded(last, path) || pages.slice(0, -1).some((q: any) => !FIELD_TAGS.has(q?.tag) || q.tag === "overflow" || q.input_type === "password" || q.name === v.name || q.behaviors !== undefined)) return fail(path, "invalid_paging");
    }
    if (tag === "table" && (parent === "tab" || (!parent && (elements.at(-1) as Obj)?.paged)) && (!Array.isArray(v.rows) || v.rows.some((r: any) => !object(r) || !Object.values(r).every(cell)))) return fail(path + ".rows");
    if (tag === "column_set" && Array.isArray(v.columns)) {
      for (const [i, col] of v.columns.entries()) if (Array.isArray(col?.elements)) {
        const error = list(col.elements, `${path}.columns[${i}].elements`, tag, depth + 1);
        if (error) return error;
      }
    }
    if (["form", "interactive_container", "collapsible_panel"].includes(tag) && Array.isArray(v.elements)) return list(v.elements, path + ".elements", paged ? "paged" : tag, depth + 1);
    const limits: Record<string, [string, number, string]> = {
      tabs: ["tabs", 6, "label"], stats: ["elements", 6, "layout"], checklist: ["elements", 30, "title reset"],
      range_bars: ["items", 30, "title unit"], carousel: ["slides", 10, "title"], collage: ["images", 12, ""], flashcards: ["cards", 30, "title"],
    };
    if (!Object.hasOwn(limits, tag)) return;
    const [key, max, attrs] = limits[tag];
    const items = v[key];
    if (!only(v, `tag element_id ${key} ${attrs}`) || !Array.isArray(items) || items.length < 2 || items.length > max) return fail(path + "." + key);
    const labels = new Set<string>();
    for (const [i, item] of items.entries()) {
      const p = `${path}.${key}[${i}]`;
      if (!object(item)) return fail(p);
      if (tag === "stats" || tag === "checklist" || tag === "collage") {
        if (tag === "stats" && (item.tag !== "stat" || (v.layout !== undefined && v.layout !== "grid"))) return fail(p);
        if (tag === "checklist" && (item.tag !== "checker" || !only(item, "tag name element_id text label checked hint") || (v.reset !== undefined && typeof v.reset !== "boolean") || (item.checked !== undefined && typeof item.checked !== "boolean"))) return fail(p);
        if (tag === "collage" && (item.tag !== "img" || !only(item,"tag src alt element_id") || !safeHttps(item.src) || text(item.alt) === undefined)) return fail(p + ".src", "invalid_url");
        const error = walk(item, p, tag, depth + 1);
        if (error) return error;
        continue;
      }
      if (++count > MAX_CARD_ELEMENTS || depth >= 4) return fail(p, "limit_exceeded");
      if (tag === "tabs") {
        const label = text(item.label)?.trim();
        if (!only(item, "label elements") || !label || labels.has(label) || !Array.isArray(item.elements) || !item.elements.length || item.elements.length > 24 || !item.elements.every(isDisplay)) return fail(p);
        labels.add(label);
        const error = list(item.elements, p + ".elements", "tab", depth + 2);
        if (error) return error;
      } else if (tag === "flashcards") {
        if (!only(item, "front back hint") || !short(item.front, 500) || !short(item.back, 500) || (item.hint !== undefined && !short(item.hint, 160))) return fail(p);
      } else if (tag === "range_bars") {
        if (!only(item, "label min max note") || !short(item.label) || !decimal(item.min) || !decimal(item.max) || item.min > item.max || (item.note !== undefined && text(item.note) === undefined)) return fail(p, "invalid_range");
      } else {
        if (!only(item, "title cover alt source subtitle points value rating badge button") || !short(item.title)) return fail(p);
        if (!safeHttps(item.cover)) return fail(p + ".cover", "invalid_url");
        if (["alt", "subtitle", "value"].some(k => item[k] !== undefined && text(item[k]) === undefined) || (item.source !== undefined && !short(item.source, 32))) return fail(p);
        if (item.points !== undefined && (!Array.isArray(item.points) || !item.points.length || item.points.length > 3 || item.points.some((s: unknown) => !short(s, 80)))) return fail(p + ".points");
        if (item.badge !== undefined && !badge(item.badge)) return fail(p + ".badge");
        if (item.rating !== undefined && !validScore(item.rating)) return fail(p + ".rating", "invalid_rating");
        if (item.button !== undefined) {
          const error = embedded(item.button, p + ".button") ?? walk(item.button, p + ".button", "slide", depth + 2);
          if (error) return error;
        }
      }
    }
  }
  function list(items: unknown[], path: string, parent: string, depth: number): Problem {
    for (const [i, item] of items.entries()) {
      const error = walk(item, `${path}[${i}]`, parent, depth);
      if (error) return error;
    }
  }
  return list(elements, "body.elements", "", 1);
}
