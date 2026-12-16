// Authored Mermaid diagram examples for the main demo site's component index.
// Covers every diagram family documented in src/prompt/mermaid.ts, grouped by purpose,
// with diverse everyday scenarios and both bare-fence and <card>-wrapped usage.

type Localized = { en: string; zh: string };

export type DiagramGroupId = "flows" | "structure" | "schedules" | "analysis";

export interface DiagramGroup {
  id: DiagramGroupId;
  name: Localized;
}

export interface DiagramExample {
  id: string;
  family: string;
  group: DiagramGroupId;
  tag: string;
  name: Localized;
  desc: Localized;
  src: Localized;
}

export const DIAGRAM_GROUPS: readonly DiagramGroup[] = [
  { id: "flows", name: { en: "Flows & sequences", zh: "流程与先后" } },
  { id: "structure", name: { en: "Structure & modeling", zh: "结构与建模" } },
  { id: "schedules", name: { en: "Schedules & multi-axis", zh: "排期、流向与多维对比" } },
  { id: "analysis", name: { en: "Analysis & grammar", zh: "专题分析与语法" } },
];

function bare(mermaid: string): string {
  return `\`\`\`mermaid\n${mermaid.trim()}\n\`\`\``;
}

function wrapped(attrs: string, mermaid: string, extra = ""): string {
  const tail = extra ? `\n\n${extra.trim()}` : "";
  return `<card ${attrs}>\n\`\`\`mermaid\n${mermaid.trim()}\n\`\`\`${tail}\n</card>`;
}

export const DIAGRAM_EXAMPLES: DiagramExample[] = [
  // ── 1. Flows & sequences (7) ──────────────────────────────────────────────
  {
    id: "diagram-flowchart",
    family: "flowchart",
    group: "flows",
    tag: "flowchart TD",
    name: { en: "Flowchart", zh: "流程图" },
    desc: {
      en: "Branching decisions and paths. Example: packing for a weekend picnic by weather.",
      zh: "适合分支判断与条件流转。示例：周末野餐前按天气决定装备。",
    },
    src: {
      en: bare(`
flowchart TD
  Check[Check forecast] --> Rain{Rain > 40%?}
  Rain -->|Yes| Porch[Move to porch]
  Rain -->|No| Wind{Windy?}
  Wind -->|Yes| Stakes[Pack weighted mat]
  Wind -->|No| Blanket[Pack picnic blanket]
  Stakes --> Go[Head to park]
  Blanket --> Go
`),
      zh: bare(`
flowchart TD
  Check[查看周末天气] --> Rain{降雨概率 > 40%?}
  Rain -->|是| Porch[改去阳台聚餐]
  Rain -->|否| Wind{风力较大?}
  Wind -->|是| Stakes[带防风地钉垫]
  Wind -->|否| Blanket[带轻便野餐垫]
  Stakes --> Go[出发去公园]
  Blanket --> Go
`),
    },
  },
  {
    id: "diagram-sequence",
    family: "sequenceDiagram",
    group: "flows",
    tag: "sequenceDiagram",
    name: { en: "Sequence diagram", zh: "时序图" },
    desc: {
      en: "Back-and-forth exchanges across roles over time. Example: ordering and picking up a birthday cake.",
      zh: "适合多角色按先后顺序来回协作。示例：预订生日蛋糕到门店通知取货。",
    },
    src: {
      en: wrapped(
        'title="Birthday Cake Pre-order" subtitle="Local bakery · Saturday pickup" badge="Confirmed" tone="info"',
        `
sequenceDiagram
  participant G as Guest
  participant C as Counter
  participant B as Baker
  G->>C: Order berry cake
  C->>B: Send bake ticket
  B-->>C: Ready at 15:00
  C-->>G: Share pickup code
  B->>C: Box & chill cake
  C-->>G: Ready for pickup
`,
      ),
      zh: wrapped(
        'title="生日蛋糕预订" subtitle="社区烘焙店 · 周六取货" badge="已确认" tone="info"',
        `
sequenceDiagram
  participant G as 顾客
  participant C as 门店
  participant B as 烘焙师
  G->>C: 预订草莓蛋糕
  C->>B: 下发制作单
  B-->>C: 确认 15:00 出炉
  C-->>G: 发送取货码
  B->>C: 装盒冷藏完毕
  C-->>G: 通知到店自提
`,
      ),
    },
  },
  {
    id: "diagram-state",
    family: "stateDiagram-v2",
    group: "flows",
    tag: "stateDiagram-v2",
    name: { en: "State diagram", zh: "状态图" },
    desc: {
      en: "Lifecycle states and transitions. Example: a parcel moving from locker drop-off to pickup or return.",
      zh: "适合对象在不同状态间切换。示例：快递包裹从入柜到取件或超期退回。",
    },
    src: {
      en: wrapped(
        'title="Parcel Locker States" subtitle="Locker #14 · 48h free hold" badge="Waiting" tone="warning"',
        `
stateDiagram-v2
  [*] --> Stored: Courier drops parcel
  Stored --> PickedUp: Code entered
  Stored --> Overdue: Past 48 hours
  Overdue --> PickedUp: Late fee paid
  Overdue --> Returned: Past 7 days
  PickedUp --> [*]
  Returned --> [*]
`,
        `<button primary action="extend_hold">Extend 24h</button>
<button ghost action="view_code">Show pickup code</button>`,
      ),
      zh: wrapped(
        'title="快递柜包裹状态" subtitle="14 号格口 · 免费存放 48 小时" badge="待取件" tone="warning"',
        `
stateDiagram-v2
  [*] --> 已入柜: 快递员投递
  已入柜 --> 已取走: 输入取件码
  已入柜 --> 超期滞留: 超过 48 小时
  超期滞留 --> 已取走: 补缴滞纳金
  超期滞留 --> 退回网点: 满 7 天未取
  已取走 --> [*]
  退回网点 --> [*]
`,
        `<button primary action="extend_hold">延期 24 小时</button>
<button ghost action="view_code">查看取件码</button>`,
      ),
    },
  },
  {
    id: "diagram-journey",
    family: "journey",
    group: "flows",
    tag: "journey",
    name: { en: "User journey", zh: "体验旅程" },
    desc: {
      en: "Stage-by-stage satisfaction scores across an experience. Example: catching an early morning train.",
      zh: "适合按阶段记录用户感受评分。示例：坐早班高铁从出门到落座的体验。",
    },
    src: {
      en: bare(`
journey
  title Catching the 07:30 Train
  section Leaving Home
    Pack thermos: 5: Traveler
    Walk to metro: 4: Traveler
  section At Station
    Security line: 2: Traveler, Staff
    Find platform: 4: Traveler
  section On Board
    Stow bag & sit: 5: Traveler
`),
      zh: bare(`
journey
  title 早班高铁出行体验
  section 出门准备
    装好保温杯: 5: 乘客
    步行去地铁: 4: 乘客
  section 进站候车
    早高峰安检: 2: 乘客, 安检员
    找到检票口: 4: 乘客
  section 上车落座
    放好行李开吃: 5: 乘客
`),
    },
  },
  {
    id: "diagram-swimlane",
    family: "swimlane-beta",
    group: "flows",
    tag: "swimlane-beta",
    name: { en: "Swimlane", zh: "泳道图" },
    desc: {
      en: "Cross-role handoffs in clear lanes. Example: dropping off and picking up a winter coat at the cleaner.",
      zh: "适合跨角色分工与交接步骤。示例：送洗羽绒服在顾客和干洗店之间的交接。",
    },
    src: {
      en: bare(`
swimlane-beta TD
  subgraph Owner[Customer]
    a[Drop off coat] --> d[Try & pick up]
  end
  subgraph Shop[Cleaner]
    a --> b[Spot-treat collar]
    b --> c[Wash & press]
    c --> d
  end
`),
      zh: bare(`
swimlane-beta TD
  subgraph Owner[顾客]
    a[送店登记] --> d[验收取衣]
  end
  subgraph Shop[干洗店]
    a --> b[领口去渍]
    b --> c[清洗烘干]
    c --> d
  end
`),
    },
  },
  {
    id: "diagram-eventmodeling",
    family: "eventmodeling",
    group: "flows",
    tag: "eventmodeling",
    name: { en: "Event modeling", zh: "事件建模" },
    desc: {
      en: "UI, commands, events, and read views in one timeline slice. Example: booking a community swim lane.",
      zh: "适合用界面、命令、事件与视图串起业务切片。示例：预约社区泳池泳道。",
    },
    src: {
      en: wrapped(
        'title="Swim Lane Booking Slice" subtitle="Event modeling · Pool desk"',
        `
eventmodeling
  entity Swimmer
  entity PoolDesk
  tf 01 ui Swimmer.PickSlot "Pick Slot"
  tf 02 cmd PoolDesk.ReserveLane ->> 01 "Reserve Lane"
  tf 03 evt PoolDesk.LaneBooked ->> 02 "Lane Booked"
  tf 04 rmo PoolDesk.LaneBoard ->> 03 "Lane Schedule"
`,
      ),
      zh: wrapped(
        'title="泳池泳道预约切片" subtitle="事件建模 · 社区游泳馆"',
        `
eventmodeling
  entity Swimmer
  entity PoolDesk
  tf 01 ui Swimmer.PickSlot "选择时段"
  tf 02 cmd PoolDesk.ReserveLane ->> 01 "锁定泳道"
  tf 03 evt PoolDesk.LaneBooked ->> 02 "泳道已预约"
  tf 04 rmo PoolDesk.LaneBoard ->> 03 "今日排班表"
`,
      ),
    },
  },
  {
    id: "diagram-agentflow",
    family: "agentflow",
    group: "flows",
    tag: "agentflow",
    name: { en: "Agent flow", zh: "分支编排" },
    desc: {
      en: "Step orchestration with quick decision splits. Example: picking a weeknight dinner from the fridge.",
      zh: "适合步骤编排与条件分支。示例：下班后按冰箱存货决定做什么晚饭。",
    },
    src: {
      en: wrapped(
        'title="Weeknight Dinner Picker" badge="20 min" tone="success"',
        `
agentflow
  a[Scan fridge] --> b{Fresh greens?}
  b -->|Yes| c[Garlic stir-fry]
  b -->|No| d{Eggs & rice?}
  d -->|Yes| e[Egg fried rice]
  d -->|No| f[Order noodles]
`,
        `<button primary action="start_timer">Start 20m timer</button>
<button ghost action="swap_idea">Another idea</button>`,
      ),
      zh: wrapped(
        'title="下班快手晚餐决策" badge="20 分钟" tone="success"',
        `
agentflow
  a[翻看冰箱存货] --> b{有绿叶青菜?}
  b -->|有| c[蒜蓉快炒时蔬]
  b -->|没有| d{有鸡蛋和剩饭?}
  d -->|有| e[香葱蛋炒饭]
  d -->|没有| f[楼下买碗面]
`,
        `<button primary action="start_timer">开 20 分钟计时</button>
<button ghost action="swap_idea">换个思路</button>`,
      ),
    },
  },

  // ── 2. Structure & modeling (8) ───────────────────────────────────────────
  {
    id: "diagram-class",
    family: "classDiagram",
    group: "structure",
    tag: "classDiagram",
    name: { en: "Class diagram", zh: "类图" },
    desc: {
      en: "Object attributes, methods, and inheritance. Example: school music room instrument loans.",
      zh: "适合对象属性、方法与继承关联。示例：学校音乐室的乐器借用模型。",
    },
    src: {
      en: bare(`
classDiagram
  class Instrument {
    +String code
    +String status
    +checkOut()
  }
  class Violin {
    +String size
    +tuneStrings()
  }
  class Flute {
    +String key
    +cleanPads()
  }
  Instrument <|-- Violin
  Instrument <|-- Flute
`),
      zh: bare(`
classDiagram
  class Instrument["乐器"] {
    +String 编号
    +String 状态
    +借出登记()
  }
  class Violin["小提琴"] {
    +String 尺寸
    +校音()
  }
  class Flute["长笛"] {
    +String 调式
    +清洁按键()
  }
  Instrument <|-- Violin
  Instrument <|-- Flute
`),
    },
  },
  {
    id: "diagram-er",
    family: "erDiagram",
    group: "structure",
    tag: "erDiagram",
    name: { en: "ER diagram", zh: "实体关系图" },
    desc: {
      en: "Data entities and one-to-many cardinality. Example: a classroom reading corner log.",
      zh: "适合数据实体与一对多关联。示例：班级读书角的借阅记录模型。",
    },
    src: {
      en: wrapped(
        'title="Reading Corner Schema" subtitle="Class 4B · Book log"',
        `
erDiagram
  STUDENT ||--o{ LOAN : borrows
  BOOK ||--o{ LOAN : "checked out in"
  STUDENT {
    string id
    string name
  }
  BOOK {
    string code
    string title
  }
  LOAN {
    date due_date
  }
`,
      ),
      zh: wrapped(
        'title="班级读书角数据模型" subtitle="四年级二班 · 借阅登记"',
        `
erDiagram
  STUDENT ||--o{ LOAN : "借阅"
  BOOK ||--o{ LOAN : "被借出"
  STUDENT["学生"] {
    string 学号
    string 姓名
  }
  BOOK["图书"] {
    string 书号
    string 书名
  }
  LOAN["借阅单"] {
    date 应还日期
  }
`,
      ),
    },
  },
  {
    id: "diagram-architecture",
    family: "architecture-beta",
    group: "structure",
    tag: "architecture-beta",
    name: { en: "Architecture", zh: "分层架构" },
    desc: {
      en: "Grouped services and data stores. Example: checkout and restock services in a local grocer.",
      zh: "适合分组展示服务与数据存储的连接。示例：社区生鲜店的收银与补货链路。",
    },
    src: {
      en: wrapped(
        'title="Local Grocer Services" badge="Store ops" tone="info"',
        `
architecture-beta
  group shop(cloud)[Storefront]
  service pos(internet)[Checkout Till] in shop
  service stock(server)[Restock Sync] in shop
  service ledger(database)[Shelf Stock DB]
  pos:R --> L:stock
  stock:B --> T:ledger
`,
      ),
      zh: wrapped(
        'title="生鲜小店系统分层" badge="门店运行" tone="info"',
        `
architecture-beta
  group shop(cloud)[门店前场]
  service pos(internet)[收银台] in shop
  service stock(server)[补货同步] in shop
  service ledger(database)[货架库存库]
  pos:R --> L:stock
  stock:B --> T:ledger
`,
      ),
    },
  },
  {
    id: "diagram-c4",
    family: "C4Context",
    group: "structure",
    tag: "C4Context",
    name: { en: "C4 context", zh: "C4 上下文" },
    desc: {
      en: "People, system boundaries, and external dependencies (also C4Container, C4Component, C4Dynamic, C4Deployment). Example: half-marathon sign-up and timing.",
      zh: "适合俯瞰人员、核心系统与外部依赖（含 Container / Component 等视图）。示例：城市半马报名与计时。",
    },
    src: {
      en: bare(`
C4Context
  title Half-Marathon Registration
  Person(runner, "Runner", "Registers and views split times")
  System(portal, "Race Portal", "Manages bibs and wave groups")
  System_Ext(mat, "Timing Mat", "Records chip finish times")
  Rel(runner, portal, "Signs up", "Web")
  Rel(mat, portal, "Uploads splits", "Feed")
`),
      zh: bare(`
C4Context
  title 城市半程马拉松报名
  Person(runner, "跑者", "在线报名并查看分段成绩")
  System(portal, "赛事平台", "管理号码布与分区起跑")
  System_Ext(mat, "芯片计时毯", "采集过线与完赛时间")
  Rel(runner, portal, "提交报名", "网页")
  Rel(mat, portal, "回传分段成绩", "数据同步")
`),
    },
  },
  {
    id: "diagram-block",
    family: "block-beta",
    group: "structure",
    tag: "block-beta",
    name: { en: "Block layout", zh: "分区块图" },
    desc: {
      en: "Grid-based spatial or module layouts. Example: compact kitchen prep and cooking zones.",
      zh: "适合网格化展示空间分区或模块排布。示例：小厨房洗、切、炒、备餐区布局。",
    },
    src: {
      en: bare(`
block-beta
  columns 3
  sink["Wash"] board["Chop"] stove["Cook"]
  pass["Plating & Pantry"]:3
`),
      zh: bare(`
block-beta
  columns 3
  sink["清洗区"] board["备菜区"] stove["灶台区"]
  pass["出餐与储物台"]:3
`),
    },
  },
  {
    id: "diagram-requirement",
    family: "requirementDiagram",
    group: "structure",
    tag: "requirementDiagram",
    name: { en: "Requirement diagram", zh: "需求追踪" },
    desc: {
      en: "Tracing constraints to designs and checks. Example: freshness rules for same-day flower delivery.",
      zh: "适合把约束条件与落实方案连起来追踪。示例：同城鲜花配送的保鲜要求。",
    },
    src: {
      en: wrapped(
        'title="Flower Delivery Spec" badge="Quality check" tone="warning"',
        `
requirementDiagram
  requirement "Stem Hydration" {
    id: "FLW-01"
    text: "Keep stems damp during 2h transit"
    risk: medium
    verifymethod: inspection
  }
  element "Water Gel Wrap" {
    type: "Packaging"
  }
  "Water Gel Wrap" - satisfies -> "Stem Hydration"
`,
      ),
      zh: wrapped(
        'title="同城鲜花保鲜规范" badge="质检项" tone="warning"',
        `
requirementDiagram
  requirement "花茎保湿" {
    id: "FLW-01"
    text: "2 小时配送途中保持花茎湿润"
    risk: medium
    verifymethod: inspection
  }
  element "保水棉套" {
    type: "包装方案"
  }
  "保水棉套" - satisfies -> "花茎保湿"
`,
      ),
    },
  },
  {
    id: "diagram-packet",
    family: "packet-beta",
    group: "structure",
    tag: "packet-beta",
    name: { en: "Packet layout", zh: "字段位图" },
    desc: {
      en: "Fixed-width binary fields and bit ranges. Example: cold-chain temperature sensor frame.",
      zh: "适合定长二进制帧或编码字段的位宽说明。示例：冷链温度记录仪上报帧。",
    },
    src: {
      en: bare(`
packet-beta
  0-7: "Box ID"
  8-15: "Temp (C)"
  16-23: "Battery %"
  24-31: "Checksum"
`),
      zh: bare(`
packet-beta
  0-7: "冷箱号"
  8-15: "温度值"
  16-23: "电量%"
  24-31: "校验位"
`),
    },
  },
  {
    id: "diagram-usecase",
    family: "usecase-beta",
    group: "structure",
    tag: "usecase-beta",
    name: { en: "Use case", zh: "用例图" },
    desc: {
      en: "Actors and what they can do inside a boundary. Example: a neighborhood tool-lending shed.",
      zh: "适合列清不同角色在系统里能做什么。示例：社区共享工具角的借还分工。",
    },
    src: {
      en: wrapped(
        'title="Tool Library Roles" subtitle="Community shed"',
        `
usecase-beta
  direction TB
  actor Neighbor(Neighbor)
  actor Steward(Steward)
  systemBoundary Shed(Tool Shed)
    UC1(Borrow Drill)
    UC2(Return Tool)
    UC3(Inspect Blade)
  end
  Neighbor --> UC1
  Neighbor --> UC2
  Steward --> UC3
`,
      ),
      zh: wrapped(
        'title="社区工具角角色分工" subtitle="邻里共享屋"',
        `
usecase-beta
  direction TB
  actor Neighbor(居民)
  actor Steward(管理员)
  systemBoundary Shed(共享工具角)
    UC1(借用电钻)
    UC2(登记归还)
    UC3(检修工具)
  end
  Neighbor --> UC1
  Neighbor --> UC2
  Steward --> UC3
`,
      ),
    },
  },

  // ── 3. Schedules, flows & multi-axis (11) ─────────────────────────────────
  {
    id: "diagram-gantt",
    family: "gantt",
    group: "schedules",
    tag: "gantt",
    name: { en: "Gantt schedule", zh: "甘特图" },
    desc: {
      en: "Parallel tasks across a timeline. Example: a two-day study repainting plan.",
      zh: "适合多条任务线并行的排期安排。示例：周末两天翻新书房墙面计划。",
    },
    src: {
      en: wrapped(
        'title="Weekend Study Repaint" badge="2 days" tone="info"',
        `
gantt
  title Repaint Schedule
  dateFormat YYYY-MM-DD
  axisFormat %a
  section Prep
    Move desk & tape  :a1, 2026-05-02, 1d
    Wash & dry wall   :a2, 2026-05-02, 1d
  section Paint
    Primer coat       :b1, after a1, 1d
    Final matte coat  :b2, after b1, 1d
`,
        `<button primary action="save_plan">Save schedule</button>`,
      ),
      zh: wrapped(
        'title="周末书房刷墙排期" badge="两天完工" tone="info"',
        `
gantt
  title 翻新进度
  dateFormat YYYY-MM-DD
  axisFormat %m/%d
  section 准备
    移书桌贴美纹纸  :a1, 2026-05-02, 1d
    擦墙找平晾干    :a2, 2026-05-02, 1d
  section 粉刷
    刷一遍底漆      :b1, after a1, 1d
    刷两遍哑光面漆  :b2, after b1, 1d
`,
        `<button primary action="save_plan">保存排期</button>`,
      ),
    },
  },
  {
    id: "diagram-sankey",
    family: "sankey-beta",
    group: "schedules",
    tag: "sankey-beta",
    name: { en: "Sankey flow", zh: "桑基流向" },
    desc: {
      en: "Multi-stage quantities splitting and merging. Example: where an orchard's autumn apple harvest goes.",
      zh: "适合多级分流与汇总的数量关系。示例：果园秋收苹果流向鲜果、果干与烘焙。",
    },
    src: {
      en: bare(`
sankey-beta

Orchard Pick,Farm Stand,420
Orchard Pick,Cider Press,280
Orchard Pick,Bakery,160
Farm Stand,Fresh Bags,300
Farm Stand,Dried Slices,120
`),
      zh: bare(`
sankey-beta

果园采收,农贸摊位,420
果园采收,鲜榨工坊,280
果园采收,烘焙坊,160
农贸摊位,鲜果礼袋,300
农贸摊位,苹果干,120
`),
    },
  },
  {
    id: "diagram-radar",
    family: "radar-beta",
    group: "schedules",
    tag: "radar-beta",
    name: { en: "Radar chart", zh: "雷达图" },
    desc: {
      en: "Comparing options across 4–6 dimensions. Example: two daily running shoes across five traits.",
      zh: "适合在多个维度上横向对比方案。示例：两双日常慢跑鞋的脚感维度对比。",
    },
    src: {
      en: wrapped(
        'title="Daily Trainer Comparison" subtitle="Road running · 5 traits"',
        `
radar-beta
  axis cush["Cushion"], weight["Light"], grip["Grip"], vent["Breathable"], value["Value"]
  curve a["CloudPace"]{88, 76, 80, 84, 74}
  curve b["SwiftRoad"]{74, 92, 86, 80, 88}
  max 100
  min 0
`,
        `<button primary action="pick_cloud">Pick CloudPace</button>
<button action="pick_swift">Pick SwiftRoad</button>`,
      ),
      zh: wrapped(
        'title="日常慢跑鞋对比" subtitle="公路训练 · 五维脚感"',
        `
radar-beta
  axis cush["缓震"], weight["轻便"], grip["抓地"], vent["透气"], value["性价比"]
  curve a["云步缓震款"]{88, 76, 80, 84, 74}
  curve b["轻风竞训款"]{74, 92, 86, 80, 88}
  max 100
  min 0
`,
        `<button primary action="pick_cloud">选云步款</button>
<button action="pick_swift">选轻风款</button>`,
      ),
    },
  },
  {
    id: "diagram-quadrant",
    family: "quadrantChart",
    group: "schedules",
    tag: "quadrantChart",
    name: { en: "Quadrant chart", zh: "四象限图" },
    desc: {
      en: "Mapping items across two priority axes. Example: sorting weekend chores by effort vs visual payoff.",
      zh: "适合按两个维度给待办排优先级。示例：周末大扫除按省力程度与整洁效果定位。",
    },
    src: {
      en: bare(`
quadrantChart
  title Weekend Chore Priority
  x-axis Quick --> Takes Hours
  y-axis Subtle --> Big Payoff
  quadrant-1 Plan Together
  quadrant-2 Do First
  quadrant-3 Skip Today
  quadrant-4 Batch Later
  Clear Entry Shoes: [0.18, 0.85]
  Wipe Kitchen Counters: [0.25, 0.78]
  Sort Coat Closet: [0.76, 0.82]
  Polish Brass Handles: [0.70, 0.25]
`),
      zh: bare(`
quadrantChart
  title 周末大扫除优先级
  x-axis 省时 --> 费时
  y-axis 变化小 --> 变化大
  quadrant-1 留整块时间
  quadrant-2 顺手先做
  quadrant-3 改天再说
  quadrant-4 攒着处理
  收纳玄关鞋子: [0.18, 0.85]
  擦亮厨房台面: [0.25, 0.78]
  整理换季衣柜: [0.76, 0.82]
  擦拭柜门拉手: [0.70, 0.25]
`),
    },
  },
  {
    id: "diagram-kanban",
    family: "kanban",
    group: "schedules",
    tag: "kanban",
    name: { en: "Kanban board", zh: "看板" },
    desc: {
      en: "Column-based task board for active work. Example: prepping a school science-fair booth.",
      zh: "适合按状态列排布少量卡片任务。示例：班级科技节展台的筹备看板。",
    },
    src: {
      en: wrapped(
        'title="Science Fair Booth" badge="Friday setup" tone="info"',
        `
kanban
  todo[To Do]
    t1[Print solar poster]
  doing[In Progress]
    t2[Wire mini fan demo]
  done[Ready]
    t3[Book corner table]
`,
      ),
      zh: wrapped(
        'title="科技节展台筹备" badge="周五布展" tone="info"',
        `
kanban
  todo[待办]
    t1[打印光伏海报]
  doing[制作中]
    t2[调试小风扇模型]
  done[已完成]
    t3[登记角落展位]
`,
      ),
    },
  },
  {
    id: "diagram-mindmap",
    family: "mindmap",
    group: "schedules",
    tag: "mindmap",
    name: { en: "Mindmap", zh: "思维导图" },
    desc: {
      en: "Radiating branches around one central topic. Example: planning a weekend day hike.",
      zh: "适合围绕中心主题放射状展开要点。示例：周末轻徒步的装备与路线脑图。",
    },
    src: {
      en: bare(`
mindmap
  root((Day Hike))
    Gear
      Rain shell
      Trail shoes
    Food
      Water 2L
      Trail mix
    Route
      Ridge loop
      Sunset point
`),
      zh: bare(`
mindmap
  root((周末轻徒步))
    装备
      防风冲锋衣
      防滑徒步鞋
    补给
      2L 饮用水
      坚果能量棒
    路线
      山脊环线
      观景亭折返
`),
    },
  },
  {
    id: "diagram-treemap",
    family: "treemap-beta",
    group: "schedules",
    tag: "treemap-beta",
    name: { en: "Treemap", zh: "矩形树图" },
    desc: {
      en: "Hierarchical part-to-whole proportions by area. Example: shelf stock in a corner bookshop.",
      zh: "适合用面积层级呈现大类与子类的构成。示例：街角书店按品类的陈列册数。",
    },
    src: {
      en: bare(`
treemap-beta
"Fiction": 540
  "Novels": 340
  "Short Stories": 200
"Non-Fiction": 360
  "Cooking": 210
  "Travel": 150
`),
      zh: bare(`
treemap-beta
"文学": 540
  "长篇小说": 340
  "短篇集": 200
"生活": 360
  "美食食谱": 210
  "旅行随笔": 150
`),
    },
  },
  {
    id: "diagram-gitgraph",
    family: "gitGraph",
    group: "schedules",
    tag: "gitGraph",
    name: { en: "Git graph", zh: "分支演进" },
    desc: {
      en: "Branching and merging parallel tracks. Example: testing a spicy menu tweak before merging it in.",
      zh: "适合展示主线与实验分支的切出与合并。示例：新菜单风味试做并合入正式版。",
    },
    src: {
      en: wrapped(
        'title="Autumn Menu Recipe Track" subtitle="Test kitchen · Branching"',
        `
gitGraph
  commit id: "Base broth"
  branch chili-test
  checkout chili-test
  commit id: "Roast pepper oil"
  commit id: "Dial back heat"
  checkout main
  commit id: "Noodle timing"
  merge chili-test id: "Autumn launch"
`,
      ),
      zh: wrapped(
        'title="秋季菜单配方演进" subtitle="研发厨房 · 试味分支"',
        `
gitGraph
  commit id: "高汤定稿"
  branch spice-test
  checkout spice-test
  commit id: "熬红油辣椒"
  commit id: "调低辣度"
  checkout main
  commit id: "面条煮制计时"
  merge spice-test id: "秋款上架"
`,
      ),
    },
  },
  {
    id: "diagram-timeline",
    family: "timeline",
    group: "schedules",
    tag: "timeline",
    name: { en: "Timeline", zh: "时间轴" },
    desc: {
      en: "Chronological milestones grouped by period. Example: a three-day slow trip through an old town.",
      zh: "适合按天或按阶段梳理里程碑节点。示例：古城三日慢游行程脉络。",
    },
    src: {
      en: bare(`
timeline
  title Three-Day Old Town Trip
  Day 1 : Morning market : Canal boat ride
  Day 2 : Tea house visit : Pottery lane
  Day 3 : Hilltop temple : Train home
`),
      zh: bare(`
timeline
  title 古城三日慢游
  第一天 : 早市吃早茶 : 乘船游运河
  第二天 : 老茶馆歇脚 : 逛陶艺老街
  第三天 : 登高看古塔 : 傍晚返程
`),
    },
  },
  {
    id: "diagram-pie",
    family: "pie",
    group: "schedules",
    tag: "pie",
    name: { en: "Pie chart", zh: "饼图" },
    desc: {
      en: "Quick share breakdown (prefer native <share> when interactive inspection matters). Example: weekly workout minutes.",
      zh: "适合少量分类的占比速览（需要交互悬停时优先用原生 <share>）。示例：一周运动时长分布。",
    },
    src: {
      en: bare(`
pie showData
  title Weekly Workout (min)
  "Easy Runs" : 110
  "Strength" : 65
  "Cycling" : 50
  "Stretching" : 25
`),
      zh: bare(`
pie showData
  title 每周运动时长（分钟）
  "慢跑" : 110
  "力量" : 65
  "骑行" : 50
  "拉伸" : 25
`),
    },
  },
  {
    id: "diagram-xychart",
    family: "xychart-beta",
    group: "schedules",
    tag: "xychart-beta",
    name: { en: "XY chart", zh: "XY 坐标图" },
    desc: {
      en: "Combined bar and line plot (prefer native <trend> for interactive readouts). Example: six weeks of balcony tomato harvests.",
      zh: "适合柱状与折线叠加的坐标展示（交互趋势优先用原生 <trend>）。示例：阳台番茄 6 周采收量。",
    },
    src: {
      en: wrapped(
        'title="Balcony Tomato Harvest" subtitle="Grams picked per week"',
        `
xychart-beta
  x-axis [W1, W2, W3, W4, W5, W6]
  y-axis "Grams" 0 --> 600
  bar [140, 260, 410, 520, 460, 310]
  line [140, 260, 410, 520, 460, 310]
`,
      ),
      zh: wrapped(
        'title="阳台番茄采收记录" subtitle="每周采摘克数"',
        `
xychart-beta
  x-axis ["第1周", "第2周", "第3周", "第4周", "第5周", "第6周"]
  y-axis "克" 0 --> 600
  bar [140, 260, 410, 520, 460, 310]
  line [140, 260, 410, 520, 460, 310]
`,
      ),
    },
  },

  // ── 4. Analysis & grammar (6) ─────────────────────────────────────────────
  {
    id: "diagram-venn",
    family: "venn-beta",
    group: "analysis",
    tag: "venn-beta",
    name: { en: "Venn diagram", zh: "维恩图" },
    desc: {
      en: "Overlaps between sets. Example: students who belong to both the cycling and running clubs.",
      zh: "适合展示集合的重叠人数或共性。示例：同时参加骑行社与跑步社的同学。",
    },
    src: {
      en: bare(`
venn-beta
  title Campus Sports Clubs
  set A["Cycling"]: 18
  set B["Running"]: 22
  union A,B["Triathlon"]: 7
`),
      zh: bare(`
venn-beta
  title 校园运动社团交集
  set A["骑行社"]: 18
  set B["跑步社"]: 22
  union A,B["铁三小组"]: 7
`),
    },
  },
  {
    id: "diagram-ishikawa",
    family: "ishikawa-beta",
    group: "analysis",
    tag: "ishikawa-beta",
    name: { en: "Ishikawa diagram", zh: "鱼骨图" },
    desc: {
      en: "Categorized root-cause breakdown. Example: diagnosing why homemade pizza crust turns soggy.",
      zh: "适合从多维分类层层追查问题根因。示例：家庭自制披萨饼底不够脆的原因。",
    },
    src: {
      en: wrapped(
        'title="Why Pizza Crust Turns Soggy" badge="Root cause" tone="warning"',
        `
ishikawa-beta
  Soggy Crust
    Toppings
      Wet mozzarella
      Too much sauce
    Baking
      Cold baking stone
      Low oven temp
`,
      ),
      zh: wrapped(
        'title="披萨饼底发软归因" badge="复盘" tone="warning"',
        `
ishikawa-beta
  饼底发软不脆
    馅料配比
      奶酪水分未沥干
      番茄酱刷得太厚
    烘烤条件
      烤石预热不够
      烤箱温度偏低
`,
      ),
    },
  },
  {
    id: "diagram-treeview",
    family: "treeView-beta",
    group: "analysis",
    tag: "treeView-beta",
    name: { en: "Tree view", zh: "树形目录" },
    desc: {
      en: "Nested outlines and inventories. Example: organizing bins in a weekend road-trip trunk.",
      zh: "适合清晰列出嵌套层级或物品目录。示例：周末自驾后备箱的分箱清单。",
    },
    src: {
      en: bare(`
treeView-beta
  "Road-Trip Trunk"
    "Cooler Box"
      "Sparkling water"
      "Cut fruit"
    "Camp Bin"
      "Folding chairs"
      "Headlamps"
`),
      zh: bare(`
treeView-beta
  "自驾后备箱"
    "保温箱"
      "冰镇气泡水"
      "切块水果"
    "露营箱"
      "折叠椅"
      "头灯与充电宝"
`),
    },
  },
  {
    id: "diagram-cynefin",
    family: "cynefin-beta",
    group: "analysis",
    tag: "cynefin-beta",
    name: { en: "Cynefin framework", zh: "Cynefin 分类" },
    desc: {
      en: "Sorting issues into clear, complicated, complex, and chaotic domains. Example: running a weekend craft stall.",
      zh: "适合把问题分为明确、繁杂、复杂、混乱四域。示例：周末市集摊位当天的状况应对。",
    },
    src: {
      en: wrapped(
        'title="Craft Stall Triage" subtitle="Weekend street market"',
        `
cynefin-beta
  clear
    "Restock gift bags"
  complicated
    "Rebalance card reader Wi-Fi"
  complex
    "Lunchtime crowd taste shift"
  chaotic
    "Sudden gust lifts canopy"
`,
      ),
      zh: wrapped(
        'title="市集摊位状况分类" subtitle="周末手作市集"',
        `
cynefin-beta
  clear
    "补充手提袋和价签"
  complicated
    "排查收款扫码网络"
  complex
    "午后客群偏好变化"
  chaotic
    "突发大风掀起雨棚"
`,
      ),
    },
  },
  {
    id: "diagram-wardley",
    family: "wardley-beta",
    group: "analysis",
    tag: "wardley-beta",
    name: { en: "Wardley map", zh: "沃德利地图" },
    desc: {
      en: "Value chain visibility against component evolution. Example: what a neighborhood bike shop builds vs buys.",
      zh: "适合结合价值链可见度与成熟度做自研/外采取舍。示例：社区单车维修店的运营要素。",
    },
    src: {
      en: wrapped(
        'title="Neighborhood Bike Shop" subtitle="Build vs buy evolution"',
        `
wardley-beta
  evolution Novel -> Custom -> Product -> Commodity
  anchor SmoothRide [0.94, 0.52]
  component CustomFit [0.70, 0.36] label [-28, -10] (build)
  component StandardTubes [0.24, 0.85] label [-34, -10] (market)
  SmoothRide -> CustomFit
  CustomFit -> StandardTubes
`,
      ),
      zh: wrapped(
        'title="社区单车维修店地图" subtitle="自建与外采演化"',
        `
wardley-beta
  evolution "尝鲜" -> "定制" -> "标准品" -> "通用件"
  anchor "骑行体验" [0.94, 0.52]
  component "个性化调车" [0.70, 0.36] label [-30, -10] (build)
  component "标准内胎" [0.24, 0.85] label [-26, -10] (market)
  "骑行体验" -> "个性化调车"
  "个性化调车" -> "标准内胎"
`,
      ),
    },
  },
  {
    id: "diagram-railroad",
    family: "railroad-beta",
    group: "analysis",
    tag: "railroad-beta",
    name: { en: "Railroad grammar", zh: "铁路语法图" },
    desc: {
      en: "Visualizing syntax rules and formats (also railroad-ebnf, railroad-abnf, railroad-peg). Example: shorthand for an interval run.",
      zh: "适合可视化固定格式或语法规则（兼容 railroad-ebnf / abnf / peg）。示例：间歇跑训练计划的简写格式。",
    },
    src: {
      en: bare(`
railroad-beta
  title Interval Run Shorthand
  Set = sequence(nonterminal("Reps"), terminal("x"), nonterminal("Dist"), choice(terminal("m"), terminal("min")));
`),
      zh: bare(`
railroad-beta
  title 间歇跑简写格式
  Set = sequence(nonterminal("组数"), terminal("x"), nonterminal("时长或距离"), choice(terminal("米"), terminal("分钟")));
`),
    },
  },
];
