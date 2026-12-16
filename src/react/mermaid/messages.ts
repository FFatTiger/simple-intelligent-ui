import type { MermaidErrorCode } from "./scheduler.js";

export type MermaidLang = "zh" | "en";

export interface MermaidMessages {
  diagramLabel: string;
  rendering: string;
  expandDiagram: string;
  viewSource: string;
  hideSource: string;
  diagram: string;
  code: string;
  copy: string;
  copied: string;
  toggleZoom: string;
  viewerLabel: string;
  fit: string;
  actualSize: string;
  zoomOut: string;
  zoomIn: string;
  closeViewer: string;
  errorInvalid: string;
  errorBlocked: string;
  errorLimit: string;
  errorUnavailable: string;
}

const EN_MESSAGES: MermaidMessages = {
  diagramLabel: "Mermaid diagram",
  rendering: "Rendering diagram…",
  expandDiagram: "View diagram",
  viewSource: "Source",
  hideSource: "Hide source",
  diagram: "Diagram",
  code: "Code",
  copy: "Copy",
  copied: "Copied",
  toggleZoom: "Toggle fit and 100%",
  viewerLabel: "Diagram viewer",
  fit: "Fit",
  actualSize: "100%",
  zoomOut: "Zoom out",
  zoomIn: "Zoom in",
  closeViewer: "Close",
  errorInvalid: "Unable to render diagram. View source below.",
  errorBlocked: "Diagram blocked by safety policy. View source below.",
  errorLimit: "Diagram exceeds size limits. View source below.",
  errorUnavailable: "Diagram renderer unavailable. View source below.",
};

const ZH_MESSAGES: MermaidMessages = {
  diagramLabel: "Mermaid 图表",
  rendering: "正在生成图表…",
  expandDiagram: "查看大图",
  viewSource: "源码",
  hideSource: "收起源码",
  diagram: "图示",
  code: "代码",
  copy: "复制",
  copied: "已复制",
  toggleZoom: "切换适配与 100%",
  viewerLabel: "图表查看器",
  fit: "适配",
  actualSize: "原尺寸",
  zoomOut: "缩小",
  zoomIn: "放大",
  closeViewer: "关闭",
  errorInvalid: "图表语法未能完整渲染，可查看下方源码。",
  errorBlocked: "图表包含受限内容，已安全降级为源码显示。",
  errorLimit: "图表内容超出大小限制，已降级为源码显示。",
  errorUnavailable: "图表渲染器暂不可用，可查看下方源码。",
};

export function getMermaidMessages(lang: MermaidLang): MermaidMessages {
  return lang === "zh" ? ZH_MESSAGES : EN_MESSAGES;
}

export function getMermaidErrorText(
  messages: MermaidMessages,
  code: MermaidErrorCode | null,
): string {
  switch (code) {
    case "blocked":
      return messages.errorBlocked;
    case "limit":
      return messages.errorLimit;
    case "unavailable":
      return messages.errorUnavailable;
    case "invalid":
    default:
      return messages.errorInvalid;
  }
}
