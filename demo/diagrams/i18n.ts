export type DiagramLang = 'zh' | 'en';

export const CUSTOM_STARTER: Record<DiagramLang, string> = {
  zh: `flowchart LR
    A[输入 Mermaid 定义] --> B{语法校验}
    B -->|通过| C[流式生成图示]
    B -->|异常| D[提示并支持恢复]`,
  en: `flowchart LR
    A[Write Mermaid source] --> B{Validate syntax}
    B -->|Valid| C[Stream diagram]
    B -->|Invalid| D[Recover cleanly]`,
};

export type CategoryKey = 'flow' | 'arch' | 'data' | 'spec';

const FAMILY_META: Record<
  string,
  { zh: string; en: string; groupKey: string; category: CategoryKey }
> = {
  flowchartv2: { zh: '流程图', en: 'Flowchart', groupKey: 'flowchart', category: 'flow' },
  flowchartelk: { zh: '流程图', en: 'Flowchart', groupKey: 'flowchart', category: 'flow' },
  flowchart: { zh: '流程图', en: 'Flowchart', groupKey: 'flowchart', category: 'flow' },
  flow: { zh: '流程图', en: 'Flowchart', groupKey: 'flowchart', category: 'flow' },
  graph: { zh: '流程图', en: 'Flowchart', groupKey: 'flowchart', category: 'flow' },
  sequence: { zh: '时序图', en: 'Sequence', groupKey: 'sequence', category: 'flow' },
  sequencediagram: { zh: '时序图', en: 'Sequence', groupKey: 'sequence', category: 'flow' },
  statediagram: { zh: '状态图', en: 'State', groupKey: 'state', category: 'flow' },
  state: { zh: '状态图', en: 'State', groupKey: 'state', category: 'flow' },
  swimlane: { zh: '泳道图', en: 'Swimlane', groupKey: 'swimlane', category: 'flow' },
  agentflow: { zh: '智能体工作流', en: 'Agentflow', groupKey: 'agentflow', category: 'flow' },
  journey: { zh: '用户旅程', en: 'User Journey', groupKey: 'journey', category: 'flow' },
  userjourney: { zh: '用户旅程', en: 'User Journey', groupKey: 'journey', category: 'flow' },
  eventmodeling: { zh: '事件建模', en: 'Event Modeling', groupKey: 'eventmodeling', category: 'flow' },

  classdiagram: { zh: '类图', en: 'Class', groupKey: 'class', category: 'arch' },
  class: { zh: '类图', en: 'Class', groupKey: 'class', category: 'arch' },
  er: { zh: 'ER 实体关系', en: 'ER Diagram', groupKey: 'er', category: 'arch' },
  erdiagram: { zh: 'ER 实体关系', en: 'ER Diagram', groupKey: 'er', category: 'arch' },
  c4: { zh: 'C4 架构图', en: 'C4 Diagram', groupKey: 'c4', category: 'arch' },
  c4context: { zh: 'C4 架构图', en: 'C4 Diagram', groupKey: 'c4', category: 'arch' },
  architecture: { zh: '系统架构图', en: 'Architecture', groupKey: 'architecture', category: 'arch' },
  block: { zh: '块图', en: 'Block', groupKey: 'block', category: 'arch' },
  packet: { zh: '数据包结构', en: 'Packet', groupKey: 'packet', category: 'arch' },
  requirement: { zh: '需求图', en: 'Requirement', groupKey: 'requirement', category: 'arch' },
  requirementdiagram: { zh: '需求图', en: 'Requirement', groupKey: 'requirement', category: 'arch' },
  usecase: { zh: '用例图', en: 'Use Case', groupKey: 'usecase', category: 'arch' },

  gantt: { zh: '甘特图', en: 'Gantt', groupKey: 'gantt', category: 'data' },
  kanban: { zh: '看板', en: 'Kanban', groupKey: 'kanban', category: 'data' },
  timeline: { zh: '时间线', en: 'Timeline', groupKey: 'timeline', category: 'data' },
  gitgraph: { zh: 'Git 分支图', en: 'Git Graph', groupKey: 'gitgraph', category: 'data' },
  git: { zh: 'Git 分支图', en: 'Git Graph', groupKey: 'gitgraph', category: 'data' },
  mindmap: { zh: '思维导图', en: 'Mindmap', groupKey: 'mindmap', category: 'data' },
  pie: { zh: '饼图', en: 'Pie Chart', groupKey: 'pie', category: 'data' },
  xychart: { zh: 'XY 坐标图', en: 'XY Chart', groupKey: 'xychart', category: 'data' },
  sankey: { zh: '桑基图', en: 'Sankey', groupKey: 'sankey', category: 'data' },
  quadrantchart: { zh: '象限图', en: 'Quadrant', groupKey: 'quadrant', category: 'data' },
  quadrant: { zh: '象限图', en: 'Quadrant', groupKey: 'quadrant', category: 'data' },
  radar: { zh: '雷达图', en: 'Radar', groupKey: 'radar', category: 'data' },
  treemap: { zh: '矩形树图', en: 'Treemap', groupKey: 'treemap', category: 'data' },

  venn: { zh: '维恩图', en: 'Venn', groupKey: 'venn', category: 'spec' },
  ishikawa: { zh: '鱼骨图', en: 'Ishikawa', groupKey: 'ishikawa', category: 'spec' },
  treeview: { zh: '树形视图', en: 'Tree View', groupKey: 'treeview', category: 'spec' },
  wardley: { zh: '沃德利图', en: 'Wardley Map', groupKey: 'wardley', category: 'spec' },
  cynefin: { zh: 'Cynefin 域', en: 'Cynefin', groupKey: 'cynefin', category: 'spec' },
  railroad: { zh: '铁路语法图', en: 'Railroad', groupKey: 'railroad', category: 'spec' },
  railroadebnf: { zh: '铁路语法图', en: 'Railroad', groupKey: 'railroad', category: 'spec' },
  railroadabnf: { zh: '铁路语法图', en: 'Railroad', groupKey: 'railroad', category: 'spec' },
  railroadpeg: { zh: '铁路语法图', en: 'Railroad', groupKey: 'railroad', category: 'spec' },
};

export function normalizeFamilyKey(family: string): string {
  return family.trim().toLowerCase().replace(/[-_\s]+/g, '');
}

export function familyMeta(family: string): {
  zh: string;
  en: string;
  groupKey: string;
  category: CategoryKey;
} {
  const exact = normalizeFamilyKey(family);
  const base = exact.replace(/(v\d+|beta|elk|diagram|chart)$/, '');
  return (
    FAMILY_META[exact] ??
    FAMILY_META[base] ?? { zh: family, en: family, groupKey: exact, category: 'spec' }
  );
}

export function familyLabel(family: string, lang: DiagramLang): string {
  return familyMeta(family)[lang];
}

export const CATEGORIES: ReadonlyArray<{ key: 'all' | CategoryKey; zh: string; en: string }> = [
  { key: 'all', zh: '全部', en: 'All' },
  { key: 'flow', zh: '流程交互', en: 'Flows' },
  { key: 'arch', zh: '架构建模', en: 'Architecture' },
  { key: 'data', zh: '数据规划', en: 'Data & Plan' },
  { key: 'spec', zh: '专题语法', en: 'Specialized' },
];

export const UI_TEXT = {
  zh: {
    pageTitle: 'simple-intelligent-ui · Mermaid 图示',
    navLabel: '图示类型',
    all: '全部',
    curated: '精修示例',
    basicAll: '基础三图',
    moreDiagrams: '更多图表',
    moreDiagramsShort: '更多图表',
    levelLabel: '示例难度',
    basic: '基础',
    advanced: '进阶',
    modeLabel: '渲染模式',
    streamMode: '流式模拟',
    previewMode: '完整图示',
    lightMode: '浅色模式',
    darkMode: '深色模式',
    switchLang: '切换到 English',
    langButton: 'EN',
    replay: '重播',
    pause: '暂停',
    resume: '继续',
    restart: '重新开始',
    speed: '播放速度',
    playbackGroup: '流式播放',
    showSource: 'Mermaid 源码',
    hideSource: '收起源码',
    expand: '放大',
    zoomIn: '放大一级',
    zoomOut: '缩小',
    zoomReset: '还原',
    close: '关闭',
    sourceEditorLabel: 'Mermaid 源码编辑',
    applySource: '使用源码生成',
    resetSource: '恢复示例',
    clearSource: '清空',
    emptySourceError: '请输入 Mermaid 代码后再生成。',
    editAsCustom: '编辑源码并生成',
    streamFailed: '这段图示没能完整渲染，可展开源码修改或恢复示例。',
    libraryTitle: '全部图表与自定义',
    customTitle: '自定义 Mermaid',
    customBadge: '自定义',
    customPrompt: '试写或粘贴任意 Mermaid 语法',
    customQuestion: '请按这段 Mermaid 定义流式渲染成图示。',
    filterPlaceholder: '筛选图类或示例…',
    noMatches: '没有匹配的图表',
    familiesLabel: '图表类型',
    examplesLabel: '示例列表',
    categoriesLabel: '图表分类',
    variantsCount: (n: number) => `${n} 个变体`,
  },
  en: {
    pageTitle: 'simple-intelligent-ui · Mermaid Diagrams',
    navLabel: 'Diagram types',
    all: 'All',
    curated: 'Curated',
    basicAll: 'All 3 Basic',
    moreDiagrams: 'More diagrams',
    moreDiagramsShort: 'More',
    levelLabel: 'Example level',
    basic: 'Basic',
    advanced: 'Advanced',
    modeLabel: 'Render mode',
    streamMode: 'Stream',
    previewMode: 'Preview',
    lightMode: 'Light mode',
    darkMode: 'Dark mode',
    switchLang: '切换为中文',
    langButton: '中',
    replay: 'Replay',
    pause: 'Pause',
    resume: 'Resume',
    restart: 'Restart',
    speed: 'Speed',
    playbackGroup: 'Stream playback',
    showSource: 'Mermaid source',
    hideSource: 'Hide source',
    expand: 'Expand',
    zoomIn: 'Zoom in',
    zoomOut: 'Zoom out',
    zoomReset: 'Reset zoom',
    close: 'Close',
    sourceEditorLabel: 'Edit Mermaid source',
    applySource: 'Generate',
    resetSource: 'Reset example',
    clearSource: 'Clear',
    emptySourceError: 'Enter Mermaid source before generating.',
    editAsCustom: 'Edit & generate custom',
    streamFailed: 'This diagram could not render completely. Open source to fix or reset.',
    libraryTitle: 'Diagram library',
    customTitle: 'Custom Mermaid',
    customBadge: 'Custom',
    customPrompt: 'Write or paste any Mermaid syntax',
    customQuestion: 'Stream and render this custom Mermaid diagram.',
    filterPlaceholder: 'Filter families or examples…',
    noMatches: 'No matching diagrams',
    familiesLabel: 'Diagram families',
    examplesLabel: 'Examples',
    categoriesLabel: 'Diagram categories',
    variantsCount: (n: number) => `${n} variants`,
  },
} as const;
