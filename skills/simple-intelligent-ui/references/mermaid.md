# Mermaid Diagram Reference (Load On Demand)

Read this file only when using an unfamiliar Mermaid diagram family, checking an exact opening keyword, or fixing a syntax or sandbox error. Standard flowcharts, sequence, class, state, and ER diagrams can be written directly without reading this guide first.

## Check Native Card Components First

Prefer built-in card components whenever they represent the information cleanly:

| Information shape | Prefer native component | Use Mermaid instead when |
|---|---|---|
| Proportions, parts of a whole | `<share>` | Multi-stage flow breakdown (`sankey-beta`) |
| Trends, side-by-side numbers | `<trend>` / `<bars>` | Multi-axis comparison (`radar-beta`) or 2D positioning (`quadrantChart`) |
| Chronological events, linear steps | `<timeline>` / `<progress>` / `<steps>` | Parallel schedules (`gantt`) or branching flows (`flowchart`) |
| KPIs, lists, tables, interactive forms | `<stat>` `<item>` tables & forms | Mermaid is read-only and cannot carry inputs or actions |

## Placement & Appearance

- A fenced ```mermaid block in normal reply text automatically renders as a standalone card.
- Wrap ```mermaid inside `<card title="…">…</card>` when you want a card title, subtitle, badge, callout, metrics, or action buttons alongside the diagram.
- Light/dark themes and typography are handled by the renderer—do not embed custom theme directives.

## Sandbox Rules & Troubleshooting

| Symptom / Rule | Cause | Fix |
|---|---|---|
| Blocked (`blocked`) | `%%{init: ...}%%` directive or frontmatter `config:` | Remove directives; frontmatter allows only `title` and `displayMode` |
| Blocked (`blocked`) | HTML tags, inline event handlers, `click` links, or sequence `links:` | Use plain text and short labels or quoted line breaks |
| Blocked (`blocked`) | `@{ img: ... }` or external `icon:` URLs | Remove external image/icon references |
| Limit exceeded (`limit`) | Over 32 KB, 600 lines, 2048 chars/line, or 500 edges | Split into smaller, focused diagrams |
| Invalid syntax (`invalid`) | Wrong opening keyword (e.g. `requirement` instead of `requirementDiagram`) | Match the exact opening keyword from the list below |
| `eventmodeling` parse error | Included a `title` line inside the diagram | Omit `title` in source; put the title on an outer `<card title="…">` |
| Non-ASCII Sankey labels | Upstream lexer is ASCII-only; handled transparently by this library | Write standard 3-column CSV (`Source,Target,Value`) without comments |

## Supported 36 Diagram Families (Exact Opening Keywords)

- **Flows & Interactions**: `flowchart TD` (`graph LR`, `flowchart-elk TD`), `sequenceDiagram`, `stateDiagram-v2` (`stateDiagram`), `journey`, `eventmodeling`, `agentflow`, `swimlane`
- **Architecture & Modeling**: `classDiagram` (`classDiagram-v2`), `erDiagram`, `requirementDiagram`, `block-beta`, `packet-beta`, `architecture-beta`, `C4Context` / `C4Container` / `C4Component` / `C4Dynamic` / `C4Deployment`, `usecase`
- **Data & Planning**: `gantt`, `pie`, `gitGraph`, `mindmap`, `timeline`, `quadrantChart`, `sankey-beta`, `xychart-beta`, `kanban`, `radar-beta`, `treemap-beta`
- **Specialized & Grammar**: `venn-beta`, `ishikawa-beta`, `treeView-beta`, `wardley-beta`, `cynefin-beta`, `railroad` / `railroad-ebnf` / `railroad-abnf` / `railroad-peg`

## Minimal Verified Templates for Newer / Tricky Families

### C4 (`C4Context` / `C4Container` / `C4Component` / `C4Dynamic` / `C4Deployment`)

```mermaid
C4Context
  title System Context
  Person(user, "User", "Submits requests")
  System(app, "Core Platform", "Processes workflow")
  System_Ext(pay, "Payment Gateway", "Settles charges")
  Rel(user, app, "Uses", "HTTPS")
  Rel(app, pay, "Charges", "API")
```

### Architecture (`architecture-beta`)

```mermaid
architecture-beta
  group edge(cloud)[Edge Layer]
  service gw(internet)[API Gateway] in edge
  service auth(server)[Auth Service] in edge
  service db(database)[User DB]
  gw:R --> L:auth
  auth:B --> T:db
```

### Radar (`radar-beta`)

```mermaid
radar-beta
  title Option Comparison
  axis lat["Latency"], tp["Throughput"], sec["Security"], ops["Operability"], cost["Cost"]
  curve a["Option A"]{88, 92, 82, 76, 84}
  curve b["Option B"]{72, 79, 91, 90, 68}
  max 100
  min 0
```

### Sankey (`sankey-beta`)

```mermaid
sankey-beta

Grid Supply,Industrial,520
Grid Supply,Residential,280
Grid Supply,Commercial,140
Industrial,Manufacturing,340
Industrial,Materials,180
```

### Kanban (`kanban`) & Quadrant (`quadrantChart`)

```mermaid
kanban
  todo[Todo]
    t1[Add rate limits]
  doing[In Progress]
    t2[Load test checkout]
  done[Done]
    t3[Tune alert thresholds]
```

```mermaid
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
```

### Requirement (`requirementDiagram`) & Packet (`packet-beta`)

```mermaid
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
```

```mermaid
packet-beta
  0-7: "Version"
  8-15: "Type"
  16-31: "Length"
  32-63: "Sequence"
```

### Block (`block-beta`), Treemap (`treemap-beta`), and Tree View (`treeView-beta`)

```mermaid
block-beta
  columns 3
  gw["Gateway"] rule["Rules"] store["Store"]
  audit["Audit Archive"]:3
```

```mermaid
treemap-beta
"Compute": 8000
  "Inference": 4800
  "Training": 3200
"Storage": 2400
  "Object Store": 1500
  "Bandwidth": 900
```

```mermaid
treeView-beta
  "src"
    "api"
      "routes.ts"
      "auth.ts"
    "domain"
      "billing.ts"
```

### Venn (`venn-beta`), Ishikawa (`ishikawa-beta`), Cynefin (`cynefin-beta`), and Wardley (`wardley-beta`)

```mermaid
venn-beta
  title Team Overlap
  set A["Backend"]: 10
  set B["Ops"]: 10
  union A,B["Platform"]: 4
```

```mermaid
ishikawa-beta
  API Timeout
    Network
      Packet loss
      DNS latency
    Compute
      Unindexed query
```

```mermaid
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
```

```mermaid
wardley-beta
  title Evolution Map
  evolution Genesis -> Custom -> Product -> Commodity
  anchor UserNeed [0.95, 0.55]
  component CoreApp [0.72, 0.42] label [-25, -10] (build)
  component CloudCompute [0.22, 0.86] label [-30, -10] (market)
  UserNeed -> CoreApp
  CoreApp -> CloudCompute
```

### Event Modeling (`eventmodeling`), Swimlane (`swimlane`), Use Case (`usecase`), and Agentflow (`agentflow`)

```mermaid
eventmodeling
  entity Customer
  entity TicketService
  tf 01 ui Customer.SubmitForm "Submit Form"
  tf 02 cmd TicketService.CreateTicket ->> 01 "Create Ticket"
  tf 03 evt TicketService.TicketCreated ->> 02 "Ticket Created"
  tf 04 rmo TicketService.TicketBoard ->> 03 "Ticket Board"
```

```mermaid
swimlane-beta LR
  subgraph Biz[Business]
    a[Draft Request] --> d[Archive]
  end
  subgraph Legal[Legal]
    a --> b[Review Terms]
    b --> d
  end
```

```mermaid
usecase-beta
  direction LR
  actor Reader(Reader)
  systemBoundary Library(Library System)
    UC1(Search Catalog)
    UC2(Borrow Book)
  end
  Reader --> UC1
  Reader --> UC2
```

```mermaid
agentflow
  a[User Query] --> b[Search KB]
  b --> c{High Confidence?}
  c -->|Yes| d[Cited Reply]
  c -->|No| e[Escalate]
```

### Railroad Grammar (`railroad` / `railroad-ebnf` / `railroad-abnf` / `railroad-peg`)

```mermaid
railroad-beta
  title Filter Expression
  Query = sequence(nonterminal("Field"), choice(terminal("="), terminal("~")), nonterminal("Value"));
```

## Readability Tips for Chat & Mobile

- Prefer vertical `TD` over wide `LR` for flowcharts and state machines so labels remain readable on narrow screens.
- Keep node labels short and diagrams focused; two small diagrams are easier to scan than one huge graph.
