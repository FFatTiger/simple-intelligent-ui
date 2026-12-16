import { DEMO_EXAMPLES, DEMO_EXAMPLES_ZH } from "./examples.js";

export type Lang = "en" | "zh";

export const T = {
  en: {
    play: "Demo", gallery: "Components", lifecycle: "Lifecycle", host: "Themes", start: "Setup", diagramsPage: "Diagrams",
    openDiagramsStudio: "Open Diagrams studio (streaming & editor)",
    headline: "Cards that grow in chat", lede: "Stream interactive cards directly inside Markdown replies.",
    menu: "Navigation", light: "Light mode", dark: "Dark mode",
    copy: "Copy", copied: "Copied", copyFailed: "Copy failed", close: "Close",
    sceneNames: ["Temperature converter", "Weekly report", "Approval flow (Mermaid)", "Storage cost", "Release pipeline card", "TCP handshake", "Release log", "Pickup sequence (Mermaid)", "Flashcards", "Coffee comparison", "Daily care"],
    streaming: "Streaming", ready: "Interactive", next: "Next", upNext: "Up next", paused: "Paused",
    change: "Next scene", pause: "Pause", resume: "Play", replay: "Replay",
    motion: "Motion", queue: "Queue", loop: "Autoplay", more: "More scenes", current: "Now playing",
    viewSource: "Source", callbacks: "Callbacks", modelOutput: "Source",
    sourceNote: "Edit the Markdown to update the reply as you type.",
    segments: (n: number, c: number) => `${n} segments · ${c} ${c === 1 ? "card" : "cards"}`,
    recovered: (n: number) => `${n} recovered ${n === 1 ? "issue" : "issues"}`,
    valid: "Valid",
    eventsNote: <>Edit a field for <code>onValuesChange</code>. Submit a choice for <code>onAction</code> and a snapshot of the card.</>,
    eventsEmpty: "No callbacks yet.",
    galleryTitle: "Component index", categories: ["All", "Data", "Layout", "Forms", "Media", "Diagrams"],
    single: "Single", grid: "All", showSource: "View markup", hideSource: "Hide markup",
    hostTitle: "Custom themes", palettes: ["Forest", "Clay", "Formulas off"],
    hostBody: <>
      <p>Set <code>--siu-*</code> variables for one card or the entire page. Import <code>styles.layer.css</code> to put the defaults in a cascade layer.</p>
      <p>With <code>imagePolicy="click"</code>, each photo waits for a click. Use <code>formulas={'{false}'}</code> to show expressions as written.</p>
    </>,
    startTitle: "Setup in two steps",
    startBody: <>Add the reference to your system prompt. Then pass each Markdown reply to <code>InlineCardMessage</code>, including partial replies as they stream in.</>,
    guide: "Read the guide",
    quick: `import { InlineCardMessage } from "simple-intelligent-ui/react";
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";
import "simple-intelligent-ui/styles.css";

const system = [prompt, getCardCheatsheet("en")].join("\\n\\n");

<InlineCardMessage
  text={reply}
  streaming={isStreaming}
  onAction={(req) => sendToModel(req)}
  onValuesChange={(delta) => save(delta)}
/>`,
    examples: DEMO_EXAMPLES,
  },
  zh: {
    play: "演练", gallery: "组件", lifecycle: "生命周期", host: "主题", start: "接入", diagramsPage: "图示页",
    openDiagramsStudio: "打开完整图示页（流式模拟与源码编辑）",
    headline: "让卡片在对话中生长", lede: "在 Markdown 回复里实时生成可交互卡片。",
    menu: "导航", light: "浅色模式", dark: "深色模式",
    copy: "复制", copied: "已复制", copyFailed: "复制失败", close: "关闭",
    sceneNames: ["温度换算", "烘焙坊周报", "审批流程（Mermaid）", "存储费用", "发布链路图示卡片", "TCP 三次握手", "发布日志", "取餐时序（Mermaid）", "翻卡自测", "咖啡豆对比", "每日养护"],
    streaming: "流式生成中", ready: "可交互", next: "下一个", upNext: "下一条", paused: "已暂停",
    change: "换个场景", pause: "暂停", resume: "轮播", replay: "重播",
    motion: "动效", queue: "待播列表", loop: "自动轮播队列", more: "更多场景", current: "播放中",
    viewSource: "查看源码", callbacks: "回调", modelOutput: "源码",
    sourceNote: "直接编辑 Markdown，对话会同步更新。",
    segments: (n: number, c: number) => `${n} 段 · ${c} 张卡片`,
    recovered: (n: number) => `已修复 ${n} 处问题`,
    valid: "无错误",
    eventsNote: <>改字段触发 <code>onValuesChange</code>。按下按钮触发 <code>onAction</code>，带上卡片里所有的值。</>,
    eventsEmpty: "还没有收到回调。",
    galleryTitle: "组件目录", categories: ["全部", "数据", "布局", "表单", "媒体", "图示"],
    single: "单件", grid: "全部", showSource: "查看写法", hideSource: "收起写法",
    hostTitle: "主题定制", palettes: ["深森绿", "陶土棕", "关闭公式"],
    hostBody: <>
      <p>用 <code>--siu-*</code> 变量调整单张卡片或整个页面的配色。引入 <code>styles.layer.css</code>，就能用 CSS 层叠层管理默认样式。</p>
      <p>设置 <code>imagePolicy="click"</code>，图片在点击后才加载。用 <code>formulas={'{false}'}</code> 原样显示公式。</p>
    </>,
    startTitle: "两步接入",
    startBody: <>把速查表加进系统提示词，再把模型的 Markdown 回复交给 <code>InlineCardMessage</code>。流式回复也能直接传入。</>,
    guide: "阅读完整文档",
    quick: `import {
  InlineCardMessage, ZH_CARD_MESSAGES
} from "simple-intelligent-ui/react";
import { getCardCheatsheet } from "simple-intelligent-ui/prompt";
import "simple-intelligent-ui/styles.css";

const system = [prompt, getCardCheatsheet("zh")].join("\\n\\n");

<InlineCardMessage
  text={reply}
  streaming={isStreaming}
  messages={ZH_CARD_MESSAGES}
  onAction={(req) => sendToModel(req)}
  onValuesChange={(delta) => save(delta)}
/>`,
    examples: DEMO_EXAMPLES_ZH,
  },
} as const;

export type Strings = (typeof T)[Lang];

export const param = (name: string) => new URLSearchParams(window.location.search).get(name);
