import { describe, expect, it } from 'vitest';
import { prepareSankey } from '../src/react/mermaid/sankey.js';

type MockText = {
  nodeType: 3;
  nodeValue: string | null;
  firstChild: null;
  nextSibling: MockNode | null;
};

type MockElement = {
  nodeType: 1;
  tagName: string;
  firstChild: MockNode | null;
  nextSibling: MockNode | null;
  isConnected?: boolean;
  attributes?: Map<string, string>;
  getAttribute?(name: string): string | null;
  setAttribute?(name: string, value: string): void;
  getBBox?(): { x: number; y: number; width: number; height: number };
};

type MockNode = MockText | MockElement;

function makeText(text: string): MockText {
  return { nodeType: 3, nodeValue: text, firstChild: null, nextSibling: null };
}

function makeEl(tagName: string, children: MockNode[] = []): MockElement {
  for (let i = 0; i < children.length - 1; i++) {
    children[i].nextSibling = children[i + 1];
  }
  return {
    nodeType: 1,
    tagName,
    firstChild: children[0] ?? null,
    nextSibling: null,
  };
}

function makeMockSvg(
  labelTexts: string[],
  options: {
    styleText?: string;
    viewBox?: string;
    bbox?: { x: number; y: number; width: number; height: number };
    isConnected?: boolean;
  } = {},
) {
  const attrs = new Map<string, string>();
  if (options.viewBox) attrs.set('viewBox', options.viewBox);

  const textEls = labelTexts.map((t) => makeEl('text', [makeText(t)]));
  const children: MockNode[] = [];
  if (options.styleText) {
    children.push(makeEl('style', [makeText(options.styleText)]));
  }
  children.push(makeEl('g', textEls));

  const svg = makeEl('svg', children);
  svg.isConnected = options.isConnected ?? false;
  svg.attributes = attrs;
  svg.getAttribute = (name: string) => attrs.get(name) ?? null;
  svg.setAttribute = (name: string, value: string) => {
    attrs.set(name, value);
  };
  if (options.bbox) {
    svg.getBBox = () => options.bbox!;
  }

  Object.defineProperty(svg, 'innerHTML', {
    get() {
      throw new Error('innerHTML must not be read');
    },
    set() {
      throw new Error('innerHTML must not be written');
    },
  });

  return {
    svg: svg as unknown as SVGSVGElement,
    getTexts: () => textEls.map((el) => (el.firstChild as MockText).nodeValue ?? ''),
    getStyleText: () =>
      options.styleText ? ((children[0] as MockElement).firstChild as MockText).nodeValue : null,
    getViewBox: () => attrs.get('viewBox') ?? null,
  };
}

describe('prepareSankey', () => {
  it('leaves non-sankey diagrams untouched', () => {
    const input = `flowchart TD
    A[电网总供电] --> B[工业用电]`;
    const res = prepareSankey(input);
    expect(res.source).toBe(input);
    const mock = makeMockSvg(['电网总供电']);
    res.restore(mock.svg);
    expect(mock.getTexts()).toEqual(['电网总供电']);
  });

  it('preserves pure ASCII sankey diagrams untouched', () => {
    const input = `sankey-beta

Grid Supply,Industrial Load,520
Grid Supply,Residential Load,280`;
    const res = prepareSankey(input);
    expect(res.source).toBe(input);
  });

  it('rewrites Chinese node names to pure ASCII tokens and restores via DOM text nodes', () => {
    const input = `sankey-beta

电网总供电, 工业用电, 520
"电网总供电",居民用电,280
工业用电,智能制造,340`;

    const res = prepareSankey(input);
    expect(res.source).not.toBe(input);
    expect(res.source).toMatch(/^sankey-beta\n\n/);
    // Replaced source contains only ASCII printable chars and newlines
    expect(/[^\u0020-\u007E\r\n]/.test(res.source)).toBe(false);

    const lines = res.source.trim().split('\n').slice(1).filter(Boolean);
    expect(lines).toHaveLength(3);
    const [r1, r2, r3] = lines.map((l) => l.split(','));
    // Same-name references across trimmed/quoted/unquoted forms share identical token
    expect(r1[0]).toBe(r2[0]);
    expect(r1[1]).toBe(r3[0]);
    expect(r1[2]).toBe(' 520');
    expect(r2[2]).toBe('280');
    expect(r3[2]).toBe('340');

    const mock = makeMockSvg(
      [`${r1[0]}\n800`, `${r1[1]}\n520`, `${r2[1]}\n280`, `${r3[1]}\n340`],
      { styleText: `.label { content: "${r1[0]}"; }` },
    );
    res.restore(mock.svg);

    expect(mock.getTexts()).toEqual([
      '电网总供电\n800',
      '工业用电\n520',
      '居民用电\n280',
      '智能制造\n340',
    ]);
    // Style text must never be touched
    expect(mock.getStyleText()).toBe(`.label { content: "${r1[0]}"; }`);
  });

  it('supports quoted CSV names with commas and escaped quotes, plus showValues=false and outlined labels', () => {
    const input = `sankey
"华东, 主网","工业""一区""",520`;
    const res = prepareSankey(input);
    expect(/[^\u0020-\u007E\r\n]/.test(res.source)).toBe(false);

    const [srcTok, dstTok, val] = res.source.split('\n')[1].split(',');
    expect(val).toBe('520');

    const mock = makeMockSvg([srcTok, srcTok, `${dstTok}\n520`]);
    res.restore(mock.svg);
    expect(mock.getTexts()).toEqual(['华东, 主网', '华东, 主网', '工业"一区"\n520']);
  });

  it('keeps assigned tokens stable across streaming prefixes', () => {
    const p1 = `sankey-beta
电网总供电,工业用电,520`;
    const p2 = `${p1}
电网总供电,居民用电,280
工业用电,智能制造,340`;

    const r1 = prepareSankey(p1);
    const r2 = prepareSankey(p2);

    const p1Line = r1.source.split('\n')[1];
    const p2Lines = r2.source.split('\n');
    expect(p2Lines[1]).toBe(p1Line);
    expect(p2Lines[2].split(',')[0]).toBe(p1Line.split(',')[0]);
    expect(p2Lines[3].split(',')[0]).toBe(p1Line.split(',')[1]);
  });

  it('avoids collisions when user input literally contains the generated hash token', () => {
    const first = prepareSankey(`sankey-beta\n电网总供电,工业用电,520`);
    const generatedTok = first.source.split('\n')[1].split(',')[0];

    const second = prepareSankey(`sankey-beta\n${generatedTok},电网总供电,100\n电网总供电,工业用电,100`);
    const rows = second.source.split('\n').slice(1).map((l) => l.split(','));
    expect(rows[0][0]).toBe(generatedTok);
    expect(rows[0][1]).not.toBe(generatedTok);
    expect(rows[0][1]).toBe(rows[1][0]);

    const mock = makeMockSvg([`${rows[0][0]}\n100`, `${rows[0][1]}\n100`, `${rows[1][1]}\n100`]);
    second.restore(mock.svg);
    expect(mock.getTexts()).toEqual([`${generatedTok}\n100`, '电网总供电\n100', '工业用电\n100']);
  });

  it('expands viewBox when connected SVG overflows after restoring Chinese labels', () => {
    const res = prepareSankey(`sankey-beta\n电网总供电,工业用电,520`);
    const [srcTok, dstTok] = res.source.split('\n')[1].split(',');
    const mock = makeMockSvg([`${srcTok}\n520`, `${dstTok}\n520`], {
      viewBox: '0 0 600 400',
      bbox: { x: -12, y: 0, width: 630, height: 400 },
      isConnected: true,
    });
    res.restore(mock.svg);
    expect(mock.getViewBox()).toBe('-16 0 638 400');
  });

  it('does not repair invalid CSV structures, trailing commas, incomplete lines, or bad numbers', () => {
    const cases = [
      'sankey-beta 电网,工业,520',
      'sankey-beta\n电网,工业',
      'sankey-beta\n电网,工业,520,额外',
      'sankey-beta\n电网,工业,520,',
      'sankey-beta\n"电网,工业,520',
      'sankey-beta\n电网,工业,五百',
      'sankey-beta\n,工业,520',
    ];
    for (const c of cases) {
      const res = prepareSankey(c);
      // Either untouched or preserves the broken structure / non-ASCII value untouched
      if (c === 'sankey-beta\n电网,工业,五百') {
        expect(res.source.endsWith(',五百')).toBe(true);
      } else {
        expect(res.source).toBe(c);
      }
    }
  });

  it('refuses to rewrite diagrams containing directives, frontmatter, external URLs, or HTML tags', () => {
    const blocked = [
      '%%{init: {"theme": "dark"}}%%\nsankey-beta\n电网,工业,520',
      'sankey-beta\n%%{init: {"theme": "dark"}}%%\n电网,工业,520',
      '---\ntitle: 电网\n---\nsankey-beta\n电网,工业,520',
      'sankey-beta\n电网,https://example.com/工业,520',
      'sankey-beta\n电网,javascript:alert(1),520',
      'sankey-beta\n电网,<img src=x onerror=alert(1)>,520',
      'sankey-beta\n电网,<script>中文</script>,520',
    ];
    for (const input of blocked) {
      const res = prepareSankey(input);
      expect(res.source).toBe(input);
    }
  });
});
