export interface DemoExample {
  id: string;
  label: string;
  /** What the user asked, shown as the user bubble above the reply. */
  prompt: string;
  reply: string;
}

export const DEMO_EXAMPLES: DemoExample[] = [
  {
    id: "stats",
    label: "Weekly report",
    prompt: "How did the roastery do this week?",
    reply: `Roasting volume climbed steadily this week, with Ethiopian single-origin leading the mix.

<card title="Roastery Weekly Snapshot" subtitle="Batch log · Oct 12 – Oct 18" badge="On target" tone="success">
<stat label="Roasted Output" value="318" unit="kg" note="+9.4% vs last week" tone="good" trend="245,262,278,291,318" />
<stat label="Waste Rate" value="1.8%" note="Target ≤ 2.5%" tone="good" />
<stat label="Open Wholesale" value="6" unit="orders" note="2 shipping today" />

<share title="Bean Origin Mix" unit="kg" total-label="Total">
  <part label="Ethiopia Yirgacheffe" value="132" />
  <part label="Colombia Huila" value="94" />
  <part label="Guatemala Antigua" value="58" />
  <part label="Decaf Swiss Water" value="34" />
</share>
</card>

Want me to draft next week's green-bean restock order?`,
  },
  {
    id: "items",
    label: "Order",
    prompt: "Where is order #4821 at? Anything blocking it?",
    reply: `Three out of four fulfillment stages are complete; one international parcel still needs a customs note.

<card title="Bookshop Order #4821" subtitle="24 titles · Autumn catalog pre-orders" badge="Packing" tone="info">
<progress label="Fulfillment Stages" steps="Picked|Checked|Packed|Shipped" current="3" />
<progress label="Parcels Labeled" value="19" total="24" />

<item icon="doc" title="Domestic Standard (18 parcels)" sub="Courier pickup scheduled for 16:30" badge="Ready" tone="success" />
<item icon="globe" title="EU Air Mail (4 parcels)" sub="Customs invoice attached" value="4.6 kg" />
<item icon="alert" title="Japan Express (2 parcels)" sub="Missing HS code on art monograph">
  <button action="fix_customs">Add HS code</button>
</item>
</card>`,
  },
  {
    id: "table",
    label: "Compare",
    prompt: "Compare the lens kits I can rent this weekend.",
    reply: `Here is how the three weekend lens rental kits compare on price, weight, and pickup availability.

<card title="Weekend Camera Gear Rental" subtitle="Fri 18:00 – Mon 10:00 · 3-day rate" badge="In stock" tone="info">
| Kit | Rate | Weight | Status |
| --- | ---: | ---: | --- |
| 35mm f/1.4 Prime | $48 | 524 g | <badge tone="success">Ready</badge> |
| 24–70mm f/2.8 Zoom | $64 | 695 g | <badge tone="warning">1 left</badge> |
| 70–200mm f/4 Tele | $58 | 794 g | <badge tone="success">Ready</badge> |

<columns weights="1 1">
<col>
**Best for street walks**
Lightest kit with fastest aperture for evening light.
</col>
<col>
**Best all-rounder**
Covers portraits and interiors without lens swaps.
</col>
</columns>

<details>
<summary>Deposit & damage waiver terms</summary>

- Standard security hold: **$200** (released on return)
- Optional accidental damage cover: **$12/day**
- Free cancellation up to 24 hours before pickup
</details>
</card>`,
  },
  {
    id: "trend",
    label: "Incident",
    prompt: "What happened in the east greenhouse bay today?",
    reply: `The east bay warmed up after the vent motor jammed at 14:10, then returned to target once the manual override kicked in.

<card title="Botanical Greenhouse — East Bay" subtitle="24-hour sensor telemetry & incident log" badge="Recovered" tone="success">
<trend title="Bay Temperature" unit="°C" labels="08:00|10:00|12:00|14:00|16:00|18:00" values="21.4|22.8|24.1|28.6|24.9|22.1" />

<bars title="Humidity Delta vs Target" unit="%" sort="desc">
  <part label="Fern House" value="4" sub="Slightly humid" />
  <part label="Orchid Nursery" value="1" />
  <part label="East Bay" value="-6" sub="Drying after vent spike" />
</bars>

<timeline title="Incident Log">
  <event time="14:10" title="Roof vent actuator stalled" sub="Temperature rose +4.5 °C over 20 minutes" tone="danger" />
  <event time="14:28" title="Opened shade cloth & backup fan" sub="Triggered by remote override" tone="active" />
  <event time="15:05" title="Back inside 21–25 °C band" sub="Auto schedule resumed normally" tone="success" />
</timeline>
</card>`,
  },
  {
    id: "form",
    label: "Booking",
    prompt: "Sign me up for the pottery workshop this weekend.",
    reply: `Pick your preferred pottery session below, and feel free to tick items off the live prep checklist anytime.

<card title="Weekend Wheel-Throwing Workshop" subtitle="Small studio · max 8 seats" badge="Registration" tone="info">
<choice name="session" label="Session time" options="Sat 10:00|Sat 14:30|Sun 11:00" default="Sat 10:00" required />
<choice name="glaze" label="Glaze colors to try" options="Celadon|Matte White|Iron Speckle|Cobalt" default="Celadon|Iron Speckle" multiple />
<date name="pickup" label="Preferred firing pickup date" default="2026-12-26" required />
<toggle name="apron" label="Borrow a studio apron" checked />
<input name="note" label="Experience or notes" placeholder="e.g. first time on the wheel" />
<button primary submit action="book">Confirm seat</button>
<button action="waitlist">Join waitlist</button>
<button url="https://example.com/studio-guide">Studio FAQ</button>
</card>

Here is a live checklist card (no buttons — edits save silently via \`onValuesChange\` without freezing):

<card title="Before You Arrive">
<toggle name="nails" label="Trim fingernails short" />
<toggle name="clothes" label="Wear washable sleeves & closed shoes" checked />
<input name="idea" label="Piece you want to make" placeholder="e.g. tea mug or noodle bowl" />
</card>`,
  },
  {
    id: "malformed",
    label: "Broken card",
    prompt: "Show me what happens when the model writes a broken card.",
    reply: `Even when a model hallucinates unknown attributes, forgets a closing tag, or writes an invalid URL, the parser degrades gracefully and surfaces structured \`issues\`.

<card title="Broken Telemetry Draft" magic-glow="neon" badge="Partial" tone="warning">
<stat label="Throughput" value="840 req/s" sparkle="yes" />
<callout tone="info" title="Graceful fallback">
Unknown attributes are ignored, invalid link protocols become non-clickable text, and an unclosed \`</card>\` auto-closes at the end of the reply.
</callout>
<button url="ftp://files.example.com/raw.csv">Download CSV</button>`,
  },
];

export const DEMO_EXAMPLES_ZH: DemoExample[] = [
  {
    id: "stats",
    label: "周报",
    prompt: "烘焙坊这周怎么样？",
    reply: `这周烘焙量一路上涨，埃塞俄比亚单品占了最大头。

<card title="烘焙坊周报" subtitle="批次记录 · 10月12日 – 10月18日" badge="达标" tone="success">
<stat label="烘焙产量" value="318" unit="kg" note="比上周 +9.4%" tone="good" trend="245,262,278,291,318" />
<stat label="损耗率" value="1.8%" note="目标 ≤ 2.5%" tone="good" />
<stat label="批发待发" value="6" unit="单" note="今天发 2 单" />

<share title="生豆产地构成" unit="kg" total-label="合计">
  <part label="埃塞俄比亚 耶加雪菲" value="132" />
  <part label="哥伦比亚 慧兰" value="94" />
  <part label="危地马拉 安提瓜" value="58" />
  <part label="瑞士水洗低因" value="34" />
</share>
</card>

要不要我把下周的生豆补货单也拟好？`,
  },
  {
    id: "items",
    label: "订单进度",
    prompt: "4821 号订单到哪一步了？有卡住的吗？",
    reply: `四个环节已经走完三个，还有一个国际包裹缺报关信息。

<card title="书店订单 #4821" subtitle="24 本 · 秋季书目预订" badge="打包中" tone="info">
<progress label="履约进度" steps="拣货|核对|打包|发出" current="3" />
<progress label="已贴面单" value="19" total="24" />

<item icon="doc" title="国内标准件（18 个包裹）" sub="快递 16:30 上门取件" badge="就绪" tone="success" />
<item icon="globe" title="欧盟航空小包（4 个包裹）" sub="报关发票已附上" value="4.6 kg" />
<item icon="alert" title="日本特快（2 个包裹）" sub="画册缺 HS 编码">
  <button action="fix_customs">补 HS 编码</button>
</item>
</card>`,
  },
  {
    id: "table",
    label: "对比",
    prompt: "比较一下这周末能租的几套镜头。",
    reply: `三套周末租赁镜头，按价格、重量和能不能取到对比如下。

<card title="周末相机器材租赁" subtitle="周五 18:00 – 周一 10:00 · 三天价" badge="有货" tone="info">
| 套装 | 租金 | 重量 | 状态 |
| --- | ---: | ---: | --- |
| 35mm f/1.4 定焦 | ¥320 | 524 g | <badge tone="success">可取</badge> |
| 24–70mm f/2.8 变焦 | ¥420 | 695 g | <badge tone="warning">仅剩 1 套</badge> |
| 70–200mm f/4 长焦 | ¥380 | 794 g | <badge tone="success">可取</badge> |

<columns weights="1 1">
<col>
**扫街最合适**
最轻，光圈最大，傍晚光线也够用。
</col>
<col>
**最全能**
人像和室内都能拍，不用换镜头。
</col>
</columns>

<details>
<summary>押金和损坏保障</summary>

- 押金：**¥1500**（归还后解冻）
- 可选意外损坏保障：**¥80/天**
- 取件前 24 小时可免费取消
</details>
</card>`,
  },
  {
    id: "trend",
    label: "故障记录",
    prompt: "东区温室今天出什么事了？",
    reply: `14:10 天窗电机卡住后东区升温，手动接管后已经回到目标范围。

<card title="植物温室 · 东区" subtitle="24 小时传感器数据和故障记录" badge="已恢复" tone="success">
<trend title="东区温度" unit="°C" labels="08:00|10:00|12:00|14:00|16:00|18:00" values="21.4|22.8|24.1|28.6|24.9|22.1" />

<bars title="湿度与目标的差值" unit="%" sort="desc">
  <part label="蕨类馆" value="4" sub="略潮" />
  <part label="兰花育苗区" value="1" />
  <part label="东区" value="-6" sub="通风后偏干" />
</bars>

<timeline title="故障记录">
  <event time="14:10" title="天窗执行器卡住" sub="20 分钟内升温 4.5 °C" tone="danger" />
  <event time="14:28" title="拉开遮阳网、开备用风机" sub="远程手动接管" tone="active" />
  <event time="15:05" title="回到 21–25 °C 区间" sub="自动排程恢复正常" tone="success" />
</timeline>
</card>`,
  },
  {
    id: "form",
    label: "报名表",
    prompt: "帮我报名这周末的陶艺课。",
    reply: `在下面选一个时段；课前准备清单随时可以勾。

<card title="周末拉坯体验课" subtitle="小工作室 · 每场最多 8 人" badge="报名中" tone="info">
<choice name="session" label="上课时段" options="周六 10:00|周六 14:30|周日 11:00" default="周六 10:00" required />
<choice name="glaze" label="想试的釉色" options="青瓷|哑光白|铁斑|钴蓝" default="青瓷|铁斑" multiple />
<date name="pickup" label="烧好后哪天来取" default="2026-12-26" required />
<toggle name="apron" label="借一条工作室围裙" checked />
<input name="note" label="经验或备注" placeholder="比如：第一次上拉坯机" />
<button primary submit action="book">确认报名</button>
<button action="waitlist">排候补</button>
<button url="https://example.com/studio-guide">常见问题</button>
</card>

这张是课前清单（没有按钮，改了就悄悄保存，不会锁住）：

<card title="来之前">
<toggle name="nails" label="把指甲剪短" />
<toggle name="clothes" label="穿耐脏的袖子和包头鞋" checked />
<input name="idea" label="想做什么" placeholder="比如：茶杯或面碗" />
</card>`,
  },
  {
    id: "malformed",
    label: "写坏的卡片",
    prompt: "模型把卡片写坏了会怎样？",
    reply: `就算模型编了不存在的属性、忘了闭合标签、写了不合法的链接，解析器也会尽量画出来，并给出结构化的 \`issues\`。

<card title="遥测草稿（写坏了）" magic-glow="neon" badge="部分" tone="warning">
<stat label="吞吐量" value="840 req/s" sparkle="yes" />
<callout tone="info" title="出错也能显示">
不认识的属性直接忽略，不合法的链接协议变成不可点的文字，没闭合的 \`</card>\` 在回复结尾自动补上。
</callout>
<button url="ftp://files.example.com/raw.csv">下载 CSV</button>`,
  },
];

import { scenes } from "./semantic.js";

function semanticExamples(zh: boolean): DemoExample[] {
  const t = (en: string, cn: string) => zh ? cn : en;
  const { live,curve,walkthrough,logs, care, slider, rating, range, grid, accordion, carousel, photos, questions, study } = scenes(zh);
  const card = (title: string, body: string) => `<card title="${title}">\n${body}\n</card>`;
  const weights = [25, 18, 14, 12, 10, 8, 6, 4, 3].map((v, i) => `<part label="${t("Zone", "区域")} ${i + 1}" value="${v}"/>`).join("\n");
  return [
    {id:'live-calc',label:t('Calculator','计算器'),prompt:t('Convert brew temperature.','换算冲煮温度。'),reply:card(t('Temperature converter','温度换算'),live)},
    {id:'computed-trend',label:t('Storage','存储费用'),prompt:t('Compare sample storage rates.','比较两种示例存储费率。'),reply:card(t('Storage estimate','存储费用估算'),curve)},
    {id:'walkthrough',label:t('TCP handshake','三次握手'),prompt:t('Explain a TCP connection.','分步解释 TCP 连接。'),reply:card(t('TCP handshake','TCP 三次握手'),walkthrough)},
    { id: "logs", label: t("Logs", "日志"), prompt: t("What happened at release time?", "发布时发生了什么？"),
      reply: t("One probe timed out after the build.", "构建完成后有一次探测超时。") + "\n\n" + card(t("Release log", "发布日志"), `${logs}\n<button primary action="review">${t("Review timeout", "排查超时")}</button>`) },
    { id: "care", label: t("Care", "养护"), prompt: t("Track the coffee machine maintenance.", "帮我记一下咖啡机养护进度。"),
      reply: card(t("Coffee machine", "咖啡机养护"), `${care}
<toggle name="notify" label="${t("Reminders", "养护提醒")}" hint="${t("Daily at 8 am", "每天早上 8 点")}" checked />
<checklist title="${t("Weekly", "每周养护")}">
  <toggle name="filter" label="${t("Inspect filter", "检查滤芯")}"/>
  <toggle name="seal" label="${t("Check seals", "检查密封圈")}"/>
</checklist>
<input name="note" label="${t("Notes", "备注")}" />`) },
    { id: "taste", label: t("Taste", "口感"), prompt: t("Can you help tune this brew?", "帮我调整一下冲煮参数。"),
      reply: card(t("Brew preferences", "饮品偏好"), `${slider}\n${rating}\n<button primary submit action="record" hint="${t("Get a suggestion for the next brew", "提交后给出下次冲煮建议")}">${t("Save preferences", "提交偏好")}</button>`) },
    { id: "charts", label: t("Charts", "图表"), prompt: t("Compare readings from the last shift.", "对比一下上一班的监测数据。"),
      reply: [card(t("Change since yesterday", "较昨日变化"), `<bars unit="%"><part label="A" value="12"/><part label="B" value="-9"/><part label="C" value="4"/></bars>\n${range}`),
        card(t("Sample distribution", "样本分布"), `<share>${weights}</share>\n<share style="bar"><part label="A" value="63"/><part label="B" value="37"/></share>`),
        card(t("Temperature", "温度走势"), '<trend labels="08:00|10:00|12:00|14:00|16:00" unit="°C"><series label="A" values="17|18|22|21|18"/><series label="B" values="18|20|23|22|17"/></trend>')].join("\n\n") },
    { id: "compare", label: t("Compare", "比较"), prompt: t("Which roast should I try?", "这次选哪款咖啡豆？"), reply: card(t("Four coffees", "四款咖啡豆"), carousel) },
    { id: "photos", label: t("Photos", "图集"), prompt: t("Show me the cafe photo series.", "看看咖啡馆的几组样片。"),
      reply: [2, 3, 4, 6].map(n => card(`${t("Coffee study", "咖啡剪影")} · ${n}`, n === 3 ? photos(n) : `<collage>\n${photos(n)}\n</collage>`)).join("\n\n") },
    { id: "health", label: t("Health", "巡检"), prompt: t("How are the services doing?", "服务恢复了吗？"),
      reply: t("Service is back. Two cache warnings remain.", "服务已恢复，还有两条缓存警告。") + "\n\n" + card(t("Service checks", "运行巡检"), `<stat label="${t("Nodes", "节点")}" value="8"/><stat label="${t("Regions", "区域")}" value="3"/>\n${grid}
<item title="${t("Latency change", "耗时变化")}" value="−4.95%" value-sub="${t("17 ms faster", "减少 17 ms")}" value-tone="good"/>
<item title="${t("Experience", "体验评分")}" rating="4.8"/>`) + "\n\n" + card(t("Follow-up", "后续检查"), `<callout tone="success" title="${t("Recovered", "主服务已恢复")}" badge="${t("OK", "正常")}" badge-tone="success">${t("All readings are back in range.", "监测值已回到目标区间。")}</callout>
<callout tone="warning" title="${t("Check cache", "缓存仍需复核")}">${t("Two warnings remain.", "还有两条异常。")}<button action="inspect">${t("Inspect", "查看异常")}</button></callout>
${accordion}
<button url="https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching">${t("Caching guide", "缓存手册")}</button>`) },
    { id: "questions", label: t("Questions", "问卷"), prompt: t("Plan a week of practice.", "帮我安排一周练习计划。"), reply: `<card title="${t("Study plan", "学习计划")}" paged>\n${questions}\n</card>` },
    { id: "study", label: t("Study", "自测"), prompt: t("Quiz me on HTTP status codes.", "帮我复习 HTTP 状态码。"),
      reply: card(t("Quick review", "翻卡自测"), `${study}\n<button action="more">${t("Give me another set", "再出一组题")}</button>`) },
    { id: "mermaid-flow", label: t("Repair triage", "故障排查"),
      prompt: t("My washing machine won't drain. How should I troubleshoot it?", "洗衣机不排水了，应该按什么步骤排查？"),
      reply: zh
        ? `先查排水管和底部滤网，这两处解决不了再约上门检修。

\`\`\`mermaid
flowchart TD
    Start[洗衣机不排水] --> Hose{排水管打折?}
    Hose -->|是| FixHose[理顺排水管]
    Hose -->|否| Filter{滤网有异物?}
    Filter -->|是| Clean[清理硬币与毛絮]
    Filter -->|否| Tech[预约师傅检修排水泵]
    FixHose --> Test[单脱水试机]
    Clean --> Test
\`\`\`

清理滤网前记得先拔电源，并在下方垫一块毛巾接水。`
        : `Check the drain hose and front lint trap first before calling a technician.

\`\`\`mermaid
flowchart TD
    Start[Washer won't drain] --> Hose{Hose kinked?}
    Hose -->|Yes| FixHose[Straighten hose]
    Hose -->|No| Filter{Lint trap clogged?}
    Filter -->|Yes| Clean[Clear coins & lint]
    Filter -->|No| Tech[Book pump repair]
    FixHose --> Test[Run spin test]
    Clean --> Test
\`\`\`

Unplug the machine and put a shallow pan under the filter before opening it.` },
    { id: "mermaid-sequence", label: t("Book transfer", "跨馆借书"),
      prompt: t("How does an interlibrary book request get from another branch to my desk?", "跨馆借书申请提交后，书是怎么调拨到我手上的？"),
      reply: zh
        ? `本馆先核对馆藏并发出调书单，分馆打包寄出后由本馆上架并通知取书。

\`\`\`mermaid
sequenceDiagram
    participant R as 读者
    participant H as 本馆
    participant P as 分馆
    R->>H: 提交跨馆借书
    H->>P: 发起调拨请求
    P-->>H: 确认有书并装袋
    P->>H: 馆际班车送达
    H-->>R: 短信通知来取书
\`\`\`

书到馆后会为你保留 5 天。`
        : `Your home branch requests the copy from the partner library and alerts you as soon as the shuttle drops it off.

\`\`\`mermaid
sequenceDiagram
    participant R as Reader
    participant H as Home Desk
    participant P as Partner Branch
    R->>H: Request out-of-branch book
    H->>P: Send transfer slip
    P-->>H: Confirm copy & bag it
    P->>H: Deliver via branch van
    H-->>R: Send hold-shelf alert
\`\`\`

Books stay on the hold shelf for five days once checked in.` },
    { id: "mermaid-card", label: t("Rain plan", "雨天预案"),
      prompt: t("Map out our rain backup plan for Saturday's market and let me trigger it.", "帮我画出周六社区市集的雨天预案，顺便配上执行按钮。"),
      reply: zh
        ? `这是周六社区市集的雨天切换路径，看天气情况可以直接触发对应方案。

<card title="周六市集雨天预案" subtitle="河畔草坪 · 09:00 布展" badge="待命" tone="info">
\`\`\`mermaid
flowchart TD
    Radar[07:00 查降水雷达] --> Heavy{降水 ≥ 3 mm/h?}
    Heavy -->|是| Indoor[转入体育馆副厅]
    Heavy -->|否| Canopy[草坪加装防雨棚]
    Indoor --> Notice[群发新摊位编号]
    Open[08:30 准点开市]
    Notice --> Open
    Canopy --> Open
\`\`\`

<button primary submit action="move_indoor">启用室内备选</button>
<button action="keep_watch">继续观望天气</button>
<button ghost action="alert_vendors">先发预警通知</button>
</card>`
        : `Here is Saturday's market fallback flow. Trigger a decision below once the morning radar comes in.

<card title="Saturday Market Rain Plan" subtitle="Riverside Lawn · 09:00 setup" badge="On standby" tone="info">
\`\`\`mermaid
flowchart TD
    Radar[07:00 Radar check] --> Heavy{Rain ≥ 3 mm/h?}
    Heavy -->|Yes| Indoor[Move to gym hall]
    Heavy -->|No| Canopy[Add tent sidewalls]
    Indoor --> Notice[Text new stall map]
    Open[08:30 Doors open]
    Notice --> Open
    Canopy --> Open
\`\`\`

<button primary submit action="move_indoor">Switch indoors</button>
<button action="keep_watch">Keep watching</button>
<button ghost action="alert_vendors">Alert vendors</button>
</card>` },
  ];
}
DEMO_EXAMPLES.push(...semanticExamples(false));
DEMO_EXAMPLES_ZH.push(...semanticExamples(true));

export const SCENE_GROUPS = [
  { zh: "数据与视图", en: "Data & views", scenes: [
    ["stats", "doc"], ["charts", "chart"], ["table", "table"], ["health", "server"], ["logs", "term"], ["trend", "clock"],
  ] },
  { zh: "交互与计算", en: "Forms & calculations", scenes: [
    ["live-calc", "gear"], ["computed-trend", "storage"], ["form", "edit"], ["questions", "tasks"], ["taste", "star"], ["care", "check"],
  ] },
  { zh: "媒体与引导", en: "Media & guides", scenes: [
    ["compare", "layers"], ["photos", "image"], ["walkthrough", "globe"], ["study", "book"], ["items", "archive"], ["malformed", "alert"],
  ] },
  { zh: "Mermaid 图示", en: "Mermaid diagrams", scenes: [
    ["mermaid-flow", "share"], ["mermaid-sequence", "clock"], ["mermaid-card", "layers"],
  ] },
] as const;

// Playback changes only the pace. Every frame is an unmodified prefix of the reply.
export function playbackOffsets(text: string, lang: "zh" | "en") {
  const offsets: number[] = [];
  // A conditional block stays invisible until the reply closes. When a chart
  // follows, send the block as one prefix instead of timing its hidden text.
  const lastChart = text.toLowerCase().lastIndexOf("<trend");
  let tagStart = -1, deferred = 0;
  let inTag = false, quote = "", url = false, weight = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (!inTag && ch === "<" && /[a-z/]/i.test(text[i + 1])) {
      inTag = true;
      tagStart = i;
    }
    if (text.startsWith("https://", i)) url = true;
    weight += url ? 1 / 54 : inTag ? 1 / 23 : /\s/.test(ch) ? 0.1 : lang === "zh" ? 1 / 3 : 1 / 6;
    if (url && /[\s)"'>]/.test(ch)) url = false;
    if (inTag) {
      if (quote) { if (ch === quote) quote = ""; }
      else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ">") {
        if (tagStart < lastChart) {
          const tag = text.slice(tagStart, i + 1);
          if (/^<when[\s>]/i.test(tag) && !tag.endsWith("/>")) deferred++;
          if (/^<\/when[\s>]/i.test(tag) && deferred > 0) deferred--;
        }
        inTag = false;
        weight = 1;
      }
    }
    if (weight >= 1 || i === text.length - 1) {
      if (!deferred || i >= lastChart || i === text.length - 1) offsets.push(i + 1);
      weight = 0;
    }
  }
  return offsets;
}
