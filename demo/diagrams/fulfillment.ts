export const flowSample = {
  id: 'flow', label: '流程图', title: '下单、履约与退款',
  prompt: '支付超时、门店缺货、退款失败，订单分别会走到哪一步？',
  source: `flowchart TD
    Create[提交订单] --> Check[校验优惠券]
    Create --> Lock[预留库存]
    Create --> Shop[确认营业状态]
    Check --> Confirm[汇总校验结果]
    Lock --> Confirm
    Shop --> Confirm
    Confirm -->|通过| Pay{{支付结果}}
    Confirm -->|未通过| Cancel[取消支付]
    Pay -->|已支付| Accept{{门店接单}}
    Pay -->|超时| Query[查支付流水]
    Query -->|扣款成功| Accept
    Query -->|未扣款| Cancel
    Cancel --> Release[释放预留资源]
    Accept -->|可制作| Brew[制作咖啡]
    Accept -->|缺货| Return[整单退款]
    Brew --> Ready[发送取餐码]
    Ready --> Verify[核销取餐]
    Verify --> Done[订单完成]
    Return --> Result{{退款结果}}
    Result -->|到账| Release
    Result -->|失败| Retry{{可继续重试}}
    Retry -->|是| Return
    Retry -->|否| Manual[转人工复核]
    Release --> Closed[订单已关闭]`,
} as const;
