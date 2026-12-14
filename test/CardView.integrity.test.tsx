import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { CardState } from "../src/index.ts";
import { CardView, ZH_CARD_MESSAGES } from "../src/react/index.ts";

function renderCard(record: CardState): string {
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  try {
    return renderToStaticMarkup(<CardView record={record} messages={ZH_CARD_MESSAGES} />);
  } finally {
    vi.unstubAllGlobals();
  }
}

describe("425 CardView 动作标识与旧记录回退", () => {
  it("按 action_id 精确标出选中的 item 子按钮，同名按钮不错标", () => {
    const record: CardState = {
      id: "c-items",
      status: "done",
      createdAt: "2026-01-01T00:00:00.000Z",
      card: {
        schema: "2.0",
        header: { title: "候选站点" },
        body: {
          elements: [
            {
              tag: "item",
              title: "北站广场",
              button: { tag: "button", text: "选择", action_id: "act-1", behaviors: [{ type: "callback", value: { action: "north" } }] },
            },
            {
              tag: "item",
              title: "南站东门",
              button: { tag: "button", text: "选择", action_id: "act-2", behaviors: [{ type: "callback", value: { action: "south" } }] },
            },
          ],
        },
      },
      actions: [
        { id: "act-1", kind: "button", label: "选择", itemTitle: "北站广场", actionName: "north" },
        { id: "act-2", kind: "button", label: "选择", itemTitle: "南站东门", actionName: "south" },
      ],
      result: {
        action: { tag: "button", action: "south" },
        actionId: "act-2",
        buttonText: "选择",
        itemTitle: "南站东门",
        actionName: "south",
      },
    };
    const html = renderCard(record);
    const chosenMatches = html.match(/hc-btn-chosen/g) ?? [];
    expect(chosenMatches).toHaveLength(1);
    const northIdx = html.indexOf("北站广场");
    const southIdx = html.indexOf("南站东门");
    const chosenIdx = html.indexOf("hc-btn-chosen");
    expect(chosenIdx).toBeGreaterThan(southIdx);
    expect(chosenIdx).toBeGreaterThan(northIdx);
    expect(html).not.toContain("hc-done-result");
  });

  it("旧记录没有 action_id 且同名按钮分不出是哪一个时，不猜，照原回执显示", () => {
    const record: CardState = {
      id: "c-legacy-ambiguous",
      status: "done",
      createdAt: "2026-01-01T00:00:00.000Z",
      card: {
        schema: "2.0",
        header: { title: "旧站点卡" },
        body: {
          elements: [
            { tag: "item", title: "甲站点", button: { tag: "button", text: "选择" } },
            { tag: "item", title: "乙站点", button: { tag: "button", text: "选择" } },
          ],
        },
      },
      result: {
        action: { tag: "button" },
        buttonText: "选择",
      },
    };
    const html = renderCard(record);
    expect(html).not.toContain("hc-btn-chosen");
    expect(html).toContain("hc-done-result");
    expect(html).toContain("选择");
  });
});

const form: CardState["card"] = { body: { elements: [{ tag: "form", paged: true, name: "questions", elements: [
  { tag: "slider", name: "temp", label: "Temp", min: 80, step: .5, unit: "°C" },
  { tag: "rating", name: "taste", label: "Taste", required: true },
  { tag: "input", input_type: "multiline_text", name: "note", label: "Note" },
  { tag: "button", form_action_type: "submit", text: "Send" },
] }] } };
it("mounts only the first page with integer slider indices", () => {
  const html = renderCard({ card: form, status: "open", values: { temp: 92.5 } });
  expect(html).toContain("1/3");
  expect(html).toContain('aria-valuetext="92.5 °C"');
  expect(html).toContain('value="25"');
  expect(html).not.toMatch(/Taste|Note|type="submit"/);
});
it("expands a receipt with typed numeric values and label fallback", () => {
  const html = renderCard({ card: form, status: "done", result: { action: {}, fields: { Note: "long\ntext", taste: 2 }, values: { temp: 80, taste: 4 } } });
  expect(html).toContain("long\ntext");
  expect(html).toContain("4/5");
  expect(html).not.toMatch(/type="range"|role="radio"|下一题/);
});
it("never manufactures an expired answer", () => {
  const html = renderCard({ card: form, status: "done" });
  expect(html).toContain("已结束");
  expect(html).toContain("未评分");
  expect(html).not.toContain('class="hc-reading">80');
});
it("mounts numeric fields on ordinary forms and preserves empty ratings", () => {
  const element = form.body.elements[0];
  if (element.tag !== "form") throw Error();
  const html = renderCard({ card: { body: { elements: [{ ...element, paged: false }] } }, status: "open" });
  expect(html.match(/role="radio"/g)).toHaveLength(5);
  expect(html).toContain('aria-valuetext="80.0 °C"');
  expect(html).not.toContain('aria-checked="true"');
});
it("counts only grouped boolean fields and does not reset other toggles", () => {
  const a = { tag: "checker" as const, text: "A", name: "a", checked: true };
  const card: CardState["card"] = { body: { elements: [{ tag: "checklist", elements: [a, { ...a, name: "b" }, { ...a, name: "c", checked: false }] }, { ...a, name: "d" }] } };
  const html = renderCard({ card, status: "open", values: { b: false } });
  expect(html).toContain('aria-valuenow="1"');
  expect(html).toContain("恢复初始勾选");
  expect(renderCard({ card, status: "done" })).not.toMatch(/progressbar|恢复初始勾选/);
});
