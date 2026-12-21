import { MERMAID_SUMMARY_EN, MERMAID_SUMMARY_ZH } from "./mermaid.js";

/**
 * 卡片速查（中文原稿）：放进系统提示词，够模型一轮直接写出常见卡片。
 */
export const CARD_CHEATSHEET_ZH_BASE = [
  "回复正文直接写 `<card title=\"…\" subtitle=\"…\" badge=\"…\" tone=\"…\">…</card>` 出卡片，可与 Markdown（段落、列表、表格、`---`、图片）及以下组件混排：",
  "- 关键数字：`<stat label=\"名\" value=\"数\" note=\"说明\" tone=\"good|bad\" trend=\"…\" />`（连写横排；近几期数填 trend 画小走势）",
  "- 徽标：`<badge tone=\"success|info|warning|danger|neutral\">词</badge>`（短状态词，可放标题、条目、表格）",
  "- 条目：`<item icon=\"doc\" title=\"题\" sub=\"小字\" badge=\"状态\" tone=\"…\" />`（icon：`check`/`alert`/`clock`/`user`/`doc`/`file`/`star`/`info`）；右侧 `badge`/`value`/`rating` 或 `<button>` 四选一；可加 copy 一键复制、secret 遮掩显隐（单值可省 title）",
  "- 进度：`<progress steps=\"步1|步2\" current=\"2\" />` 或 `<progress value=\"8\" total=\"12\" />`（不编百分比）",
  "- 占比：`<share unit=\"单位\" style=\"ring|bar\"><part label=\"名\" value=\"数\" sub=\"小字\" /></share>`（整体构成，自动算占比）",
  "- 趋势：`<trend labels=\"1月|2月\" values=\"12|15\" unit=\"单位\" style=\"line|bar\" />`（随时间变；bar 配 `<series>` 画分组柱图）",
  "- 条形：`<bars unit=\"单位\" sort=\"desc\"><part label=\"名\" value=\"数\" sub=\"小字\" /></bars>`（独立数比大小；写 `<series>` 自动转分组柱图）",
  "- 时间线：`<timeline><event time=\"时间\" title=\"事件\" sub=\"说明\" tone=\"success|warning|danger\" /></timeline>`（按先后记事）",
  "- 提示框：`<callout tone=\"info|success|warning|danger\" title=\"题\">内容</callout>`（提醒或风险）",
  "- 布局：`<columns>` 可将 2–3 个短表单字段并排（窄屏回退单列）；`<details><summary>题</summary>…</details>` 收起细节。",
  "- 交互：`<input name=\"…\" label=\"…\" />`、`<choice name=\"…\" label=\"…\" options=\"A|B\" required />`（`multiple` 多选、`allow-custom` 自填）、`<date name=\"…\" label=\"…\" />`、`<time name=\"…\" label=\"…\" />`、`<toggle name=\"…\" label=\"…\" />`，`name` 唯一；`<button primary submit>动作</button>` 回话",
  "- `tabs` 切只读，`carousel` 比图，`collage` 拼贴，`flashcards` 翻卡。浏览只在本地，图片与链接用 HTTPS。",
  "- 数值用 `slider`，整星用 `rating`，成组勾选用 `checklist`，逐题用 `card paged` 并附提交按钮。",
  "- 改值只更新字段。回话按钮交回整卡，链接只导航。仅一单选且无按钮时点选即答。长文用文件或页面。",
  "用 `{n*2}` 引字段或 `<calc name=\"v\" value=\"{n*2}\" />` 算中间量。`<when test=\"{n>0}\">…</when>` 与 `<steps><step title=\"…\">…</step></steps>` 仅放展示内容。曲线用 `<trend x=\"n\" from=\"0\" to=\"100\"><series value=\"{v}\" /></trend>`。",
].join("\n");

/**
 * Inline card cheatsheet (English): concise system-prompt reference covering the
 * core card syntax and components so models can author cards in a single turn.
 */
export const CARD_CHEATSHEET_EN_BASE = [
  "Write `<card title=\"…\" subtitle=\"…\" badge=\"…\" tone=\"…\">…</card>` inline with Markdown, tables, `---`, images, and these components:",
  "- Metrics: `<stat label=\"Name\" value=\"Val\" note=\"Note\" tone=\"good|bad\" trend=\"…\" />` (2–4 auto-row; comma numbers in `trend` draw sparkline)",
  "- Badge: `<badge tone=\"success|info|warning|danger|neutral\">Label</badge>` (short status for headers, items, or table cells)",
  "- Item: `<item icon=\"doc\" title=\"Title\" sub=\"Sub\" badge=\"Status\" tone=\"…\" />` (icons: `check`/`alert`/`clock`/`user`/`doc`/`file`/`star`/`info`); one right slot: `badge`/`value`/`rating`/`<button>`; add copy or secret to copy/mask (title optional for single-value copy)",
  "- Progress: `<progress steps=\"S1|S2\" current=\"2\" />` or `<progress value=\"8\" total=\"12\" />` (never invent percentages)",
  "- Share: `<share unit=\"unit\" style=\"ring|bar\"><part label=\"Name\" value=\"Num\" sub=\"Note\" /></share>` (parts of a whole; auto %)",
  "- Trend: `<trend labels=\"Jan|Feb\" values=\"12|15\" unit=\"u\" style=\"line|bar\" />` (over time; bar + `<series>` = grouped bars)",
  "- Bars: `<bars unit=\"u\" sort=\"desc\"><part label=\"Name\" value=\"Num\" sub=\"Note\" /></bars>` (independent comparisons; `<series>` maps to grouped bars)",
  "- Timeline: `<timeline><event time=\"Time\" title=\"Event\" sub=\"Detail\" tone=\"success|warning|danger\" /></timeline>` (chronological events)",
  "- Callout: `<callout tone=\"info|success|warning|danger\" title=\"Title\">Content</callout>` (warning or risk)",
  "- Layout: `<columns>` places 2–3 short fields side by side (stacks on narrow screens); `<details><summary>Title</summary>…</details>` folds details.",
  "- Inputs: `<input name=\"…\" label=\"…\" />`, `<choice name=\"…\" label=\"…\" options=\"A|B\" required />` (`multiple`, `allow-custom`), `<date name=\"…\" label=\"…\" />`, `<time name=\"…\" label=\"…\" />`, `<toggle name=\"…\" label=\"…\" />` — unique `name`; `<button primary submit>Action</button>` replies",
  "- `tabs` switch read-only views, `carousel` compares images, `collage` groups them, `flashcards` self-test. Local browsing; HTTPS media/links.",
  "- Use `slider` (numbers), `rating` (stars), `checklist` (grouped toggles), `card paged` (one prompt/page + submit).",
  "Use `{n*2}` or `<calc name=\"v\" value=\"{n*2}\" />`. Keep `<when test=\"{n>0}\">…</when>` and `<steps><step title=\"…\">…</step></steps>` display-only. Plot `<trend x=\"n\" from=\"0\" to=\"100\"><series value=\"{v}\" /></trend>`.",
  "- Edits update fields; reply buttons send the card; links only navigate. Lone single choice auto-answers. Long prose goes in files/pages.",
].join("\n");

export const CARD_CHEATSHEET_ZH = `${CARD_CHEATSHEET_ZH_BASE}\n- ${MERMAID_SUMMARY_ZH}`;
export const CARD_CHEATSHEET_EN = `${CARD_CHEATSHEET_EN_BASE}\n- ${MERMAID_SUMMARY_EN}`;
