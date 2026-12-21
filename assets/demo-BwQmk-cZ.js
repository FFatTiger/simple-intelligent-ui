import{s as Te,j as e,r as d,c as le,a as J,f as xe,b as Q,p as Pe,d as Ue,e as He,I as ce,Z as ee,D as we,g as W,h as $e,i as Ve,u as Ye,k as Ke,l as ze,T as Ee,P as Je,L as Qe,m as Xe,n as Ze,o as ea,C as aa,R as ta,q as ra}from"./Playground-DwToWvKT.js";const X=[{id:"flows",name:{en:"Flows & sequences",zh:"流程与先后"}},{id:"structure",name:{en:"Structure & modeling",zh:"结构与建模"}},{id:"schedules",name:{en:"Schedules & multi-axis",zh:"排期、流向与多维对比"}},{id:"analysis",name:{en:"Analysis & grammar",zh:"专题分析与语法"}}];function m(a){return`\`\`\`mermaid
${a.trim()}
\`\`\``}function g(a,t,n=""){const o=n?`

${n.trim()}`:"";return`<card ${a}>
\`\`\`mermaid
${t.trim()}
\`\`\`${o}
</card>`}const Le=[{id:"diagram-flowchart",family:"flowchart",group:"flows",tag:"flowchart TD",name:{en:"Flowchart",zh:"流程图"},desc:{en:"Branching decisions and paths. Example: packing for a weekend picnic by weather.",zh:"适合分支判断与条件流转。示例：周末野餐前按天气决定装备。"},src:{en:m(`
flowchart TD
  Check[Check forecast] --> Rain{Rain ≥ 40%?}
  Rain -->|Yes| Porch[Move to porch]
  Rain -->|No| Wind{Windy?}
  Wind -->|Yes| Stakes[Pack weighted mat]
  Wind -->|No| Blanket[Pack picnic blanket]
  Stakes --> Go[Head to park]
  Blanket --> Go
`),zh:m(`
flowchart TD
  Check[查看周末天气] --> Rain{降雨 ≥ 40%?}
  Rain -->|是| Porch[改去阳台聚餐]
  Rain -->|否| Wind{风力较大?}
  Wind -->|是| Stakes[带防风地钉垫]
  Wind -->|否| Blanket[带轻便野餐垫]
  Stakes --> Go[出发去公园]
  Blanket --> Go
`)}},{id:"diagram-sequence",family:"sequenceDiagram",group:"flows",tag:"sequenceDiagram",name:{en:"Sequence diagram",zh:"时序图"},desc:{en:"Back-and-forth exchanges across roles over time. Example: ordering and picking up a birthday cake.",zh:"适合多角色按先后顺序来回协作。示例：预订生日蛋糕到门店通知取货。"},src:{en:g('title="Birthday Cake Pre-order" subtitle="Local bakery · Saturday pickup" badge="Confirmed" tone="info"',`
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
`),zh:g('title="生日蛋糕预订" subtitle="社区烘焙店 · 周六取货" badge="已确认" tone="info"',`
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
`)}},{id:"diagram-state",family:"stateDiagram-v2",group:"flows",tag:"stateDiagram-v2",name:{en:"State diagram",zh:"状态图"},desc:{en:"Lifecycle states and transitions. Example: a parcel moving from locker drop-off to pickup or return.",zh:"适合对象在不同状态间切换。示例：快递包裹从入柜到取件或超期退回。"},src:{en:g('title="Parcel Locker States" subtitle="Locker #14 · 48h free hold" badge="Waiting" tone="warning"',`
stateDiagram-v2
  [*] --> Stored: Courier drops parcel
  Stored --> PickedUp: Code entered
  Stored --> Overdue: Past 48 hours
  Overdue --> PickedUp: Late fee paid
  Overdue --> Returned: Past 7 days
  PickedUp --> [*]
  Returned --> [*]
`,`<button primary action="extend_hold">Extend 24h</button>
<button ghost action="view_code">Show pickup code</button>`),zh:g('title="快递柜包裹状态" subtitle="14 号格口 · 免费存放 48 小时" badge="待取件" tone="warning"',`
stateDiagram-v2
  [*] --> 已入柜: 快递员投递
  已入柜 --> 已取走: 输入取件码
  已入柜 --> 超期滞留: 超过 48 小时
  超期滞留 --> 已取走: 补缴滞纳金
  超期滞留 --> 退回网点: 满 7 天未取
  已取走 --> [*]
  退回网点 --> [*]
`,`<button primary action="extend_hold">延期 24 小时</button>
<button ghost action="view_code">查看取件码</button>`)}},{id:"diagram-journey",family:"journey",group:"flows",tag:"journey",name:{en:"User journey",zh:"体验旅程"},desc:{en:"Stage-by-stage satisfaction scores across an experience. Example: catching an early morning train.",zh:"适合按阶段记录用户感受评分。示例：坐早班高铁从出门到落座的体验。"},src:{en:m(`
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
`),zh:m(`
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
`)}},{id:"diagram-swimlane",family:"swimlane-beta",group:"flows",tag:"swimlane-beta",name:{en:"Swimlane",zh:"泳道图"},desc:{en:"Cross-role handoffs in clear lanes. Example: dropping off and picking up a winter coat at the cleaner.",zh:"适合跨角色分工与交接步骤。示例：送洗羽绒服在顾客和干洗店之间的交接。"},src:{en:m(`
swimlane-beta TD
  subgraph Owner[Customer]
    a[Drop off coat] --> d[Try & pick up]
  end
  subgraph Shop[Cleaner]
    a --> b[Spot-treat collar]
    b --> c[Wash & press]
    c --> d
  end
`),zh:m(`
swimlane-beta TD
  subgraph Owner[顾客]
    a[送店登记] --> d[验收取衣]
  end
  subgraph Shop[干洗店]
    a --> b[领口去渍]
    b --> c[清洗烘干]
    c --> d
  end
`)}},{id:"diagram-eventmodeling",family:"eventmodeling",group:"flows",tag:"eventmodeling",name:{en:"Event modeling",zh:"事件建模"},desc:{en:"UI, commands, events, and read views in one timeline slice. Example: booking a community swim lane.",zh:"适合用界面、命令、事件与视图串起业务切片。示例：预约社区泳池泳道。"},src:{en:g('title="Swim Lane Booking Slice" subtitle="Event modeling · Pool desk"',`
eventmodeling
  entity Swimmer
  entity PoolDesk
  tf 01 ui Swimmer.PickSlot "Pick Slot"
  tf 02 cmd PoolDesk.ReserveLane ->> 01 "Reserve Lane"
  tf 03 evt PoolDesk.LaneBooked ->> 02 "Lane Booked"
  tf 04 rmo PoolDesk.LaneBoard ->> 03 "Lane Schedule"
`),zh:g('title="泳池泳道预约切片" subtitle="事件建模 · 社区游泳馆"',`
eventmodeling
  entity Swimmer
  entity PoolDesk
  tf 01 ui Swimmer.PickSlot "选择时段"
  tf 02 cmd PoolDesk.ReserveLane ->> 01 "锁定泳道"
  tf 03 evt PoolDesk.LaneBooked ->> 02 "泳道已预约"
  tf 04 rmo PoolDesk.LaneBoard ->> 03 "今日排班表"
`)}},{id:"diagram-agentflow",family:"agentflow",group:"flows",tag:"agentflow",name:{en:"Agent flow",zh:"分支编排"},desc:{en:"Step orchestration with quick decision splits. Example: picking a weeknight dinner from the fridge.",zh:"适合步骤编排与条件分支。示例：下班后按冰箱存货决定做什么晚饭。"},src:{en:g('title="Weeknight Dinner Picker" badge="20 min" tone="success"',`
agentflow
  a[Scan fridge] --> b{Fresh greens?}
  b -->|Yes| c[Garlic stir-fry]
  b -->|No| d{Eggs & rice?}
  d -->|Yes| e[Egg fried rice]
  d -->|No| f[Order noodles]
`,`<button primary action="start_timer">Start 20m timer</button>
<button ghost action="swap_idea">Another idea</button>`),zh:g('title="下班快手晚餐决策" badge="20 分钟" tone="success"',`
agentflow
  a[翻看冰箱存货] --> b{有绿叶青菜?}
  b -->|有| c[蒜蓉快炒时蔬]
  b -->|没有| d{有鸡蛋和剩饭?}
  d -->|有| e[香葱蛋炒饭]
  d -->|没有| f[楼下买碗面]
`,`<button primary action="start_timer">开 20 分钟计时</button>
<button ghost action="swap_idea">换个思路</button>`)}},{id:"diagram-class",family:"classDiagram",group:"structure",tag:"classDiagram",name:{en:"Class diagram",zh:"类图"},desc:{en:"Object attributes, methods, and inheritance. Example: school music room instrument loans.",zh:"适合对象属性、方法与继承关联。示例：学校音乐室的乐器借用模型。"},src:{en:m(`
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
`),zh:m(`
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
`)}},{id:"diagram-er",family:"erDiagram",group:"structure",tag:"erDiagram",name:{en:"ER diagram",zh:"实体关系图"},desc:{en:"Data entities and one-to-many cardinality. Example: a classroom reading corner log.",zh:"适合数据实体与一对多关联。示例：班级读书角的借阅记录模型。"},src:{en:g('title="Reading Corner Schema" subtitle="Class 4B · Book log"',`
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
`),zh:g('title="班级读书角数据模型" subtitle="四年级二班 · 借阅登记"',`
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
`)}},{id:"diagram-architecture",family:"architecture-beta",group:"structure",tag:"architecture-beta",name:{en:"Architecture",zh:"分层架构"},desc:{en:"Grouped services and data stores. Example: checkout and restock services in a local grocer.",zh:"适合分组展示服务与数据存储的连接。示例：社区生鲜店的收银与补货链路。"},src:{en:g('title="Local Grocer Services" badge="Store ops" tone="info"',`
architecture-beta
  group shop(cloud)[Storefront]
  service pos(internet)[Checkout Till] in shop
  service stock(server)[Restock Sync] in shop
  service ledger(database)[Shelf Stock DB]
  pos:R --> L:stock
  stock:B --> T:ledger
`),zh:g('title="生鲜小店系统分层" badge="门店运行" tone="info"',`
architecture-beta
  group shop(cloud)[门店前场]
  service pos(internet)[收银台] in shop
  service stock(server)[补货同步] in shop
  service ledger(database)[货架库存库]
  pos:R --> L:stock
  stock:B --> T:ledger
`)}},{id:"diagram-c4",family:"C4Context",group:"structure",tag:"C4Context",name:{en:"C4 context",zh:"C4 上下文"},desc:{en:"People, system boundaries, and external dependencies (also C4Container, C4Component, C4Dynamic, C4Deployment). Example: half-marathon sign-up and timing.",zh:"适合俯瞰人员、核心系统与外部依赖（含 Container / Component 等视图）。示例：城市半马报名与计时。"},src:{en:m(`
C4Context
  title Half-Marathon Registration
  Person(runner, "Runner", "Registers and views split times")
  System(portal, "Race Portal", "Manages bibs and wave groups")
  System_Ext(mat, "Timing Mat", "Records chip finish times")
  Rel(runner, portal, "Signs up", "Web")
  Rel(mat, portal, "Uploads splits", "Feed")
`),zh:m(`
C4Context
  title 城市半程马拉松报名
  Person(runner, "跑者", "在线报名并查看分段成绩")
  System(portal, "赛事平台", "管理号码布与分区起跑")
  System_Ext(mat, "芯片计时毯", "采集过线与完赛时间")
  Rel(runner, portal, "提交报名", "网页")
  Rel(mat, portal, "回传分段成绩", "数据同步")
`)}},{id:"diagram-block",family:"block-beta",group:"structure",tag:"block-beta",name:{en:"Block layout",zh:"分区块图"},desc:{en:"Grid-based spatial or module layouts. Example: compact kitchen prep and cooking zones.",zh:"适合网格化展示空间分区或模块排布。示例：小厨房洗、切、炒、备餐区布局。"},src:{en:m(`
block-beta
  columns 3
  sink["Wash"] board["Chop"] stove["Cook"]
  pass["Plating & Pantry"]:3
`),zh:m(`
block-beta
  columns 3
  sink["清洗区"] board["备菜区"] stove["灶台区"]
  pass["出餐与储物台"]:3
`)}},{id:"diagram-requirement",family:"requirementDiagram",group:"structure",tag:"requirementDiagram",name:{en:"Requirement diagram",zh:"需求追踪"},desc:{en:"Tracing constraints to designs and checks. Example: freshness rules for same-day flower delivery.",zh:"适合把约束条件与落实方案连起来追踪。示例：同城鲜花配送的保鲜要求。"},src:{en:g('title="Flower Delivery Spec" badge="Quality check" tone="warning"',`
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
`),zh:g('title="同城鲜花保鲜规范" badge="质检项" tone="warning"',`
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
`)}},{id:"diagram-packet",family:"packet-beta",group:"structure",tag:"packet-beta",name:{en:"Packet layout",zh:"字段位图"},desc:{en:"Fixed-width binary fields and bit ranges. Example: cold-chain temperature sensor frame.",zh:"适合定长二进制帧或编码字段的位宽说明。示例：冷链温度记录仪上报帧。"},src:{en:m(`
packet-beta
  0-7: "Box ID"
  8-15: "Temp (C)"
  16-23: "Battery %"
  24-31: "Checksum"
`),zh:m(`
packet-beta
  0-7: "冷箱号"
  8-15: "温度值"
  16-23: "电量%"
  24-31: "校验位"
`)}},{id:"diagram-usecase",family:"usecase-beta",group:"structure",tag:"usecase-beta",name:{en:"Use case",zh:"用例图"},desc:{en:"Actors and what they can do inside a boundary. Example: a neighborhood tool-lending shed.",zh:"适合列清不同角色在系统里能做什么。示例：社区共享工具角的借还分工。"},src:{en:g('title="Tool Library Roles" subtitle="Community shed"',`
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
`),zh:g('title="社区工具角角色分工" subtitle="邻里共享屋"',`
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
`)}},{id:"diagram-gantt",family:"gantt",group:"schedules",tag:"gantt",name:{en:"Gantt schedule",zh:"甘特图"},desc:{en:"Parallel tasks across a timeline. Example: a two-day study repainting plan.",zh:"适合多条任务线并行的排期安排。示例：周末两天翻新书房墙面计划。"},src:{en:g('title="Weekend Study Repaint" badge="2 days" tone="info"',`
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
`,'<button primary action="save_plan">Save schedule</button>'),zh:g('title="周末书房刷墙排期" badge="两天完工" tone="info"',`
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
`,'<button primary action="save_plan">保存排期</button>')}},{id:"diagram-sankey",family:"sankey-beta",group:"schedules",tag:"sankey-beta",name:{en:"Sankey flow",zh:"桑基流向"},desc:{en:"Multi-stage quantities splitting and merging. Example: where an orchard's autumn apple harvest goes.",zh:"适合多级分流与汇总的数量关系。示例：果园秋收苹果流向鲜果、果干与烘焙。"},src:{en:m(`
sankey-beta

Orchard Pick,Farm Stand,420
Orchard Pick,Cider Press,280
Orchard Pick,Bakery,160
Farm Stand,Fresh Bags,300
Farm Stand,Dried Slices,120
`),zh:m(`
sankey-beta

果园采收,农贸摊位,420
果园采收,鲜榨工坊,280
果园采收,烘焙坊,160
农贸摊位,鲜果礼袋,300
农贸摊位,苹果干,120
`)}},{id:"diagram-radar",family:"radar-beta",group:"schedules",tag:"radar-beta",name:{en:"Radar chart",zh:"雷达图"},desc:{en:"Comparing options across 4–6 dimensions. Example: two daily running shoes across five traits.",zh:"适合在多个维度上横向对比方案。示例：两双日常慢跑鞋的脚感维度对比。"},src:{en:g('title="Daily Trainer Comparison" subtitle="Road running · 5 traits"',`
radar-beta
  axis cush["Cushion"], weight["Light"], grip["Grip"], vent["Breathable"], value["Value"]
  curve a["CloudPace"]{88, 76, 80, 84, 74}
  curve b["SwiftRoad"]{74, 92, 86, 80, 88}
  max 100
  min 0
`,`<button primary action="pick_cloud">Pick CloudPace</button>
<button action="pick_swift">Pick SwiftRoad</button>`),zh:g('title="日常慢跑鞋对比" subtitle="公路训练 · 五维脚感"',`
radar-beta
  axis cush["缓震"], weight["轻便"], grip["抓地"], vent["透气"], value["性价比"]
  curve a["云步缓震款"]{88, 76, 80, 84, 74}
  curve b["轻风竞训款"]{74, 92, 86, 80, 88}
  max 100
  min 0
`,`<button primary action="pick_cloud">选云步款</button>
<button action="pick_swift">选轻风款</button>`)}},{id:"diagram-quadrant",family:"quadrantChart",group:"schedules",tag:"quadrantChart",name:{en:"Quadrant chart",zh:"四象限图"},desc:{en:"Mapping items across two priority axes. Example: sorting weekend chores by effort vs visual payoff.",zh:"适合按两个维度给待办排优先级。示例：周末大扫除按省力程度与整洁效果定位。"},src:{en:m(`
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
`),zh:m(`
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
`)}},{id:"diagram-kanban",family:"kanban",group:"schedules",tag:"kanban",name:{en:"Kanban board",zh:"看板"},desc:{en:"Column-based task board for active work. Example: prepping a school science-fair booth.",zh:"适合按状态列排布少量卡片任务。示例：班级科技节展台的筹备看板。"},src:{en:g('title="Science Fair Booth" badge="Friday setup" tone="info"',`
kanban
  todo[To Do]
    t1[Print solar poster]
  doing[In Progress]
    t2[Wire mini fan demo]
  done[Ready]
    t3[Book corner table]
`),zh:g('title="科技节展台筹备" badge="周五布展" tone="info"',`
kanban
  todo[待办]
    t1[打印光伏海报]
  doing[制作中]
    t2[调试小风扇模型]
  done[已完成]
    t3[登记角落展位]
`)}},{id:"diagram-mindmap",family:"mindmap",group:"schedules",tag:"mindmap",name:{en:"Mindmap",zh:"思维导图"},desc:{en:"Radiating branches around one central topic. Example: planning a weekend day hike.",zh:"适合围绕中心主题放射状展开要点。示例：周末轻徒步的装备与路线脑图。"},src:{en:m(`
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
`),zh:m(`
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
`)}},{id:"diagram-treemap",family:"treemap-beta",group:"schedules",tag:"treemap-beta",name:{en:"Treemap",zh:"矩形树图"},desc:{en:"Hierarchical part-to-whole proportions by area. Example: shelf stock in a corner bookshop.",zh:"适合用面积层级呈现大类与子类的构成。示例：街角书店按品类的陈列册数。"},src:{en:m(`
treemap-beta
"Fiction": 540
  "Novels": 340
  "Short Stories": 200
"Non-Fiction": 360
  "Cooking": 210
  "Travel": 150
`),zh:m(`
treemap-beta
"文学": 540
  "长篇小说": 340
  "短篇集": 200
"生活": 360
  "美食食谱": 210
  "旅行随笔": 150
`)}},{id:"diagram-gitgraph",family:"gitGraph",group:"schedules",tag:"gitGraph",name:{en:"Git graph",zh:"分支演进"},desc:{en:"Branching and merging parallel tracks. Example: testing a spicy menu tweak before merging it in.",zh:"适合展示主线与实验分支的切出与合并。示例：新菜单风味试做并合入正式版。"},src:{en:g('title="Autumn Menu Recipe Track" subtitle="Test kitchen · Branching"',`
gitGraph
  commit id: "Base broth"
  branch chili-test
  checkout chili-test
  commit id: "Roast pepper oil"
  commit id: "Dial back heat"
  checkout main
  commit id: "Noodle timing"
  merge chili-test id: "Autumn launch"
`),zh:g('title="秋季菜单配方演进" subtitle="研发厨房 · 试味分支"',`
gitGraph
  commit id: "高汤定稿"
  branch spice-test
  checkout spice-test
  commit id: "熬红油辣椒"
  commit id: "调低辣度"
  checkout main
  commit id: "面条煮制计时"
  merge spice-test id: "秋款上架"
`)}},{id:"diagram-timeline",family:"timeline",group:"schedules",tag:"timeline",name:{en:"Timeline",zh:"时间轴"},desc:{en:"Chronological milestones grouped by period. Example: a three-day slow trip through an old town.",zh:"适合按天或按阶段梳理里程碑节点。示例：古城三日慢游行程脉络。"},src:{en:m(`
timeline
  title Three-Day Old Town Trip
  Day 1 : Morning market : Canal boat ride
  Day 2 : Tea house visit : Pottery lane
  Day 3 : Hilltop temple : Train home
`),zh:m(`
timeline
  title 古城三日慢游
  第一天 : 早市吃早茶 : 乘船游运河
  第二天 : 老茶馆歇脚 : 逛陶艺老街
  第三天 : 登高看古塔 : 傍晚返程
`)}},{id:"diagram-pie",family:"pie",group:"schedules",tag:"pie",name:{en:"Pie chart",zh:"饼图"},desc:{en:"Quick share breakdown (prefer native <share> when interactive inspection matters). Example: weekly workout minutes.",zh:"适合少量分类的占比速览（需要交互悬停时优先用原生 <share>）。示例：一周运动时长分布。"},src:{en:m(`
pie showData
  title Weekly Workout (min)
  "Easy Runs" : 110
  "Strength" : 65
  "Cycling" : 50
  "Stretching" : 25
`),zh:m(`
pie showData
  title 每周运动时长（分钟）
  "慢跑" : 110
  "力量" : 65
  "骑行" : 50
  "拉伸" : 25
`)}},{id:"diagram-xychart",family:"xychart-beta",group:"schedules",tag:"xychart-beta",name:{en:"XY chart",zh:"XY 坐标图"},desc:{en:"Combined bar and line plot (prefer native <trend> for interactive readouts). Example: six weeks of balcony tomato harvests.",zh:"适合柱状与折线叠加的坐标展示（交互趋势优先用原生 <trend>）。示例：阳台番茄 6 周采收量。"},src:{en:g('title="Balcony Tomato Harvest" subtitle="Grams picked per week"',`
xychart-beta
  x-axis [W1, W2, W3, W4, W5, W6]
  y-axis "Grams" 0 --> 600
  bar [140, 260, 410, 520, 460, 310]
  line [140, 260, 410, 520, 460, 310]
`),zh:g('title="阳台番茄采收记录" subtitle="每周采摘克数"',`
xychart-beta
  x-axis ["第1周", "第2周", "第3周", "第4周", "第5周", "第6周"]
  y-axis "克" 0 --> 600
  bar [140, 260, 410, 520, 460, 310]
  line [140, 260, 410, 520, 460, 310]
`)}},{id:"diagram-venn",family:"venn-beta",group:"analysis",tag:"venn-beta",name:{en:"Venn diagram",zh:"维恩图"},desc:{en:"Overlaps between sets. Example: students who belong to both the cycling and running clubs.",zh:"适合展示集合的重叠人数或共性。示例：同时参加骑行社与跑步社的同学。"},src:{en:m(`
venn-beta
  title Campus Sports Clubs
  set A["Cycling"]: 18
  set B["Running"]: 22
  union A,B["Triathlon"]: 7
`),zh:m(`
venn-beta
  title 校园运动社团交集
  set A["骑行社"]: 18
  set B["跑步社"]: 22
  union A,B["铁三小组"]: 7
`)}},{id:"diagram-ishikawa",family:"ishikawa-beta",group:"analysis",tag:"ishikawa-beta",name:{en:"Ishikawa diagram",zh:"鱼骨图"},desc:{en:"Categorized root-cause breakdown. Example: diagnosing why homemade pizza crust turns soggy.",zh:"适合从多维分类层层追查问题根因。示例：家庭自制披萨饼底不够脆的原因。"},src:{en:g('title="Why Pizza Crust Turns Soggy" badge="Root cause" tone="warning"',`
ishikawa-beta
  Soggy Crust
    Toppings
      Wet mozzarella
      Too much sauce
    Baking
      Cold baking stone
      Low oven temp
`),zh:g('title="披萨饼底发软归因" badge="复盘" tone="warning"',`
ishikawa-beta
  饼底发软不脆
    馅料配比
      奶酪水分未沥干
      番茄酱刷得太厚
    烘烤条件
      烤石预热不够
      烤箱温度偏低
`)}},{id:"diagram-treeview",family:"treeView-beta",group:"analysis",tag:"treeView-beta",name:{en:"Tree view",zh:"树形目录"},desc:{en:"Nested outlines and inventories. Example: organizing bins in a weekend road-trip trunk.",zh:"适合清晰列出嵌套层级或物品目录。示例：周末自驾后备箱的分箱清单。"},src:{en:m(`
treeView-beta
  "Road-Trip Trunk"
    "Cooler Box"
      "Sparkling water"
      "Cut fruit"
    "Camp Bin"
      "Folding chairs"
      "Headlamps"
`),zh:m(`
treeView-beta
  "自驾后备箱"
    "保温箱"
      "冰镇气泡水"
      "切块水果"
    "露营箱"
      "折叠椅"
      "头灯与充电宝"
`)}},{id:"diagram-cynefin",family:"cynefin-beta",group:"analysis",tag:"cynefin-beta",name:{en:"Cynefin framework",zh:"Cynefin 分类"},desc:{en:"Sorting issues into clear, complicated, complex, and chaotic domains. Example: running a weekend craft stall.",zh:"适合把问题分为明确、繁杂、复杂、混乱四域。示例：周末市集摊位当天的状况应对。"},src:{en:g('title="Craft Stall Triage" subtitle="Weekend street market"',`
cynefin-beta
  clear
    "Restock gift bags"
  complicated
    "Rebalance card reader Wi-Fi"
  complex
    "Lunchtime crowd taste shift"
  chaotic
    "Sudden gust lifts canopy"
`),zh:g('title="市集摊位状况分类" subtitle="周末手作市集"',`
cynefin-beta
  clear
    "补充手提袋和价签"
  complicated
    "排查收款扫码网络"
  complex
    "午后客群偏好变化"
  chaotic
    "突发大风掀起雨棚"
`)}},{id:"diagram-wardley",family:"wardley-beta",group:"analysis",tag:"wardley-beta",name:{en:"Wardley map",zh:"沃德利地图"},desc:{en:"Value chain visibility against component evolution. Example: what a neighborhood bike shop builds vs buys.",zh:"适合结合价值链可见度与成熟度做自研/外采取舍。示例：社区单车维修店的运营要素。"},src:{en:g('title="Neighborhood Bike Shop" subtitle="Build vs buy evolution"',`
wardley-beta
  evolution Novel -> Custom -> Product -> Commodity
  anchor SmoothRide [0.94, 0.52]
  component CustomFit [0.70, 0.36] label [-28, -10] (build)
  component StandardTubes [0.24, 0.85] label [-34, -10] (market)
  SmoothRide -> CustomFit
  CustomFit -> StandardTubes
`),zh:g('title="社区单车维修店地图" subtitle="自建与外采演化"',`
wardley-beta
  evolution "尝鲜" -> "定制" -> "标准品" -> "通用件"
  anchor "骑行体验" [0.94, 0.52]
  component "个性化调车" [0.70, 0.36] label [-30, -10] (build)
  component "标准内胎" [0.24, 0.85] label [-26, -10] (market)
  "骑行体验" -> "个性化调车"
  "个性化调车" -> "标准内胎"
`)}},{id:"diagram-railroad",family:"railroad-beta",group:"analysis",tag:"railroad-beta",name:{en:"Railroad grammar",zh:"铁路语法图"},desc:{en:"Visualizing syntax rules and formats (also railroad-ebnf, railroad-abnf, railroad-peg). Example: shorthand for an interval run.",zh:"适合可视化固定格式或语法规则（兼容 railroad-ebnf / abnf / peg）。示例：间歇跑训练计划的简写格式。"},src:{en:m(`
railroad-beta
  title Interval Run Shorthand
  Set = sequence(nonterminal("Reps"), terminal("x"), nonterminal("Dist"), choice(terminal("m"), terminal("min")));
`),zh:m(`
railroad-beta
  title 间歇跑简写格式
  Set = sequence(nonterminal("组数"), terminal("x"), nonterminal("时长或距离"), choice(terminal("米"), terminal("分钟")));
`)}}],pe=[{id:"stat",tag:"<stat>",name:{en:"Key numbers",zh:"关键数字"},desc:{en:"Headline values with a note, tone and optional sparkline.",zh:"醒目的数字，带说明、好坏色，可加走势小线。"},src:{en:`<card title="Coffee cart · today">
<stat label="Cups sold" value="214" note="+12% vs Monday" tone="good" trend="160,171,188,190,214" />
<stat label="Avg. wait" value="3.4" unit="min" note="Peak 7 min" />
<stat label="Oat milk left" value="2" unit="cartons" note="Restock" tone="bad" />
</card>`,zh:`<card title="咖啡车 · 今天">
<stat label="卖出" value="214" unit="杯" note="比周一 +12%" tone="good" trend="160,171,188,190,214" />
<stat label="平均等待" value="3.4" unit="分钟" note="高峰 7 分钟" />
<stat label="燕麦奶" value="2" unit="盒" note="该补货了" tone="bad" />
</card>`}},{id:"share",tag:"<share>",name:{en:"Proportion charts",zh:"占比图"},desc:{en:"Inspect the ring or segmented bar with a tap or arrow keys.",zh:"轻触或用方向键查看占比环和分段条的数值。"},src:{en:`<card title="Where the weekend went">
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
</card>`,zh:`<card title="周末时间花在哪">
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
</card>`}},{id:"trend",tag:"<trend>",name:{en:"Trend chart",zh:"趋势图"},desc:{en:"Focus a chart and use arrow keys to compare all series at each point.",zh:"聚焦图表，按方向键查看同一时点各系列的数值。"},src:{en:`<card title="Bakery footfall">
<trend unit="visitors" labels="Mon|Tue|Wed|Thu|Fri|Sat" values="86|74|92|101|133|168" />
<trend style="bar" unit="loaves" labels="Wk 1|Wk 2|Wk 3">
  <series label="Sourdough" values="120|135|150" />
  <series label="Rye" values="60|58|71" />
</trend>
</card>`,zh:`<card title="面包店客流">
<trend unit="人" labels="周一|周二|周三|周四|周五|周六" values="86|74|92|101|133|168" />
<trend style="bar" unit="个" labels="第1周|第2周|第3周">
  <series label="酸种" values="120|135|150" />
  <series label="黑麦" values="60|58|71" />
</trend>
</card>`}},{id:"bars",tag:"<bars>",name:{en:"Bar chart",zh:"条形图"},desc:{en:"Inspect sorted values with a tap or arrow keys.",zh:"轻触或用方向键查看排序后的数值。"},src:{en:`<card title="Book club votes">
<bars unit="votes" sort="desc">
  <part label="The Long Way Home" value="14" />
  <part label="Salt and Stars" value="9" sub="2 abstained" />
  <part label="Paper Lanterns" value="6" />
</bars>
</card>`,zh:`<card title="读书会投票">
<bars unit="票" sort="desc">
  <part label="《回家的长路》" value="14" />
  <part label="《盐与星》" value="9" sub="2 人弃权" />
  <part label="《纸灯笼》" value="6" />
</bars>
</card>`}},{id:"progress",tag:"<progress>",name:{en:"Progress indicator",zh:"进度指示器"},desc:{en:"Named steps with the current one, or value out of total.",zh:"分步骤标出当前一步，或者「已完成 / 总数」。"},src:{en:`<card title="Moving house">
<progress label="Plan" steps="Pack|Load|Drive|Unpack" current="2" />
<progress label="Boxes packed" value="31" total="40" />
</card>`,zh:`<card title="搬家">
<progress label="步骤" steps="打包|装车|运输|拆箱" current="2" />
<progress label="已打包" value="31" total="40" />
</card>`}},{id:"item",tag:"<item>",name:{en:"Item rows",zh:"条目行"},desc:{en:"Icon, title, detail, a value or badge — and buttons inside.",zh:"图标、标题、说明、数值或徽标，行里还能放按钮。"},src:{en:`<card title="Trip bookings">
<item icon="cal" title="Train to Lisbon" sub="Fri 08:12 · Seat 42A" badge="Confirmed" tone="success" />
<item icon="key" title="Alfama guesthouse" sub="2 nights" value="€186" value-sub="€93/night" value-tone="good" />
<item icon="alert" title="Museum tickets" sub="Sold out for Saturday">
  <button action="sunday">Try Sunday</button>
</item>
</card>`,zh:`<card title="行程预订">
<item icon="cal" title="去杭州的高铁" sub="周五 08:12 · 5 车 12F" badge="已出票" tone="success" />
<item icon="key" title="西湖边民宿" sub="住 2 晚" value="¥860" value-sub="每晚 ¥430" value-tone="good" />
<item icon="alert" title="博物馆门票" sub="周六已约满">
  <button action="sunday">改约周日</button>
</item>
</card>`}},{id:"table",tag:"table · <badge>",name:{en:"Tables and badges",zh:"表格和徽标"},desc:{en:"Status badges sit alongside text in Markdown cells.",zh:"直接写 Markdown 表格；徽标哪里都能插。"},src:{en:`<card title="Plant watering">
| Plant | Every | Last | Status |
| --- | ---: | --- | --- |
| Monstera | 7 days | Mon | <badge tone="success">OK</badge> |
| Fiddle fig | 10 days | 12 days ago | <badge tone="danger">Overdue</badge> +2d |
| Pothos | 5 days | Wed | <badge tone="warning">Tomorrow</badge> |
</card>`,zh:`<card title="浇水表">
| 植物 | 间隔 | 上次 | 状态 |
| --- | ---: | --- | --- |
| 龟背竹 | 7 天 | 周一 | <badge tone="success">正常</badge> |
| 琴叶榕 | 10 天 | 12 天前 | <badge tone="danger">超时</badge> 2 天 |
| 绿萝 | 5 天 | 周三 | <badge tone="warning">明天</badge> |
</card>`}},{id:"timeline",tag:"<timeline>",name:{en:"Timeline",zh:"时间线"},desc:{en:"What happened when, with tone per event.",zh:"什么时候发生了什么，每件事可以标颜色。"},src:{en:`<card title="Parcel #A-2291">
<timeline>
  <event time="Mon 09:40" title="Picked up" tone="success" />
  <event time="Tue 22:15" title="Customs hold" sub="Invoice requested" tone="danger" />
  <event time="Wed 11:02" title="Released, out for delivery" tone="active" />
</timeline>
</card>`,zh:`<card title="包裹 A-2291">
<timeline>
  <event time="周一 09:40" title="已揽收" tone="success" />
  <event time="周二 22:15" title="海关扣留" sub="要求补发票" tone="danger" />
  <event time="周三 11:02" title="已放行，派送中" tone="active" />
</timeline>
</card>`}},{id:"callout",tag:"<callout>",name:{en:"Callouts",zh:"提示框"},desc:{en:"Info, warning or danger notes the reader shouldn't miss.",zh:"不想让人漏看的说明、提醒或警告。"},src:{en:`<card title="Before you repaint">
<callout tone="warning" title="Lead paint possible">
The house is from 1962. Test a chip before sanding.
</callout>
<callout tone="success" badge="Ready" badge-tone="success">Primer dries in 4 hours at 20 °C.</callout>
</card>`,zh:`<card title="刷墙之前">
<callout tone="warning" title="可能有含铅涂料">
房子是 1962 年的，打磨前先取一小块检测。
</callout>
<callout tone="success" badge="就绪" badge-tone="success">底漆 20 °C 下 4 小时干透。</callout>
</card>`}},{id:"columns",tag:"<columns> · <details>",name:{en:"Columns and fold-outs",zh:"分栏和折叠"},desc:{en:"Side-by-side blocks; tuck long detail behind a summary.",zh:"左右并排；长内容折起来，点开再看。"},src:{en:`<card title="Two laptops">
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
</card>`,zh:`<card title="两台笔记本">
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
</card>`}},{id:"choice",tag:"<choice>",name:{en:"Choice group",zh:"选项组"},desc:{en:"Single or multiple; chips when few, a dropdown when many, or let people write their own.",zh:"单选或多选；选项少摆成小块，多了变下拉，也能让人自己写。"},src:{en:`<card title="Dinner order">
<choice name="main" label="Main" options="Ramen|Bibimbap|Pad thai" default="Ramen" required />
<choice name="extras" label="Extras" options="Egg|Kimchi|Extra noodles|Spicy oil" multiple />
<choice name="note" label="Allergies" options="None|Peanuts" allow-custom placeholder="Something else" />
<button primary submit>Place order</button>
</card>`,zh:`<card title="晚饭点什么">
<choice name="main" label="主食" options="拉面|拌饭|炒河粉" default="拉面" required />
<choice name="extras" label="加料" options="溏心蛋|泡菜|加面|辣油" multiple />
<choice name="note" label="忌口" options="没有|花生" allow-custom placeholder="其他忌口" />
<button primary submit>下单</button>
</card>`}},{id:"fields",tag:"<input> · <date> · <toggle>",name:{en:"Form fields",zh:"表单字段"},desc:{en:"Text, numbers, dates, times and switches. Values save as people type.",zh:"文字、数字、日期、时间、开关。边填边存。"},src:{en:`<card title="Dog walking request">
<input name="dog" label="Dog's name" placeholder="e.g. Biscuit" required />
<input name="walks" label="Walks per week" type="number" min="1" max="14" default="3" />
<date name="start" label="Start on" default="2026-12-21" />
<time name="at" label="Preferred time" default="07:30" />
<toggle name="photos" label="Send me a photo" hint="After each walk" checked />
<button primary submit>Send request</button>
</card>`,zh:`<card title="遛狗预约">
<input name="dog" label="狗狗名字" placeholder="比如：饼干" required />
<input name="walks" label="每周几次" type="number" min="1" max="14" default="3" />
<date name="start" label="从哪天开始" default="2026-12-21" />
<time name="at" label="希望的时间" default="07:30" />
<toggle name="photos" label="发张照片给我" hint="每次遛完后" checked />
<button primary submit>提交预约</button>
</card>`}},{id:"buttons",tag:"<button>",name:{en:"Buttons",zh:"按钮"},desc:{en:"Primary, normal, quiet, destructive, or a plain link.",zh:"主按钮、普通、低调、危险操作，或者直接是链接。"},src:{en:`<card title="Your table at Nori, Sat 19:30">
<button primary submit hint="Keep your original table">Keep booking</button>
<button>Change time</button>
<button ghost>Add a note</button>
<button danger>Cancel booking</button>
<button url="https://example.com/menu">See menu</button>
</card>`,zh:`<card title="周六 19:30 · 海苔小馆 4 人位">
<button primary submit hint="保留原来的四人位">保留预订</button>
<button>改时间</button>
<button ghost>加备注</button>
<button danger>取消预订</button>
<button url="https://example.com/menu">看菜单</button>
</card>`}},{id:"quick",tag:"quick reply",name:{en:"Quick replies",zh:"快捷回复"},desc:{en:"One choice and no buttons: the options become reply buttons.",zh:"只有一道单选、没有按钮时，选项直接变成回复按钮。"},src:{en:`<card title="Where should we shoot this weekend?">
<choice name="spot" label="Pick one" options="Botanic garden|Old harbour|River reeds" />
</card>`,zh:`<card title="周末去哪拍照？">
<choice name="spot" label="挑一个" options="植物园温室|老码头仓库|江边芦苇滩" />
</card>`}}],N=Te(!1),R=Te(!0);function T(a,t,n,o,r,i){const h=y=>`<card title="${o[y]}"${a==="paged"?" paged":""}>
${i[y]}
</card>`;return{id:a,tag:`<${t}>`,name:n,desc:r,src:{en:h("en"),zh:h("zh")}}}pe.push(T("tabs","tabs",{en:"Tabs",zh:"标签页"},{en:"Log levels",zh:"日志级别"},{en:"Browse read-only panels using arrow keys.",zh:"用方向键切换只读面板。"},{en:N.logs,zh:R.logs}),T("checklist","checklist",{en:"Checklist",zh:"检查清单"},{en:"Daily care",zh:"每日养护"},{en:"Restore only the original checks in this group.",zh:"只恢复这个分组的初始勾选。"},{en:N.care,zh:R.care}),T("slider","slider",{en:"Slider and calculation",zh:"滑块与动态计算"},{en:"Brew temperature",zh:"冲煮温度"},{en:"Half-degree increments from 80 to 100 °C.",zh:"从 80 到 100 °C，每格半度。"},{en:N.live,zh:R.live}),T("computed-trend","trend x",{en:"Reactive chart",zh:"响应式曲线"},{en:"Storage cost",zh:"存储费用对比"},{en:"Sample rates for illustration only.",zh:"调整滑块，比较两种示例费率。"},{en:N.curve,zh:R.curve}),T("walkthrough","steps",{en:"Steps",zh:"分步引导"},{en:"TCP handshake",zh:"TCP 三次握手"},{en:"Read one step at a time.",zh:"按步骤查看连接状态。"},{en:N.walkthrough,zh:R.walkthrough}),T("rating","rating",{en:"Star rating",zh:"星级评分"},{en:"Taste test",zh:"试饮打分"},{en:"Choose one to five stars, or clear your rating.",zh:"选 1 至 5 星，也可以清除评分。"},{en:N.rating,zh:R.rating}),T("carousel","carousel",{en:"Carousel",zh:"轮播"},{en:"Roast finder",zh:"咖啡豆对比"},{en:"Swipe to compare. Only the button chooses a roast.",zh:"横滑比较，点击按钮选款。"},{en:N.carousel,zh:R.carousel}),T("collage","collage",{en:"Photo collage",zh:"图片拼贴"},{en:"Coffee studies",zh:"咖啡剪影"},{en:"Open the last tile to see the hidden photos.",zh:"点击末格查看折叠的原图。"},{en:`<collage>
${N.photos(6)}
</collage>`,zh:`<collage>
${R.photos(6)}
</collage>`}),T("stats-grid","stats",{en:"Metric grid",zh:"指标网格"},{en:"Service health",zh:"服务状态"},{en:"Group related metrics in a grid.",zh:"在宫格里对照相关指标。"},{en:N.grid,zh:R.grid}),T("range-bars",'bars mode="range"',{en:"Range bars",zh:"区间条形图"},{en:"Daily spread",zh:"日间区间"},{en:"Compare ranges, including negative and equal endpoints.",zh:"对比跨零区间和等值点。"},{en:N.range,zh:R.range}),T("accordion","details",{en:"Accordion",zh:"折叠面板"},{en:"Inspection notes",zh:"检查笔记"},{en:"Expand individual sections or the entire group.",zh:"逐条查看或全部展开。"},{en:N.accordion,zh:R.accordion}),T("paged","card paged",{en:"Paged form",zh:"分页表单"},{en:"Practice plan",zh:"练习计划"},{en:"One question per page, one final answer.",zh:"每页一题，最后统一提交。"},{en:N.questions,zh:R.questions}),T("flashcards","flashcards",{en:"Flashcards",zh:"翻卡"},{en:"Quick review",zh:"翻卡自测"},{en:"Flip, mark and restart locally.",zh:"翻面、标记和重来都在本地。"},{en:N.study,zh:R.study}),{id:"mobile-chips",tag:"<choice>",name:{en:"Compact choice chips",zh:"选项胶囊（移动端）"},desc:{en:"Short 1–2 character chips stay 30px tall pills with 44px touch targets on mobile.",zh:"短字选项在手机端保持 30px 纤细胶囊，透明热区扩至 44×44px 且零重叠。"},src:{en:`<card title="Quick order size" subtitle="Short chips stay slim on phones">
<choice name="size" label="Size" options="S|M|L" default="M" required />
<choice name="channel" label="Notify via" options="Email|SMS|Push" allow-custom placeholder="Another channel" />
<choice name="checks" label="Capabilities" options="Validate|Formula|Repair|Paging" default="Validate|Repair" multiple />
<button primary submit action="confirm">Confirm</button>
</card>`,zh:`<card title="测试卡：选项胶囊" subtitle="1–2 字选项在手机端保持纤细胶囊与 44px 触区">
<choice name="size" label="规模" options="小|中|大" default="中" required />
<choice name="channel" label="消息走哪个渠道" options="邮件|短信|应用内推送" allow-custom placeholder="自己写渠道" />
<choice name="checks" label="勾选你想测的能力" options="表单校验|实时计算|条件渲染|异常修复|分页卡片" default="表单校验|异常修复" multiple />
<button primary submit action="confirm">用这个配置</button>
</card>`}},{id:"env-vars",tag:"<item copy>",name:{en:"Copy & secret rows",zh:"键值复制与遮掩行"},desc:{en:"Key-value rows with one-click copy, masked secrets with reveal toggle, and share links.",zh:"左右对齐键值一键复制、敏感值遮掩切换与无标题分享链接行。"},src:{en:`<card title="Environment Variables" subtitle="Production · 3 variables" badge="Synced" tone="success">
<item title="DATABASE_URL" value="postgres://app:prod@db.internal:5432/main" secret copy />
<item title="NEXT_PUBLIC_API" value="https://api.example.com" copy />
<item title="STRIPE_SECRET" value="sk_live_demo_only_placeholder" secret copy />
<item value="https://app.co/invite/x8f2k" copy />
</card>`,zh:`<card title="环境变量与分享链接" subtitle="生产环境 · 3 个变量" badge="已同步" tone="success">
<item title="DATABASE_URL" value="postgres://app:prod@db.internal:5432/main" secret copy />
<item title="NEXT_PUBLIC_API" value="https://api.example.com" copy />
<item title="STRIPE_SECRET" value="sk_live_demo_only_placeholder" secret copy />
<item value="https://app.co/invite/x8f2k" copy />
</card>`}},{id:"shipping-address",tag:"<columns> form",name:{en:"Two-column address form",zh:"两列并排表单"},desc:{en:"Short fields sit cleanly side by side on desktop and stack on narrow screens.",zh:"短字段桌面端两列齐平并排，窄容器与手机端自动回退单列。"},src:{en:`<card title="Shipping Address" subtitle="Where should we deliver?">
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
</card>`,zh:`<card title="收货地址" subtitle="请填写配送信息">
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
</card>`}},{id:"traffic-channels",tag:'<trend style="bar"> · <tabs>',name:{en:"Grouped bars & tabs",zh:"分组柱图与分段 Tab"},desc:{en:"Multi-series rounded bar chart with gridlines, hover focus, centered legend, tabs and badges.",zh:"带参考网格线、分组悬浮高亮、居中图例的多系列圆角柱图，以及分段 Tab 与徽标。"},src:{en:`<card title="Traffic channels" subtitle="Monthly desktop and mobile sessions" badge="Pending" tone="neutral">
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
</card>`,zh:`<card title="流量渠道" subtitle="近 6 个月桌面端与移动端访问量" badge="待复核" tone="neutral">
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
</card>`}});const na=Le.map(a=>a.id);function Z(a){return a.replace(/^#/,"").toLowerCase()==="diagrams"}pe.push(...Le.map(a=>({id:a.id,tag:a.tag,name:a.name,desc:a.desc,src:a.src,diagramGroup:a.group})));const sa=/(<!--[\s\S]*?-->)|(<\/?)([a-z][\w-]*)|([\w-]+)(=)|("[^"]*")|(\/?>)|(\*\*[^*\n]+\*\*)|(`[^`\n]+`)/gi;function ia(a){const t=[];let n=0,o=0,r=!1;for(const i of a.matchAll(sa)){const h=i.index??0;h>n&&t.push(a.slice(n,h)),i[1]?t.push(e.jsx("span",{className:"t-com",children:i[1]},o++)):i[2]?(r=!0,t.push(e.jsx("span",{className:"t-pun",children:i[2]},o++),e.jsx("span",{className:"t-tag",children:i[3]},o++))):i[4]&&r?t.push(e.jsx("span",{className:"t-attr",children:i[4]},o++),e.jsx("span",{className:"t-pun",children:"="},o++)):i[6]&&r?t.push(e.jsx("span",{className:"t-str",children:i[6]},o++)):i[7]&&r?(r=!1,t.push(e.jsx("span",{className:"t-pun",children:i[7]},o++))):i[8]&&!r?t.push(e.jsx("span",{className:"t-strong",children:i[8]},o++)):i[9]&&!r?t.push(e.jsx("span",{className:"t-code",children:i[9]},o++)):t.push(i[0]),n=h+i[0].length}return t.push(a.slice(n)),t}const oa=/(\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`)|\b(import|from|export|const|let|function|return|await|async|new)\b|(<\/?)([A-Z][\w.]*)|([a-zA-Z]+)(?==\{)|(\/>)|\b([a-z]\w*)(?=\()/g;function la(a){const t=[];let n=0,o=0;for(const r of a.matchAll(oa)){const i=r.index??0;i>n&&t.push(a.slice(n,i)),r[1]?t.push(e.jsx("span",{className:"t-com",children:r[1]},o++)):r[2]?t.push(e.jsx("span",{className:"t-str",children:r[2]},o++)):r[3]?t.push(e.jsx("span",{className:"t-kw",children:r[3]},o++)):r[4]?t.push(e.jsx("span",{className:"t-pun",children:r[4]},o++),e.jsx("span",{className:"t-tag",children:r[5]},o++)):r[6]?t.push(e.jsx("span",{className:"t-attr",children:r[6]},o++)):r[7]?t.push(e.jsx("span",{className:"t-pun",children:r[7]},o++)):r[8]&&t.push(e.jsx("span",{className:"t-fn",children:r[8]},o++)),n=i+r[0].length}return t.push(a.slice(n)),t}const de={en:{full:`Here are the two candidate maintenance windows.

<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC" default="Sat 02:00 UTC" display="chips" required />
<input name="owner" label="On-call owner" placeholder="e.g. Maya Lin" />
<toggle name="notify" label="Post status update beforehand" checked />
<button primary submit action="schedule">Confirm window</button>
<button action="defer">Postpone</button>
</card>`,streamCutoff:245,broken:`Here are the two candidate maintenance windows.

<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC`,repairedCard:`<card title="Maintenance Window" badge="Needs decision" tone="warning">
<stat label="Estimated Downtime" value="12 min" tone="good" />
<choice name="window" label="Pick a slot" options="Sat 02:00 UTC|Sun 04:00 UTC" default="Sat 02:00 UTC" required />
<toggle name="notify" label="Post status update beforehand" checked />
<button primary submit action="schedule">Confirm window</button>
</card>`,sampleOwner:"Maya Lin",sampleSlot:"Sun 04:00 UTC",freezeReason:"User replied directly in chat"},zh:{full:`以下是两个候选维护窗口，请确认时段。

<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00" default="周六 02:00" display="chips" required />
<input name="owner" label="值班负责人" placeholder="例如：林岚" />
<toggle name="notify" label="提前发布维护公告" checked />
<button primary submit action="schedule">确认时段</button>
<button action="defer">延后处理</button>
</card>`,streamCutoff:196,broken:`以下是两个候选维护窗口，请确认时段。

<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00`,repairedCard:`<card title="维护窗口确认" badge="待确认" tone="warning">
<stat label="预计停机" value="12 分钟" tone="good" />
<choice name="window" label="选择时段" options="周六 02:00|周日 04:00" default="周六 02:00" required />
<toggle name="notify" label="提前发布维护公告" checked />
<button primary submit action="schedule">确认时段</button>
</card>`,sampleOwner:"林岚",sampleSlot:"周日 04:00",freezeReason:"用户直接在对话中文字回复，卡片已冻结"}},Ce={en:{title:"Card lifecycle",lede:"Walk one card through streaming, silent drafts, submission, model answer text, freezing, and in-place repair using the core lifecycle helpers.",tracks:{journey:"Full lifecycle",repair:"Repair broken card"},steps:[{id:"streaming",label:"1. Streaming",helper:"parseReply({ streaming: true })",note:"While the reply streams, the card renders progressively and stays read-only with no record yet."},{id:"editable",label:"2. Editable",helper:"prepareCardActions()",note:"Once the turn closes, create an open CardState keyed by segment.digest. Edit the card directly or click the next step."},{id:"draft",label:"3. Save draft",helper:"applyCardValues()",note:"Silent field edits update record.values and bump version without waking the model."},{id:"submitted",label:"4. Submit",helper:"applyCardAction()",note:'Pressing an action button validates fields, locks status to "done", and produces model-facing answer text.'},{id:"frozen",label:"5. Freeze",helper:"freezeCard()",note:"If the user replies in chat instead of clicking the card, freeze the open record with an unavailable reason."}],nextStep:"Next step",reset:"Reset",phaseLabel:"cardPhase",helperLabel:"Active helper",answerTitle:"Next-turn text for model",recordTitle:"CardState record",noRecord:"// No CardState record yet (card is still streaming)",noRecordDegraded:"// No CardState record yet (card is degraded until repaired)",expandCard:"Full JSON",compactCard:"Compact JSON",repairBtn:"Run repairReply(reply, ask)",repairing:"Holding card & calling ask()…",repairReset:"Reset broken card",repairNotes:{degraded:'A cut-off attribute quote left the card degraded (card_cut). parseReply marks segment.degraded = true and cardPhase returns "degraded".',holding:"While repairReply runs a hidden rewrite turn, pass holdCards={[0]} to keep the card in its streaming skeleton out of sight.",repaired:"repairReply validated the rewritten card with repairedCardSource, spliced it into segment.range, and dropped holdCards — the card is now live."},repairPromptLabel:"Prompt sent to ask(prompt, 0)",holdLabel:"holdCards",repairedLabel:"repaired",issuesLabel:"issues",errorPrefix:"Validation"},zh:{title:"卡片生命周期",lede:"用核心生命周期函数完整走一遍：流式生成、静默草稿、提交、生成给模型的下一轮文字、冻结，以及损坏卡片的原地修复。",tracks:{journey:"完整流转",repair:"损坏卡片原地修复"},steps:[{id:"streaming",label:"1. 流式生成中",helper:"parseReply({ streaming: true })",note:"回复还在输出时，卡片逐步生长并保持只读，尚未创建 CardState 记录。"},{id:"editable",label:"2. 可编辑",helper:"prepareCardActions()",note:"回复结束后按 segment.digest 创建 open 记录。你可以直接操作卡片，或点击下一步。"},{id:"draft",label:"3. 填写草稿",helper:"applyCardValues()",note:"修改字段静默写入 record.values 并递增 version，不会触发模型下一轮。"},{id:"submitted",label:"4. 提交",helper:"applyCardAction()",note:"点击按钮后校验字段、转为 done 并写入 result，同时生成下一轮喂给模型的文字。"},{id:"frozen",label:"5. 冻结",helper:"freezeCard()",note:"如果用户没点卡片而是直接文字回复，调用 freezeCard 冻结 open 记录并展示原因。"}],nextStep:"下一步",reset:"重置",phaseLabel:"cardPhase",helperLabel:"当前调用",answerTitle:"模型下一轮看到的文字",recordTitle:"CardState 记录",noRecord:"// 尚未创建 CardState（卡片仍在流式生成中）",noRecordDegraded:"// 尚未创建 CardState（卡片已降级，修复后创建）",expandCard:"完整 JSON",compactCard:"精简 JSON",repairBtn:"调用 repairReply(reply, ask)",repairing:"保持流式占位并调用 ask()…",repairReset:"恢复写坏的卡片",repairNotes:{degraded:'属性引号写到一半断掉触发 card_cut，parseReply 将 segment.degraded 标为 true，cardPhase 返回 "degraded"。',holding:"后台调用 repairReply 期间传入 holdCards={[0]}，卡片维持流式骨架状态，用户无感知。",repaired:"repairReply 用 repairedCardSource 校验重写结果并按 segment.range 原地替换，撤掉 holdCards 后卡片立即可交互。"},repairPromptLabel:"传给 ask(prompt, 0) 的修复提示",holdLabel:"holdCards",repairedLabel:"repaired",issuesLabel:"issues",errorPrefix:"校验提示"}};function $(a,t=!1){return Pe(a,{streaming:t}).segments.find(n=>n.type==="card")}function O(a,t="turn-demo"){const n=$(a,!1);if(!n||n.degraded)return;const{card:o,actions:r}=$e(n.card);return{card:o,actions:r,source:{itemId:t,cardIndex:0,digest:n.digest},status:"open",version:0}}function da(a,t){return a?t?a:{status:a.status,version:a.version,source:a.source,...a.values!==void 0?{values:a.values}:{},...a.valuesUpdatedAt?{valuesUpdatedAt:a.valuesUpdatedAt}:{},...a.result?{result:a.result}:{},...a.feedback?{feedback:a.feedback}:{},...a.updatedAt?{updatedAt:a.updatedAt}:{},card:`<Card "${a.card.header?.title??""}" · ${a.card.body.elements.length} elements>`}:null}function ca(){const a=typeof window<"u"?W("lifecycle")?.toLowerCase():null;return a==="streaming"||a==="editable"||a==="draft"||a==="submitted"||a==="frozen"?{track:"journey",step:a,repair:"degraded"}:a==="degraded"||a==="repaired"?{track:"repair",step:"editable",repair:a}:{track:"journey",step:"editable",repair:"degraded"}}function ua({lang:a}){const t=Ce[a],n=de[a],o=d.useMemo(ca,[]),[r,i]=d.useState(o.track),[h,y]=d.useState(o.step),[v,b]=d.useState(()=>K(o.step,a)),[x,C]=d.useState(()=>ge(o.step)),[z,k]=d.useState(a),[S,j]=d.useState(""),[E,D]=d.useState(!1),[s,p]=d.useState(0),[f,A]=d.useState(o.repair),[_,L]=d.useState(()=>o.repair==="repaired"?n.broken.slice(0,$(n.broken)?.range[0]??n.broken.length)+n.repairedCard:n.broken),[M,I]=d.useState(()=>o.repair==="repaired"?O(n.repairedCard,"turn-repair"):void 0),[Be,te]=d.useState(()=>o.repair==="repaired"?[0]:[]),[he,re]=d.useState(()=>{const l=$(n.broken);return l?le(l,0):""}),Y=d.useRef(0),me=d.useRef(a);d.useEffect(()=>()=>clearTimeout(Y.current),[]),d.useEffect(()=>{if(me.current===a)return;me.current=a,k(a),j(""),b(K(h,a));const l=de[a],u=$(l.broken);if(re(u?le(u,0):""),f==="repaired"){const c=l.broken.slice(0,u?.range[0]??l.broken.length)+l.repairedCard;L(c),I(O(c,"turn-repair"))}else clearTimeout(Y.current),A("degraded"),L(l.broken),I(void 0),te([])},[a,h,f]);function ge(l){return Ce[a].steps.find(u=>u.id===l)?.helper??"cardPhase()"}function K(l,u){const c=de[u];if(l==="streaming")return;const w=O(c.full,"turn-lifecycle");if(!w)return;if(l==="editable")return w;const G=J(w,w.card,{version:w.version,values:{window:c.sampleSlot,owner:c.sampleOwner,notify:!0}}),q="record"in G?G.record:w;if(l==="draft")return q;if(l==="frozen")return xe(q,c.freezeReason);const ye=q.actions?.find(ke=>ke.kind==="button"&&ke.actionName==="schedule"),ve=Q(q,q.card,{action:{tag:"button",action:"schedule"},action_id:ye?.id,button_text:ye?.label,form_value:q.values,version:q.version});return"record"in ve?ve.record:q}function ne(l){if(j(""),y(l),C(ge(l)),p(u=>u+1),l==="streaming"){b(void 0);return}if(l==="editable"){b(O(n.full,"turn-lifecycle"));return}if(l==="draft"){const u=v&&v.status==="open"?v:O(n.full,"turn-lifecycle");if(!u)return;const c=J(u,u.card,{version:u.version,values:{window:n.sampleSlot,owner:n.sampleOwner,notify:!0}});"record"in c&&b(c.record);return}if(l==="submitted"){const u=v&&v.status==="open"?v:K("draft",a);if(!u)return;const c=u.actions?.find(G=>G.kind==="button"&&G.actionName==="schedule"),w=Q(u,u.card,{action:{tag:"button",action:"schedule"},action_id:c?.id,button_text:c?.label,form_value:u.values,version:u.version});"record"in w&&b(w.record);return}if(l==="frozen"){const u=v&&v.status==="open"?v:K("draft",a);if(!u)return;b(xe(u,n.freezeReason))}}function Ae(l,{card:u}){if(j(""),r==="journey"){const c=v??O(n.full,"turn-lifecycle");if(!c)return;const w=J(c,u,{values:l,version:c.version});"record"in w&&(b(w.record),y("draft"),C("applyCardValues()"))}else{if(!M)return;const c=J(M,u,{values:l,version:M.version});"record"in c&&I(c.record)}}function De(l,{card:u}){if(j(""),r==="journey"){const c=v??O(n.full,"turn-lifecycle");if(!c)return;const w=Q(c,u,{...l,version:c.version});return"record"in w?(b(w.record),y("submitted"),C("applyCardAction()"),{ok:!0}):"error"in w?(j(w.error),{ok:!1,message:w.error}):{ok:!1,message:"Card state changed",conflictRecord:w.conflict}}else{if(!M)return;const c=Q(M,u,{...l,version:M.version});return"record"in c?(I(c.record),{ok:!0}):"error"in c?(j(c.error),{ok:!1,message:c.error}):{ok:!1,message:"Card state changed",conflictRecord:c.conflict}}}async function Me(){if(f!=="degraded")return;j(""),A("holding");const l=n.broken,u=n.repairedCard,c=await Ve(l,async w=>(re(w),await new Promise(G=>{Y.current=window.setTimeout(G,600)}),u));L(c.reply),te(c.repaired),I(O(c.reply,"turn-repair")),A("repaired")}function qe(){clearTimeout(Y.current),j(""),A("degraded"),L(n.broken),I(void 0),te([]);const l=$(n.broken);re(l?le(l,0):"")}const F=r==="journey"&&h==="streaming",se=r==="journey"?F?n.full.slice(0,n.streamCutoff):n.full:_,ie=r==="repair"&&f==="holding"?[0]:void 0,be=d.useMemo(()=>Pe(se,{streaming:F}),[se,F]),Oe=be.segments.find(l=>l.type==="card"),P=r==="journey"?v:M,Ge=d.useMemo(()=>{if(P?.source?.digest)return{[P.source.digest]:P}},[P]),U=Ue(Oe,P,{streaming:F,holdCards:ie,cardIndex:0}),fe=d.useMemo(()=>U!=="submitted"||!P?"":He(P.card,P,{locale:z}),[U,P,z]),oe=["streaming","editable","draft","submitted","frozen"],We=oe[(oe.indexOf(h)+1)%oe.length],_e=t.steps.find(l=>l.id===h),Ie=r==="journey"?x:f==="degraded"?"parseReply() → segment.degraded":f==="holding"?"repairReply() + holdCards={[0]}":M?.status==="done"?"applyCardAction()":"repairReply() → repairedCardSource()",Fe=r==="journey"?_e.note:t.repairNotes[f];return e.jsxs("section",{className:"d-section d-lifecycle",id:"lifecycle",children:[e.jsxs("header",{className:"d-lc-head",children:[e.jsxs("div",{children:[e.jsx("h2",{children:t.title}),e.jsx("p",{className:"d-lc-lede",children:t.lede})]}),e.jsxs("div",{className:"d-palettes d-lc-tracks",role:"tablist","aria-label":t.title,children:[e.jsx("button",{type:"button",role:"tab","aria-selected":r==="journey","aria-pressed":r==="journey",onClick:()=>{i("journey"),j("")},children:t.tracks.journey}),e.jsx("button",{type:"button",role:"tab","aria-selected":r==="repair","aria-pressed":r==="repair",onClick:()=>{i("repair"),j("")},children:t.tracks.repair})]})]}),r==="journey"?e.jsxs("div",{className:"d-lc-bar",children:[e.jsx("div",{className:"d-lc-steps",role:"group","aria-label":t.tracks.journey,children:t.steps.map(l=>e.jsx("button",{type:"button",className:"d-lc-step","aria-pressed":h===l.id,onClick:()=>ne(l.id),children:l.label},l.id))}),e.jsxs("div",{className:"d-lc-actions",children:[e.jsxs("button",{type:"button",className:"d-lc-btn-primary",onClick:()=>ne(We),children:[t.nextStep," →"]}),e.jsx("button",{type:"button",className:"d-lc-btn-ghost",onClick:()=>ne("streaming"),children:t.reset})]})]}):e.jsxs("div",{className:"d-lc-bar",children:[e.jsxs("div",{className:"d-lc-actions",children:[e.jsx("button",{type:"button",className:"d-lc-btn-primary",disabled:f!=="degraded",onClick:Me,children:f==="holding"?t.repairing:t.repairBtn}),e.jsx("button",{type:"button",className:"d-lc-btn-ghost",onClick:qe,children:t.repairReset})]}),e.jsxs("div",{className:"d-lc-repair-meta",children:[e.jsxs("span",{children:[e.jsx("code",{children:t.holdLabel}),": ",ie?"[0]":"[]"]}),e.jsxs("span",{children:[e.jsx("code",{children:t.repairedLabel}),": [",Be.join(", "),"]"]}),e.jsxs("span",{children:[e.jsx("code",{children:t.issuesLabel}),": ",be.issues.length]})]})]}),e.jsx("p",{className:"d-lc-note",children:Fe}),e.jsxs("div",{className:"d-lc-grid",children:[e.jsxs("div",{className:"d-lc-stage",id:"lifecycle-preview",children:[e.jsx("div",{className:"d-reply","aria-busy":F||f==="holding",children:e.jsx(ce,{text:se,streaming:F,holdCards:ie,records:Ge,messages:a==="zh"?ee:void 0,onValuesChange:Ae,onAction:De,renderText:l=>e.jsx(we,{className:"d-text",text:l}),renderMarkdown:({text:l,className:u,inline:c})=>e.jsx(we,{className:u,text:l,inline:c})},`${a}-${r}-${r==="journey"?s:f}`)}),S&&e.jsxs("p",{className:"d-lc-error",role:"alert",children:[t.errorPrefix,": ",S]})]}),e.jsxs("aside",{className:"d-lc-inspector","aria-label":t.recordTitle,children:[e.jsxs("div",{className:"d-lc-status-row",children:[e.jsxs("div",{className:"d-lc-kv",children:[e.jsx("span",{className:"d-lc-k",children:t.phaseLabel}),e.jsxs("code",{className:"d-lc-phase","data-phase":U,children:['"',U,'"']})]}),e.jsxs("div",{className:"d-lc-kv",children:[e.jsx("span",{className:"d-lc-k",children:t.helperLabel}),e.jsx("code",{className:"d-lc-helper",children:Ie})]})]}),U==="submitted"&&fe&&e.jsxs("div",{className:"d-lc-answer",children:[e.jsxs("div",{className:"d-lc-box-head",children:[e.jsxs("span",{children:[t.answerTitle," · ",e.jsx("code",{children:"cardAnswerText"})]}),e.jsxs("div",{className:"d-lang",role:"group","aria-label":"cardAnswerText locale",children:[e.jsx("button",{type:"button","aria-pressed":z==="zh",onClick:()=>k("zh"),children:"zh"}),e.jsx("span",{"aria-hidden":"true",children:"/"}),e.jsx("button",{type:"button","aria-pressed":z==="en",onClick:()=>k("en"),children:"en"})]})]}),e.jsx("pre",{className:"d-lc-answer-text",children:fe})]}),r==="repair"&&he&&e.jsxs("details",{className:"d-lc-prompt-box",open:f==="degraded",children:[e.jsx("summary",{children:t.repairPromptLabel}),e.jsx("pre",{children:he})]}),e.jsxs("div",{className:"d-lc-json-box",children:[e.jsxs("div",{className:"d-lc-box-head",children:[e.jsx("span",{children:t.recordTitle}),P&&e.jsx("button",{type:"button",className:"d-lc-toggle",onClick:()=>D(l=>!l),children:E?t.compactCard:t.expandCard})]}),e.jsx("pre",{className:"d-lc-json",children:e.jsx("code",{children:P?JSON.stringify(da(P,E),null,2):U==="degraded"?t.noRecordDegraded:t.noRecord})})]})]})]})]})}const ue="https://github.com/FFatTiger/simple-intelligent-ui",pa="https://www.npmjs.com/package/simple-intelligent-ui",Se="npm i simple-intelligent-ui";function je({text:a,s:t}){const[n,o]=d.useState(""),r=d.useRef(0);d.useEffect(()=>()=>clearTimeout(r.current),[]);async function i(){try{await navigator.clipboard.writeText(a),o(t.copied)}catch{o(t.copyFailed)}clearTimeout(r.current),r.current=window.setTimeout(()=>o(""),1600)}return e.jsx("button",{type:"button",className:"d-copy",onClick:i,"aria-label":n||t.copy,title:n||t.copy,"aria-live":"polite",children:e.jsx("svg",{viewBox:"0 0 20 20",width:"16",height:"16",fill:"none",stroke:"currentColor",strokeWidth:"1.5","aria-hidden":"true",children:n?e.jsx("path",{d:n===t.copied?"M3 10l5 5 9-10":"M4 4l12 12M16 4 4 16"}):e.jsxs(e.Fragment,{children:[e.jsx("rect",{x:"7",y:"7",width:"10",height:"11",rx:"2"}),e.jsx("path",{d:"M4.5 13A2 2 0 0 1 3 11V4a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2"})]})})})}const Ne=["top","gallery","lifecycle","host","start"];function ha({lang:a,setLang:t,dark:n,toggleTheme:o}){const r=Ee[a],[i,h]=d.useState("top"),[y,v]=d.useState(!1),[b,x]=d.useState(!1),C=d.useRef(null),z=d.useRef(null);return d.useEffect(()=>{const k=Ne.map(E=>document.getElementById(E));function S(){const E=window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2,D=k.findLast(s=>s.getBoundingClientRect().top<=90);h(E?"start":D?.id??"top"),v(window.scrollY>1)}S();const j=new ResizeObserver(S);return k.forEach(E=>j.observe(E)),window.addEventListener("scroll",S,{passive:!0}),window.addEventListener("resize",S),()=>{j.disconnect(),window.removeEventListener("scroll",S),window.removeEventListener("resize",S)}},[]),d.useEffect(()=>{if(!b)return;const k=S=>{z.current?.contains(S.target)||x(!1)};return document.addEventListener("pointerdown",k),document.addEventListener("focusin",k),()=>{document.removeEventListener("pointerdown",k),document.removeEventListener("focusin",k)}},[b]),e.jsx("header",{className:"d-bar","data-scrolled":y,children:e.jsxs("nav",{className:"d-wrap d-nav","aria-label":r.menu,ref:z,onKeyDown:k=>{b&&k.key==="Escape"&&(x(!1),C.current?.focus())},children:[e.jsxs("a",{className:"d-brand",href:"#top",onClick:()=>x(!1),children:[e.jsx(Qe,{}),"simple-intelligent-ui"]}),e.jsx("button",{type:"button",className:"d-icon d-menu","aria-label":r.menu,"aria-expanded":b,"aria-controls":"sections",onClick:()=>x(!b),ref:C,children:e.jsx("svg",{viewBox:"0 0 20 20","aria-hidden":"true",stroke:"currentColor",strokeWidth:"1.6",strokeLinecap:"round",children:e.jsx("path",{d:b?"M4 4l12 12M16 4 4 16":"M2 6.5h16M2 13.5h16"})})}),e.jsx("div",{id:"sections",className:"d-nav-links","data-open":b,children:Ne.map(k=>e.jsx("a",{href:`#${k}`,"aria-current":i===k?"location":void 0,onClick:()=>x(!1),children:k==="top"?r.play:r[k]},k))}),e.jsxs("div",{className:"d-settings",children:[e.jsx(Xe,{lang:a,setLang:t,dark:n,toggleTheme:o}),e.jsxs("a",{className:"d-repo",href:ue,"aria-label":"GitHub",children:[e.jsx("span",{children:"GitHub"}),e.jsx("svg",{viewBox:"0 0 24 24",fill:"currentColor",width:"18",height:"18","aria-hidden":"true",children:e.jsx("path",{d:"M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.66-3.7-1.3-3.7-1.3-.5-1.27-1.22-1.6-1.22-1.6-1-.68.08-.67.08-.67 1.1.08 1.69 1.13 1.69 1.13.98 1.68 2.58 1.2 3.2.92.1-.71.38-1.2.7-1.47-2.45-.28-5.02-1.22-5.02-5.44 0-1.2.43-2.19 1.14-2.96-.11-.28-.5-1.4.11-2.92 0 0 .93-.3 3.03 1.12a10.5 10.5 0 0 1 5.5 0c2.1-1.42 3.02-1.12 3.02-1.12.61 1.52.22 2.64.11 2.92a4.3 4.3 0 0 1 1.14 2.96c0 4.23-2.58 5.16-5.03 5.43.4.34.75 1 .75 2.04v3.01c0 .3.2.64.76.53A11 11 0 0 0 12 1Z"})})]})]})]})})}function ma(a){const t=a==="zh";return{schema:"2.0",header:{title:t?"练习安排":"Practice schedule"},body:{elements:[{tag:"form",name:"questions",paged:!0,elements:[{tag:"select_static",name:"q0",label:t?"练习内容":"Topic",allow_custom:!0,required:!0,options:[{text:t?"阅读":"Reading",value:"A"},{text:t?"口语":"Speaking",value:"B"}]},{tag:"input",name:"q1",label:t?"分钟数":"Minutes",input_type:"number",min:1,max:90,required:!0},{tag:"picker_time",name:"q2",label:t?"开始时间":"Start time",required:!0},{tag:"button",text:t?"提交安排":"Submit schedule",type:"primary_filled",form_action_type:"submit"}]}]}}}const ae=[...pe,{id:"programmatic-paged",name:{zh:"JSON 分页表单",en:"JSON paged form"},desc:{zh:"在浏览器里保存答案，填完最后一题即可提交。",en:"Answers stay in this browser. Complete the final question to submit."}}],V=["all","data","layout","forms","media","diagrams"],H=V.indexOf("diagrams"),B=[ae,...[["stat","share","trend","bars","progress","table","computed-trend","stats-grid","range-bars","traffic-channels"],["item","timeline","callout","columns","tabs","walkthrough","accordion","env-vars"],["choice","fields","buttons","quick","checklist","slider","rating","paged","programmatic-paged","shipping-address","mobile-chips"],["carousel","collage","flashcards"],na].map(a=>ae.filter(t=>a.includes(t.id)))];function Re({item:a,s:t,lang:n,grid:o}){const[r,i]=d.useState(!1),h=ea(),[y,v]=d.useState(),b=d.useMemo(()=>"src"in a?null:ma(n),[a,n]),x="src"in a?a.src[n]:JSON.stringify(b,null,2),C=n==="zh";return e.jsxs("article",{className:"d-tile","data-gallery-id":a.id,children:[o&&e.jsx("h3",{children:a.name[n]}),e.jsxs("header",{children:[e.jsx("p",{children:a.desc[n]}),e.jsx("button",{className:"d-more","aria-expanded":r,onClick:()=>i(!r),children:r?t.hideSource:t.showSource})]}),r&&e.jsx("pre",{className:"d-snippet",children:e.jsx("code",{children:b?x:ia(x)})}),b?e.jsx(aa,{mode:"form",disableIncompleteSubmit:!0,record:{card:b,status:y?"done":"open",result:y},onAction:z=>v({action:z.action,values:z.form_value}),messages:C?ee:void 0},y?"receipt":"form"):e.jsx(ta,{text:x,lang:n,cards:h}),y&&e.jsx("button",{className:"d-reset",onClick:()=>v(void 0),children:C?"重新填写":"Start again"})]})}function ga({s:a,lang:t}){const[n,o]=d.useState(()=>{const s=W("category")?.toLowerCase(),p=s?V.indexOf(s):-1;return p>=0?p:typeof window<"u"&&Z(window.location.hash)?H:0}),[r,i]=d.useState(()=>{const s=W("group")?.toLowerCase();return X.some(p=>p.id===s)?s:"all"}),h=V[n]==="diagrams",y=d.useMemo(()=>{const s=B[n];return!h||r==="all"?s:s.filter(p=>"diagramGroup"in p&&p.diagramGroup===r)},[n,h,r]),[v,b]=d.useState(()=>{const s=W("item"),p=W("category")?.toLowerCase(),f=W("group")?.toLowerCase(),A=p?V.indexOf(p):typeof window<"u"&&Z(window.location.hash)?H:-1;let _=A>=0?B[A]:ae;return A>=0&&V[A]==="diagrams"&&X.some(L=>L.id===f)&&(_=_.filter(L=>"diagramGroup"in L&&L.diagramGroup===f)),s&&_.find(L=>L.id===s)||_[0]}),[x,C]=d.useState(()=>W("view")==="grid"),[z,k]=d.useState(!1),S=d.useRef(null);d.useEffect(()=>{const s=()=>{Z(window.location.hash)&&(k(!1),o(H),i("all"),b(p=>B[H].includes(p)?p:B[H][0]),document.getElementById("gallery")?.scrollIntoView({behavior:"instant"}))};return window.addEventListener("hashchange",s),()=>window.removeEventListener("hashchange",s)},[]);function j(s){k(!1),o(s),i("all"),B[s].includes(v)||b(B[s][0])}function E(s){k(!1),i(s);const p=s==="all"?B[n]:B[n].filter(f=>"diagramGroup"in f&&f.diagramGroup===s);p.length&&!p.includes(v)&&b(p[0])}const D=d.useMemo(()=>!h||r!=="all"?null:X.map(s=>({group:s,items:y.filter(p=>"diagramGroup"in p&&p.diagramGroup===s.id)})).filter(s=>s.items.length>0),[h,r,y]);return e.jsxs("section",{className:"d-section d-gallery",id:"gallery",children:[e.jsxs("header",{className:"d-gallery-head",children:[e.jsx("h2",{children:a.galleryTitle}),e.jsx("div",{className:"d-filters",children:a.categories.map((s,p)=>e.jsxs("button",{"aria-pressed":n===p,onClick:()=>j(p),children:[s,p===0&&` ${ae.length}`]},p))}),e.jsxs("div",{className:"d-mode",children:[e.jsx("button",{"aria-pressed":!x,onClick:()=>C(!1),children:a.single}),e.jsx("span",{"aria-hidden":"true",children:"/"}),e.jsx("button",{"aria-pressed":x,onClick:()=>{k(!1),C(!0)},children:a.grid})]})]}),h&&e.jsxs("div",{className:"d-subfilters",role:"group","aria-label":a.categories[n],children:[e.jsxs("button",{"aria-pressed":r==="all",onClick:()=>E("all"),children:[a.categories[0]," ",B[n].length]}),X.map(s=>{const p=B[n].filter(f=>"diagramGroup"in f&&f.diagramGroup===s.id).length;return e.jsxs("button",{"aria-pressed":r===s.id,onClick:()=>E(s.id),children:[s.name[t]," ",p]},s.id)})]}),x&&D?e.jsx("div",{className:"d-grid-groups",children:D.map(({group:s,items:p})=>e.jsxs("div",{className:"d-grid-group","data-diagram-group":s.id,children:[e.jsx("h3",{className:"d-grid-group-title",children:s.name[t]}),e.jsx("div",{className:"d-grid",children:p.map(f=>e.jsx(Re,{item:f,s:a,lang:t,grid:!0},`${t}-${f.id}`))})]},s.id))}):e.jsxs("div",{className:x?"d-grid":"d-split",children:[!x&&e.jsxs("nav",{className:"d-catalog","aria-label":a.galleryTitle,onKeyDown:s=>{z&&s.key==="Escape"&&(k(!1),S.current?.focus())},children:[e.jsxs("button",{ref:S,className:"d-picker","aria-expanded":z,"aria-controls":"directory",onClick:()=>k(!z),children:[v.name[t],e.jsx("span",{className:"d-arrow"})]}),e.jsx("div",{className:"d-directory",id:"directory","data-open":z,children:e.jsx("div",{children:D?D.map(({group:s,items:p})=>e.jsxs("div",{className:"d-directory-section",children:[e.jsx("span",{className:"d-directory-heading",children:s.name[t]}),p.map(f=>e.jsx("button",{"aria-pressed":f===v,onClick:()=>{b(f),z&&(k(!1),S.current?.focus())},children:f.name[t]},f.id))]},s.id)):y.map(s=>e.jsx("button",{"aria-pressed":s===v,onClick:()=>{b(s),z&&(k(!1),S.current?.focus())},children:s.name[t]},s.id))})},`${n}-${r}`)]}),(x?y:[v]).map(s=>e.jsx(Re,{item:s,s:a,lang:t,grid:x},`${t}-${s.id}`))]})]})}function ba({lang:a,s:t,dark:n}){const[o,r]=d.useState(0),i=a==="zh",h=o===1,y=n?h?"#dfa784":"#83c9b4":h?"#99522e":"#216f61",v=n?h?"#271f1c":"#142623":h?"#fff9f4":"#f6fbfa",b=`<card title="${i?"每周计划":"Weekly plan"}">
<slider name="days" label="${i?"天数":"Days"}" min="1" max="7" default="3"/>
<choice name="time" label="${i?"时间":"Time"}" options="${i?"早晨|中午|傍晚|夜间|不限":"AM|Noon|PM|Night|Any"}" display="dropdown"/>
<trend x="days" from="1" to="7" unit="min"><series value="{days*20}"/></trend>
${i?"练习":"Practice"} · {days*20} min
![${i?"咖啡":"Coffee"}](${Ze[0]})
</card>`;return e.jsxs("section",{className:"d-section d-split",id:"host",children:[e.jsxs("div",{className:"d-notes",children:[e.jsx("h2",{children:t.hostTitle}),t.hostBody]}),e.jsxs("div",{children:[e.jsx("div",{className:"d-palettes",children:t.palettes.map((x,C)=>e.jsx("button",{"aria-pressed":o===C,onClick:()=>r(C),children:x},C))}),o===2?e.jsx(ce,{formulas:!1,messages:i?ee:void 0,text:`<card title="${t.palettes[2]}"><slider label="N" name="n" default="8"/> {n*2}</card>`}):e.jsx(ce,{text:b,imagePolicy:"click",messages:i?ee:void 0,cardStyle:{"--siu-control":y,"--siu-chart-0":y,"--siu-live":y,"--siu-focus":y,"--siu-panel":v,"--siu-bg":v,"--siu-surface":v},cardStyles:{title:{color:y},menu:{borderColor:y},tooltip:{borderColor:y}}})]})]})}function fa(){const[a,t]=Ye(),[n,o]=Ke(),r=Ee[n];return d.useEffect(()=>{const i=window;if(typeof i.requestIdleCallback=="function"){const y=i.requestIdleCallback(()=>{ze()},{timeout:2e3});return()=>i.cancelIdleCallback?.(y)}const h=window.setTimeout(()=>{ze()},200);return()=>clearTimeout(h)},[]),d.useEffect(()=>{const i=location.hash.slice(1);if(!i)return;const h=Z(i)?"gallery":i;document.getElementById(h)?.scrollIntoView({behavior:"instant"})},[]),e.jsxs("div",{className:"d-page",id:"top",children:[e.jsx(ha,{lang:n,setLang:o,dark:a==="dark",toggleTheme:t}),e.jsxs("main",{className:"d-wrap",children:[e.jsxs("header",{className:"d-hero",children:[e.jsxs("p",{children:["simple-intelligent-ui ",e.jsx("span",{children:"·"})," React"]}),e.jsx("h1",{children:r.headline}),e.jsx("p",{className:"d-lede",children:r.lede})]}),e.jsx(Je,{lang:n}),e.jsx(ga,{s:r,lang:n}),e.jsx(ua,{lang:n}),e.jsx(ba,{s:r,lang:n,dark:a==="dark"}),e.jsxs("section",{className:"d-section d-split",id:"start",children:[e.jsxs("div",{className:"d-notes",children:[e.jsx("h2",{children:r.startTitle}),e.jsx("p",{children:r.startBody}),e.jsxs("div",{className:"d-install",children:[e.jsxs("code",{children:[e.jsx("span",{children:"$ "}),Se]}),e.jsx(je,{text:Se,s:r})]}),e.jsx("a",{className:"d-more",href:`${ue}#readme`,children:r.guide})]}),e.jsxs("div",{className:"d-code",children:[e.jsxs("div",{className:"d-code-head",children:[e.jsx("span",{children:"chat.tsx"}),e.jsx(je,{text:r.quick,s:r})]}),e.jsx("pre",{children:e.jsx("code",{children:la(r.quick)})})]})]})]}),e.jsx("footer",{className:"d-wrap",children:e.jsxs("div",{className:"d-foot",children:[e.jsx("span",{children:"simple-intelligent-ui · MIT"}),e.jsx("a",{href:ue,children:"GitHub"}),e.jsx("a",{href:pa,children:"npm"})]})})]})}ra.createRoot(document.getElementById("root")).render(e.jsx(d.StrictMode,{children:e.jsx(fa,{})}));
