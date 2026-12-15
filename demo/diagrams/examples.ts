// Curated Mermaid samples. The preview never executes user-supplied markup.
export const samples = [
  {
    id: 'flow', label: '流程图', title: '门店自取流程',
    prompt: '我下单后，门店发现缺货怎么办？',
    source: `flowchart TD
    A[提交订单] --> B[核对库存]
    B -->|有货| C[制作咖啡]
    B -->|缺货| D[取消订单]
    C --> E[通知取餐]
    D --> F[原路退款]`,
  },
  {
    id: 'sequence', label: '时序图', title: '取餐通知',
    prompt: '咖啡做好后，谁来通知我？',
    source: `sequenceDiagram
    participant C as 顾客
    participant O as 订单服务
    participant S as 门店
    C->>O: 提交订单
    O->>S: 发送制作单
    S-->>O: 确认接单
    O-->>C: 返回取餐号
    S->>O: 制作完成
    O-->>C: 发送取餐通知`,
  },
  {
    id: 'class', label: '类图', title: '订单模型',
    prompt: '一张订单可以有多杯咖啡，怎么建模？',
    source: `classDiagram
    direction TB
    class Order {
        +String id
        +Money total
        +pay()
    }
    class LineItem {
        +String name
        +int quantity
        +subtotal()
    }
    class Pickup {
        +String code
        +Time readyAt
        +collect()
    }
    Order "1" *-- "1..*" LineItem : 包含
    Order "1" --> "0..1" Pickup : 生成`,
  },
] as const;
