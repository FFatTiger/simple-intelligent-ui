import { isComplex, type Sample } from './catalog.js';
import { styleDiagram } from './render.js';

declare const mermaid: {
  initialize(options: object): void;
  parse(source: string, opts: { suppressErrors: true }): Promise<unknown>;
  render(id: string, source: string, container?: Element): Promise<{ svg: string }>;
};
let initialized = false;
const diagrams = new Map<string, Promise<string>>();
let offscreenHost: HTMLDivElement | undefined;

// Keep temporary Mermaid layout and measurement nodes inside a fixed offscreen
// box so repeated renders never expand document.body and flicker scrollbars.
function offscreen() {
  if (!offscreenHost || !offscreenHost.isConnected) {
    offscreenHost = document.createElement('div');
    offscreenHost.setAttribute('aria-hidden', 'true');
    offscreenHost.style.cssText =
      'position:fixed;left:-9999px;top:-9999px;width:1200px;height:900px;overflow:hidden;visibility:hidden;pointer-events:none;opacity:0;';
    document.body.append(offscreenHost);
  }
  return offscreenHost;
}

// The only allowed inputs are the bundled, reviewed examples, never arbitrary Markdown.
function initialize() {
  if (!initialized) {
    mermaid.initialize({
      startOnLoad: false,
      securityLevel: 'strict',
      htmlLabels: false,
      look: 'classic',
      theme: 'base',
      fontFamily: 'Arial, Noto Sans CJK SC, sans-serif',
      themeVariables: { fontSize: '15px' },
      flowchart: { htmlLabels: false, nodeSpacing: 64, rankSpacing: 42, padding: 15 },
      sequence: { actorMargin: 55, width: 98, height: 44, boxMargin: 12, mirrorActors: false, messageMargin: 44 },
      class: { nodeSpacing: 64, rankSpacing: 64, htmlLabels: false },
    });
    initialized = true;
  }
}

async function renderOffscreen(id: string, source: string) {
  const box = document.createElement('div');
  offscreen().append(box);
  try {
    return await mermaid.render(id, source, box);
  } finally {
    box.remove();
    document.getElementById('d' + id)?.remove();
  }
}

function decorate(svg: string, sample: Sample, live = false) {
  const stage = document.createElement('div');
  stage.style.cssText = 'width:620px';
  stage.innerHTML = svg;
  offscreen().append(stage);
  try {
    const root = stage.querySelector('svg')!;
    styleDiagram(root, sample);
    if (live) {
      // A single early node should keep its normal size, even before the
      // stream has supplied the rest of the graph. No final layout is read.
      const box = root.viewBox.baseVal;
      const min = isComplex(sample) ? 576 : sample.id === 'class' ? 375 : 416;
      if (box.width < min) {
        root.setAttribute('viewBox', `${box.x - (min - box.width) / 2} ${box.y} ${min} ${box.height}`);
      }
    }
    return root.outerHTML;
  } finally {
    stage.remove();
  }
}

export function getDiagram(sample: Sample) {
  const key = (isComplex(sample) ? 'advanced' : 'basic') + sample.id;
  initialize();
  const prev = diagrams.get(key);
  if (prev) return prev;
  const rendered = renderOffscreen('siu' + key, sample.source).then(({ svg }) => decorate(svg, sample));
  diagrams.set(key, rendered);
  return rendered;
}

let serial = 0;
// Keep the streaming renderer separate from the complete-example cache. Only
// newline-delimited prefixes of the local fixtures reach the diagram engine.
export async function renderPrefix(sample: Sample, source: string) {
  if (
    !source ||
    !sample.source.startsWith(source) ||
    (source.length < sample.source.length && sample.source[source.length] !== '\n')
  ) {
    throw new Error('Unexpected sample prefix');
  }
  initialize();
  if (!(await mermaid.parse(source, { suppressErrors: true }))) return null;
  const id = 'siuprefix' + ++serial;
  const { svg } = await renderOffscreen(id, source);
  return decorate(svg, sample, true);
}
