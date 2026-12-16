import { samples } from './examples.js';
import { flowSample } from './fulfillment.js';

export const sequenceSample = {
  id: 'sequence',
  label: '时序图',
  title: '咖啡自取 · 接单与超时退款',
  prompt: '付完钱门店一直没接单，系统会重试吗？什么时候退款？',
  source: `sequenceDiagram
    participant C as 顾客
    participant O as 订单服务
    participant I as 库存服务
    participant P as 支付平台
    participant S as 门店
    C->>O: 提交自取订单
    O->>I: 预留原料
    I-->>O: 返回预留单号
    O->>P: 发起扣款
    P-->>O: 支付成功
    O->>S: 发送制作单
    loop 未收到回执，每 10 秒重试一次，最多 2 次
        O->>S: 用原单号重新派单
    end
    alt 30 秒内接单
        S-->>O: 确认接单
        O->>I: 扣减预留库存
        O-->>C: 返回取餐号
        S->>O: 咖啡制作完成
        O-->>C: 通知取餐
        C->>S: 出示取餐码
        S-->>O: 核销完成
    else 30 秒后仍未接单
        O->>S: 撤销制作单
        S-->>O: 确认未制作
        O->>I: 释放预留库存
        O->>P: 发起原路退款
        P-->>O: 退款成功
        O-->>C: 通知已退款
    end`,
} as const;

export const classSample = {
  id: 'class',
  label: '类图',
  title: '咖啡自取 · 订单模型',
  prompt: '一单多杯，取餐核销和部分退款怎么建模？',
  source: `classDiagram
    direction TB
    class 顾客 {
        +String 用户号
        +String 昵称
        +提交订单()
    }
    class 门店 {
        +String 店号
        +String 店名
        +接单()
    }
    class 自取订单 {
        +String 订单号
        +Money 总额
        +确认支付()
    }
    class 订单明细 {
        +int 杯数
        +Money 单价
        +计算小计()
    }
    class 取餐凭证 {
        +String 取餐码
        +Time 到期时间
        +校验()
    }
    class 支付记录 {
        +String 流水号
        +Money 实付金额
        +申请退款()
    }
    class 饮品 {
        +String 品名
        +String 杯型
        +查询售价()
    }
    class 核销记录 {
        +String 店员号
        +Time 核销时间
        +确认交付()
    }
    class 退款单 {
        +Money 退款金额
        +String 原因
        +原路退回()
    }
    顾客 "1" --> "0..*" 自取订单 : 提交
    门店 "1" --> "0..*" 自取订单 : 受理
    自取订单 "1" *-- "1..*" 订单明细 : 包含
    自取订单 "1" *-- "0..1" 取餐凭证 : 签发
    自取订单 "1" --> "0..*" 支付记录 : 发起
    订单明细 "0..*" --> "1" 饮品 : 选购
    取餐凭证 "1" -- "0..1" 核销记录 : 对应
    支付记录 "1" -- "0..*" 退款单 : 关联`,
} as const;

export const complex = [flowSample, sequenceSample, classSample] as const;
export type Sample = (typeof samples)[number] | (typeof complex)[number];
export const isComplex = (s: Sample) => complex.some((candidate) => candidate === s);
