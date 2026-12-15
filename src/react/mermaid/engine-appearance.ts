export const SIU_LIGHT_PALETTE = [
  "#3b76c4",
  "#1f9d74",
  "#d97706",
  "#7c5cf0",
  "#e05263",
  "#0e94a8",
  "#a17c3a",
  "#7b8794",
] as const;

export const SIU_DARK_PALETTE = [
  "#5b94e0",
  "#34b88a",
  "#eb9428",
  "#957bf5",
  "#ec6e7d",
  "#2cb4c8",
  "#c49e56",
  "#8d99a6",
] as const;

export const SIU_LIGHT_SCALES = [
  "#ebf2fc",
  "#e6f6f0",
  "#fdf3e6",
  "#f1edfe",
  "#fcebed",
  "#e6f5f8",
  "#f6f0e4",
  "#eff1f3",
] as const;

export const SIU_DARK_SCALES = [
  "#223147",
  "#1d382f",
  "#3d2c1b",
  "#2d2647",
  "#3f2228",
  "#1b363c",
  "#352e20",
  "#292d33",
] as const;

export const SIU_LIGHT_BORDER_SCALES = [
  "#bfd5f2",
  "#b3e3d3",
  "#f6d7b0",
  "#d4caf8",
  "#f5c2c8",
  "#b2e2ea",
  "#e4d5b7",
  "#cfd5dc",
] as const;

export const SIU_DARK_BORDER_SCALES = [
  "#3b567d",
  "#2c5a4b",
  "#66492a",
  "#4b3e78",
  "#6b3842",
  "#2b5660",
  "#594c34",
  "#434952",
] as const;

/**
 * Generate root-scoped CSS overrides for diagram families whose built-in
 * Mermaid stylesheet relies on background scales or hardcodes low-contrast
 * strokes/fills. Never modifies geometry or layout attributes.
 */
export function buildFamilyAppearanceCss(rootId: string, family: string, dark: boolean): string {
  const scope = `#${rootId}`;
  const fg = dark ? "#ececed" : "#18181a";
  const fgMuted = dark ? "#b8b8be" : "#4a4a4f";
  const palette = dark ? SIU_DARK_PALETTE : SIU_LIGHT_PALETTE;

  switch (family) {
    case "radar": {
      const curveOpacity = dark ? "0.24" : "0.18";
      const legendOpacity = dark ? "0.48" : "0.42";
      const curves = palette
        .map(
          (color, i) =>
            `${scope} .radarCurve-${i}{color:${color};fill:${color};fill-opacity:${curveOpacity};stroke:${color};stroke-width:2.2;}` +
            `${scope} .radarLegendBox-${i}{fill:${color};fill-opacity:${legendOpacity};stroke:${color};stroke-width:1.5;}`,
        )
        .join("");
      return (
        `${scope} .radarTitle,${scope} .radarLegendText{fill:${fg};}` +
        `${scope} .radarAxisLabel{fill:${fgMuted};}` +
        curves
      );
    }
    case "journey": {
      const faceStroke = dark ? "#a1a1a7" : "#6d6d72";
      return (
        `${scope} text.journey-section,${scope} text.journey-section tspan,` +
        `${scope} text.task,${scope} text.task tspan,${scope} text.legend{fill:${fg};stroke:none;}` +
        `${scope} circle.face{stroke:${faceStroke};}`
      );
    }
    case "usecase": {
      const actorStroke = dark ? "#b8b8be" : "#525259";
      const nodeStroke = dark ? "#6b6b73" : "#96969c";
      const boundaryStroke = dark ? "#525259" : "#b8b8be";
      return (
        `${scope} .node.usecase-actor .usecase-actor-glyph path,` +
        `${scope} .node.usecase-actor .usecase-actor-glyph circle,` +
        `${scope} .usecase-actor-shape,${scope} .usecase-actor-hollow,` +
        `${scope} .usecase-actor-awesome,${scope} .usecase-actor-icon{stroke:${actorStroke};}` +
        `${scope} .usecase-element ellipse,${scope} .usecase-element rect,` +
        `${scope} .usecase-business ellipse,${scope} .usecase-business rect{stroke:${nodeStroke};}` +
        `${scope} .system-boundary rect.boundary-body,${scope} .system-boundary rect.boundary-tab,` +
        `${scope} .system-boundary-package-tab{stroke:${boundaryStroke};}`
      );
    }
    case "gantt": {
      const gridStroke = dark ? "#333339" : "#e5e5e0";
      const tickText = dark ? "#a1a1a7" : "#6d6d72";
      return (
        `${scope} .grid .tick line{stroke:${gridStroke};}` +
        `${scope} .grid .tick text{fill:${tickText};}` +
        `${scope} text.sectionTitle,${scope} text.titleText{fill:${fg};}`
      );
    }
    case "sankey": {
      if (!dark) return "";
      return `${scope} .links .link{mix-blend-mode:normal;}${scope} .links{stroke-opacity:0.62;}`;
    }
    default:
      return "";
  }
}

/**
 * Soften hardcoded dark/light inline attribute colors in dark mode so strokes,
 * markers, and text remain legible against dark surfaces without touching
 * drop-shadow filters or bright pastel card fills.
 */
export function adaptDarkContrastColor(
  prop: string,
  value: string,
  dark: boolean,
  tag: string,
  insideMarker: boolean,
  classList: string,
): string {
  if (!dark || tag === "fedropshadow") return value;
  const trimmed = value.trim().toLowerCase().replace(/\s+/g, "");
  if (trimmed === "rgb(250,250,250)") return "#1e1e21";
  if (trimmed === "rgb(240,240,240)") return "#38383d";
  if (trimmed === "white" || trimmed === "#ffffff" || trimmed === "#fff") {
    if (tag === "rect" && (prop === "fill" || prop === "stroke")) {
      return "#27272b";
    }
    return value;
  }

  const isHardDark =
    trimmed === "#000" ||
    trimmed === "#000000" ||
    trimmed === "black" ||
    trimmed === "rgb(0,0,0)" ||
    trimmed === "#333" ||
    trimmed === "#333333" ||
    trimmed === "#444" ||
    trimmed === "#444444" ||
    trimmed === "rgb(68,68,68)";
  if (!isHardDark) return value;

  if (tag === "text" || tag === "tspan") {
    return trimmed === "#444444" || trimmed === "#444" || trimmed === "rgb(68,68,68)" ? "#b8b8be" : "#ececed";
  }
  if (insideMarker && prop === "fill") {
    return "#a1a1a7";
  }
  if (prop === "stroke" || (prop === "fill" && !classList.includes("face"))) {
    return "#a1a1a7";
  }
  return value;
}

/** Adjust family-specific inline CSS properties (e.g. sankey dark blend mode). */
export function adaptFamilyInlineCssValue(
  prop: string,
  value: string,
  family: string,
  dark: boolean,
): string {
  if (dark && family === "sankey" && prop === "mix-blend-mode" && value.trim().toLowerCase() === "multiply") {
    return "normal";
  }
  return value;
}

/** Adjust family-specific SVG presentation attributes (e.g. sankey dark stroke-opacity). */
export function adaptFamilyPresentationAttr(
  attrName: string,
  value: string,
  family: string,
  dark: boolean,
  classList: string,
): string {
  if (dark && family === "sankey" && attrName === "stroke-opacity" && classList.includes("links")) {
    return "0.62";
  }
  return value;
}
