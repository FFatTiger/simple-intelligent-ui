const HEADER_RE = /^([ \t]*(?:\r?\n[ \t]*)*)(sankey(?:-beta)?)[ \t]*(?=\r?\n|$)/i;
const BLOCKED_SYNTAX_RE = /%%\{|(?:https?|javascript|data):|<[a-z!/]/i;
const NON_ASCII_RE = /[^\u0020-\u007E\r\n]/;

type ParsedField = {
  start: number;
  end: number;
  normalized: string;
};

type ParsedRecord = {
  source: ParsedField;
  target: ParsedField;
  valueRaw: string;
};

const noop = () => {};

function fnv1aHex(text: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function parseField(body: string, start: number): { field: ParsedField; next: number } | null {
  const len = body.length;
  if (start >= len) return null;

  if (body[start] === '"') {
    let i = start + 1;
    let raw = '';
    while (i < len) {
      const ch = body[i];
      if (ch === '"') {
        if (body[i + 1] === '"') {
          raw += '"';
          i += 2;
          continue;
        }
        return {
          field: { start, end: i + 1, normalized: raw.trim() },
          next: i + 1,
        };
      }
      raw += ch;
      i++;
    }
    return null;
  }

  let i = start;
  while (i < len) {
    const ch = body[i];
    if (ch === ',' || ch === '\r' || ch === '\n') break;
    if (ch === '"') return null;
    i++;
  }
  return {
    field: { start, end: i, normalized: body.slice(start, i).trim() },
    next: i,
  };
}

function skipToNextLine(body: string, pos: number): number {
  const nl = body.indexOf('\n', pos);
  return nl === -1 ? body.length : nl + 1;
}

function parseCsvRecords(body: string): ParsedRecord[] {
  const records: ParsedRecord[] = [];
  let pos = 0;
  const len = body.length;

  while (pos < len) {
    // Skip empty / whitespace-only lines
    let scan = pos;
    while (scan < len && (body[scan] === ' ' || body[scan] === '\t')) scan++;
    if (scan === len) break;
    if (body[scan] === '\r' || body[scan] === '\n') {
      pos = body[scan] === '\r' && body[scan + 1] === '\n' ? scan + 2 : scan + 1;
      continue;
    }

    const f1 = parseField(body, pos);
    if (!f1 || body[f1.next] !== ',') {
      pos = skipToNextLine(body, pos);
      continue;
    }

    const f2 = parseField(body, f1.next + 1);
    if (!f2 || body[f2.next] !== ',') {
      pos = skipToNextLine(body, pos);
      continue;
    }

    const f3 = parseField(body, f2.next + 1);
    if (!f3) {
      pos = skipToNextLine(body, pos);
      continue;
    }

    const sep = body[f3.next];
    if (f3.next < len && sep !== '\r' && sep !== '\n') {
      // Extra columns or trailing comma/garbage: leave line untouched for upstream parser.
      pos = skipToNextLine(body, pos);
      continue;
    }

    const valueRaw = body.slice(f3.field.start, f3.field.end);
    if (
      !f1.field.normalized.startsWith('%%') &&
      f1.field.normalized.length > 0 &&
      f2.field.normalized.length > 0 &&
      valueRaw.trim().length > 0
    ) {
      records.push({ source: f1.field, target: f2.field, valueRaw });
    }

    if (f3.next >= len) break;
    pos = sep === '\r' && body[f3.next + 1] === '\n' ? f3.next + 2 : f3.next + 1;
  }

  return records;
}

function walkTextNodes(root: Node, visit: (node: Text) => void): void {
  for (let child = root.firstChild; child; child = child.nextSibling) {
    if (child.nodeType === 3) {
      visit(child as Text);
    } else if (child.nodeType === 1) {
      const tag = (child as Element).tagName.toLowerCase();
      if (tag !== 'style' && tag !== 'script') {
        walkTextNodes(child, visit);
      }
    }
  }
}

function expandViewBoxIfClipped(svg: SVGSVGElement): void {
  if (!svg.isConnected || typeof svg.getBBox !== 'function') return;
  try {
    const box = svg.getBBox();
    if (!Number.isFinite(box.width) || !Number.isFinite(box.height) || box.width <= 0 || box.height <= 0) {
      return;
    }
    const vbAttr = svg.getAttribute('viewBox');
    if (!vbAttr) return;
    const parts = vbAttr.trim().split(/[\s,]+/).map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) return;

    const [vx, vy, vw, vh] = parts;
    const minX = box.x < vx ? box.x - 4 : vx;
    const minY = box.y < vy ? box.y - 4 : vy;
    const maxX = box.x + box.width > vx + vw ? box.x + box.width + 4 : vx + vw;
    const maxY = box.y + box.height > vy + vh ? box.y + box.height + 4 : vy + vh;
    const nw = maxX - minX;
    const nh = maxY - minY;
    if (minX < vx || minY < vy || nw > vw || nh > vh) {
      svg.setAttribute('viewBox', `${minX} ${minY} ${nw} ${nh}`);
    }
  } catch {
    // Detached or non-layout SVG environment; ignore safely.
  }
}

export function prepareSankey(source: string): {
  source: string;
  restore(svg: SVGSVGElement): void;
} {
  if (typeof source !== 'string' || !source || BLOCKED_SYNTAX_RE.test(source)) {
    return { source, restore: noop };
  }

  const headerMatch = HEADER_RE.exec(source);
  if (!headerMatch) {
    return { source, restore: noop };
  }

  const headerEnd = headerMatch[0].length;
  const header = source.slice(0, headerEnd);
  const body = source.slice(headerEnd);
  const records = parseCsvRecords(body);

  if (records.length === 0) {
    return { source, restore: noop };
  }

  const existingNames = new Set<string>();
  let needsRewrite = false;
  for (const rec of records) {
    for (const field of [rec.source, rec.target]) {
      existingNames.add(field.normalized);
      if (NON_ASCII_RE.test(field.normalized)) {
        needsRewrite = true;
      }
    }
  }

  if (!needsRewrite) {
    return { source, restore: noop };
  }

  const labelToToken = new Map<string, string>();
  const tokenToLabel = new Map<string, string>();

  const allocateToken = (label: string): string => {
    const existing = labelToToken.get(label);
    if (existing !== undefined) return existing;

    const base = `sk_${fnv1aHex(label)}`;
    let candidate = base;
    let suffix = 1;
    while (existingNames.has(candidate) || tokenToLabel.has(candidate)) {
      candidate = `${base}_${suffix++}`;
    }
    labelToToken.set(label, candidate);
    tokenToLabel.set(candidate, label);
    return candidate;
  };

  const replacements: Array<{ start: number; end: number; text: string }> = [];
  for (const rec of records) {
    for (const field of [rec.source, rec.target]) {
      if (NON_ASCII_RE.test(field.normalized)) {
        replacements.push({
          start: field.start,
          end: field.end,
          text: allocateToken(field.normalized),
        });
      }
    }
  }

  if (replacements.length === 0) {
    return { source, restore: noop };
  }

  let outBody = '';
  let cursor = 0;
  for (const rep of replacements) {
    outBody += body.slice(cursor, rep.start) + rep.text;
    cursor = rep.end;
  }
  outBody += body.slice(cursor);

  return {
    source: header + outBody,
    restore(svg: SVGSVGElement) {
      if (!svg) return;
      walkTextNodes(svg, (textNode) => {
        const val = textNode.nodeValue;
        if (!val) return;
        const nl = val.indexOf('\n');
        const head = nl === -1 ? val : val.slice(0, nl);
        const label = tokenToLabel.get(head);
        if (label !== undefined) {
          textNode.nodeValue = nl === -1 ? label : label + val.slice(nl);
        }
      });
      expandViewBoxIfClipped(svg);
    },
  };
}
