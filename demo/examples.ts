export interface DemoExample {
  id: string;
  label: string;
  /** What the user asked, shown as the user bubble above the reply. */
  prompt: string;
  reply: string;
}

export const DEMO_EXAMPLES: DemoExample[] = [
  {
    id: "calculator",
    label: "Live calc",
    prompt: "Compare cloud object storage tiers as our monthly data grows.",
    reply: `Drag the sliders below to recalculate monthly cost, tier advice, and the break-even curve live inside the card.

<card title="Storage Cost Estimator" subtitle="Standard vs Archive · live formula model" badge="{standard <= archive ? 'Standard wins' : 'Archive wins'}" tone="{standard <= archive ? 'success' : 'info'}">
<calc name="standard" value="{gb * 0.023 + reads * 0.004}" />
<calc name="archive" value="{gb * 0.008 + reads * 0.03}" />
<calc name="savings" value="{abs(standard - archive)}" />
<slider name="gb" label="Stored Data" min="100" max="5000" step="100" default="1500" unit="GB" />
<slider name="reads" label="Monthly Reads" min="10" max="1000" step="10" default="300" unit="10k" />
<stat label="Standard" value="{standard}" unit="USD/mo" tone="{standard <= archive ? 'good' : 'neutral'}" />
<stat label="Archive" value="{archive}" unit="USD/mo" tone="{archive < standard ? 'good' : 'neutral'}" />
<stat label="Monthly Diff" value="{savings}" unit="USD" note="Annual: {savings * 12} USD" />
<when test="{archive < standard}">
<callout tone="info" title="Archive tier saves {savings} USD/mo">With {gb} GB stored and {reads}0k reads, Archive beats Standard.</callout>
</when>
<trend title="Monthly Cost vs Storage" unit="USD" x="gb" from="100" to="5000" points="40">
  <series label="Standard" value="{standard}" />
  <series label="Archive" value="{archive}" />
</trend>
</card>`,
  },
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
    id: "calculator",
    label: "实时测算",
    prompt: "帮我算算对象存储在不同容量和读取量下，标准存储和归档存储哪个划算。",
    reply: `拖动下面的滑块，月费、方案建议和费用曲线会当场重算，不需要发消息。

<card title="对象存储费用测算" subtitle="标准 vs 归档 · 实时算式" badge="{standard <= archive ? '标准更省' : '归档更省'}" tone="{standard <= archive ? 'success' : 'info'}">
<calc name="standard" value="{gb * 0.12 + reads * 0.02}" />
<calc name="archive" value="{gb * 0.04 + reads * 0.18}" />
<calc name="savings" value="{abs(standard - archive)}" />
<slider name="gb" label="存储容量" min="100" max="5000" step="100" default="1500" unit="GB" />
<slider name="reads" label="每月读取" min="10" max="1000" step="10" default="300" unit="万次" />
<stat label="标准存储" value="{standard}" unit="元/月" tone="{standard <= archive ? 'good' : 'neutral'}" />
<stat label="归档存储" value="{archive}" unit="元/月" tone="{archive < standard ? 'good' : 'neutral'}" />
<stat label="每月差额" value="{savings}" unit="元" note="全年约 {savings * 12} 元" />
<when test="{archive < standard}">
<callout tone="info" title="归档每月可省 {savings} 元">当前 {gb} GB 存储、{reads} 万次读取下，归档存储更划算。</callout>
</when>
<trend title="不同容量下的月费用曲线" unit="元" x="gb" from="100" to="5000" points="40">
  <series label="标准存储" value="{standard}" />
  <series label="归档存储" value="{archive}" />
</trend>
</card>`,
  },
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
