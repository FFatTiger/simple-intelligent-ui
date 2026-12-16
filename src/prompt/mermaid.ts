/**
 * Single-sentence outer-layer Mermaid summary (Chinese), interpolated into
 * CARD_GUIDE_ZH and CARD_CHEATSHEET_ZH so the outer prompt stays single-source.
 */
export const MERMAID_SUMMARY_ZH =
  "要表达流程、先后、状态、结构这类关系，卡片组件表达不出来时，可以写 `mermaid` 代码块，它会渲染成一张图；首次画图或画不常见的类型时先读 `references/mermaid-zh.md`。";

/**
 * Single-sentence outer-layer Mermaid summary (English), interpolated into
 * CARD_GUIDE_EN and CARD_CHEATSHEET_EN so the outer prompt stays single-source.
 */
export const MERMAID_SUMMARY_EN =
  "To show flows, order, states, or structure that card components cannot express, write a `mermaid` code block to render a diagram; read `references/mermaid.md` before your first diagram or for less common types.";

/**
 * On-demand Mermaid diagram reference (Chinese).
 * Referenced by the main card skill and loaded only when a model needs
 * exact syntax for an unfamiliar diagram type or needs to fix a render error.
 */
export const MERMAID_GUIDE_ZH = `# Mermaid 图示参考（按需查阅）

仅在使用不熟悉的 Mermaid 图类、确认首行关键字，或排查语法/拦截报错时查阅本文档。常见流程图、时序图、类图、状态图、ER 图可直接按标准语法编写。

## 先确认是否该用自带卡片

能用原生卡片组件清晰表达的内容，优先用原生组件，不用 Mermaid：

| 信息形状 | 优先使用的原生组件 | 何时才改用 Mermaid |
|---|---|---|
| 占比、构成 | \`<share>\` | 多级流向汇总用 \`sankey-beta\` |
| 趋势、独立对比 | \`<trend>\` / \`<bars>\` | 多维度对比用 \`radar-beta\`，二维定位用 \`quadrantChart\` |
| 时间事件、固定步骤 | \`<timeline>\` / \`<progress>\` / \`<steps>\` | 并行排期甘特用 \`gantt\`，分支流程用 \`flowchart\` |
| 指标、列表、表格、交互 | \`<stat>\` \`<item>\` 表格与表单 | Mermaid 仅用于只读结构图，不能交互 |

## 写法与外观

- 直接在正文写 \`\`\`mermaid 代码块，前端会自动渲染成独立卡片。
- 需要卡片标题、副标题、徽标，或搭配提示框、数字、按钮时，把 \`\`\`mermaid 放进 \`<card title="…">…</card>\`。
- 浅深色主题与配色由渲染器统一接管，无需手动配色。

## 沙箱限制与报错排查

| 现象 / 限制 | 原因 | 正确改法 |
|---|---|---|
| 被拦截（blocked） | 写了 \`%%{init: ...}%%\` 或 frontmatter 含 \`config:\` | 删除配置指令；frontmatter 仅允许 \`title\` 与 \`displayMode\` |
| 被拦截（blocked） | 写了 HTML 标签、内联事件、\`click\` 链接或时序 \`links:\` | 改用纯文本，换行用引号内实际换行或简短标签 |
| 被拦截（blocked） | 使用了 \`@{ img: ... }\` 或外部 \`icon:\` URL | 移除外链图片与外链图标 |
| 超限（limit） | 超过 32 KB、600 行、单行 2048 字符或 500 条边 | 拆分为多张更聚焦的小图 |
| 语法失败（invalid） | 关键字写错，例如把 \`requirementDiagram\` 写成 \`requirement\` | 对照下方首行关键字表修正 |
| \`eventmodeling\` 报错 | 在第二行写了 \`title\` | 删除 \`title\` 行，标题放在外层 \`<card title="…">\` |
| 中文桑基图 | 上游词法限 ASCII，本库已内置中文透明适配 | 直接写中文三列 CSV（源,目标,数值），不要加额外列或注释 |

## 支持的 36 类图与准确首行关键字

- **流程与交互**：\`flowchart TD\`（或 \`graph LR\` / \`flowchart-elk TD\`）、\`sequenceDiagram\`、\`stateDiagram-v2\`（兼容 \`stateDiagram\`）、\`journey\`、\`eventmodeling\`、\`agentflow\`、\`swimlane\`
- **架构与建模**：\`classDiagram\`（兼容 \`classDiagram-v2\`）、\`erDiagram\`、\`requirementDiagram\`、\`block-beta\`、\`packet-beta\`、\`architecture-beta\`、\`C4Context\` / \`C4Container\` / \`C4Component\` / \`C4Dynamic\` / \`C4Deployment\`、\`usecase\`
- **数据与规划**：\`gantt\`、\`pie\`、\`gitGraph\`、\`mindmap\`、\`timeline\`、\`quadrantChart\`、\`sankey-beta\`、\`xychart-beta\`、\`kanban\`、\`radar-beta\`、\`treemap-beta\`
- **专题与语法**：\`venn-beta\`、\`ishikawa-beta\`、\`treeView-beta\`、\`wardley-beta\`、\`cynefin-beta\`、\`railroad\` / \`railroad-ebnf\` / \`railroad-abnf\` / \`railroad-peg\`

## 新图类与易错语法最小模板

### C4 架构（\`C4Context\` / \`C4Container\` / \`C4Component\` / \`C4Dynamic\` / \`C4Deployment\`）

\`\`\`mermaid
C4Context
  title 系统上下文
  Person(user, "用户", "发起业务请求")
  System(app, "业务平台", "处理核心流程")
  System_Ext(pay, "支付网关", "完成收单结算")
  Rel(user, app, "访问", "HTTPS")
  Rel(app, pay, "扣款", "API")
\`\`\`

### 系统架构（\`architecture-beta\`）

\`\`\`mermaid
architecture-beta
  group edge(cloud)[边缘接入层]
  service gw(internet)[接入网关] in edge
  service auth(server)[认证服务] in edge
  service db(database)[用户主库]
  gw:R --> L:auth
  auth:B --> T:db
\`\`\`

### 雷达图（\`radar-beta\`）

\`\`\`mermaid
radar-beta
  title 方案对比
  axis lat["低延迟"], tp["吞吐量"], sec["安全性"], ops["易运维"], cost["成本"]
  curve a["方案 A"]{88, 92, 82, 76, 84}
  curve b["方案 B"]{72, 79, 91, 90, 68}
  max 100
  min 0
\`\`\`

### 桑基图（\`sankey-beta\`）

\`\`\`mermaid
sankey-beta

总供电,工业用电,520
总供电,居民用电,280
总供电,商业用电,140
工业用电,智能制造,340
工业用电,基础材料,180
\`\`\`

### 看板（\`kanban\`）与象限（\`quadrantChart\`）

\`\`\`mermaid
kanban
  todo[待处理]
    t1[补充限流配置]
  doing[进行中]
    t2[压测支付链路]
  done[已完成]
    t3[更新告警阈值]
\`\`\`

\`\`\`mermaid
quadrantChart
  title 优先级矩阵
  x-axis 低成本 --> 高成本
  y-axis 低收益 --> 高收益
  quadrant-1 战略投入
  quadrant-2 优先推进
  quadrant-3 暂缓观察
  quadrant-4 评估取舍
  核心单测: [0.25, 0.82]
  全链路改造: [0.78, 0.86]
\`\`\`

### 需求图（\`requirementDiagram\`）与数据包（\`packet-beta\`）

\`\`\`mermaid
requirementDiagram
  requirement "支付幂等校验" {
    id: "REQ-01"
    text: "重复提交仅执行一次扣款"
    risk: high
    verifymethod: inspection
  }
  element "支付网关" {
    type: "Service"
  }
  "支付网关" - satisfies -> "支付幂等校验"
\`\`\`

\`\`\`mermaid
packet-beta
  0-7: "版本"
  8-15: "类型"
  16-31: "长度"
  32-63: "序列号"
\`\`\`

### 块图（\`block-beta\`）、矩形树图（\`treemap-beta\`）与树形视图（\`treeView-beta\`）

\`\`\`mermaid
block-beta
  columns 3
  gw["接入网关"] rule["规则引擎"] store["名单存储"]
  audit["审计归档"]:3
\`\`\`

\`\`\`mermaid
treemap-beta
"计算": 8000
  "在线推理": 4800
  "离线训练": 3200
"存储": 2400
  "对象存储": 1500
  "带宽": 900
\`\`\`

\`\`\`mermaid
treeView-beta
  "src"
    "api"
      "routes.ts"
      "auth.ts"
    "domain"
      "billing.ts"
\`\`\`

### 维恩（\`venn-beta\`）、鱼骨（\`ishikawa-beta\`）、Cynefin（\`cynefin-beta\`）与沃德利（\`wardley-beta\`）

\`\`\`mermaid
venn-beta
  title 职责交集
  set A["后端"]: 10
  set B["运维"]: 10
  union A,B["平台工程"]: 4
\`\`\`

\`\`\`mermaid
ishikawa-beta
  接口超时
    网络链路
      丢包抖动
      DNS 耗时升高
    服务计算
      慢查询未命中索引
\`\`\`

\`\`\`mermaid
cynefin-beta
  title 故障响应域
  clear
    "证书过期"
  complicated
    "慢查询定位"
  complex
    "微服务级联雪崩"
  chaotic
    "核心机房断电"
\`\`\`

\`\`\`mermaid
wardley-beta
  title 演化定位
  evolution "探索期" -> "定制期" -> "产品化" -> "标准化"
  anchor "用户需求" [0.95, 0.55]
  component "在线服务" [0.72, 0.42] label [-30, -10] (build)
  component "基础设施" [0.22, 0.86] label [-30, -10] (market)
  "用户需求" -> "在线服务"
  "在线服务" -> "基础设施"
\`\`\`

### 事件建模（\`eventmodeling\`）、泳道（\`swimlane\`）、用例（\`usecase\`）与智能体流（\`agentflow\`）

\`\`\`mermaid
eventmodeling
  entity Customer
  entity TicketService
  tf 01 ui Customer.SubmitForm "提交表单"
  tf 02 cmd TicketService.CreateTicket ->> 01 "创建工单"
  tf 03 evt TicketService.TicketCreated ->> 02 "工单已创建"
  tf 04 rmo TicketService.TicketBoard ->> 03 "工单看板"
\`\`\`

\`\`\`mermaid
swimlane-beta LR
  subgraph Biz[业务方]
    a[发起申请] --> d[归档确认]
  end
  subgraph Legal[法务]
    a --> b[条款审核]
    b --> d
  end
\`\`\`

\`\`\`mermaid
usecase-beta
  direction LR
  actor Reader(读者)
  systemBoundary Library(借阅系统)
    UC1(检索图书)
    UC2(在线借阅)
  end
  Reader --> UC1
  Reader --> UC2
\`\`\`

\`\`\`mermaid
agentflow
  a[接收提问] --> b[检索知识库]
  b --> c{置信度达标?}
  c -->|是| d[生成引用回复]
  c -->|否| e[转人工处理]
\`\`\`

### 铁路语法图（\`railroad\` / \`railroad-ebnf\` / \`railroad-abnf\` / \`railroad-peg\`）

\`\`\`mermaid
railroad-beta
  title 查询条件语法
  Query = sequence(nonterminal("字段"), choice(terminal("="), terminal("~")), nonterminal("值"));
\`\`\`

## 移动端与聊天窗口建议

- 流程图、状态图优先用竖向 \`TD\`，避免横向 \`LR\` 过宽导致缩成细条。
- 节点文字简短，单图控制在清晰可读的规模；复杂架构按层次拆成 2 张图比塞在一张大图里好读得多。
`;

/**
 * On-demand Mermaid diagram reference (English).
 * Referenced by the main card skill and loaded only when a model needs
 * exact syntax for an unfamiliar diagram type or needs to fix a render error.
 */
export const MERMAID_GUIDE_EN = `# Mermaid Diagram Reference (Load On Demand)

Read this file only when using an unfamiliar Mermaid diagram family, checking an exact opening keyword, or fixing a syntax or sandbox error. Standard flowcharts, sequence, class, state, and ER diagrams can be written directly without reading this guide first.

## Check Native Card Components First

Prefer built-in card components whenever they represent the information cleanly:

| Information shape | Prefer native component | Use Mermaid instead when |
|---|---|---|
| Proportions, parts of a whole | \`<share>\` | Multi-stage flow breakdown (\`sankey-beta\`) |
| Trends, side-by-side numbers | \`<trend>\` / \`<bars>\` | Multi-axis comparison (\`radar-beta\`) or 2D positioning (\`quadrantChart\`) |
| Chronological events, linear steps | \`<timeline>\` / \`<progress>\` / \`<steps>\` | Parallel schedules (\`gantt\`) or branching flows (\`flowchart\`) |
| KPIs, lists, tables, interactive forms | \`<stat>\` \`<item>\` tables & forms | Mermaid is read-only and cannot carry inputs or actions |

## Placement & Appearance

- A fenced \`\`\`mermaid block in normal reply text automatically renders as a standalone card.
- Wrap \`\`\`mermaid inside \`<card title="…">…</card>\` when you want a card title, subtitle, badge, callout, metrics, or action buttons alongside the diagram.
- Light/dark themes and typography are handled by the renderer—do not embed custom theme directives.

## Sandbox Rules & Troubleshooting

| Symptom / Rule | Cause | Fix |
|---|---|---|
| Blocked (\`blocked\`) | \`%%{init: ...}%%\` directive or frontmatter \`config:\` | Remove directives; frontmatter allows only \`title\` and \`displayMode\` |
| Blocked (\`blocked\`) | HTML tags, inline event handlers, \`click\` links, or sequence \`links:\` | Use plain text and short labels or quoted line breaks |
| Blocked (\`blocked\`) | \`@{ img: ... }\` or external \`icon:\` URLs | Remove external image/icon references |
| Limit exceeded (\`limit\`) | Over 32 KB, 600 lines, 2048 chars/line, or 500 edges | Split into smaller, focused diagrams |
| Invalid syntax (\`invalid\`) | Wrong opening keyword (e.g. \`requirement\` instead of \`requirementDiagram\`) | Match the exact opening keyword from the list below |
| \`eventmodeling\` parse error | Included a \`title\` line inside the diagram | Omit \`title\` in source; put the title on an outer \`<card title="…">\` |
| Non-ASCII Sankey labels | Upstream lexer is ASCII-only; handled transparently by this library | Write standard 3-column CSV (\`Source,Target,Value\`) without comments |

## Supported 36 Diagram Families (Exact Opening Keywords)

- **Flows & Interactions**: \`flowchart TD\` (\`graph LR\`, \`flowchart-elk TD\`), \`sequenceDiagram\`, \`stateDiagram-v2\` (\`stateDiagram\`), \`journey\`, \`eventmodeling\`, \`agentflow\`, \`swimlane\`
- **Architecture & Modeling**: \`classDiagram\` (\`classDiagram-v2\`), \`erDiagram\`, \`requirementDiagram\`, \`block-beta\`, \`packet-beta\`, \`architecture-beta\`, \`C4Context\` / \`C4Container\` / \`C4Component\` / \`C4Dynamic\` / \`C4Deployment\`, \`usecase\`
- **Data & Planning**: \`gantt\`, \`pie\`, \`gitGraph\`, \`mindmap\`, \`timeline\`, \`quadrantChart\`, \`sankey-beta\`, \`xychart-beta\`, \`kanban\`, \`radar-beta\`, \`treemap-beta\`
- **Specialized & Grammar**: \`venn-beta\`, \`ishikawa-beta\`, \`treeView-beta\`, \`wardley-beta\`, \`cynefin-beta\`, \`railroad\` / \`railroad-ebnf\` / \`railroad-abnf\` / \`railroad-peg\`

## Minimal Verified Templates for Newer / Tricky Families

### C4 (\`C4Context\` / \`C4Container\` / \`C4Component\` / \`C4Dynamic\` / \`C4Deployment\`)

\`\`\`mermaid
C4Context
  title System Context
  Person(user, "User", "Submits requests")
  System(app, "Core Platform", "Processes workflow")
  System_Ext(pay, "Payment Gateway", "Settles charges")
  Rel(user, app, "Uses", "HTTPS")
  Rel(app, pay, "Charges", "API")
\`\`\`

### Architecture (\`architecture-beta\`)

\`\`\`mermaid
architecture-beta
  group edge(cloud)[Edge Layer]
  service gw(internet)[API Gateway] in edge
  service auth(server)[Auth Service] in edge
  service db(database)[User DB]
  gw:R --> L:auth
  auth:B --> T:db
\`\`\`

### Radar (\`radar-beta\`)

\`\`\`mermaid
radar-beta
  title Option Comparison
  axis lat["Latency"], tp["Throughput"], sec["Security"], ops["Operability"], cost["Cost"]
  curve a["Option A"]{88, 92, 82, 76, 84}
  curve b["Option B"]{72, 79, 91, 90, 68}
  max 100
  min 0
\`\`\`

### Sankey (\`sankey-beta\`)

\`\`\`mermaid
sankey-beta

Grid Supply,Industrial,520
Grid Supply,Residential,280
Grid Supply,Commercial,140
Industrial,Manufacturing,340
Industrial,Materials,180
\`\`\`

### Kanban (\`kanban\`) & Quadrant (\`quadrantChart\`)

\`\`\`mermaid
kanban
  todo[Todo]
    t1[Add rate limits]
  doing[In Progress]
    t2[Load test checkout]
  done[Done]
    t3[Tune alert thresholds]
\`\`\`

\`\`\`mermaid
quadrantChart
  title Priority Matrix
  x-axis Low Effort --> High Effort
  y-axis Low Impact --> High Impact
  quadrant-1 Strategic Bets
  quadrant-2 Quick Wins
  quadrant-3 Defer
  quadrant-4 Re-evaluate
  Unit Coverage: [0.25, 0.82]
  Pipeline Rewrite: [0.78, 0.86]
\`\`\`

### Requirement (\`requirementDiagram\`) & Packet (\`packet-beta\`)

\`\`\`mermaid
requirementDiagram
  requirement "Payment Idempotency" {
    id: "REQ-01"
    text: "Duplicate requests charge at most once"
    risk: high
    verifymethod: inspection
  }
  element "Payment Gateway" {
    type: "Service"
  }
  "Payment Gateway" - satisfies -> "Payment Idempotency"
\`\`\`

\`\`\`mermaid
packet-beta
  0-7: "Version"
  8-15: "Type"
  16-31: "Length"
  32-63: "Sequence"
\`\`\`

### Block (\`block-beta\`), Treemap (\`treemap-beta\`), and Tree View (\`treeView-beta\`)

\`\`\`mermaid
block-beta
  columns 3
  gw["Gateway"] rule["Rules"] store["Store"]
  audit["Audit Archive"]:3
\`\`\`

\`\`\`mermaid
treemap-beta
"Compute": 8000
  "Inference": 4800
  "Training": 3200
"Storage": 2400
  "Object Store": 1500
  "Bandwidth": 900
\`\`\`

\`\`\`mermaid
treeView-beta
  "src"
    "api"
      "routes.ts"
      "auth.ts"
    "domain"
      "billing.ts"
\`\`\`

### Venn (\`venn-beta\`), Ishikawa (\`ishikawa-beta\`), Cynefin (\`cynefin-beta\`), and Wardley (\`wardley-beta\`)

\`\`\`mermaid
venn-beta
  title Team Overlap
  set A["Backend"]: 10
  set B["Ops"]: 10
  union A,B["Platform"]: 4
\`\`\`

\`\`\`mermaid
ishikawa-beta
  API Timeout
    Network
      Packet loss
      DNS latency
    Compute
      Unindexed query
\`\`\`

\`\`\`mermaid
cynefin-beta
  title Incident Domains
  clear
    "Expired cert"
  complicated
    "Slow SQL"
  complex
    "Cascading retries"
  chaotic
    "Region outage"
\`\`\`

\`\`\`mermaid
wardley-beta
  title Evolution Map
  evolution Genesis -> Custom -> Product -> Commodity
  anchor UserNeed [0.95, 0.55]
  component CoreApp [0.72, 0.42] label [-25, -10] (build)
  component CloudCompute [0.22, 0.86] label [-30, -10] (market)
  UserNeed -> CoreApp
  CoreApp -> CloudCompute
\`\`\`

### Event Modeling (\`eventmodeling\`), Swimlane (\`swimlane\`), Use Case (\`usecase\`), and Agentflow (\`agentflow\`)

\`\`\`mermaid
eventmodeling
  entity Customer
  entity TicketService
  tf 01 ui Customer.SubmitForm "Submit Form"
  tf 02 cmd TicketService.CreateTicket ->> 01 "Create Ticket"
  tf 03 evt TicketService.TicketCreated ->> 02 "Ticket Created"
  tf 04 rmo TicketService.TicketBoard ->> 03 "Ticket Board"
\`\`\`

\`\`\`mermaid
swimlane-beta LR
  subgraph Biz[Business]
    a[Draft Request] --> d[Archive]
  end
  subgraph Legal[Legal]
    a --> b[Review Terms]
    b --> d
  end
\`\`\`

\`\`\`mermaid
usecase-beta
  direction LR
  actor Reader(Reader)
  systemBoundary Library(Library System)
    UC1(Search Catalog)
    UC2(Borrow Book)
  end
  Reader --> UC1
  Reader --> UC2
\`\`\`

\`\`\`mermaid
agentflow
  a[User Query] --> b[Search KB]
  b --> c{High Confidence?}
  c -->|Yes| d[Cited Reply]
  c -->|No| e[Escalate]
\`\`\`

### Railroad Grammar (\`railroad\` / \`railroad-ebnf\` / \`railroad-abnf\` / \`railroad-peg\`)

\`\`\`mermaid
railroad-beta
  title Filter Expression
  Query = sequence(nonterminal("Field"), choice(terminal("="), terminal("~")), nonterminal("Value"));
\`\`\`

## Readability Tips for Chat & Mobile

- Prefer vertical \`TD\` over wide \`LR\` for flowcharts and state machines so labels remain readable on narrow screens.
- Keep node labels short and diagrams focused; two small diagrams are easier to scan than one huge graph.
`;
