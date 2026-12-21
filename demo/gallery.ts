// Component gallery: every component rendered live, one tile each. Text exists in both demo languages.

type Localized = { en: string; zh: string };

export interface GalleryItem {
  id: string;
  tag: string;
  name: Localized;
  desc: Localized;
  src: Localized;
  diagramGroup?: DiagramGroupId;
}

export const GALLERY: GalleryItem[] = [
  {
    id: "stat",
    tag: "<stat>",
    name: { en: "Key numbers", zh: "关键数字" },
    desc: { en: "Headline values with a note, tone and optional sparkline.", zh: "醒目的数字，带说明、好坏色，可加走势小线。" },
    src: {
      en: `<card title="Coffee cart · today">
<stat label="Cups sold" value="214" note="+12% vs Monday" tone="good" trend="160,171,188,190,214" />
<stat label="Avg. wait" value="3.4" unit="min" note="Peak 7 min" />
<stat label="Oat milk left" value="2" unit="cartons" note="Restock" tone="bad" />
</card>`,
      zh: `<card title="咖啡车 · 今天">
<stat label="卖出" value="214" unit="杯" note="比周一 +12%" tone="good" trend="160,171,188,190,214" />
<stat label="平均等待" value="3.4" unit="分钟" note="高峰 7 分钟" />
<stat label="燕麦奶" value="2" unit="盒" note="该补货了" tone="bad" />
</card>`,
    },
  },
  {
    id: "share",
    tag: "<share>",
    name: { en: "Proportion charts", zh: "占比图" },
    desc: { en: "Inspect the ring or segmented bar with a tap or arrow keys.", zh: "轻触或用方向键查看占比环和分段条的数值。" },
    src: {
      en: `<card title="Where the weekend went">
<share unit="h" total-label="Total">
  <part label="Hiking" value="6" />
  <part label="Cooking" value="3" />
  <part label="Reading" value="2.5" />
  <part label="Errands" value="1.5" />
</share>
<share style="bar" unit="GB">
  <part label="Photos" value="182" />
  <part label="Apps" value="64" />
  <part label="Free" value="10" />
</share>
</card>`,
      zh: `<card title="周末时间花在哪">
<share unit="小时" total-label="合计">
  <part label="徒步" value="6" />
  <part label="做饭" value="3" />
  <part label="看书" value="2.5" />
  <part label="跑腿" value="1.5" />
</share>
<share style="bar" unit="GB">
  <part label="照片" value="182" />
  <part label="应用" value="64" />
  <part label="剩余" value="10" />
</share>
</card>`,
    },
  },
  {
    id: "trend",
    tag: "<trend>",
    name: { en: "Trend chart", zh: "趋势图" },
    desc: { en: "Focus a chart and use arrow keys to compare all series at each point.", zh: "聚焦图表，按方向键查看同一时点各系列的数值。" },
    src: {
      en: `<card title="Bakery footfall">
<trend unit="visitors" labels="Mon|Tue|Wed|Thu|Fri|Sat" values="86|74|92|101|133|168" />
<trend style="bar" unit="loaves" labels="Wk 1|Wk 2|Wk 3">
  <series label="Sourdough" values="120|135|150" />
  <series label="Rye" values="60|58|71" />
</trend>
</card>`,
      zh: `<card title="面包店客流">
<trend unit="人" labels="周一|周二|周三|周四|周五|周六" values="86|74|92|101|133|168" />
<trend style="bar" unit="个" labels="第1周|第2周|第3周">
  <series label="酸种" values="120|135|150" />
  <series label="黑麦" values="60|58|71" />
</trend>
</card>`,
    },
  },
  {
    id: "bars",
    tag: "<bars>",
    name: { en: "Bar chart", zh: "条形图" },
    desc: { en: "Inspect sorted values with a tap or arrow keys.", zh: "轻触或用方向键查看排序后的数值。" },
    src: {
      en: `<card title="Book club votes">
<bars unit="votes" sort="desc">
  <part label="The Long Way Home" value="14" />
  <part label="Salt and Stars" value="9" sub="2 abstained" />
  <part label="Paper Lanterns" value="6" />
</bars>
</card>`,
      zh: `<card title="读书会投票">
<bars unit="票" sort="desc">
  <part label="《回家的长路》" value="14" />
  <part label="《盐与星》" value="9" sub="2 人弃权" />
  <part label="《纸灯笼》" value="6" />
</bars>
</card>`,
    },
  },
  {
    id: "progress",
    tag: "<progress>",
    name: { en: "Progress indicator", zh: "进度指示器" },
    desc: { en: "Named steps with the current one, or value out of total.", zh: "分步骤标出当前一步，或者「已完成 / 总数」。" },
    src: {
      en: `<card title="Moving house">
<progress label="Plan" steps="Pack|Load|Drive|Unpack" current="2" />
<progress label="Boxes packed" value="31" total="40" />
</card>`,
      zh: `<card title="搬家">
<progress label="步骤" steps="打包|装车|运输|拆箱" current="2" />
<progress label="已打包" value="31" total="40" />
</card>`,
    },
  },
  {
    id: "item",
    tag: "<item>",
    name: { en: "Item rows", zh: "条目行" },
    desc: { en: "Icon, title, detail, a value or badge — and buttons inside.", zh: "图标、标题、说明、数值或徽标，行里还能放按钮。" },
    src: {
      en: `<card title="Trip bookings">
<item icon="cal" title="Train to Lisbon" sub="Fri 08:12 · Seat 42A" badge="Confirmed" tone="success" />
<item icon="key" title="Alfama guesthouse" sub="2 nights" value="€186" value-sub="€93/night" value-tone="good" />
<item icon="alert" title="Museum tickets" sub="Sold out for Saturday">
  <button action="sunday">Try Sunday</button>
</item>
</card>`,
      zh: `<card title="行程预订">
<item icon="cal" title="去杭州的高铁" sub="周五 08:12 · 5 车 12F" badge="已出票" tone="success" />
<item icon="key" title="西湖边民宿" sub="住 2 晚" value="¥860" value-sub="每晚 ¥430" value-tone="good" />
<item icon="alert" title="博物馆门票" sub="周六已约满">
  <button action="sunday">改约周日</button>
</item>
</card>`,
    },
  },
  {
    id: "table",
    tag: "table · <badge>",
    name: { en: "Tables and badges", zh: "表格和徽标" },
    desc: { en: "Status badges sit alongside text in Markdown cells.", zh: "直接写 Markdown 表格；徽标哪里都能插。" },
    src: {
      en: `<card title="Plant watering">
| Plant | Every | Last | Status |
| --- | ---: | --- | --- |
| Monstera | 7 days | Mon | <badge tone="success">OK</badge> |
| Fiddle fig | 10 days | 12 days ago | <badge tone="danger">Overdue</badge> +2d |
| Pothos | 5 days | Wed | <badge tone="warning">Tomorrow</badge> |
</card>`,
      zh: `<card title="浇水表">
| 植物 | 间隔 | 上次 | 状态 |
| --- | ---: | --- | --- |
| 龟背竹 | 7 天 | 周一 | <badge tone="success">正常</badge> |
| 琴叶榕 | 10 天 | 12 天前 | <badge tone="danger">超时</badge> 2 天 |
| 绿萝 | 5 天 | 周三 | <badge tone="warning">明天</badge> |
</card>`,
    },
  },
  {
    id: "timeline",
    tag: "<timeline>",
    name: { en: "Timeline", zh: "时间线" },
    desc: { en: "What happened when, with tone per event.", zh: "什么时候发生了什么，每件事可以标颜色。" },
    src: {
      en: `<card title="Parcel #A-2291">
<timeline>
  <event time="Mon 09:40" title="Picked up" tone="success" />
  <event time="Tue 22:15" title="Customs hold" sub="Invoice requested" tone="danger" />
  <event time="Wed 11:02" title="Released, out for delivery" tone="active" />
</timeline>
</card>`,
      zh: `<card title="包裹 A-2291">
<timeline>
  <event time="周一 09:40" title="已揽收" tone="success" />
  <event time="周二 22:15" title="海关扣留" sub="要求补发票" tone="danger" />
  <event time="周三 11:02" title="已放行，派送中" tone="active" />
</timeline>
</card>`,
    },
  },
  {
    id: "callout",
    tag: "<callout>",
    name: { en: "Callouts", zh: "提示框" },
    desc: { en: "Info, warning or danger notes the reader shouldn't miss.", zh: "不想让人漏看的说明、提醒或警告。" },
    src: {
      en: `<card title="Before you repaint">
<callout tone="warning" title="Lead paint possible">
The house is from 1962. Test a chip before sanding.
</callout>
<callout tone="success" badge="Ready" badge-tone="success">Primer dries in 4 hours at 20 °C.</callout>
</card>`,
      zh: `<card title="刷墙之前">
<callout tone="warning" title="可能有含铅涂料">
房子是 1962 年的，打磨前先取一小块检测。
</callout>
<callout tone="success" badge="就绪" badge-tone="success">底漆 20 °C 下 4 小时干透。</callout>
</card>`,
    },
  },
  {
    id: "columns",
    tag: "<columns> · <details>",
    name: { en: "Columns and fold-outs", zh: "分栏和折叠" },
    desc: { en: "Side-by-side blocks; tuck long detail behind a summary.", zh: "左右并排；长内容折起来，点开再看。" },
    src: {
      en: `<card title="Two laptops">
<columns weights="1 1">
<col>
**Light 13"**
1.1 kg · 18 h battery
</col>
<col>
**Pro 14"**
1.6 kg · better screen
</col>
</columns>
<details>
<summary>Full spec comparison</summary>

- RAM: 16 GB vs 32 GB
- Ports: 2 vs 4
</details>
</card>`,
      zh: `<card title="两台笔记本">
<columns weights="1 1">
<col>
**轻薄 13 寸**
1.1 kg · 续航 18 小时
</col>
<col>
**专业 14 寸**
1.6 kg · 屏幕更好
</col>
</columns>
<details>
<summary>完整参数对比</summary>

- 内存：16 GB 对 32 GB
- 接口：2 个对 4 个
</details>
</card>`,
    },
  },
  {
    id: "choice",
    tag: "<choice>",
    name: { en: "Choice group", zh: "选项组" },
    desc: { en: "Single or multiple; chips when few, a dropdown when many, or let people write their own.", zh: "单选或多选；选项少摆成小块，多了变下拉，也能让人自己写。" },
    src: {
      en: `<card title="Dinner order">
<choice name="main" label="Main" options="Ramen|Bibimbap|Pad thai" default="Ramen" required />
<choice name="extras" label="Extras" options="Egg|Kimchi|Extra noodles|Spicy oil" multiple />
<choice name="note" label="Allergies" options="None|Peanuts" allow-custom placeholder="Something else" />
<button primary submit>Place order</button>
</card>`,
      zh: `<card title="晚饭点什么">
<choice name="main" label="主食" options="拉面|拌饭|炒河粉" default="拉面" required />
<choice name="extras" label="加料" options="溏心蛋|泡菜|加面|辣油" multiple />
<choice name="note" label="忌口" options="没有|花生" allow-custom placeholder="其他忌口" />
<button primary submit>下单</button>
</card>`,
    },
  },
  {
    id: "fields",
    tag: "<input> · <date> · <toggle>",
    name: { en: "Form fields", zh: "表单字段" },
    desc: { en: "Text, numbers, dates, times and switches. Values save as people type.", zh: "文字、数字、日期、时间、开关。边填边存。" },
    src: {
      en: `<card title="Dog walking request">
<input name="dog" label="Dog's name" placeholder="e.g. Biscuit" required />
<input name="walks" label="Walks per week" type="number" min="1" max="14" default="3" />
<date name="start" label="Start on" default="2026-12-21" />
<time name="at" label="Preferred time" default="07:30" />
<toggle name="photos" label="Send me a photo" hint="After each walk" checked />
<button primary submit>Send request</button>
</card>`,
      zh: `<card title="遛狗预约">
<input name="dog" label="狗狗名字" placeholder="比如：饼干" required />
<input name="walks" label="每周几次" type="number" min="1" max="14" default="3" />
<date name="start" label="从哪天开始" default="2026-12-21" />
<time name="at" label="希望的时间" default="07:30" />
<toggle name="photos" label="发张照片给我" hint="每次遛完后" checked />
<button primary submit>提交预约</button>
</card>`,
    },
  },
  {
    id: "buttons",
    tag: "<button>",
    name: { en: "Buttons", zh: "按钮" },
    desc: { en: "Primary, normal, quiet, destructive, or a plain link.", zh: "主按钮、普通、低调、危险操作，或者直接是链接。" },
    src: {
      en: `<card title="Your table at Nori, Sat 19:30">
<button primary submit hint="Keep your original table">Keep booking</button>
<button>Change time</button>
<button ghost>Add a note</button>
<button danger>Cancel booking</button>
<button url="https://example.com/menu">See menu</button>
</card>`,
      zh: `<card title="周六 19:30 · 海苔小馆 4 人位">
<button primary submit hint="保留原来的四人位">保留预订</button>
<button>改时间</button>
<button ghost>加备注</button>
<button danger>取消预订</button>
<button url="https://example.com/menu">看菜单</button>
</card>`,
    },
  },
  {
    id: "quick",
    tag: "quick reply",
    name: { en: "Quick replies", zh: "快捷回复" },
    desc: { en: "One choice and no buttons: the options become reply buttons.", zh: "只有一道单选、没有按钮时，选项直接变成回复按钮。" },
    src: {
      en: `<card title="Where should we shoot this weekend?">
<choice name="spot" label="Pick one" options="Botanic garden|Old harbour|River reeds" />
</card>`,
      zh: `<card title="周末去哪拍照？">
<choice name="spot" label="挑一个" options="植物园温室|老码头仓库|江边芦苇滩" />
</card>`,
    },
  },
];

import { scenes } from "./semantic.js";
import { DIAGRAM_EXAMPLES, DIAGRAM_GROUPS, type DiagramGroupId } from "./diagram-examples.js";
export { DIAGRAM_EXAMPLES, DIAGRAM_GROUPS, type DiagramGroupId };
const en = scenes(false), zh = scenes(true);

function tile(id: string, tag: string, name: Localized, title: Localized, desc: Localized, body: Localized): GalleryItem {
  const card = (lang: keyof Localized) => `<card title="${title[lang]}"${id === "paged" ? " paged" : ""}>\n${body[lang]}\n</card>`;
  return { id, tag: `<${tag}>`, name, desc, src: { en: card("en"), zh: card("zh") } };
}

GALLERY.push(
  tile("tabs", "tabs", { en: "Tabs", zh: "标签页" },
    { en: "Log levels", zh: "日志级别" },
    { en: "Browse read-only panels using arrow keys.", zh: "用方向键切换只读面板。" },
    { en: en.logs, zh: zh.logs }),
  tile("checklist", "checklist", { en: "Checklist", zh: "检查清单" },
    { en: "Daily care", zh: "每日养护" },
    { en: "Restore only the original checks in this group.", zh: "只恢复这个分组的初始勾选。" },
    { en: en.care, zh: zh.care }),
  tile("slider", "slider", { en: "Slider and calculation", zh: "滑块与动态计算" },
    { en: "Brew temperature", zh: "冲煮温度" },
    { en: "Half-degree increments from 80 to 100 °C.", zh: "从 80 到 100 °C，每格半度。" },
    { en: en.live, zh: zh.live }),
  tile("computed-trend", "trend x", { en: "Reactive chart", zh: "响应式曲线" },
    { en: "Storage cost", zh: "存储费用对比" },
    { en: "Sample rates for illustration only.", zh: "调整滑块，比较两种示例费率。" },
    { en: en.curve, zh: zh.curve }),
  tile("walkthrough", "steps", { en: "Steps", zh: "分步引导" },
    { en: "TCP handshake", zh: "TCP 三次握手" },
    { en: "Read one step at a time.", zh: "按步骤查看连接状态。" },
    { en: en.walkthrough, zh: zh.walkthrough }),
  tile("rating", "rating", { en: "Star rating", zh: "星级评分" },
    { en: "Taste test", zh: "试饮打分" },
    { en: "Choose one to five stars, or clear your rating.", zh: "选 1 至 5 星，也可以清除评分。" },
    { en: en.rating, zh: zh.rating }),
  tile("carousel", "carousel", { en: "Carousel", zh: "轮播" },
    { en: "Roast finder", zh: "咖啡豆对比" },
    { en: "Swipe to compare. Only the button chooses a roast.", zh: "横滑比较，点击按钮选款。" },
    { en: en.carousel, zh: zh.carousel }),
  tile("collage", "collage", { en: "Photo collage", zh: "图片拼贴" },
    { en: "Coffee studies", zh: "咖啡剪影" },
    { en: "Open the last tile to see the hidden photos.", zh: "点击末格查看折叠的原图。" },
    { en: `<collage>\n${en.photos(6)}\n</collage>`, zh: `<collage>\n${zh.photos(6)}\n</collage>` }),
  tile("stats-grid", "stats", { en: "Metric grid", zh: "指标网格" },
    { en: "Service health", zh: "服务状态" },
    { en: "Group related metrics in a grid.", zh: "在宫格里对照相关指标。" },
    { en: en.grid, zh: zh.grid }),
  tile("range-bars", "bars mode=\"range\"", { en: "Range bars", zh: "区间条形图" },
    { en: "Daily spread", zh: "日间区间" },
    { en: "Compare ranges, including negative and equal endpoints.", zh: "对比跨零区间和等值点。" },
    { en: en.range, zh: zh.range }),
  tile("accordion", "details", { en: "Accordion", zh: "折叠面板" },
    { en: "Inspection notes", zh: "检查笔记" },
    { en: "Expand individual sections or the entire group.", zh: "逐条查看或全部展开。" },
    { en: en.accordion, zh: zh.accordion }),
  tile("paged", "card paged", { en: "Paged form", zh: "分页表单" },
    { en: "Practice plan", zh: "练习计划" },
    { en: "One question per page, one final answer.", zh: "每页一题，最后统一提交。" },
    { en: en.questions, zh: zh.questions }),
  tile("flashcards", "flashcards", { en: "Flashcards", zh: "翻卡" },
    { en: "Quick review", zh: "翻卡自测" },
    { en: "Flip, mark and restart locally.", zh: "翻面、标记和重来都在本地。" },
    { en: en.study, zh: zh.study }),
  {
    id: "mobile-chips",
    tag: "<choice>",
    name: { en: "Compact choice chips", zh: "选项胶囊（移动端）" },
    desc: { en: "Short 1–2 character chips stay 30px tall pills with 44px touch targets on mobile.", zh: "短字选项在手机端保持 30px 纤细胶囊，透明热区扩至 44×44px 且零重叠。" },
    src: {
      en: `<card title="Quick order size" subtitle="Short chips stay slim on phones">
<choice name="size" label="Size" options="S|M|L" default="M" required />
<choice name="channel" label="Notify via" options="Email|SMS|Push" allow-custom placeholder="Another channel" />
<choice name="checks" label="Capabilities" options="Validate|Formula|Repair|Paging" default="Validate|Repair" multiple />
<button primary submit action="confirm">Confirm</button>
</card>`,
      zh: `<card title="测试卡：选项胶囊" subtitle="1–2 字选项在手机端保持纤细胶囊与 44px 触区">
<choice name="size" label="规模" options="小|中|大" default="中" required />
<choice name="channel" label="消息走哪个渠道" options="邮件|短信|应用内推送" allow-custom placeholder="自己写渠道" />
<choice name="checks" label="勾选你想测的能力" options="表单校验|实时计算|条件渲染|异常修复|分页卡片" default="表单校验|异常修复" multiple />
<button primary submit action="confirm">用这个配置</button>
</card>`,
    },
  },
  {
    id: "env-vars",
    tag: "<item copy>",
    name: { en: "Copy & secret rows", zh: "键值复制与遮掩行" },
    desc: { en: "Key-value rows with one-click copy, masked secrets with reveal toggle, and share links.", zh: "左右对齐键值一键复制、敏感值遮掩切换与无标题分享链接行。" },
    src: {
      en: `<card title="Environment Variables" subtitle="Production · 3 variables" badge="Synced" tone="success">
<item title="DATABASE_URL" value="postgres://app:prod@db.internal:5432/main" secret copy />
<item title="NEXT_PUBLIC_API" value="https://api.example.com" copy />
<item title="STRIPE_SECRET" value="sk_live_demo_only_placeholder" secret copy />
<item value="https://app.co/invite/x8f2k" copy />
</card>`,
      zh: `<card title="环境变量与分享链接" subtitle="生产环境 · 3 个变量" badge="已同步" tone="success">
<item title="DATABASE_URL" value="postgres://app:prod@db.internal:5432/main" secret copy />
<item title="NEXT_PUBLIC_API" value="https://api.example.com" copy />
<item title="STRIPE_SECRET" value="sk_live_demo_only_placeholder" secret copy />
<item value="https://app.co/invite/x8f2k" copy />
</card>`,
    },
  },
  {
    id: "shipping-address",
    tag: "<columns> form",
    name: { en: "Two-column address form", zh: "两列并排表单" },
    desc: { en: "Short fields sit cleanly side by side on desktop and stack on narrow screens.", zh: "短字段桌面端两列齐平并排，窄容器与手机端自动回退单列。" },
    src: {
      en: `<card title="Shipping Address" subtitle="Where should we deliver?">
<input name="street" label="Street address" placeholder="123 Main Street" required />
<columns>
<col><input name="city" label="City" placeholder="San Francisco" required /></col>
<col><choice name="state" label="State" options="California|New York|Oregon|Washington" default="California" /></col>
</columns>
<columns>
<input name="zip" label="ZIP Code" placeholder="94102" required />
<choice name="country" label="Country" options="United States|Canada|Japan" default="United States" />
</columns>
<toggle name="default_addr" label="Save as default address" checked />
<button primary submit action="save">Save Address</button>
<button action="cancel">Cancel</button>
</card>`,
      zh: `<card title="收货地址" subtitle="请填写配送信息">
<input name="street" label="详细地址" placeholder="静安区南京西路 1266 号" required />
<columns>
<col><input name="city" label="城市" placeholder="上海" required /></col>
<col><choice name="state" label="省份" options="上海|北京|广东|浙江" default="上海" /></col>
</columns>
<columns>
<input name="zip" label="邮编" placeholder="200040" required />
<choice name="country" label="国家 / 地区" options="中国|日本|新加坡" default="中国" />
</columns>
<toggle name="default_addr" label="设为默认收货地址" checked />
<button primary submit action="save">保存地址</button>
<button action="cancel">取消</button>
</card>`,
    },
  },
  {
    id: "traffic-channels",
    tag: "<trend style=\"bar\"> · <tabs>",
    name: { en: "Grouped bars & tabs", zh: "分组柱图与分段 Tab" },
    desc: { en: "Multi-series rounded bar chart with gridlines, hover focus, centered legend, tabs and badges.", zh: "带参考网格线、分组悬浮高亮、居中图例的多系列圆角柱图，以及分段 Tab 与徽标。" },
    src: {
      en: `<card title="Traffic channels" subtitle="Monthly desktop and mobile sessions" badge="Pending" tone="neutral">
<tabs label="Channel views">
<tab label="Overview">
<trend style="bar" labels="Jan|Feb|Mar|Apr|May|Jun" unit="k">
  <series label="Desktop" values="120|184|152|108|146|168" />
  <series label="Mobile" values="58|112|84|62|96|118" />
</trend>
<stat label="Desktop" value="1,224" unit="k" />
<stat label="Mobile" value="860" unit="k" />
<stat label="Mix delta" value="+42%" tone="good" />
</tab>
<tab label="Net delta">
<bars labels="Q1|Q2|Q3|Q4" unit="%">
  <series label="Organic" values="12|18|-4|22" />
  <series label="Paid" values="6|-8|10|14" />
</bars>
<badge tone="success">Healthy</badge>
<badge tone="warning">Warning</badge>
<badge tone="active">Live</badge>
<badge tone="danger">Alert</badge>
</tab>
</tabs>
</card>`,
      zh: `<card title="流量渠道" subtitle="近 6 个月桌面端与移动端访问量" badge="待复核" tone="neutral">
<tabs label="渠道视图">
<tab label="总览">
<trend style="bar" labels="1月|2月|3月|4月|5月|6月" unit="k">
  <series label="桌面端" values="120|184|152|108|146|168" />
  <series label="移动端" values="58|112|84|62|96|118" />
</trend>
<stat label="桌面端" value="1,224" unit="k" />
<stat label="移动端" value="860" unit="k" />
<stat label="增速差" value="+42%" tone="good" />
</tab>
<tab label="净变动">
<bars labels="Q1|Q2|Q3|Q4" unit="%">
  <series label="自然流量" values="12|18|-4|22" />
  <series label="付费投放" values="6|-8|10|14" />
</bars>
<badge tone="success">健康</badge>
<badge tone="warning">注意</badge>
<badge tone="active">进行中</badge>
<badge tone="danger">告警</badge>
</tab>
</tabs>
</card>`,
    },
  },
);

export const DIAGRAM_GALLERY_IDS: string[] = DIAGRAM_EXAMPLES.map((item) => item.id);

export function isDiagramsHash(hash: string): boolean {
  return hash.replace(/^#/, "").toLowerCase() === "diagrams";
}

GALLERY.push(
  ...DIAGRAM_EXAMPLES.map((item): GalleryItem => ({
    id: item.id,
    tag: item.tag,
    name: item.name,
    desc: item.desc,
    src: item.src,
    diagramGroup: item.group,
  })),
);
