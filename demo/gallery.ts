// Component gallery: every component rendered live, one tile each. Text exists in both demo languages.

export interface GalleryItem {
  id: string;
  tag: string;
  name: { en: string; zh: string };
  desc: { en: string; zh: string };
  src: { en: string; zh: string };
}

export const GALLERY: GalleryItem[] = [
  {
    id: "slider",
    tag: "<slider> {formula} <when>",
    name: { en: "Live calculation", zh: "当场计算" },
    desc: { en: "Drag a slider: every {formula} recomputes, and <when> shows or hides its content.", zh: "拖动滑块，所有 {算式} 立即重算，<when> 按条件显示内容。" },
    src: {
      en: `<card title="Split the dinner bill">
<slider name="people" label="People" min="1" max="12" default="4" />
<slider name="tip" label="Tip" min="0" max="30" default="10" unit="%" />
<calc name="total" value="{186 * (1 + tip / 100)}" />
<stat label="Each pays" value="{round(total / people, 2)}" unit="USD" />
<stat label="Total" value="{round(total, 2)}" unit="USD" note="Bill 186 USD" />
<when test="{people >= 8}">
<callout tone="info" title="Big table">With {people} people, ask whether service is already included.</callout>
</when>
</card>`,
      zh: `<card title="聚餐怎么分摊">
<slider name="people" label="人数" min="1" max="12" default="4" unit="人" />
<slider name="off" label="折扣" min="0" max="30" default="10" unit="%" />
<calc name="total" value="{486 * (1 - off / 100)}" />
<stat label="每人" value="{round(total / people, 2)}" unit="元" />
<stat label="合计" value="{round(total, 2)}" unit="元" note="原价 486 元" />
<when test="{people >= 8}">
<callout tone="info" title="人多">{people} 个人，记得提前订大桌。</callout>
</when>
</card>`,
    },
  },
  {
    id: "curve",
    tag: '<trend x="field">',
    name: { en: "Computed curve", zh: "可计算曲线" },
    desc: { en: "Sweeps one field from low to high and marks where you are now.", zh: "让一个字段从小到大走一遍，并标出当前位置。" },
    src: {
      en: `<card title="Coffee cooling down">
<slider name="t" label="Minutes" min="0" max="60" default="15" unit="min" />
<calc name="temp" value="{22 + 68 * exp(-0.045 * t)}" />
<stat label="Now" value="{round(temp)}" unit="°C" tone="{temp > 55 ? 'bad' : 'good'}" />
<trend title="Temperature" unit="°C" x="t" from="0" to="60"><series label="Coffee" value="{temp}" /></trend>
</card>`,
      zh: `<card title="一杯咖啡放凉的过程">
<slider name="t" label="时间" min="0" max="60" default="15" unit="分钟" />
<calc name="temp" value="{22 + 68 * exp(-0.045 * t)}" />
<stat label="现在" value="{round(temp)}" unit="°C" tone="{temp > 55 ? 'bad' : 'good'}" />
<trend title="温度" unit="°C" x="t" from="0" to="60"><series label="咖啡" value="{temp}" /></trend>
</card>`,
    },
  },
  {
    id: "steps",
    tag: "<steps>",
    name: { en: "Walkthrough", zh: "分步讲解" },
    desc: { en: "One step at a time, with a clickable list and previous / next.", zh: "一次看一步，可以点步骤，也可以前后翻。" },
    src: {
      en: `<card title="TCP handshake">
<steps>
<step title="SYN">The client asks to open a connection. Client: <badge tone="info">SYN_SENT</badge></step>
<step title="SYN + ACK">The server agrees and asks back. Server: <badge tone="info">SYN_RCVD</badge></step>
<step title="ACK">The client confirms. Both: <badge tone="success">ESTABLISHED</badge></step>
</steps>
</card>`,
      zh: `<card title="TCP 三次握手">
<steps>
<step title="SYN">客户端请求建立连接。客户端：<badge tone="info">SYN_SENT</badge></step>
<step title="SYN + ACK">服务端同意，并反向请求。服务端：<badge tone="info">SYN_RCVD</badge></step>
<step title="ACK">客户端确认。双方：<badge tone="success">ESTABLISHED</badge></step>
</steps>
</card>`,
    },
  },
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
    name: { en: "Share of a total", zh: "占比" },
    desc: { en: "Donut by default, or one segmented bar with style=\"bar\".", zh: "默认是环形；style=\"bar\" 画成一条分段横条。" },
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
    name: { en: "Trend", zh: "趋势" },
    desc: { en: "Line chart over time; style=\"bar\" and multiple <series> for comparisons.", zh: "按时间的折线；style=\"bar\" 画柱状，多个 <series> 做对比。" },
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
    name: { en: "Ranking bars", zh: "条形排行" },
    desc: { en: "Compare categories; sorts for you, handles negatives.", zh: "比较几个类别，可自动排序，负数也能画。" },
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
    name: { en: "Progress", zh: "进度" },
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
<item icon="key" title="Alfama guesthouse" sub="2 nights" value="€186" />
<item icon="alert" title="Museum tickets" sub="Sold out for Saturday">
  <button action="sunday">Try Sunday</button>
</item>
</card>`,
      zh: `<card title="行程预订">
<item icon="cal" title="去杭州的高铁" sub="周五 08:12 · 5 车 12F" badge="已出票" tone="success" />
<item icon="key" title="西湖边民宿" sub="住 2 晚" value="¥860" />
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
    desc: { en: "Plain Markdown tables; badges work inline anywhere.", zh: "直接写 Markdown 表格；徽标哪里都能插。" },
    src: {
      en: `<card title="Plant watering">
| Plant | Every | Last | Status |
| --- | ---: | --- | --- |
| Monstera | 7 days | Mon | <badge tone="success">OK</badge> |
| Fiddle fig | 10 days | 12 days ago | <badge tone="danger">Overdue</badge> |
| Pothos | 5 days | Wed | <badge tone="warning">Tomorrow</badge> |
</card>`,
      zh: `<card title="浇水表">
| 植物 | 间隔 | 上次 | 状态 |
| --- | ---: | --- | --- |
| 龟背竹 | 7 天 | 周一 | <badge tone="success">正常</badge> |
| 琴叶榕 | 10 天 | 12 天前 | <badge tone="danger">超时</badge> |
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
<callout tone="info">Primer dries in 4 hours at 20 °C.</callout>
</card>`,
      zh: `<card title="刷墙之前">
<callout tone="warning" title="可能有含铅涂料">
房子是 1962 年的，打磨前先取一小块检测。
</callout>
<callout tone="info">底漆 20 °C 下 4 小时干透。</callout>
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
    name: { en: "Choices", zh: "选择" },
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
    name: { en: "Fields", zh: "填写" },
    desc: { en: "Text, numbers, dates, times and switches. Values save as people type.", zh: "文字、数字、日期、时间、开关。边填边存。" },
    src: {
      en: `<card title="Dog walking request">
<input name="dog" label="Dog's name" placeholder="e.g. Biscuit" required />
<input name="walks" label="Walks per week" type="number" min="1" max="14" default="3" />
<date name="start" label="Start on" default="2026-12-21" />
<time name="at" label="Preferred time" default="07:30" />
<toggle name="photos" label="Send me a photo after each walk" checked />
<button primary submit>Send request</button>
</card>`,
      zh: `<card title="遛狗预约">
<input name="dog" label="狗狗名字" placeholder="比如：饼干" required />
<input name="walks" label="每周几次" type="number" min="1" max="14" default="3" />
<date name="start" label="从哪天开始" default="2026-12-21" />
<time name="at" label="希望的时间" default="07:30" />
<toggle name="photos" label="每次遛完发张照片给我" checked />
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
<button primary submit>Keep booking</button>
<button>Change time</button>
<button ghost>Add a note</button>
<button danger>Cancel booking</button>
<button url="https://example.com/menu">See menu</button>
</card>`,
      zh: `<card title="周六 19:30 · 海苔小馆 4 人位">
<button primary submit>保留预订</button>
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
