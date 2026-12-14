/**
 * 卡片速查（中文）：放进系统提示词，够模型一轮直接写出常见与实时计算卡片。
 */
export const CARD_CHEATSHEET_ZH = [
  "回复正文里直接写 `<card title=\"…\" subtitle=\"…\" badge=\"…\" tone=\"…\">…</card>` 出卡片，和前后的文字按写的顺序一起显示。卡片里照常写 Markdown（段落、列表、表格、`---`、图片），再加上这些组件：",
  "- 关键数字：`<stat label=\"名\" value=\"数\" note=\"说明\" tone=\"good|bad\" trend=\"…\" />`（要一眼看到的几个数，连写横排；有近几期的数，写进 trend 画成小走势线）",
  "- 徽标：`<badge tone=\"success|info|warning|danger|neutral\">词</badge>`（短状态词，可放在标题、条目、表格单元格里）",
  "- 条目：`<item icon=\"图标\" title=\"题\" sub=\"小字\" badge=\"状态\" tone=\"…\" />`（一组同类的东西，连写自动加细线）；右侧三选一：`badge`、`value=\"值\"`、或一个子 `<button>`，只写一样。常用图标：check、alert、clock、user、doc、file、star、info",
  "- 进度：`<progress steps=\"步1|步2|步3\" current=\"2\" />`（走到第几步）或 `<progress value=\"8\" total=\"12\" />`（几个里的几个）；没有依据的百分比不画",
  "- 占比：`<share unit=\"单位\" style=\"ring|bar\"><part label=\"名\" value=\"数\" sub=\"小字\" /></share>`（几样东西加起来是一个整体，要看各占多少；数值照原样写，百分比由卡片算；没有依据的比例不画）",
  "- 趋势与可计算曲线：`<trend labels=\"1月|2月|3月\" values=\"12|15|11\" unit=\"单位\" style=\"line|bar\" />`；也可按字段区间采样画动态曲线：`<trend x=\"字段名\" from=\"0\" to=\"100\" unit=\"单位\"><series label=\"名\" value=\"{算式}\" /></trend>`（默认采样 40 点并标出当前位置）",
  "- 条形：`<bars unit=\"单位\" sort=\"desc\"><part label=\"名\" value=\"数\" sub=\"小字\" /></bars>`（几样各自独立的数放在一起比大小，它们不组成一个整体；数值照原样写）",
  "- 时间线：`<timeline><event time=\"时间\" title=\"发生了什么\" sub=\"一两句说明\" tone=\"success|warning|danger\" /></timeline>`（几件事按时间先后发生，每件一两句；固定的几步走到第几步，用进度）",
  "- 提示框：`<callout tone=\"info|warning|danger\" title=\"题\">内容</callout>`（要特别留意的提醒或风险）",
  "- 分栏、折叠、分步：`<columns><col>…</col></columns>`（并排对比少量内容）；`<details><summary>题</summary>…</details>`（默认收起的次要细节）；`<steps><step title=\"步骤名\">…</step></steps>`（可翻页的多步引导）",
  "- 交互与实时计算：`<input name=\"…\" label=\"…\" />`、`<slider name=\"…\" label=\"…\" min=\"0\" max=\"100\" step=\"1\" default=\"50\" unit=\"单位\" />`、`<choice name=\"…\" label=\"…\" options=\"A|B|C\" required />`（加 `multiple` 多选、`allow-custom` 允许自己写）、`<date name=\"…\" label=\"…\" />`、`<time name=\"…\" label=\"…\" />`、`<toggle name=\"…\" label=\"…\" />`，每个字段有不重复的 `name`；`<button primary submit>动作</button>` 是用户回话的地方",
  "- 当场算式：在展示组件属性和卡片文字、表格单元格里写 `{算式}` 引用同卡字段（支持 `+ - * / % ^`、比较、`&& || !`、`?:` 和 `min/max/round/floor/ceil/abs/sqrt/pow/exp/ln/log10/sum/avg/if`）；用 `<calc name=\"中间量\" value=\"{算式}\" />` 声明不显示的中间量（按依赖自动排序），用 `<when test=\"{条件}\">…</when>` 按条件显示内容。**规则：结论由算式从原始数据算出，不手写推断出的数字。**",
  "- 用户在卡片里改字段，会立即重算并保存草稿，不会叫醒你；用户按下按钮才算回话：整张卡的字段值（不含中间量）作为一条消息回到对话，卡片随之定格并标「已提交」。要用户答一个问题、拿一个主意，就放按钮；给用户一份随时调参测算的卡片，可以不放按钮。只有一道单选、没有别的字段、也没有按钮时，选项就是按钮。",
].join("\n");

/**
 * Inline card cheatsheet (English): concise system-prompt reference covering
 * core card syntax, components, and live formula calculation.
 */
export const CARD_CHEATSHEET_EN = [
  "Write `<card title=\"…\" subtitle=\"…\" badge=\"…\" tone=\"…\">…</card>` directly inside your reply to render an inline card; surrounding text appears as normal chat bubbles in the exact order written. Inside a card you can write standard Markdown (paragraphs, lists, GFM tables, `---`, images) plus these components:",
  "- Key metrics: `<stat label=\"Name\" value=\"Value\" note=\"Note\" tone=\"good|bad\" trend=\"…\" />` (2–4 numbers to scan at a glance, auto-arranged horizontally; pass comma-separated recent numbers in `trend` for a sparkline)",
  "- Badge: `<badge tone=\"success|info|warning|danger|neutral\">Label</badge>` (short status word for card headers, items, lists, or table cells)",
  "- Item row: `<item icon=\"icon\" title=\"Title\" sub=\"Subtitle\" badge=\"Status\" tone=\"…\" />` (consecutive items group into a divided list); pick at most one right-side slot: `badge`, `value=\"…\"`, or a child `<button>`. Common icons: check, alert, clock, user, doc, file, star, info",
  "- Progress: `<progress steps=\"Step 1|Step 2|Step 3\" current=\"2\" />` (step progress) or `<progress value=\"8\" total=\"12\" />` (count progress); do not invent percentages without data",
  "- Share: `<share unit=\"unit\" style=\"ring|bar\"><part label=\"Name\" value=\"Num\" sub=\"Note\" /></share>` (parts of a whole; write raw numbers and let the card compute percentages; do not draw unsupported ratios)",
  "- Trend & computed curve: `<trend labels=\"Jan|Feb|Mar\" values=\"12|15|11\" unit=\"unit\" style=\"line|bar\" />`, or sweep a field across a range with `<trend x=\"field\" from=\"0\" to=\"100\" unit=\"unit\"><series label=\"Name\" value=\"{formula}\" /></trend>` (samples 40 points by default and marks the current value)",
  "- Bars: `<bars unit=\"unit\" sort=\"desc\"><part label=\"Name\" value=\"Num\" sub=\"Note\" /></bars>` (compare independent numbers side by side without implying a whole; write raw values)",
  "- Timeline: `<timeline><event time=\"Time\" title=\"What happened\" sub=\"Brief detail\" tone=\"success|warning|danger\" /></timeline>` (chronological sequence of events; use `<progress>` for fixed steps)",
  "- Callout: `<callout tone=\"info|warning|danger\" title=\"Title\">Content</callout>` (important notice or risk)",
  "- Columns, disclosure & steps: `<columns><col>…</col></columns>` (side-by-side comparison); `<details><summary>Title</summary>…</details>` (collapsed details); `<steps><step title=\"Step\">…</step></steps>` (interactive multi-step walkthrough)",
  "- Interactive controls: `<input name=\"…\" label=\"…\" />`, `<slider name=\"…\" label=\"…\" min=\"0\" max=\"100\" step=\"1\" default=\"50\" unit=\"unit\" />`, `<choice name=\"…\" label=\"…\" options=\"A|B|C\" required />` (add `multiple` for multi-select, `allow-custom` for custom text), `<date name=\"…\" label=\"…\" />`, `<time name=\"…\" label=\"…\" />`, `<toggle name=\"…\" label=\"…\" />` — each field needs a unique `name`; `<button primary submit>Action</button>` is how the user replies",
  "- Live formulas: embed `{formula}` in display attributes, text, or table cells referencing fields on the same card (supports `+ - * / % ^`, comparisons, `&& || !`, `?:`, and `min/max/round/floor/ceil/abs/sqrt/pow/exp/ln/log10/sum/avg/if`); define hidden intermediates with `<calc name=\"var\" value=\"{formula}\" />` (evaluated by dependency order) and conditional blocks with `<when test=\"{cond}\">…</when>`. **Rule: conclusions come from formulas over the raw data — never hard-code derived numbers.**",
  "- Editing fields recomputes formulas immediately and saves drafts silently without waking you up; pressing a button sends all current field values (excluding `<calc>`) back as a reply and freezes the card. Include buttons when asking for a decision; omit buttons for a live calculator or checklist. A card with a single `<choice>` and no other fields or buttons renders its options directly as quick-reply buttons.",
].join("\n");
