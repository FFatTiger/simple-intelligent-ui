import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  niceTrendTicks,
  parseReply,
  sampleTrendXValues,
  stripStepOrdinal,
  tidyTrendDomain,
} from "../src/index.ts";
import { CardView } from "../src/react/index.ts";

/**
 * 6 份来自真实模型输出的代表性卡片回复（已精简外围文字，不含任何隐私数据），
 * 覆盖滑块、前置/后置中间量、条件块、分步、行内徽标、柱图与可计算曲线。
 */
const REAL_OUTPUT_FIXTURES: Array<{ name: string; expectedCards: number; text: string }> = [
  {
    name: "log-storage-comparison",
    expectedCards: 1,
    text: `3 人团队、200 GB/天、保留 30 天，优先选 Loki。

<card title="日志方案存储与选型对比" subtitle="拖动滑块可按实际日志量与保留周期重新估算" badge="推荐 Loki" tone="info">
<slider name="daily_gb" label="日均原始日志" min="50" max="1000" step="50" default="200" unit="GB" />
<slider name="days" label="保留天数" min="7" max="90" step="1" default="30" unit="天" />

<calc name="raw_tb" value="{round(daily_gb * days / 1024, 2)}" />
<calc name="loki_tb" value="{round(daily_gb * days * 0.2 / 1024, 2)}" />
<calc name="ch_tb" value="{round(daily_gb * days * 0.3 / 1024, 2)}" />
<calc name="es_tb" value="{round(daily_gb * days * 2.2 / 1024, 2)}" />

<stat label="原始日志总量" value="{raw_tb}" unit="TB" note="未压缩" />
<stat label="Loki 估算存储" value="{loki_tb}" unit="TB" note="对象存储，约 0.2x" tone="good" />
<stat label="ClickHouse 估算" value="{ch_tb}" unit="TB" note="云盘/SSD 含2副本，约 0.3x" />
<stat label="ES 估算存储" value="{es_tb}" unit="TB" note="含倒排索引+1副本，约 2.2x" tone="bad" />

<bars unit="TB" sort="desc">
  <part label="Elasticsearch" value="{es_tb}" sub="索引膨胀 + 副本" />
  <part label="ClickHouse" value="{ch_tb}" sub="ZSTD 高压缩" />
  <part label="Loki" value="{loki_tb}" sub="直接落对象存储" />
</bars>

<when test="{daily_gb >= 500}">
<callout tone="warning" title="体量较大提醒">
日均超过 500 GB 时建议微服务模式部署并开启缓存。
</callout>
</when>

| 维度 | Loki <badge tone="success">首选</badge> | ClickHouse <badge tone="info">次选</badge> | Elasticsearch <badge tone="warning">慎选</badge> |
| :--- | :--- | :--- | :--- |
| 运维复杂度 | 低 | 中 | 高 |
</card>`,
  },
  {
    name: "p95-latency-analysis",
    expectedCards: 1,
    text: `接口 P95 在第 8 天出现明显台阶式劣化。

<card title="近 14 天接口 P95 耗时分析" subtitle="第 8 天出现明显台阶式上升" badge="存在异常" tone="warning">
<calc name="before_avg" value="{(182+179+185+181+190+188+184)/7}" />
<calc name="after_avg" value="{(243+251+248+256+249+260+255)/7}" />
<calc name="diff" value="{after_avg - before_avg}" />
<calc name="pct" value="{(after_avg - before_avg) / before_avg * 100}" />
<calc name="d8_jump" value="{243 - 184}" />

<stat label="前 7 天均值" value="{round(before_avg, 1)}" unit="ms" note="区间 179–190 ms" />
<stat label="后 7 天均值" value="{round(after_avg, 1)}" unit="ms" note="区间 243–260 ms" tone="bad" />
<stat label="均值涨幅" value="{round(pct, 1)}" unit="%" note="绝对增加约 {round(diff, 1)} ms" tone="bad" />
<stat label="第 8 天单日跳升" value="{d8_jump}" unit="ms" note="184 → 243 ms" tone="bad" />

<trend labels="D1|D2|D3|D4|D5|D6|D7|D8|D9|D10|D11|D12|D13|D14" values="182|179|185|181|190|188|184|243|251|248|256|249|260|255" unit="ms" style="line" />

<callout tone="warning" title="异常特征判断">
前 7 天波动很稳，从第 8 天起中枢整体上移，属于持续性劣化。
</callout>
</card>`,
  },
  {
    name: "storage-tier-calc-before-slider",
    expectedCards: 1,
    text: `结论：低频型划算。

<card title="标准型 vs 低频型：月成本" subtitle="40 TB 存储 + 6 TB 读取（1 TB = 1024 GB）">
<calc name="gb" value="{40*1024}" />
<calc name="std" value="{gb*0.12}" />
<calc name="inf" value="{gb*0.08 + readTB*1024*0.03}" />
<calc name="save" value="{std - inf}" />
<calc name="be" value="{gb*0.04/(0.03*1024)}" />

<stat label="标准型" value="{std}" unit="元/月" note="存储 0.12 元/GB·月" />
<stat label="低频型" value="{inf}" unit="元/月" note="存储 + 读取" />
<stat label="每月省下" value="{save}" unit="元" tone="good" note="{round(save/std*100,1)}% 的成本" />

<slider name="readTB" label="每月读取量" min="0" max="120" step="1" default="6" unit="TB" />

<trend title="两种方案月费随读取量的变化" unit="元" x="readTB" from="0" to="120">
<series label="标准型" value="{gb*0.12}" />
<series label="低频型" value="{gb*0.08 + readTB*1024*0.03}" />
</trend>

<when test="{readTB <= be}">
<callout tone="info" title="当前仍在划算区间">
读取量要超过约 **{round(be,1)} TB/月** 才不划算。
</callout>
</when>
<when test="{readTB > be}">
<callout tone="warning" title="已越过盈亏平衡点">
读取量超过 {round(be,1)} TB/月后该留在标准型。
</callout>
</when>
</card>`,
  },
  {
    name: "mortgage-20y-vs-30y",
    expectedCards: 1,
    text: `<card title="房贷 20 年 vs 30 年对比" subtitle="按等额本息计算 · 拖动滑块实时重算">
  <slider name="amount" label="贷款金额" min="50" max="500" step="10" default="100" unit="万元" />
  <slider name="rate" label="年利率" min="2.5" max="4.5" step="0.05" default="3.5" unit="%" />

  <calc name="principal" value="{amount * 10000}" />
  <calc name="r" value="{rate / 1200}" />
  <calc name="f20" value="{pow(1 + r, 240)}" />
  <calc name="f30" value="{pow(1 + r, 360)}" />
  <calc name="pmt20" value="{principal * r * f20 / (f20 - 1)}" />
  <calc name="pmt30" value="{principal * r * f30 / (f30 - 1)}" />
  <calc name="int20" value="{pmt20 * 240 - principal}" />
  <calc name="int30" value="{pmt30 * 360 - principal}" />
  <calc name="pmtDiff" value="{pmt20 - pmt30}" />
  <calc name="intDiff" value="{int30 - int20}" />

  <stat label="20 年每月多还" value="{round(pmtDiff, 0)}" unit="元" note="月供压力差" />
  <stat label="30 年多付总利息" value="{round(intDiff / 10000, 2)}" unit="万元" note="总成本差" tone="bad" />

  <columns>
    <col>
      <item icon="clock" title="每月月供" value="{round(pmt20, 0)} 元" />
      <item icon="info" title="总利息" value="{round(int20 / 10000, 2)} 万元" />
    </col>
    <col>
      <item icon="clock" title="每月月供" value="{round(pmt30, 0)} 元" />
      <item icon="info" title="总利息" value="{round(int30 / 10000, 2)} 万元" />
    </col>
  </columns>

  <trend title="利率 3%～4% 区间总利息走势（万元）" unit="万元" x="rate" from="3" to="4">
    <series label="30 年总利息" value="{round(amount * (rate / 1200) * pow(1 + rate / 1200, 360) / (pow(1 + rate / 1200, 360) - 1) * 360 - amount, 2)}" />
    <series label="20 年总利息" value="{round(amount * (rate / 1200) * pow(1 + rate / 1200, 240) / (pow(1 + rate / 1200, 240) - 1) * 240 - amount, 2)}" />
  </trend>
</card>`,
  },
  {
    name: "tcp-handshake-teardown-steps",
    expectedCards: 2,
    text: `<card title="TCP 三次握手" subtitle="建立连接：客户端主动发起" badge="3 步" tone="info">
<steps>
<step title="1. 客户端发 SYN">
客户端发送 \`SYN=1, seq=x\`，请求建立连接。

<columns>
<col>
**客户端** <badge tone="info">SYN_SENT</badge>
从 \`CLOSED\` 变为 \`SYN_SENT\`，等待服务端回应。
</col>
<col>
**服务端** <badge tone="neutral">LISTEN</badge>
处于监听状态，准备接收连接请求。
</col>
</columns>
</step>
<step title="2. 服务端回 SYN + ACK">
服务端合并回复 \`SYN=1, ACK=1\`。
</step>
<step title="3. 客户端回 ACK">
双方进入 <badge tone="success">ESTABLISHED</badge> 状态。
</step>
</steps>
</card>

<card title="TCP 四次挥手" subtitle="断开连接" badge="4 步" tone="warning">
<steps>
<step title="1. 主动方发 FIN">
**主动关闭方** <badge tone="warning">FIN_WAIT_1</badge>
</step>
<step title="2. 被动方回 ACK">
**被动关闭方** <badge tone="warning">CLOSE_WAIT</badge>
</step>
<step title="3. 被动方发 FIN">
**被动关闭方** <badge tone="danger">LAST_ACK</badge>
</step>
<step title="4. 主动方回 ACK">
**主动关闭方** <badge tone="warning">TIME_WAIT</badge>
</step>
</steps>
<callout tone="info" title="为什么主动方要多等一个 TIME_WAIT？">
防止最后一个 ACK 丢失，并等待旧报文过期。
</callout>
</card>`,
  },
  {
    name: "code-review-wait-savings",
    expectedCards: 1,
    text: `<card title="代码评审等待时间收益估算" subtitle="调整下方假设，实时查看缩短的等待周期与省下的有效工时">
  <slider name="devs" label="团队人数" min="2" max="50" step="1" default="12" unit="人" />
  <slider name="prs_per_week" label="每人每周 PR 数" min="1" max="15" step="1" default="4" unit="个" />
  <slider name="cur_wait" label="当前平均等待" min="1" max="24" step="0.5" default="9" unit="小时" />
  <slider name="target_wait" label="目标平均等待" min="0.5" max="24" step="0.5" default="3" unit="小时" />
  <slider name="active_ratio" label="实际工时损耗占比" min="5" max="100" step="5" default="25" unit="%" />

  <calc name="weekly_prs" value="{devs * prs_per_week}" />
  <calc name="saved_per_pr" value="{max(0, cur_wait - target_wait)}" />
  <calc name="weekly_wait_saved" value="{round(weekly_prs * saved_per_pr, 1)}" />
  <calc name="weekly_eff_hours" value="{round(weekly_wait_saved * active_ratio / 100, 1)}" />
  <calc name="weekly_person_days" value="{round(weekly_eff_hours / 8, 1)}" />
  <calc name="fte_equiv" value="{round(weekly_eff_hours / 40, 2)}" />
  <calc name="yearly_person_days" value="{round(weekly_person_days * 50, 0)}" />

  <when test="{target_wait >= cur_wait}">
    <callout tone="warning" title="目标等待时间未降低">
      请将目标平均等待调低。
    </callout>
  </when>

  <stat label="每周减少总等待" value="{weekly_wait_saved}" unit="小时" note="共 {weekly_prs} 个 PR" />
  <stat label="每周省下有效工时" value="{weekly_eff_hours}" unit="小时" note="约 {weekly_person_days} 人天/周" tone="good" />
  <stat label="等效释放人力" value="{fte_equiv}" unit="人" note="全年约 {yearly_person_days} 人天" tone="good" />

  <trend title="不同目标等待时间对应的每周节省人天" unit="人天" x="target_wait" from="1" to="12">
    <series label="每周省下有效人天" value="{round(devs * prs_per_week * max(0, cur_wait - target_wait) * active_ratio / 100 / 8, 1)}" />
  </trend>

  <details>
    <summary>计算说明</summary>
    - **每周减少总等待** = 团队人数 × 每人每周 PR 数 × (当前等待 − 目标等待)。
  </details>
</card>`,
  },
];

describe("real model output fixtures regression", () => {
  it("parses all 6 representative real model outputs with zero formula issues and renders cleanly", () => {
    for (const fixture of REAL_OUTPUT_FIXTURES) {
      const parsed = parseReply(fixture.text);
      const cards = parsed.segments.filter((seg) => seg.type === "card");
      expect(cards.length, `fixture ${fixture.name} card count`).toBe(fixture.expectedCards);

      const formulaIssues = parsed.issues.filter(
        (iss) => iss.code.startsWith("formula_") || iss.code.startsWith("calc_") || iss.code === "too_many_formulas",
      );
      expect(formulaIssues, `fixture ${fixture.name} formula issues`).toEqual([]);

      for (const seg of cards) {
        const html = renderToStaticMarkup(<CardView card={seg.card} />);
        expect(html, `fixture ${fixture.name} raw badge`).not.toContain("&lt;badge");
      }
    }
  });
});

describe("trend ticks, step sampling, and step ordinal helpers", () => {
  it("picks round 1/2/5*10^n ticks and includes both ends when they fit", () => {
    expect(niceTrendTicks(0, 64, 4)).toEqual([0, 20, 40, 60]);
    expect(niceTrendTicks(0, 64, 6)).toEqual([0, 20, 40, 60]);
    expect(niceTrendTicks(1, 30, 5)).toEqual([1, 10, 20, 30]);
    expect(niceTrendTicks(3, 4, 6)).toEqual([3, 3.2, 3.4, 3.6, 3.8, 4]);
    expect(niceTrendTicks(0, 120, 4)).toEqual([0, 50, 100, 120]);
    expect(tidyTrendDomain({ min: 0.1, max: 0.6 })).toEqual({ min: 0, max: 0.6 });
  });

  it("samples computed trend x positions on step multiples when step is provided", () => {
    const xs = sampleTrendXValues(0, 64, 40, 1);
    expect(xs[0]).toBe(0);
    expect(xs[xs.length - 1]).toBe(64);
    expect(xs.every((v) => Number.isInteger(v))).toBe(true);

    const fine = sampleTrendXValues(3, 4, 40, 0.05);
    expect(fine.length).toBe(21);
    expect(fine[0]).toBe(3);
    expect(fine[1]).toBe(3.05);
    expect(fine[fine.length - 1]).toBe(4);
  });

  it("strips matching leading ordinals from step titles only", () => {
    expect(stripStepOrdinal("1. 客户端发 SYN", 1)).toBe("客户端发 SYN");
    expect(stripStepOrdinal("第一步：初始化", 1)).toBe("初始化");
    expect(stripStepOrdinal("Step 2: Verify", 2)).toBe("Verify");
    expect(stripStepOrdinal("第十二步 - 完成", 12)).toBe("完成");
    expect(stripStepOrdinal("2. 错位标题", 1)).toBe("2. 错位标题");
    expect(stripStepOrdinal("1.", 1)).toBe("1.");
  });
});
