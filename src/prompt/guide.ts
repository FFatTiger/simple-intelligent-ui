/**
 * 卡片完整手册（中文）：面向模型的完整组件、算式与交互参考。
 */
export const CARD_GUIDE_ZH = `# 写卡片

卡片直接写在回复正文里，用 \`<card>…</card>\` 包住；前后的文字照常是气泡，界面按你写的顺序显示（气泡 → 卡片 → 气泡）。卡片是回复的一部分：气泡说结论、背景和下一步，不复述卡片里已经写出的内容。

\`\`\`markdown
<card title="标题" subtitle="副标题（可选）" badge="状态（可选）" tone="info">
...
</card>
\`\`\`

- \`title\` 是标题；不写时卡片内第一行 \`# 标题\` 当标题，它后面一行普通文字当副标题。
- \`badge\` 是标题旁的短状态词，\`tone\` 是它的语气：\`success\`、\`info\`、\`warning\`、\`danger\`、\`neutral\`。
- 卡片内照常写普通 Markdown：段落、列表、加粗、链接、行内代码、代码块、GFM 表格、单独一行的 \`---\`、单独一行的 \`![说明](https://...)\` 图片（外部图片默认点击后加载）。
- 写法上的小错不吃亏：不认识的属性会忽略，漏了 \`</card>\` 会补到回复结尾，解析不了的部分当普通文字显示；单张卡片超过 200 个组件或 100 KB 等校验不通过时会按只读显示。
- **核心原则：结论由算式从原始数据算出，不手写推断出的数字。** 凡是依赖用户可调参数或可由原始数据推导出的数字，都写成 \`{算式}\` 或 \`<calc>\`，让卡片当场重算。

## 展示组件

模型只声明「内容是什么」，字号、配色、间距和手机排版由界面统一决定。

### 关键数字 \`<stat>\`

要一眼看到的 2–4 个核心数字。连着写几个自动横排成一行（窄屏换行）。

\`\`\`xml
<stat label="本月支出" value="14,860 元" note="较上月 -6.2%" tone="good" />
<stat label="待结金额" value="2,250 元" note="3 笔异常" tone="bad" />
<stat label="本周订单" value="1,240" unit="单" note="较上周 +8%" tone="good" trend="1120,1180,1200,1240" />
\`\`\`

| 属性 | 必填 | 说明 |
|---|---|---|
| \`label\` | 是 | 小灰字指标名 |
| \`value\` | 是 | 主数字，可带单位 |
| \`note\` | 否 | 下方一行小字；也可以写在标签正文里 \`<stat ...>说明</stat>\` |
| \`unit\` | 否 | 单位，和 \`value\` 分开写时用 |
| \`tone\` | 否 | \`good\`（好）、\`bad\`（坏）、\`neutral\`（中性，默认），只影响数字颜色 |
| \`trend\` | 否 | 近几期的数，用逗号隔开（如 \`trend="12,15,11,18"\`），数字下面画一条小走势线；少于 3 个点不画，要看更长的走势就用 \`<trend>\` |

适合：几个要对比着看的数、完成情况、和目标的差距。有近几期的数、想顺手看出在涨还是在跌，加上 \`trend\`。不适合：一段解释、带很多条件的数——那是气泡里的话。

### 状态徽标 \`<badge>\`

一个短词加语义色，表示状态，不做装饰。可以单独放、写在 \`<card badge="…">\` 的标题旁、写在 \`<item>\` 右侧、或放进表格单元格。

\`\`\`xml
<badge tone="success">已完成</badge>
<badge tone="info">进行中</badge>
<badge tone="warning">待确认</badge>
<badge tone="danger">失败</badge>
<badge>已跳过</badge>
\`\`\`

\`tone\`：\`success\`、\`info\`、\`warning\`、\`danger\`、\`neutral\`（默认）。文字写在标签正文里；自闭合时写 \`<badge text="已完成" tone="success" />\`。

写在列表项、段落、表格单元格里的文字后面时，徽标就跟着那段文字排在同一行，不用为它单独起一行：

\`\`\`markdown
- 血常规：<badge tone="success">正常</badge>
- 狂犬疫苗：<badge tone="warning">下月到期</badge>

| 检查项 | 结果 |
| --- | --- |
| 体重 | 5.6 kg <badge tone="warning">建议控食</badge> |
| 血常规 | <badge tone="success">正常</badge> |
\`\`\`

### 条目行 \`<item>\`

一组同类的东西：清单、订单、文件、候选人、待办项。连着写几个自动编成列表，条目间加细线。

\`\`\`xml
<item icon="doc" title="PO-1104 办公耗材" sub="实收少 2 箱碳粉" badge="差额 -1,180 元" tone="danger" />
<item icon="file" title="Q3 报价单.pdf" sub="华盛包装 · 含税含运费" value="4.80 元/个" />
<item icon="alert" title="冷链账单异常" sub="多计夜间加急费 420 元">
  <button action="dispute">发起核对</button>
</item>
\`\`\`

| 属性 | 必填 | 说明 |
|---|---|---|
| \`title\` | 是 | 条目主标题；也可写在标签正文里 |
| \`sub\` | 否 | 标题下一行小字 |
| \`icon\` | 否 | 左侧线性图标，使用内置图标集里的名字（见下） |
| \`thumb\` | 否 | 左侧缩略图，\`https://\` 地址；和 \`icon\` 二选一 |
| \`badge\` + \`tone\` | 否 | 右侧徽标 |
| \`value\` | 否 | 右侧数字或短值 |
| 子 \`<button>\` | 否 | 右侧一个按钮 |

**右侧只能放一样：\`badge\`、\`value\`、子 \`<button>\` 三选一。** 两样都写时只显示第一样。

可用 \`icon\`：速查里的 8 个最常用：\`check\`、\`alert\`、\`clock\`、\`user\`、\`doc\`、\`file\`、\`star\`、\`info\`；其余：\`folder\`、\`table\`、\`code\`、\`globe\`、\`mail\`、\`cal\`、\`bell\`、\`lock\`、\`key\`、\`server\`、\`chart\`、\`tasks\`、\`image\`、\`dl\`、\`retry\`、\`book\`、\`term\`、\`bulb\`、\`layers\`、\`archive\`、\`storage\`、\`backup\`。不在表里的名字会被忽略。

### 阶段进度 \`<progress>\`

表达确定步骤走到哪一步，或确定的完成计数。没有依据的百分比不画。

\`\`\`xml
<progress label="发版流程" steps="构建|冒烟测试|灰度|全量" current="2" />
<progress label="订单核对" value="23" total="28" />
\`\`\`

| 属性 | 说明 |
|---|---|
| \`label\` | 进度标题 |
| \`steps\` + \`current\` | 步骤模式：步骤名用 \`|\` 分隔，\`current\` 是当前步（从 1 起，或写步骤名）；前面的算完成 |
| \`value\` + \`total\` | 计数模式：已完成数和总数 |

两种模式二选一。几件事各做到哪、而不是一条线上的步骤时，用 \`<item>\` 加 \`badge\` 更清楚。

### 占比 \`<share>\`

表达几样东西加起来是一个整体，要看各占多少（比如预算构成、时间分配、空间划分、客群组成）。支持环形（\`ring\`，默认）和分段横条（\`bar\`）两种画法；颜色由卡片按顺序固定分配，百分比由卡片按数值自动计算，你把原始数值照样写上就行（直接写百分比也可以）。超过 8 项时，前 7 项单独列出，其余自动合成「其他」。

\`\`\`xml
<!-- 环形（默认）：左边环中间显示总数，右边图例 -->
<share title="温室展区面积" unit="㎡" total-label="总面积">
  <part label="热带雨林馆" value="620" />
  <part label="多肉沙生区" value="280" />
  <part label="兰花育苗室" value="180" />
  <part label="蕨类阴生区" value="120" />
</share>

<!-- 分段横条：顶部一条切开的色条，下方图例带小字与百分比 -->
<share style="bar" unit="课时">
  <part label="打版与裁皮" value="6" sub="认识植鞣革与下料" />
  <part label="双针手缝" value="10" sub="斩距控制与收针" />
  <part label="边油与打磨" value="4" sub="多层封边处理" />
</share>
\`\`\`

\`<share>\` 属性：

| 属性 | 必填 | 说明 |
|---|---|---|
| \`style\` | 否 | \`ring\`（环形，默认）或 \`bar\`（分段横条；每项要配小字说明时横条更宽裕） |
| \`title\` | 否 | 这一块占比的小标题（卡片已有主标题时可省略） |
| \`unit\` | 否 | 数值的单位（如 \`元\`、\`㎡\`、\`课时\`、\`%\`） |
| \`total-label\` | 否 | 环形中间总数下面的一行小字（如 \`总面积\`；不写默认显示「总计」） |

\`<part>\` 属性：

| 属性 | 必填 | 说明 |
|---|---|---|
| \`label\` | 是 | 这一类的名字 |
| \`value\` | 是 | 非负数值（整数、小数、千分位或带 \`%\` 的百分比都可以）；数值不是数、为负数或全为 0 时不画图，按条目列出 |
| \`sub\` | 否 | 名字下方的一行小字说明 |

和关键数字、条目、表格怎么分：
- **用 \`<share>\`**：各项合起来构成同一个整体（总和有意义），用户关心「各占多少」；没有依据的比例不画。
- **用 \`<stat>\`（关键数字）**：单独几个要一眼看到的指标（如温度、完成率、营收），彼此并不相加。
- **用 \`<bars>\`（条形）**：几样各自独立的数放在一起比大小（几个人各自的成绩、几家供应商的报价），或按大小排成排行。
- **用 \`<trend>\`（趋势）**：同一个指标随时间变（一款指标随时间的变化）。
- **用表格或 \`<item>\`**：要按同样的几个方面逐项看（价格、尺寸、状态一起看），或者只有一个单独的比例。

### 趋势 \`<trend>\`

一个数随时间怎么变：按天、按周、按月的数字，画成折线（\`line\`，默认）或柱子（\`bar\`）。横轴的标签和纵轴的刻度由卡片算，你只把标签和数值照原样写上。

\`\`\`xml
<trend title="夜场预约人次" unit="人次" labels="周一|周二|周三|周四|周五" values="86|74|92|101|168" />

<trend style="bar" unit="杯" labels="第1周|第2周|第3周">
  <series label="白班" values="620|655|611" />
  <series label="晚班" values="380|420|455" />
</trend>
\`\`\`

\`<trend>\` 属性：

| 属性 | 必填 | 说明 |
|---|---|---|
| \`labels\` | 是 | 横轴的时间标签，用 \`|\` 隔开；点和标签一一对应 |
| \`values\` | 一条线时必填 | 数值，用 \`|\` 隔开，和 \`labels\` 一样多；数值照原样写（数字、小数、负数都可以） |
| \`style\` | 否 | \`line\`（折线，默认）或 \`bar\`（柱子） |
| \`unit\` | 否 | 数值的单位 |
| \`title\` | 否 | 这一块的小标题 |

几条线一起比：每条线写一个子 \`<series label="名字" values="…" />\`，一到三条，多于一条时自动带图例。

**可计算曲线**：当纵轴由某个字段按算式决定时，写 \`x="字段名" from="起点" to="终点"\`（可选 \`points="2..100"\`，默认 40）配合 \`<series label="名字" value="{算式}" />\`。卡片会在区间内自动采样画线，并在横轴上标出该字段当前值的位置，拖动滑块或改数值时实时重绘：

\`\`\`xml
<card title="方案费用曲线">
<slider name="tb" label="月流量" min="1" max="50" step="1" default="12" unit="TB" />
<calc name="plan_a" value="{tb * 20}" />
<calc name="plan_b" value="{200 + tb * 10}" />
<stat label="按量方案" value="{plan_a}" unit="元/月" />
<stat label="包月方案" value="{plan_b}" unit="元/月" tone="{plan_b <= plan_a ? 'good' : 'neutral'}" />
<trend title="不同流量下的月费用" unit="元" x="tb" from="1" to="50" points="40">
  <series label="按量方案" value="{plan_a}" />
  <series label="包月方案" value="{plan_b}" />
</trend>
</card>
\`\`\`

只有一两个点的、数值不是数的，不画图，照条目列出，卡片也会告诉你哪里可以改。

适合：一个指标随时间的走势，比如每天的客流、每周的用量、每月的营收、每次测量的温度。不适合：只有一两个时间点、一句话就说清的变化（放进气泡或 \`<stat>\`）；要点出每个点的准确数字、还要看别的列（用表格）。

### 条形 \`<bars>\`

几样各自独立的数放在一起比大小：它们不组成一个整体，只是放在一起看谁高谁低。横向条形，名字一行、数值一行，可以按大小排成排行。

\`\`\`xml
<bars title="暑期活动报名" unit="人" sort="desc">
  <part label="亲子木工入门" value="42" sub="周六上午 · 还有 8 个名额" />
  <part label="拉坯与手捏陶艺" value="36" sub="周三晚 · 还有 4 个名额" />
  <part label="社区街拍摄影" value="28" sub="周日下午 · 还有 2 个名额" />
</bars>
\`\`\`

| 属性 | 必填 | 说明 |
|---|---|---|
| \`title\` | 否 | 这一块的小标题 |
| \`unit\` | 否 | 数值的单位 |
| \`sort\` | 否 | \`desc\`（从大到小）或 \`asc\`（从小到大）；不写时按你写的顺序 |

子标签 \`<part>\` 的属性同占比：\`label\`（名字）、\`value\`（数值）、\`sub\`（名字下面一行小字）。数值可以是负数（比如盈亏里的亏损），负数的条从零轴往左画；数值不是数、或者全是 0 时，不画图，照条目列出。

适合：几样各自独立的数比大小（各片区盈亏、各家报价、各项报名人数），或要一眼看出排行。不适合：各项加起来是一个整体（用 \`<share>\`）；还要按同样的几个方面逐项看（用表格）。

### 时间线 \`<timeline>\`

几件事按时间先后发生，每件一两句，竖着排下来。适合汇报经过：一次事故怎么处理的、一次搬迁经过了哪些节点、一件事到今天的进展。

\`\`\`xml
<timeline title="发生了什么">
  <event time="20:12" title="灰度组出现 5xx" sub="约 3% 的请求失败" tone="danger" />
  <event time="20:26" title="停掉灰度" sub="把 5% 的流量切回上一版" tone="active" />
  <event time="20:57" title="全量并复核" sub="失败率回到发布前的水平" tone="success" />
</timeline>
\`\`\`

| 属性 | 必填 | 说明 |
|---|---|---|
| \`title\` | 否 | 这一块的小标题 |

子标签 \`<event>\` 的属性：

| 属性 | 必填 | 说明 |
|---|---|---|
| \`time\` | 是 | 什么时候发生的；日期、时刻、第几天都行，照原样显示 |
| \`title\` | 是 | 发生了什么；也可以写在标签正文里 |
| \`sub\` | 否 | 标题下一行的一两句说明 |
| \`tone\` | 否 | 这个节点的状态色：\`success\`、\`active\`、\`warning\`、\`danger\`、\`neutral\`（默认） |

和进度怎么分：**进度**讲的是固定的几步走到了第几步（\`<progress>\`）；**时间线**讲的是什么时候发生了什么，不要求有固定的几步。和条目怎么分：条目是一组同类的东西，不强调先后；时间线按时间排下来。

### 提示框 \`<callout>\`

一段需要特别注意的提醒或风险说明。

\`\`\`xml
<callout tone="warning" title="不可撤销">
删除归档后，30 天前的明细将无法找回。
</callout>
\`\`\`

\`tone\`：\`info\`（默认）、\`warning\`（提醒）、\`danger\`（风险）；\`title\` 可选。正文里可以写 Markdown。

### 表格、分割线、图片

直接用标准 Markdown：GFM 表格（数字列自动右对齐，单元格里可以写文字、\`<badge>\`，或者「文字 + 徽标」混着写）、单独一行的 \`---\`、单独一行的 \`![说明](https://...)\`（只接受 \`https://\`）。宽表在手机上可以在框里左右滑，右边还有列时边上会渐隐提示。

表格适合几样东西按同样几个方面比；超过四五列或单元格要写长句时，改成 \`<item>\` 列表或气泡里说。

### 分栏 \`<columns>\`

并排对比少量内容（手机上自动竖排）。

\`\`\`xml
<columns weights="2 1">
<col>
左栏内容
</col>
<col>
右栏内容
</col>
</columns>
\`\`\`

\`weights\` 可选，用空格分隔各栏权重，默认等宽。

### 折叠 \`<details>\`

默认收起的次要细节（明细、长日志）；写 \`<details open>\` 默认展开。

\`\`\`xml
<details>
<summary>查看 3 笔差异明细</summary>
这里放详细说明或表格。
</details>
\`\`\`

### 分步引导 \`<steps>\`

有先后顺序的操作或讲解，支持点击步骤导航和「上一步 / 下一步」翻页，流式输出时保持用户当前查看的步骤位置。

\`\`\`xml
<card title="发布检查">
<steps title="发版流程">
<step title="构建产物">执行构建并核对版本号与产物完整性。</step>
<step title="灰度验证">先切 5% 流量，观察错误率与延迟 15 分钟。</step>
<step title="全量发布">指标正常后切至 100% 流量并归档记录。</step>
</steps>
</card>
\`\`\`

## 当场计算与条件显示

在展示组件的属性（\`<stat>\`、\`<badge>\`、\`<item>\`、\`<progress>\`、\`<share>\` / \`<bars>\` 的 \`<part value>\`、\`<trend>\` 的 \`<series>\`、\`<callout title>\`、\`<button>\` 文字）以及卡片正文 Markdown、表格单元格里，可以写 \`{算式}\` 引用同一张卡片里的字段与中间量。

- **语法**：支持数字（含科学计数法 \`1e3\`）、单/双引号文字、字段名、\`+ - * / % ^\`（右结合乘方，也接受 \`**\`、\`× ÷ － （ ） ，\`）、比较（\`== != < > <= >=\`，不能连写，区间写成 \`1 < x && x < 10\`）、逻辑（\`&& || !\` 及 \`and/or/not\`）、三目 \`条件 ? 值1 : 值2\`、括号，以及 14 个内置函数：\`min\`、\`max\`、\`round(x, digits=0)\`、\`floor\`、\`ceil\`、\`abs\`、\`sqrt\`、\`pow\`、\`exp\`、\`ln\`、\`log10\`、\`sum\`、\`avg\`、\`if\`。
- **中间量 \`<calc>\`**：\`<calc name="变量名" value="{算式}" />\` 不显示在界面上，也不随按钮提交；按依赖关系自动排序求值，与书写顺序无关；循环引用仅让环内成员出错。
- **条件显示 \`<when>\`**：\`<when test="{条件}">…</when>\` 条件为真时显示内部任意内容，为假时隐藏。
- **类型与兜底**：数字框/滑块按数字参与运算，开关按 \`1 / 0\`，其他字段内容为纯数字时在算术中自动按数字算；字段未填、除以零或算式有误时该位置显示「—」，不影响卡片其余部分；行内代码、代码块以及不是算式的花括号（如 \`{foo: 1}\`）原样保留。
- **数字排版**：算式结果默认最多保留 2 位小数，≥ 1000 自动加千分位，极小数保留有效数字；显式 \`round(x, digits)\` 优先。原始字面属性不做改写。

\`\`\`xml
<card title="对象存储成本测算">
<calc name="monthly" value="{gb * 0.023 + req * 0.004}" />
<calc name="yearly" value="{monthly * 12}" />
<slider name="gb" label="存储容量" min="100" max="5000" step="100" default="1000" unit="GB" />
<slider name="req" label="月请求量" min="10" max="1000" step="10" default="200" unit="万次" />
<stat label="预估月费" value="{monthly}" unit="元" note="年费约 {yearly} 元" tone="{monthly > 80 ? 'bad' : 'good'}" />
<when test="{gb >= 2000}">
<callout tone="info" title="大容量建议">容量已达 {gb} GB，可考虑将冷数据转入归档存储降低单价。</callout>
</when>
</card>
\`\`\`

## 交互组件

输入控件直接写在 \`<card>\` 里，不用另包 \`<form>\`（写了 \`<form name="…">…</form>\` 也认）。每个控件写一个不重复、看得懂的 \`name\`。

交互卡片分三种，按有没有回话按钮来分（\`url\` 链接按钮不算）：

- **问题卡（带按钮）**：用户在卡片里改字段时，会立即重算并静默保存草稿，不会叫醒你；按下任何一个按钮（\`url\` 链接按钮除外）才算回话——整张卡片此刻所有字段的值（不含 \`<calc>\`）会作为一条消息回到对话，卡片随之定格（标题旁标「已提交」，不能再改）。要用户答一个问题、确认方案或拿主意，就放按钮。
- **活卡片（有字段、没按钮）**：永远不定格，用户可以随时拖动滑块、勾选或修改，当场看到计算结果，不会叫醒你。适合给用户一份随时调参测算的卡片或清单。
- **快捷提问（只有一道单选、没有别的字段、也没有按钮）**：选项会直接画成按钮，用户点一个就是回答并定格，适合只要在两三个选项里点一下的场景。

\`\`\`xml
<card title="阳台多肉换盆准备">
<toggle name="soil" label="颗粒土与泥炭按 7:3 拌好" />
<toggle name="pot" label="陶盆底孔垫好防漏网" />
<input name="note" label="顺手记一句" placeholder="例如：哪盆根系需要修剪" />
</card>

<card title="周末摄影外拍去哪">
<choice name="spot" label="挑一个地方" options="植物园温室|老码头仓库|江边芦苇滩" />
</card>
\`\`\`

### 滑块 \`<slider>\`

\`\`\`xml
<slider name="gb" label="每月存储" min="0" max="2000" step="50" default="500" unit="GB" />
\`\`\`

同时提供原生滑条与可编辑数字框，支持键盘微调，常与 \`{算式}\`、\`<calc>\`、\`<trend x="…">\` 搭配做交互测算。

### 输入框 \`<input>\`

\`\`\`xml
<input name="city" label="出发城市" placeholder="如：上海" required />
<input name="budget" label="预算（元）" type="number" min="100" max="50000" default="3000" />
<input name="note" label="补充说明" type="multiline" placeholder="可选" />
\`\`\`

\`type\`：\`text\`（默认）、\`multiline\`、\`number\`。不要在模型卡片里收集敏感凭据或密钥。

### 选择 \`<choice>\`

\`\`\`xml
<choice name="plan" label="选择方案" options="方案甲|方案乙|方案丙" default="方案甲" required />
<choice name="channels" label="通知渠道" options="邮件|短信|应用内" default="邮件|应用内" multiple />
<choice name="other" label="其他" options="无|有" allow-custom placeholder="自己写一句" />
\`\`\`

- 选项用半角 \`|\` 分隔；\`default\` 是默认选中的（多选写多个）。
- \`multiple\`：多选；\`allow-custom\`：允许不选预设项、自己写一句。
- \`display="chips"\` 画成圆角小块、\`display="dropdown"\` 画成下拉；不写时选项少画出来、多了自动下拉。
- 也认 \`<option value="…">文字</option>\` 子标签写法。

### 日期与时间

\`\`\`xml
<date name="start" label="开始日期" default="2026-12-20" required />
<time name="at" label="提醒时间" default="09:30" />
<datetime name="deadline" label="截止时间" />
\`\`\`

### 开关 \`<toggle>\`

\`\`\`xml
<toggle name="notify" label="处理完成后通知我" checked />
\`\`\`

### 按钮 \`<button>\`

连着写几个自动排在卡片底部。按下按钮是用户回话的方式：会带上按下那一刻整张卡片所有字段的值回到对话，并把这张卡片定格。

\`\`\`xml
<button primary submit>确认报名</button>
<button>暂不参加</button>
<button ghost>查看说明</button>
<button danger>取消预约</button>
<button url="https://example.com/report">打开原文</button>
\`\`\`

| 属性 | 说明 |
|---|---|
| \`primary\` / \`danger\` / \`ghost\` | 层级：主按钮 / 危险 / 文字按钮；都不写是次要按钮 |
| \`submit\` | 提交前校验卡片里的必填、范围和日期时间字段（按任意非 \`url\` 按钮都会带上整张卡的值并定格） |
| \`url\` | 打开一个 \`http(s)://\` 链接，不交回也不定格 |
| \`action\` | 点了以后随回执一起传回的动作名（条目里的按钮还会带上条目标题，同名按钮也能分清） |

一张卡片最多一个 \`primary\`；按钮文字写成明确的动作（「锁定这家」「确认报名」），不写「确定」「好的」。

## 什么时候写卡片

- 先看信息形状：结果取决于用户可能想改的数字或条件、比较 3 个以上方案、数据要看趋势或异常、讲解有先后步骤的过程、或要用户选择与填写几项内容时，适合写成卡片；一两句话能说清的，直接用文字回答。
- 结论由算式从原始数据算出，不手写推断出的数字。
- 卡片里有按钮（含快捷提问）时，写完卡片等待用户点击确认；不放按钮的活卡片适合用户自行调参或勾选。
- 徽标和颜色只表达状态；一张卡保持聚焦，大段长报告不往卡片里塞。
- 不要在模型卡片里收集敏感凭据或密钥。
`;

/**
 * Full inline card authoring guide (English): complete component reference,
 * formula engine, icon list, and interaction model for models.
 */
export const CARD_GUIDE_EN = `# Writing Inline Cards

Write cards directly inside your reply using \`<card>…</card>\`. Text before and after the card renders as normal chat bubbles in the exact order written (bubble → card → bubble). A card is part of your reply: use the surrounding bubble for the takeaway, context, and next step without repeating what the card already shows.

\`\`\`markdown
<card title="Title" subtitle="Subtitle (optional)" badge="Status (optional)" tone="info">
...
</card>
\`\`\`

- \`title\` sets the card title. If omitted, a leading \`# Title\` line becomes the title and a following plain line becomes the subtitle.
- \`badge\` shows a short status label next to the title; \`tone\` is one of \`success\`, \`info\`, \`warning\`, \`danger\`, \`neutral\`.
- Standard Markdown works inside cards: paragraphs, lists, bold, links, inline code, fenced code blocks, GFM tables, standalone \`---\` dividers, and standalone \`![alt](https://...)\` images (external images require a click to load by default).
- Parsing is forgiving: unknown attributes are ignored, an unclosed \`</card>\` is auto-closed at the end of the reply, and unparseable parts fall back to text. Cards exceeding limits (200 elements or 100 KB) degrade to read-only.
- **Core rule: conclusions come from formulas over the raw data — never hard-code derived numbers.** Whenever a number depends on user-adjustable inputs or raw figures, express it with \`{formula}\` or \`<calc>\` so the card recomputes live.

## Display Components

Declare only what the content means; typography, colors, spacing, and mobile layout are handled uniformly by the renderer.

### Key Metrics \`<stat>\`

Show 2–4 core numbers to scan at a glance. Consecutive \`<stat>\` tags automatically lay out horizontally (and wrap on narrow screens).

\`\`\`xml
<stat label="Monthly Spend" value="$14,860" note="-6.2% vs last month" tone="good" />
<stat label="Pending" value="$2,250" note="3 exceptions" tone="bad" />
<stat label="Weekly Orders" value="1,240" unit="orders" note="+8% vs last week" tone="good" trend="1120,1180,1200,1240" />
\`\`\`

| Attribute | Required | Description |
|---|---|---|
| \`label\` | Yes | Muted metric label |
| \`value\` | Yes | Primary value (may include unit) |
| \`note\` | No | Small helper line below (or body text \`<stat ...>Note</stat>\`) |
| \`unit\` | No | Separate unit displayed beside \`value\` |
| \`tone\` | No | \`good\`, \`bad\`, or \`neutral\` (default); affects value color only |
| \`trend\` | No | Comma-separated recent values (e.g. \`trend="12,15,11,18"\`) for a small sparkline (needs ≥ 3 numbers; use \`<trend>\` for full charts) |

### Status Badge \`<badge>\`

A short word with semantic color indicating state, not decoration. Usable standalone, in \`<card badge="…">\`, on \`<item>\`, inline in lists/paragraphs, or inside table cells.

\`\`\`xml
<badge tone="success">Done</badge>
<badge tone="info">In Progress</badge>
<badge tone="warning">Pending</badge>
<badge tone="danger">Failed</badge>
<badge>Skipped</badge>
\`\`\`

\`tone\`: \`success\`, \`info\`, \`warning\`, \`danger\`, \`neutral\` (default). Also supports self-closing \`<badge text="Done" tone="success" />\`.

### Item Row \`<item>\`

A list of peer objects: orders, files, candidates, checklist items. Consecutive \`<item>\` tags group into a divided list.

\`\`\`xml
<item icon="doc" title="PO-1104 Office Supplies" sub="2 boxes short on delivery" badge="-$1,180" tone="danger" />
<item icon="file" title="Q3-Quote.pdf" sub="Acme Packaging · tax included" value="$4.80/unit" />
<item icon="alert" title="Cold-chain invoice mismatch" sub="Extra $420 overnight fee">
  <button action="dispute">Start review</button>
</item>
\`\`\`

| Attribute | Required | Description |
|---|---|---|
| \`title\` | Yes | Primary title (or tag body) |
| \`sub\` | No | Secondary line below the title |
| \`icon\` | No | Leading linear icon name (see list below) |
| \`thumb\` | No | Leading thumbnail (\`https://\` URL; mutually exclusive with \`icon\`) |
| \`badge\` + \`tone\` | No | Trailing status badge |
| \`value\` | No | Trailing short value or metric |
| Child \`<button>\` | No | Trailing action button |

**Use only one trailing slot per item: \`badge\`, \`value\`, or a child \`<button>\`.**

Available \`icon\` names: common 8 — \`check\`, \`alert\`, \`clock\`, \`user\`, \`doc\`, \`file\`, \`star\`, \`info\`; full set also includes \`folder\`, \`table\`, \`code\`, \`globe\`, \`mail\`, \`cal\`, \`bell\`, \`lock\`, \`key\`, \`server\`, \`chart\`, \`tasks\`, \`image\`, \`dl\`, \`retry\`, \`book\`, \`term\`, \`bulb\`, \`layers\`, \`archive\`, \`storage\`, \`backup\`. Unknown names are ignored.

### Progress \`<progress>\`

Show step-by-step progress or a concrete completion count. Do not draw unsupported percentages.

\`\`\`xml
<progress label="Release" steps="Build|Smoke Test|Canary|Full Rollout" current="2" />
<progress label="Order Audit" value="23" total="28" />
\`\`\`

| Attribute | Description |
|---|---|
| \`label\` | Progress title |
| \`steps\` + \`current\` | Step mode: \`|\`-separated steps; \`current\` is 1-based index or step name |
| \`value\` + \`total\` | Count mode: completed count and total |

### Share \`<share>\`

Show how parts make up a whole (budget breakdown, time allocation, space split). Supports \`ring\` (default) and segmented \`bar\` styles. Write raw numbers and let the card calculate percentages; items beyond 8 are automatically grouped into "Other".

\`\`\`xml
<share title="Greenhouse Area" unit="m²" total-label="Total">
  <part label="Rainforest" value="620" />
  <part label="Succulents" value="280" />
  <part label="Orchids" value="180" />
  <part label="Ferns" value="120" />
</share>

<share style="bar" unit="hrs">
  <part label="Pattern & Cutting" value="6" sub="Intro to veg-tanned leather" />
  <part label="Saddle Stitching" value="10" sub="Spacing and tension" />
  <part label="Edge Finishing" value="4" sub="Multi-coat burnishing" />
</share>
\`\`\`

\`<share>\` attributes: \`style\` (\`ring\` | \`bar\`), \`title\`, \`unit\`, \`total-label\`.  
\`<part>\` attributes: \`label\` (required), \`value\` (non-negative number or percentage), \`sub\` (optional note).

### Trend \`<trend>\`

Show how a metric changes over time as a \`line\` (default) or \`bar\` chart. Labels and scales are computed automatically.

\`\`\`xml
<trend title="Evening Visits" unit="visits" labels="Mon|Tue|Wed|Thu|Fri" values="86|74|92|101|168" />

<trend style="bar" unit="cups" labels="Week 1|Week 2|Week 3">
  <series label="Day shift" values="620|655|611" />
  <series label="Night shift" values="380|420|455" />
</trend>
\`\`\`

\`<trend>\` attributes: \`labels\` (\`|\`-separated, required), \`values\` (\`|\`-separated for single series), \`style\` (\`line\` | \`bar\`), \`unit\`, \`title\`. Use 1–3 \`<series label="…" values="…" />\` children to compare multiple series.

### Bars \`<bars>\`

Compare independent numbers side by side (which do not sum to a whole). Supports negative values and optional sorting (\`sort="desc"\` or \`sort="asc"\`).

\`\`\`xml
<bars title="Workshop Signups" unit="people" sort="desc">
  <part label="Woodworking Basics" value="42" sub="Sat morning · 8 spots left" />
  <part label="Wheel Pottery" value="36" sub="Wed evening · 4 spots left" />
  <part label="Street Photography" value="28" sub="Sun afternoon · 2 spots left" />
</bars>
\`\`\`

### Timeline \`<timeline>\`

Chronological list of events with 1–2 lines each. Use \`<progress>\` for fixed workflow steps; use \`<timeline>\` for what happened when.

\`\`\`xml
<timeline title="Incident Timeline">
  <event time="20:12" title="Canary 5xx spike" sub="~3% of requests failed" tone="danger" />
  <event time="20:26" title="Rolled back canary" sub="Shifted 5% traffic back" tone="active" />
  <event time="20:57" title="Verified recovery" sub="Error rate back to baseline" tone="success" />
</timeline>
\`\`\`

\`<event>\` attributes: \`time\` (required), \`title\` (required, or body text), \`sub\`, \`tone\` (\`success\` | \`active\` | \`warning\` | \`danger\` | \`neutral\`).

### Callout \`<callout>\`

Highlight an important warning, tip, or risk.

\`\`\`xml
<callout tone="warning" title="Irreversible">
Deleting the archive permanently removes records older than 30 days.
</callout>
\`\`\`

\`tone\`: \`info\` (default), \`warning\`, \`danger\`; \`title\` optional; body supports Markdown.

### Tables, Dividers, Images

Use standard Markdown directly: GFM tables (numeric columns auto-right-align; cells support text, \`<badge>\`, or mixed text + badge), standalone \`---\`, and standalone \`![alt](https://...)\` (\`https://\` only). Wide tables scroll horizontally with a sticky first column on mobile.

### Columns \`<columns>\` & Disclosure \`<details>\`

\`\`\`xml
<columns weights="2 1">
<col>
Left column (weight 2)
</col>
<col>
Right column (weight 1)
</col>
</columns>

<details>
<summary>Show 3 discrepancy details</summary>
Secondary details or tables go here.
</details>
\`\`\`

Add \`open\` on \`<details open>\` to expand by default.

### Multi-Step Walkthrough \`<steps>\`

Break sequential processes into clickable steps with Previous/Next controls; step position is preserved while streaming.

\`\`\`xml
<card title="Release Runbook">
<steps title="Deployment Steps">
<step title="Build">Compile the release bundle and verify checksums.</step>
<step title="Canary">Route 5% of traffic and watch error rates for 15 minutes.</step>
<step title="Full Rollout">Shift 100% of traffic and record the release.</step>
</steps>
</card>
\`\`\`

## Live Formulas & Conditional Display

Embed \`{formula}\` inside display attributes (\`<stat>\`, \`<badge>\`, \`<item>\`, \`<progress>\`, \`<share>\`/\`<bars>\` \`<part value>\`, \`<trend>\` \`<series>\`, \`<callout title>\`, \`<button>\` text), Markdown text, and table cells to compute values live from fields on the same card.

- **Syntax**: numbers (including \`1e3\`), single/double-quoted strings, field/calc identifiers, \`+ - * / % ^\` (right-associative power; \`**\` and full-width variants accepted), comparisons (\`== != < > <= >=\`; no chaining, write ranges as \`1 < x && x < 10\`), logical (\`&& || !\`, \`and/or/not\`), ternary \`cond ? a : b\`, parentheses, and 14 built-in functions: \`min\`, \`max\`, \`round(x, digits=0)\`, \`floor\`, \`ceil\`, \`abs\`, \`sqrt\`, \`pow\`, \`exp\`, \`ln\`, \`log10\`, \`sum\`, \`avg\`, \`if\`.
- **Hidden intermediates \`<calc>\`**: \`<calc name="var" value="{formula}" />\` is not rendered and excluded from submit payloads; evaluated by dependency order regardless of written order.
- **Conditional blocks \`<when>\`**: \`<when test="{cond}">…</when>\` renders its body only when the condition is truthy.
- **Computed curves**: \`<trend x="field" from="0" to="100" points="40"><series label="Cost" value="{formula}" /></trend>\` samples 2–100 points (default 40) across \`from..to\`, marks the current \`x\` field value, and recomputes live.
- **Safety & fallback**: missing fields, division by zero, or errors render \`—\` without affecting the rest of the card. Non-formula braces (e.g. \`{foo: 1}\`) and code spans/fences stay literal text.

\`\`\`xml
<card title="Cloud Storage Estimator">
<calc name="monthly" value="{gb * 0.023 + req * 0.004}" />
<calc name="yearly" value="{monthly * 12}" />
<slider name="gb" label="Storage" min="100" max="5000" step="100" default="1000" unit="GB" />
<slider name="req" label="Monthly requests" min="10" max="1000" step="10" default="200" unit="10k" />
<stat label="Monthly" value="{monthly}" unit="USD" note="Yearly: {yearly} USD" tone="{monthly > 80 ? 'bad' : 'good'}" />
<when test="{gb >= 2000}">
<callout tone="info" title="Archive tier">At {gb} GB, moving cold objects to archive storage cuts cost.</callout>
</when>
<trend title="Cost vs Storage" unit="USD" x="gb" from="100" to="5000" points="40">
  <series label="Standard" value="{monthly}" />
</trend>
</card>
\`\`\`

## Interactive Components

Place fields directly inside \`<card>\` (wrapping in \`<form name="…">\` is optional). Give every field a unique, meaningful \`name\`.

Interactive cards fall into three modes based on whether they contain action buttons (ignoring \`url\` link buttons):

- **Question card (has action buttons)**: editing fields recomputes formulas and saves drafts silently without triggering a reply; clicking any action button submits all current field values (excluding \`<calc>\`) and freezes the card.
- **Live card (has fields, no action buttons)**: never freezes; the user can adjust sliders, toggles, or inputs anytime with instant recomputation.
- **Quick choice (single \`<choice>\`, no other fields, no buttons)**: renders options directly as buttons; clicking one submits and freezes immediately.

### Slider \`<slider>\`

\`\`\`xml
<slider name="gb" label="Monthly storage" min="0" max="2000" step="50" default="500" unit="GB" />
\`\`\`

Renders a keyboard-accessible range slider paired with an editable numeric input and value bubble.

### Input \`<input>\`

\`\`\`xml
<input name="city" label="Departure city" placeholder="e.g. Tokyo" required />
<input name="budget" label="Budget ($)" type="number" min="100" max="50000" default="3000" />
<input name="note" label="Notes" type="multiline" placeholder="Optional" />
\`\`\`

\`type\`: \`text\` (default), \`multiline\`, \`number\`. Do not collect sensitive credentials or API secrets inside model-authored cards.

### Choice \`<choice>\`

\`\`\`xml
<choice name="plan" label="Pick a plan" options="Plan A|Plan B|Plan C" default="Plan A" required />
<choice name="channels" label="Channels" options="Email|SMS|In-app" default="Email|In-app" multiple />
<choice name="other" label="Other" options="None|Yes" allow-custom placeholder="Write your own" />
\`\`\`

- Separate options with \`|\`; \`default\` sets initial selection(s).
- \`multiple\`: multi-select; \`allow-custom\`: adds a "Write your own" option.
- \`display="chips"\` or \`display="dropdown"\`; by default ≤ 5 options show inline and > 5 use a dropdown/sheet.
- Child \`<option value="…">Label</option>\` tags are also supported.

### Date, Time & Toggle

\`\`\`xml
<date name="start" label="Start date" default="2026-12-20" required />
<time name="at" label="Reminder time" default="09:30" />
<datetime name="deadline" label="Deadline" />
<toggle name="notify" label="Notify me when finished" checked />
\`\`\`

### Button \`<button>\`

Consecutive buttons group into a footer action bar. Clicking a non-\`url\` button submits all current field values and freezes the card.

\`\`\`xml
<button primary submit>Confirm booking</button>
<button>Skip for now</button>
<button ghost>View policy</button>
<button danger>Cancel reservation</button>
<button url="https://example.com/report">Open report</button>
\`\`\`

| Attribute | Description |
|---|---|
| \`primary\` / \`danger\` / \`ghost\` | Visual hierarchy (default is secondary outlined button) |
| \`submit\` | Validates required, length, range, and date/time fields before submitting |
| \`url\` | Opens an \`http(s)://\` link without submitting or freezing |
| \`action\` | Action name returned in the callback payload |

Use at most one \`primary\` button per card and write explicit action labels ("Confirm booking", not "OK").

## When to Use Cards

- Use a card when results depend on numbers or parameters the user may adjust, when comparing 3+ options, when showing trends or anomalies, when walking through sequential steps, or when gathering structured choices/inputs. Keep simple answers as plain chat text.
- Conclusions come from formulas over the raw data — never hard-code derived numbers.
- Keep each card focused; put long-form prose or detailed reports in files/pages instead of stuffing a document into a card.
- Never collect sensitive credentials or API secrets inside model-authored cards.
`;
