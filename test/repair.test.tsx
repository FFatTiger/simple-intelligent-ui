import { expect, it } from "vitest";
import { renderToStaticMarkup as render } from "react-dom/server";
import { cardRepairPrompt, parseReply, repairedCardSource, type ReplySegment } from "../src/index.ts";
import { InlineCardMessage } from "../src/react/index.js";

type CardSegment = Extract<ReplySegment, { type: "card" }>;
const cards = (text: string, streaming = false) => parseReply(text, { streaming }).segments.filter((s): s is CardSegment => s.type === "card");

const broken = [
  "先看一下这周的安排。",
  "",
  '<card title="周末菜单">',
  '<item title="周六" sub="番茄炒蛋" />',
  '<item title="周日" sub="红烧肉配',
  "",
  "菜单先这样，下面挑一个主食。",
  "",
  '<card title="主食"><choice name="staple" label="主食" options="米饭|面条" /><button primary submit>定了</button></card>',
].join("\n");

it("marks only fallbacks the user can see as degraded", () => {
  const visible = [
    broken,
    '<card title="表单"><choice name="x" label="挑一个" options="" /><button primary submit>好</button></card>',
    '<card title="清单">\n<item title="甲" sub="没写完的引号 />\n</card>',
  ];
  for (const text of visible) expect(cards(text)[0]!.degraded, text).toBe(true);
  const fine = [
    '<card title="到结尾才收">\n<stat label="A" value="1" />',
    '<card title="多了个属性" sparkle="yes"><stat label="A" value="1" /></card>',
    '<card title="行内徽标">\n血常规：<badge tone="success">正常</badge>\n</card>',
    '<card title="代码里写标签">\n用 `<item title="x"/>` 写一行\n</card>',
  ];
  for (const text of fine) expect(cards(text)[0]!.degraded, text).toBe(false);
  expect(cards(broken.split("\n").slice(0, 5).join("\n"), true)[0]!.degraded).toBe(false);
});

it("ends a tag that lost its /> before the tag on the next line instead of swallowing it", () => {
  const text = ['<card title="书单">', '<item icon="doc" title="甲" sub="280 页"', '<item icon="doc" title="乙" sub="340 页" />', '<item icon="doc" title="丙" sub="190 页" />', "</card>"].join("\n");
  const [card] = cards(text);
  expect(card!.card.body.elements.map((e) => (e as { title?: string }).title)).toEqual(["甲", "乙", "丙"]);
  expect(card!.degraded).toBe(false);
});

it("keeps range and degraded out of the serialized segments", () => {
  const [segment] = cards(broken);
  expect(segment!.range[0]).toBe(broken.indexOf("<card"));
  expect(JSON.parse(JSON.stringify(segment))).not.toHaveProperty("range");
  expect(JSON.parse(JSON.stringify(segment))).not.toHaveProperty("degraded");
});

it("swaps a rewritten card into its range and leaves the prose as it was", () => {
  const [segment] = cards(broken);
  const prompt = cardRepairPrompt(segment!, 0);
  expect(prompt).toContain("第 1 张卡片「周末菜单」");
  expect(prompt).toContain("卡片写到一半断了");
  const reply = '好的。\n\n<card title="周末菜单">\n<item title="周六" sub="番茄炒蛋" />\n<item title="周日" sub="红烧肉配米饭" />\n</card>';
  const markup = repairedCardSource(reply);
  expect(markup).toMatch(/^<card title="周末菜单">[\s\S]*<\/card>$/);
  const fixed = broken.slice(0, segment!.range[0]) + markup + broken.slice(segment!.range[1]);
  const parsed = parseReply(fixed);
  expect(parsed.issues).toEqual([]);
  expect(parsed.segments.map((s) => s.type)).toEqual(["text", "card", "text", "card"]);
  expect(parsed.segments[2]).toMatchObject({ type: "text", text: "菜单先这样，下面挑一个主食。" });
  expect(cards(fixed)[0]!.card.body.elements).toHaveLength(2);
});

it("rejects rewrites that are not exactly one complete card", () => {
  expect(repairedCardSource("我重写不了。")).toBeNull();
  expect(repairedCardSource('<card title="a"><stat label="A" value="1" />')).toBeNull();
  expect(repairedCardSource('<card title="a"></card>\n<card title="b"></card>')).toBeNull();
  expect(repairedCardSource('<card title="a">\n<item title="x" sub="y />\n</card>')).toBeNull();
});

it("holds a card in its streaming look until the host releases it", () => {
  const text = '<card title="主食"><choice name="staple" label="主食" options="米饭|面条" /><button primary submit>定了</button></card>';
  const held = render(<InlineCardMessage text={text} holdCards={[0]} />);
  const free = render(<InlineCardMessage text={text} />);
  expect(held).toContain('data-streaming="true"');
  expect(free).not.toContain('data-streaming="true"');
});
