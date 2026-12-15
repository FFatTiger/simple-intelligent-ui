export type DiagramExample = {
  id: string;
  family: string;
  zh: string;
  en: string;
  question: string;
  questionEn: string;
  source: string;
  sourceEn?: string;
};

export const library: readonly DiagramExample[] = [
  {
    id: 'flowchart',
    family: 'flowchart-v2',
    zh: '流程图',
    en: 'Flowchart',
    question: '员工提交差旅报销单后，金额和发票核验是怎么分流审批的？',
    questionEn: 'How are travel expense claims routed based on invoice checks and amount thresholds?',
    source: `flowchart TD
    Submit[提交报销单] --> Check{发票验真通过?}
    Check -->|否| Reject[退回补充票据]
    Check -->|是| Limit{金额超过 3000 元?}
    Limit -->|否| Lead[直属主管审批]
    Limit -->|是| Finance[财务总监复核]
    Lead --> Payout[生成打款单]
    Finance --> Payout`,
    sourceEn: `flowchart TD
    Submit[Submit Claim] --> Check{Invoice Valid?}
    Check -->|No| Reject[Return for Receipt]
    Check -->|Yes| Limit{Amount Over 3000?}
    Limit -->|No| Lead[Manager Approval]
    Limit -->|Yes| Finance[Finance Director Review]
    Lead --> Payout[Schedule Payout]
    Finance --> Payout`,
  },
  {
    id: 'flowchart-graph',
    family: 'flowchart-v2',
    zh: '流程图（graph 语法）',
    en: 'Flowchart (graph alias)',
    question: '课程视频上传后，需要经过哪些检查才能正式发布？',
    questionEn: 'What checks does a recorded course pass before going live?',
    source: `graph LR
    Upload[上传课程视频] --> Transcode[转码与字幕生成]
    Transcode --> Audit{内容合规抽检}
    Audit -->|通过| Publish[上架课程目录]
    Audit -->|退回| Revise[讲师修改重传]`,
    sourceEn: `graph LR
    Upload[Upload Video] --> Transcode[Transcode & Captions]
    Transcode --> Audit{Compliance Check}
    Audit -->|Pass| Publish[Publish to Catalog]
    Audit -->|Reject| Revise[Instructor Revision]`,
  },
  {
    id: 'flowchart-elk',
    family: 'flowchart-elk',
    zh: '流程图（ELK 布局）',
    en: 'Flowchart (ELK Layout)',
    question: '多活架构下订单请求是如何路由并同步到异地容灾集群的？',
    questionEn: 'How are order requests routed and replicated across multi-active regions?',
    source: `flowchart-elk TD
    DNS[全局流量调度] --> GatewayA[华东接入网关]
    DNS --> GatewayB[华南接入网关]
    GatewayA --> OrderSvc[订单核心服务]
    GatewayB --> OrderSvc
    OrderSvc --> PrimaryDB[(主账务库)]
    OrderSvc --> EventBus[跨区事件总线]
    EventBus --> ReplicaDB[(异地只读副本)]`,
    sourceEn: `flowchart-elk TD
    DNS[Global Traffic Router] --> GatewayA[East Edge Gateway]
    DNS --> GatewayB[South Edge Gateway]
    GatewayA --> OrderSvc[Core Order Service]
    GatewayB --> OrderSvc
    OrderSvc --> PrimaryDB[(Primary Ledger DB)]
    OrderSvc --> EventBus[Cross-Region Event Bus]
    EventBus --> ReplicaDB[(Regional Read Replica)]`,
  },
  {
    id: 'sequence-diagram',
    family: 'sequence',
    zh: '时序图',
    en: 'Sequence Diagram',
    question: '门诊挂号结账时，医院收费系统如何与医保网关完成实时扣款？',
    questionEn: 'How does the hospital billing desk settle an outpatient visit with the insurance gateway?',
    source: `sequenceDiagram
    participant P as 患者
    participant H as 门诊收费系统
    participant M as 医保结算网关
    P->>H: 出示医保电子凭证
    H->>M: 发起预结算试算
    M-->>H: 返回报销与自付金额
    H-->>P: 展示待缴自付明细
    P->>H: 确认自付扣款
    H->>M: 提交正式结算确认
    M-->>H: 返回结算流水号`,
    sourceEn: `sequenceDiagram
    participant P as Patient
    participant H as Clinic Billing
    participant M as Insurance Gateway
    P->>H: Present Insurance Token
    H->>M: Request Benefit Preview
    M-->>H: Return Covered & Copay Split
    H-->>P: Display Copay Summary
    P->>H: Confirm Copay Payment
    H->>M: Commit Final Settlement
    M-->>H: Return Settlement Receipt`,
  },
  {
    id: 'class-diagram',
    family: 'classDiagram',
    zh: '类图',
    en: 'Class Diagram',
    question: '图书馆系统里，馆藏图书、借阅单和读者账号之间的关系怎么建模？',
    questionEn: 'How do books, loan records, and reader accounts relate in a library domain model?',
    source: `classDiagram
    direction TB
    class Reader {
        +String cardNo
        +int quota
        +canBorrow()
    }
    class LoanRecord {
        +String loanId
        +Date dueDate
        +renew()
    }
    class BookCopy {
        +String barcode
        +String shelfCode
        +markBorrowed()
    }
    Reader "1" --> "0..*" LoanRecord : 发起借阅
    LoanRecord "1" --> "1" BookCopy : 关联复本`,
    sourceEn: `classDiagram
    direction TB
    class Reader {
        +String cardNo
        +int quota
        +canBorrow()
    }
    class LoanRecord {
        +String loanId
        +Date dueDate
        +renew()
    }
    class BookCopy {
        +String barcode
        +String shelfCode
        +markBorrowed()
    }
    Reader "1" --> "0..*" LoanRecord : borrows
    LoanRecord "1" --> "1" BookCopy : assigns`,
  },
  {
    id: 'class-v2',
    family: 'classDiagram',
    zh: '类图（v2 关键字）',
    en: 'Class Diagram (v2 keyword)',
    question: '物流运单与不同运输方式（航空、陆运）如何通过继承建模？',
    questionEn: 'How are freight waybills specialized into air and ground shipments?',
    source: `classDiagram-v2
    class Waybill {
        +String trackingNo
        +float weightKg
        +dispatch()
    }
    class AirFreight {
        +String flightNo
        +reserveCargo()
    }
    class GroundFreight {
        +String plateNo
        +assignRoute()
    }
    Waybill <|-- AirFreight
    Waybill <|-- GroundFreight`,
    sourceEn: `classDiagram-v2
    class Waybill {
        +String trackingNo
        +float weightKg
        +dispatch()
    }
    class AirFreight {
        +String flightNo
        +reserveCargo()
    }
    class GroundFreight {
        +String plateNo
        +assignRoute()
    }
    Waybill <|-- AirFreight
    Waybill <|-- GroundFreight`,
  },
  {
    id: 'state-diagram',
    family: 'stateDiagram',
    zh: '状态图',
    en: 'State Diagram',
    question: '客服工单从创建、受理、挂起到关闭会经历哪些状态流转？',
    questionEn: 'What lifecycle states does a support ticket go through from open to closed?',
    source: `stateDiagram-v2
    [*] --> 待受理
    待受理 --> 处理中 : 客服认领
    处理中 --> 待用户补充 : 缺少日志信息
    待用户补充 --> 处理中 : 用户回复补充
    处理中 --> 已解决 : 确认方案生效
    已解决 --> 已关闭 : 满意度评价完成
    已关闭 --> [*]`,
    sourceEn: `stateDiagram-v2
    [*] --> Open
    Open --> InProgress : Agent Assigned
    InProgress --> PendingUser : Need Diagnostics
    PendingUser --> InProgress : User Replied
    InProgress --> Resolved : Fix Confirmed
    Resolved --> Closed : Survey Complete
    Closed --> [*]`,
  },
  {
    id: 'state-v1',
    family: 'stateDiagram',
    zh: '状态图（v1 关键字）',
    en: 'State Diagram (v1 keyword)',
    question: '嵌入式设备 OTA 固件升级有哪些状态和回滚路径？',
    questionEn: 'How does an embedded OTA firmware update transition and roll back on checksum failure?',
    source: `stateDiagram
    [*] --> 待下载
    待下载 --> 校验签名 : 下载完成
    校验签名 --> 写入分区 : 签名通过
    校验签名 --> 回滚旧版 : 签名无效
    写入分区 --> [*] : 重启生效
    回滚旧版 --> [*]`,
    sourceEn: `stateDiagram
    [*] --> Downloading
    Downloading --> Verifying : Package Ready
    Verifying --> Flashing : Signature Valid
    Verifying --> Rollback : Checksum Mismatch
    Flashing --> [*] : Reboot Applied
    Rollback --> [*]`,
  },
  {
    id: 'er',
    family: 'er',
    zh: '实体关系图',
    en: 'Entity Relationship Diagram',
    question: '高校教务系统里，学生、课程与选课记录的表结构如何关联？',
    questionEn: 'How are students, courses, and enrollments modeled in an academic database?',
    source: `erDiagram
    STUDENT["学生"] {
        string student_id PK "学号"
        string full_name "姓名"
        string major "专业"
    }
    COURSE["课程"] {
        string course_code PK "课程编号"
        string title "课程名称"
        int credits "学分"
    }
    ENROLLMENT["选课记录"] {
        string term "学期"
        string grade "成绩"
    }
    STUDENT ||--o{ ENROLLMENT : "报名"
    COURSE ||--o{ ENROLLMENT : "开设"`,
    sourceEn: `erDiagram
    STUDENT {
        string student_id PK "Student ID"
        string full_name "Full Name"
        string major "Major"
    }
    COURSE {
        string course_code PK "Course Code"
        string title "Title"
        int credits "Credits"
    }
    ENROLLMENT {
        string term "Term"
        string grade "Grade"
    }
    STUDENT ||--o{ ENROLLMENT : "enrolls"
    COURSE ||--o{ ENROLLMENT : "includes"`,
  },
  {
    id: 'gantt',
    family: 'gantt',
    zh: '甘特图',
    en: 'Gantt Chart',
    question: '核心业务库从旧机房迁移到云数据库，各阶段工期如何排布？',
    questionEn: 'How are the phases scheduled for migrating a production database to the cloud?',
    source: `gantt
    title 数据平台迁移排期
    dateFormat YYYY-MM-DD
    section 调研与准备
        表结构盘点 :done, prep1, 2026-01-05, 5d
        双写链路搭建 :active, prep2, after prep1, 7d
    section 切换与验收
        灰度切流 :cut1, after prep2, 5d
        旧库下线 :milestone, m1, after cut1, 0d`,
    sourceEn: `gantt
    title Cloud Database Migration Schedule
    dateFormat YYYY-MM-DD
    section Discovery & Setup
        Schema Audit :done, prep1, 2026-01-05, 5d
        Dual-Write Pipeline :active, prep2, after prep1, 7d
    section Cutover & Signoff
        Canary Traffic Shift :cut1, after prep2, 5d
        Legacy Decommission :milestone, m1, after cut1, 0d`,
  },
  {
    id: 'pie',
    family: 'pie',
    zh: '饼图',
    en: 'Pie Chart',
    question: '研发团队本季度工时主要投入在哪些工作项上？',
    questionEn: 'How did the engineering team allocate hours across initiatives this quarter?',
    source: `pie showData
    title 季度研发工时分布
    "核心功能迭代" : 46
    "稳定性与性能优化" : 24
    "线上故障值班与修复" : 15
    "技术债清理与文档" : 15`,
    sourceEn: `pie showData
    title Quarterly Engineering Allocation
    "Feature Delivery" : 46
    "Reliability & Latency" : 24
    "Incident Response" : 15
    "Tech Debt & Docs" : 15`,
  },
  {
    id: 'git-graph',
    family: 'gitGraph',
    zh: 'Git 分支图',
    en: 'Git Graph',
    question: '发布分支出现紧急缺陷时，热修复如何同时合入发布分支与主干？',
    questionEn: 'How is an urgent hotfix merged back into both the release branch and main?',
    source: `gitGraph
    commit id: "初始化基线"
    branch release
    checkout release
    commit id: "封版 v2.1.0"
    checkout main
    branch hotfix
    commit id: "修复鉴权空指针" tag: "v2.1.1"
    checkout release
    merge hotfix
    checkout main
    merge hotfix`,
    sourceEn: `gitGraph
    commit id: "Baseline"
    branch release
    checkout release
    commit id: "Freeze v2.1.0"
    checkout main
    branch hotfix
    commit id: "Fix auth guard" tag: "v2.1.1"
    checkout release
    merge hotfix
    checkout main
    merge hotfix`,
  },
  {
    id: 'journey',
    family: 'journey',
    zh: '用户旅程图',
    en: 'User Journey',
    question: '新员工入职第一周在各环节的体验满意度如何？',
    questionEn: 'How smooth is a new hire onboarding journey during their first week?',
    source: `journey
    title 新员工首周入职体验
    section 第一天报到
        领取工位与笔记本电脑: 5: 新员工, 行政
        开通代码库与内网权限: 3: 新员工, 运维
    section 第三天融入
        熟悉开发环境与构建脚本: 4: 新员工, 导师
        完成首个需求评审: 5: 新员工, 团队`,
    sourceEn: `journey
    title New Hire First-Week Onboarding
    section Day 1 Setup
        Collect laptop and badge: 5: NewHire, IT
        Provision repo and VPN access: 3: NewHire, Ops
    section Day 3 Ramp-Up
        Run local build environment: 4: NewHire, Mentor
        Complete first design review: 5: NewHire, Team`,
  },
  {
    id: 'requirement',
    family: 'requirement',
    zh: '需求图',
    en: 'Requirement Diagram',
    question: '支付网关的幂等性与审计追踪需求分别由哪些系统组件满足？',
    questionEn: 'Which architecture elements satisfy payment idempotency and auditability requirements?',
    source: `requirementDiagram
    requirement "支付幂等校验" {
        id: "REQ-01"
        text: "重复提交相同商户单号仅执行一次扣款"
        risk: high
        verifymethod: inspection
    }
    functionalRequirement "审计流水留痕" {
        id: "REQ-02"
        text: "所有资金变更保留不可篡改操作记录"
        risk: medium
        verifymethod: analysis
    }
    element "支付网关" {
        type: "Service"
    }
    element "账务日志库" {
        type: "Storage"
    }
    "支付网关" - satisfies -> "支付幂等校验"
    "账务日志库" - satisfies -> "审计流水留痕"`,
    sourceEn: `requirementDiagram
    requirement "Payment Idempotency" {
        id: "REQ-01"
        text: "Duplicate merchant request IDs charge at most once"
        risk: high
        verifymethod: inspection
    }
    functionalRequirement "Audit Trail" {
        id: "REQ-02"
        text: "All ledger mutations record immutable audit entries"
        risk: medium
        verifymethod: analysis
    }
    element "Payment Gateway" {
        type: "Service"
    }
    element "Ledger Journal" {
        type: "Storage"
    }
    "Payment Gateway" - satisfies -> "Payment Idempotency"
    "Ledger Journal" - satisfies -> "Audit Trail"`,
  },
  {
    id: 'mindmap',
    family: 'mindmap',
    zh: '思维导图',
    en: 'Mindmap',
    question: '重要版本正式发布前，上线检查清单包含哪些核心维度？',
    questionEn: 'What key areas are covered in a production release readiness checklist?',
    source: `mindmap
  root((上线检查清单))
    稳定性保障
      核心链路压测达标
      降级与熔断开关就绪
    可观测性
      黄金指标看板上线
      告警值班路由演练
    回滚预案
      数据库兼容向下回退
      灰度镜像保留两版`,
    sourceEn: `mindmap
  root((Release Checklist))
    Reliability
      Load benchmarks passed
      Circuit breakers verified
    Observability
      Golden signals dashboard
      On-call alert routing
    Rollback Plan
      Backward-safe schema
      Previous image retained`,
  },
  {
    id: 'timeline',
    family: 'timeline',
    zh: '时间线',
    en: 'Timeline',
    question: '团队过去三年在基础设施云原生演进上经历了哪些关键节点？',
    questionEn: 'What milestones marked the team cloud-native infrastructure evolution over three years?',
    source: `timeline
    title 云原生架构演进历程
    2023 : 单体应用按域拆分为微服务 : 接入统一 API 网关
    2024 : 工作负载全面容器化编排 : 建立全链路可观测平台
    2025 : 服务网格灰度落地 : 完成跨区多活容灾演练`,
    sourceEn: `timeline
    title Cloud-Native Architecture Evolution
    2023 : Split monolith into domain services : Adopted unified API gateway
    2024 : Migrated workloads to containers : Built distributed tracing
    2025 : Rolled out service mesh : Completed multi-region failover drill`,
  },
  {
    id: 'quadrant',
    family: 'quadrantChart',
    zh: '象限图',
    en: 'Quadrant Chart',
    question: '研发效能改进项按实施成本与业务收益划分，哪些应该优先推进？',
    questionEn: 'Which engineering productivity initiatives should be prioritized by cost versus impact?',
    source: `quadrantChart
    title 研发效能改进优先级矩阵
    x-axis 低实施成本 --> 高实施成本
    y-axis 低业务收益 --> 高业务收益
    quadrant-1 战略投入
    quadrant-2 优先推进
    quadrant-3 暂缓观察
    quadrant-4 评估取舍
    "核心模块单测补齐": [0.24, 0.84]
    "构建缓存共享": [0.34, 0.72]
    "全链路异步化改造": [0.82, 0.88]
    "过时脚手架清理": [0.28, 0.24]
    "私有镜像仓库重构": [0.74, 0.36]`,
    sourceEn: `quadrantChart
    title Engineering Productivity Matrix
    x-axis Low Effort --> High Effort
    y-axis Low Impact --> High Impact
    quadrant-1 Strategic Bets
    quadrant-2 Quick Wins
    quadrant-3 Defer
    quadrant-4 Re-evaluate
    "Core Unit Coverage": [0.24, 0.84]
    "Shared Build Cache": [0.34, 0.72]
    "Async Pipeline Rewrite": [0.82, 0.88]
    "Retire Legacy CLI": [0.28, 0.24]
    "Registry Overhaul": [0.74, 0.36]`,
  },
  {
    id: 'sankey',
    family: 'sankey',
    zh: '桑基图',
    en: 'Sankey Diagram',
    question: '区域电网总供电量是如何流向工业、居民、商业用电及线路损耗的？',
    questionEn: 'How does regional grid power distribute across industrial, residential, commercial loads, and losses?',
    source: `sankey-beta

电网总供电,工业用电,520
电网总供电,居民用电,280
电网总供电,商业用电,140
电网总供电,线路损耗,60
工业用电,智能制造,340
工业用电,基础材料,180`,
    sourceEn: `sankey-beta

Grid Supply,Industrial Load,520
Grid Supply,Residential Load,280
Grid Supply,Commercial Load,140
Grid Supply,Transmission Loss,60
Industrial Load,Smart Manufacturing,340
Industrial Load,Heavy Materials,180`,
  },
  {
    id: 'xychart',
    family: 'xychart',
    zh: 'XY 坐标图',
    en: 'XY Chart',
    question: '上半年平台月活用户数和付费转化人数的增长趋势如何？',
    questionEn: 'How did monthly active users and paid conversions trend over the first half of the year?',
    source: `xychart-beta
    title "上半年活跃用户与付费转化趋势"
    x-axis ["1月", "2月", "3月", "4月", "5月", "6月"]
    y-axis "用户数（千）" 0 --> 1200
    bar [420, 560, 690, 810, 940, 1120]
    line [180, 240, 310, 390, 460, 580]`,
    sourceEn: `xychart-beta
    title "H1 Active Users vs Paid Conversions"
    x-axis ["Jan", "Feb", "Mar", "Apr", "May", "Jun"]
    y-axis "Users (k)" 0 --> 1200
    bar [420, 560, 690, 810, 940, 1120]
    line [180, 240, 310, 390, 460, 580]`,
  },
  {
    id: 'block',
    family: 'block',
    zh: '块图',
    en: 'Block Diagram',
    question: '实时风控系统的接入层、计算引擎与名单存储模块如何分层布局？',
    questionEn: 'How are ingestion, rule evaluation, and storage blocks arranged in a risk engine?',
    source: `block-beta
    columns 3
    接入网关:1 规则引擎:1 名单存储:1
    block:core:3
        实时特征计算 风险评分模型 人工复核队列
    end
    审计归档:3`,
    sourceEn: `block-beta
    columns 3
    IngestGateway:1 RuleEngine:1 WatchlistDB:1
    block:core:3
        FeatureStream RiskScoring ManualReview
    end
    AuditArchive:3`,
  },
  {
    id: 'packet',
    family: 'packet',
    zh: '数据包结构图',
    en: 'Packet Diagram',
    question: '自定义物联网传感器网关帧头的各比特位字段是如何划分的？',
    questionEn: 'How are bit fields laid out in the custom IoT sensor gateway frame header?',
    source: `packet-beta
    title 物联网网关帧头结构
    0-7: "协议版本"
    8-15: "消息类型"
    16-31: "载荷长度"
    32-63: "设备序号"`,
    sourceEn: `packet-beta
    title IoT Gateway Frame Header
    0-7: "Version"
    8-15: "Message Type"
    16-31: "Payload Length"
    32-63: "Device Sequence"`,
  },
  {
    id: 'kanban',
    family: 'kanban',
    zh: '看板图',
    en: 'Kanban Board',
    question: '当前迭代冲刺的任务在待处理、进行中和已完成三列之间如何分布？',
    questionEn: 'How are sprint tasks distributed across Todo, In Progress, and Done columns?',
    source: `kanban
    todo[待处理]
        t1[补充网关限流配置]
        t2[核对灰度发布清单]
    doing[进行中]
        t3[压测支付回调链路]
    done[已完成]
        t4[更新告警收敛阈值]`,
    sourceEn: `kanban
    todo[Todo]
        t1[Add gateway rate-limit rules]
        t2[Review canary rollout checklist]
    doing[In Progress]
        t3[Benchmark payment callback]
    done[Done]
        t4[Tune alert deduplication]`,
  },
  {
    id: 'architecture',
    family: 'architecture',
    zh: '系统架构图',
    en: 'Architecture Diagram',
    question: '边缘接入网关、认证服务和主数据库在网络边界内如何连接？',
    questionEn: 'How do the edge gateway, auth service, and primary database connect inside the boundary?',
    source: `architecture-beta
    group edge(cloud)[边缘接入层]
    service gateway(internet)[接入网关] in edge
    service auth(server)[认证服务] in edge
    service db(database)[用户主库]
    gateway:R --> L:auth
    auth:B --> T:db`,
    sourceEn: `architecture-beta
    group edge(cloud)[Edge Layer]
    service gateway(internet)[API Gateway] in edge
    service auth(server)[Auth Service] in edge
    service db(database)[User DB]
    gateway:R --> L:auth
    auth:B --> T:db`,
  },
  {
    id: 'c4-context',
    family: 'c4',
    zh: 'C4 系统上下文图',
    en: 'C4 Context Diagram',
    question: '互联网医院在线复诊平台与患者、医生及外部医保网关如何交互？',
    questionEn: 'How does the telehealth platform interact with patients, clinicians, and the external insurance gateway?',
    source: `C4Context
    title 在线复诊平台系统上下文
    Person(patient, "患者", "使用移动端发起复诊与购药")
    Person(doctor, "接诊医生", "审核病历并开具电子处方")
    System(clinic, "在线复诊平台", "提供图文问诊、处方流转与结算")
    System_Ext(insurance, "医保支付网关", "处理统筹报销与个人账户扣款")
    Rel(patient, clinic, "发起复诊咨询", "HTTPS")
    Rel(doctor, clinic, "开具处方", "HTTPS")
    Rel(clinic, insurance, "发起医保结算", "专线接口")`,
    sourceEn: `C4Context
    title Telehealth Platform System Context
    Person(patient, "Patient", "Starts follow-up consults via mobile")
    Person(doctor, "Clinician", "Reviews charts and issues prescriptions")
    System(clinic, "Telehealth Platform", "Provides consults, e-Rx, and billing")
    System_Ext(insurance, "Insurance Gateway", "Processes benefit claims and copays")
    Rel(patient, clinic, "Submits consult", "HTTPS")
    Rel(doctor, clinic, "Issues prescription", "HTTPS")
    Rel(clinic, insurance, "Settles claim", "Dedicated API")`,
  },
  {
    id: 'c4-container',
    family: 'c4',
    zh: 'C4 容器图',
    en: 'C4 Container Diagram',
    question: '在线复诊平台内部划分了哪些 Web、API 与数据库容器？',
    questionEn: 'What web, API, and database containers make up the telehealth platform?',
    source: `C4Container
    title 在线复诊平台容器划分
    Person(patient, "患者")
    Container_Boundary(platform, "在线复诊平台") {
        Container(web, "患者端应用", "Web/H5", "提供挂号、问诊与购药界面")
        Container(api, "问诊业务服务", "Node.js", "负责鉴权、接诊与处方编排")
        ContainerDb(db, "电子病历库", "PostgreSQL", "持久化就诊记录与处方单")
    }
    Rel(patient, web, "访问", "HTTPS")
    Rel(web, api, "调用接口", "JSON/TLS")
    Rel(api, db, "读写病历", "TLS")`,
    sourceEn: `C4Container
    title Telehealth Platform Containers
    Person(patient, "Patient")
    Container_Boundary(platform, "Telehealth Platform") {
        Container(web, "Patient Portal", "Web/H5", "Booking, consult, and pharmacy UI")
        Container(api, "Consult Service", "Node.js", "Auth, triage, and e-Rx orchestration")
        ContainerDb(db, "Medical Record DB", "PostgreSQL", "Stores visits and prescriptions")
    }
    Rel(patient, web, "Uses", "HTTPS")
    Rel(web, api, "Calls API", "JSON/TLS")
    Rel(api, db, "Reads & writes", "TLS")`,
  },
  {
    id: 'c4-component',
    family: 'c4',
    zh: 'C4 组件图',
    en: 'C4 Component Diagram',
    question: '问诊业务服务内部由哪些控制器、领域引擎和仓储组件组成？',
    questionEn: 'Which controller, domain, and repository components live inside the consult service?',
    source: `C4Component
    title 问诊业务服务内部组件
    Container_Boundary(svc, "问诊业务服务") {
        Component(ctrl, "接诊控制器", "REST API", "校验挂号凭证与请求参数")
        Component(rx, "处方校验引擎", "Domain", "检查配伍禁忌与剂量上限")
        Component(repo, "病历仓储", "DAO", "持久化问诊单与电子处方")
    }
    Rel(ctrl, rx, "校验处方草案")
    Rel(rx, repo, "保存已签章处方")`,
    sourceEn: `C4Component
    title Consult Service Components
    Container_Boundary(svc, "Consult Service") {
        Component(ctrl, "Intake Controller", "REST API", "Validates visit tokens and input")
        Component(rx, "Prescription Engine", "Domain", "Checks drug interactions and dosage")
        Component(repo, "Chart Repository", "DAO", "Persists consults and signed e-Rx")
    }
    Rel(ctrl, rx, "Validates draft")
    Rel(rx, repo, "Stores signed e-Rx")`,
  },
  {
    id: 'c4-dynamic',
    family: 'c4',
    zh: 'C4 动态图',
    en: 'C4 Dynamic Diagram',
    question: '患者发起一次在线复诊请求时，容器之间按什么顺序交互？',
    questionEn: 'In what sequence do containers interact when a patient submits a follow-up request?',
    source: `C4Dynamic
    title 患者发起复诊动态调用序
    Person(patient, "患者")
    Container(gw, "接入网关", "API Gateway")
    Container(consult, "问诊服务", "Service")
    ContainerDb(db, "病历库", "PostgreSQL")
    Rel(patient, gw, "提交复诊症状", "HTTPS")
    Rel(gw, consult, "校验接诊排班", "RPC")
    Rel(consult, db, "写入候诊队列", "SQL")`,
    sourceEn: `C4Dynamic
    title Follow-Up Request Dynamic Flow
    Person(patient, "Patient")
    Container(gw, "API Gateway", "Edge Proxy")
    Container(consult, "Consult Service", "Service")
    ContainerDb(db, "Medical DB", "PostgreSQL")
    Rel(patient, gw, "Submits symptoms", "HTTPS")
    Rel(gw, consult, "Checks clinician slot", "RPC")
    Rel(consult, db, "Enqueues consult", "SQL")`,
  },
  {
    id: 'c4-deployment',
    family: 'c4',
    zh: 'C4 部署图',
    en: 'C4 Deployment Diagram',
    question: '在线复诊服务和数据库在生产可用区内是如何部署运行的？',
    questionEn: 'How are the consult service and primary database deployed inside the production zone?',
    source: `C4Deployment
    title 医疗云生产环境部署
    Deployment_Node(az, "可用区 A", "主生产区") {
        Deployment_Node(k8s, "应用集群", "Kubernetes") {
            Container(app, "问诊服务", "3 副本", "承载在线问诊流量")
        }
        Deployment_Node(rds, "托管数据库", "Managed RDS") {
            ContainerDb(pg, "电子病历主库", "PostgreSQL", "开启同步双写")
        }
    }
    Rel(app, pg, "读写数据", "TLS")`,
    sourceEn: `C4Deployment
    title Production Cloud Deployment
    Deployment_Node(az, "Availability Zone A", "Primary Region") {
        Deployment_Node(k8s, "App Cluster", "Kubernetes") {
            Container(app, "Consult Service", "3 Replicas", "Serves active traffic")
        }
        Deployment_Node(rds, "Database Node", "Managed RDS") {
            ContainerDb(pg, "Primary Medical DB", "PostgreSQL", "Synchronous replication")
        }
    }
    Rel(app, pg, "Reads & writes", "TLS")`,
  },
  {
    id: 'radar',
    family: 'radar',
    zh: '雷达图',
    en: 'Radar Chart',
    question: '两套 API 网关候选方案在延迟、吞吐、安全性、易运维与成本五个维度对比如何？',
    questionEn: 'How do two candidate API gateway options compare across latency, throughput, security, ops, and cost?',
    source: `radar-beta
    title 网关候选方案五维评估
    axis latency["低延迟"], throughput["吞吐量"], security["安全性"], ops["易运维"], cost["成本优势"]
    curve planA["方案 A"]{4, 5, 4, 3, 4}
    curve planB["方案 B"]{3, 4, 5, 5, 3}
    max 5
    min 0
    ticks 5`,
    sourceEn: `radar-beta
    title Gateway Option Evaluation
    axis latency["Low Latency"], throughput["Throughput"], security["Security"], ops["Operability"], cost["Cost"]
    curve planA["Option A"]{4, 5, 4, 3, 4}
    curve planB["Option B"]{3, 4, 5, 5, 3}
    max 5
    min 0
    ticks 5`,
  },
  {
    id: 'treemap',
    family: 'treemap',
    zh: '矩形树图',
    en: 'Treemap',
    question: '公司云资源月度账单在计算、存储与网络各子项上的占比分布怎样？',
    questionEn: 'How is the monthly cloud bill split across compute, storage, and networking?',
    source: `treemap-beta
    title 云资源月度成本分布
    "计算资源"
        "在线推理集群": 4800
        "离线训练任务": 3200
    "存储与网络"
        "对象存储": 1500
        "出口带宽": 900`,
    sourceEn: `treemap-beta
    title Monthly Cloud Spend Breakdown
    "Compute"
        "Inference Cluster": 4800
        "Batch Training": 3200
    "Storage & Network"
        "Object Storage": 1500
        "Egress Bandwidth": 900`,
  },
  {
    id: 'venn',
    family: 'venn',
    zh: '维恩图',
    en: 'Venn Diagram',
    question: '后端研发、运维保障与安全合规三类职责的交集分别对应哪些团队职能？',
    questionEn: 'Where do backend engineering, operations, and security responsibilities overlap?',
    source: `venn-beta
    title 研发与运维职责交集
    set Backend["后端工程"] : 20
    set Ops["运维保障"] : 20
    set Sec["安全合规"] : 18
    union Backend,Ops["平台工程"] : 6
    union Backend,Sec["安全研发"] : 5
    union Ops,Sec["基础设施安全"] : 4`,
    sourceEn: `venn-beta
    title Engineering Capability Overlap
    set Backend["Backend Eng"] : 20
    set Ops["Operations"] : 20
    set Sec["Security"] : 18
    union Backend,Ops["Platform Eng"] : 6
    union Backend,Sec["AppSec"] : 5
    union Ops,Sec["InfraSec"] : 4`,
  },
  {
    id: 'ishikawa',
    family: 'ishikawa',
    zh: '鱼骨图（因果图）',
    en: 'Ishikawa Diagram',
    question: '排查线上接口响应超时，可能源于网络、服务与数据库哪些具体原因？',
    questionEn: 'What network, compute, and database factors could cause API response timeouts?',
    source: `ishikawa-beta
    接口响应超时
        网络链路
            跨境节点丢包抖动
            DNS 解析耗时升高
        服务计算
            线程池队列积压
            慢查询未命中索引
        外部依赖
            上游限流触发重试`,
    sourceEn: `ishikawa-beta
    API Response Timeout
        Network Path
            Cross-region packet loss
            Elevated DNS lookup latency
        Service Compute
            Worker pool queue saturation
            Unindexed slow SQL query
        Dependencies
            Upstream rate-limit retries`,
  },
  {
    id: 'tree-view',
    family: 'treeView',
    zh: '树形视图',
    en: 'Tree View',
    question: '后端服务仓库的源码目录按接口、领域和存储是如何组织分层的？',
    questionEn: 'How is the backend service repository organized across API, domain, and storage layers?',
    source: `treeView-beta
    title 服务端工程目录结构
        "src"
            "api"
                "routes.ts" ## 路由注册
                "auth.ts" ## 鉴权中间件
            "domain"
                "billing.ts" ## 计费规则
            "storage"
                "cache.ts" ## 本地缓存`,
    sourceEn: `treeView-beta
    title Backend Repository Layout
        "src"
            "api"
                "routes.ts" ## Route registry
                "auth.ts" ## Auth middleware
            "domain"
                "billing.ts" ## Billing rules
            "storage"
                "cache.ts" ## Local cache`,
  },
  {
    id: 'eventmodeling',
    family: 'eventmodeling',
    zh: '事件建模图',
    en: 'Event Modeling',
    question: '客服工单从用户提交表单到命令、事件及读模型投影是如何串联的？',
    questionEn: 'How does a support ticket slice flow from UI submission to command, event, and read model?',
    source: `eventmodeling
    entity Customer
    entity TicketService
    tf 01 ui Customer.SubmitForm "提交工单表单"
    tf 02 cmd TicketService.CreateTicket ->> 01 "创建工单命令"
    tf 03 evt TicketService.TicketCreated ->> 02 "工单已创建事件"
    tf 04 rmo TicketService.TicketBoard ->> 03 "工单看板视图"`,
    sourceEn: `eventmodeling
    entity Customer
    entity TicketService
    tf 01 ui Customer.SubmitForm "Submit Ticket Form"
    tf 02 cmd TicketService.CreateTicket ->> 01 "Create Ticket"
    tf 03 evt TicketService.TicketCreated ->> 02 "Ticket Created"
    tf 04 rmo TicketService.TicketBoard ->> 03 "Ticket Board View"`,
  },
  {
    id: 'agentflow',
    family: 'agentflow',
    zh: '智能体工作流',
    en: 'Agentflow',
    question: '智能客服助手收到咨询后，如何执行知识库检索、置信度判断与人工兜底？',
    questionEn: 'How does an AI support agent retrieve knowledge, check confidence, and escalate when needed?',
    source: `agentflow
    Input@{ shape: input, label: "接收用户提问" } --> Retrieve@{ shape: task, label: "检索知识库" }
    Retrieve --> Judge@{ shape: decision, label: "置信度达标?" }
    Judge -->|是| Answer@{ shape: tool, label: "生成引用回复" }
    Judge -->|否| Escalate@{ shape: action, label: "转人工坐席" }`,
    sourceEn: `agentflow
    Input@{ shape: input, label: "User Query" } --> Retrieve@{ shape: task, label: "Search Knowledge Base" }
    Retrieve --> Judge@{ shape: decision, label: "High Confidence?" }
    Judge -->|Yes| Answer@{ shape: tool, label: "Draft Cited Reply" }
    Judge -->|No| Escalate@{ shape: action, label: "Escalate to Human" }`,
  },
  {
    id: 'swimlane',
    family: 'swimlane',
    zh: '泳道图',
    en: 'Swimlane Diagram',
    question: '企业采购合同签署流程中，业务部门、法务审核与财务归档各负责哪一步？',
    questionEn: 'How are procurement contract steps divided across Business, Legal, and Finance lanes?',
    source: `swimlane-beta LR
    subgraph Biz[业务部门]
        Draft[发起合同起草] --> Sign[确认供应商签署]
    end
    subgraph Legal[法务团队]
        Draft --> Review[审核条款合规]
        Review --> Sign
    end
    subgraph Fin[财务归档]
        Sign --> Archive[用印归档付款]
    end`,
    sourceEn: `swimlane-beta LR
    subgraph Biz[Business Team]
        Draft[Draft Contract] --> Sign[Confirm Vendor Signoff]
    end
    subgraph Legal[Legal Team]
        Draft --> Review[Review Terms]
        Review --> Sign
    end
    subgraph Fin[Finance]
        Sign --> Archive[Archive & Pay]
    end`,
  },
  {
    id: 'wardley',
    family: 'wardley',
    zh: '沃德利价值链图',
    en: 'Wardley Map',
    question: '在线问诊平台中，哪些组件应自研、哪些外购、哪些直接使用标准化云底座？',
    questionEn: 'Which telehealth platform components should be built in-house, bought, or consumed as commodity?',
    source: `wardley-beta
    title 在线问诊平台演化定位
    evolution "探索期" -> "定制期" -> "产品化" -> "标准化"
    anchor "患者需求" [0.95, 0.55]
    component "智能导诊" [0.76, 0.42] label [-30, -10] (build)
    component "音视频引擎" [0.46, 0.72] label [-30, -10] (buy)
    component "基础云算力" [0.18, 0.90] label [-30, -10] (market)
    "患者需求" -> "智能导诊"
    "智能导诊" -> "音视频引擎"
    "音视频引擎" -> "基础云算力"`,
    sourceEn: `wardley-beta
    title Telehealth Platform Evolution
    evolution Genesis -> Custom -> Product -> Commodity
    anchor Patient [0.95, 0.55]
    component TriageAI [0.76, 0.42] label [-25, -10] (build)
    component VideoRTC [0.46, 0.72] label [-25, -10] (buy)
    component CloudCompute [0.18, 0.90] label [-30, -10] (market)
    Patient -> TriageAI
    TriageAI -> VideoRTC
    VideoRTC -> CloudCompute`,
  },
  {
    id: 'cynefin',
    family: 'cynefin',
    zh: 'Cynefin 决策域图',
    en: 'Cynefin Framework',
    question: '面对不同复杂程度的线上故障，团队应当如何按决策域分类处置？',
    questionEn: 'How should an operations team classify and respond to incidents across Cynefin domains?',
    source: `cynefin-beta
    title 线上故障响应决策域
    clear
        "常规证书过期续签"
    complicated
        "主从同步延迟定位"
    complex
        "微服务雪崩根因探索"
    chaotic
        "核心机房断电应急止血"
    confusion
        "未知告警信号分诊"
    chaotic --> complex : "先止血再复盘"`,
    sourceEn: `cynefin-beta
    title Incident Response Cynefin Map
    clear
        "Routine TLS certificate renewal"
    complicated
        "Replica lag root-cause analysis"
    complex
        "Cascading microservice failure"
    chaotic
        "Primary datacenter power loss"
    confusion
        "Unclassified alert triage"
    chaotic --> complex : "Stabilize then probe"`,
  },
  {
    id: 'usecase',
    family: 'usecase',
    zh: '用例图',
    en: 'Use Case Diagram',
    question: '公共图书馆在线借阅系统向读者开放了哪些核心用例与包含关系？',
    questionEn: 'What core use cases and include relationships does a public library system expose to readers?',
    source: `usecase-beta
    direction LR
    actor Reader(读者)
    systemBoundary Library(图书馆借阅系统)
        UC1(检索馆藏图书)
        UC2(办理线上借阅)
        UC3(校验借阅额度)
    end
    Reader --> UC1
    Reader --> UC2
    UC2 ..> : include UC3`,
    sourceEn: `usecase-beta
    direction LR
    actor Reader(Reader)
    systemBoundary Library(Library System)
        UC1(Search Catalog)
        UC2(Borrow Book Online)
        UC3(Verify Borrowing Quota)
    end
    Reader --> UC1
    Reader --> UC2
    UC2 ..> : include UC3`,
  },
  {
    id: 'railroad',
    family: 'railroad',
    zh: '铁路图（DSL 语法）',
    en: 'Railroad Diagram (DSL)',
    question: '日志检索栏的过滤表达式由哪些语法元素顺序和分支构成？',
    questionEn: 'What sequence and operator choices make up a log search filter expression?',
    source: `railroad-beta
    title 日志查询条件语法
    Query = sequence(nonterminal("字段"), choice(terminal("="), terminal("~")), nonterminal("值"));`,
    sourceEn: `railroad-beta
    title Log Filter Expression
    Query = sequence(nonterminal("Field"), choice(terminal("="), terminal("~")), nonterminal("Value"));`,
  },
  {
    id: 'railroad-ebnf',
    family: 'railroadEbnf',
    zh: '铁路图（EBNF 语法）',
    en: 'Railroad Diagram (EBNF)',
    question: '语义化版本号的 EBNF 规则如何表达必填段与可选预发布后缀？',
    questionEn: 'How does an EBNF grammar represent required version parts and an optional prerelease tag?',
    source: `railroad-ebnf-beta
    title 语义化版本号 EBNF
    SemVer = Major, ".", Minor, ".", Patch, [ "-", "预发布标识" ];`,
    sourceEn: `railroad-ebnf-beta
    title Semantic Version EBNF
    SemVer = Major, ".", Minor, ".", Patch, [ "-", PreRelease ];`,
  },
  {
    id: 'railroad-abnf',
    family: 'railroadAbnf',
    zh: '铁路图（ABNF 语法）',
    en: 'Railroad Diagram (ABNF)',
    question: 'REST API 版本化资源路径在 ABNF 中如何约束前缀与资源段？',
    questionEn: 'How does an ABNF rule specify versioned REST resource paths?',
    source: `railroad-abnf-beta
    title 资源路由 ABNF 规则
    route = "/api/v1/" resource *( "/" sub-id );
    resource = "订单" / "用户" / "发票";`,
    sourceEn: `railroad-abnf-beta
    title REST Route ABNF Rule
    route = "/api/v1/" resource *( "/" sub-id );
    resource = "orders" / "users" / "invoices";`,
  },
  {
    id: 'railroad-peg',
    family: 'railroadPeg',
    zh: '铁路图（PEG 语法）',
    en: 'Railroad Diagram (PEG)',
    question: '配置过滤表达式在 PEG 优先选择文法下如何描述键值对匹配？',
    questionEn: 'How does a PEG ordered-choice grammar express key-operator-value filter pairs?',
    source: `railroad-peg-beta
    title 过滤条件 PEG 文法
    Filter <- Field Op Value;
    Field <- "状态" / "优先级";
    Op <- "=" / "!=";
    Value <- "待处理" / "已完成";`,
    sourceEn: `railroad-peg-beta
    title Filter Clause PEG Grammar
    Filter <- Field Op Value;
    Field <- "status" / "priority";
    Op <- "=" / "!=";
    Value <- "open" / "done";`,
  },
];
