import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resolveCardMotion, type ResolvedCardMotion } from "../src/react/motion.js";
import { mountMermaidMotion } from "../src/react/mermaid/motion.js";
import {
  analyzeMatch,
  extractKeys,
  isCoreFamily,
  normalizeDiagramId,
  reconcileSvg,
  stripSvgPrefix,
} from "../src/react/mermaid/motion-reconcile.js";

class MockClassList {
  private set: Set<string>;
  constructor(private owner: MockElement) {
    this.set = new Set((owner.getAttribute("class") ?? "").split(/\s+/).filter(Boolean));
  }
  sync() {
    this.set = new Set((this.owner.getAttribute("class") ?? "").split(/\s+/).filter(Boolean));
  }
  contains(cls: string) {
    this.sync();
    return this.set.has(cls);
  }
  add(cls: string) {
    this.sync();
    this.set.add(cls);
    this.owner.setAttribute("class", [...this.set].join(" "));
  }
}

class MockStyle {
  private map = new Map<string, string>();
  constructor(private owner: MockElement) {}
  private parse() {
    this.map.clear();
    const raw = this.owner.getAttribute("style") ?? "";
    for (const part of raw.split(";")) {
      const idx = part.indexOf(":");
      if (idx > 0) {
        const k = part.slice(0, idx).trim();
        const v = part.slice(idx + 1).trim();
        if (k && v) this.map.set(k, v);
      }
    }
  }
  private flush() {
    const out = [...this.map.entries()].map(([k, v]) => `${k}: ${v}`).join("; ");
    if (out) this.owner.setAttribute("style", out);
    else this.owner.removeAttribute("style");
  }
  get length() {
    this.parse();
    return this.map.size;
  }
  get strokeDasharray() {
    this.parse();
    return this.map.get("stroke-dasharray") ?? "";
  }
  set strokeDasharray(v: string) {
    this.parse();
    if (v) this.map.set("stroke-dasharray", v);
    else this.map.delete("stroke-dasharray");
    this.flush();
  }
  get strokeDashoffset() {
    this.parse();
    return this.map.get("stroke-dashoffset") ?? "";
  }
  set strokeDashoffset(v: string) {
    this.parse();
    if (v) this.map.set("stroke-dashoffset", v);
    else this.map.delete("stroke-dashoffset");
    this.flush();
  }
  get markerEnd() {
    this.parse();
    return this.map.get("marker-end") ?? "";
  }
  set markerEnd(v: string) {
    this.parse();
    if (v) this.map.set("marker-end", v);
    else this.map.delete("marker-end");
    this.flush();
  }
  get position() {
    this.parse();
    return this.map.get("position") ?? "";
  }
  set position(v: string) {
    this.parse();
    this.map.set("position", v);
    this.flush();
  }
  get inset() {
    this.parse();
    return this.map.get("inset") ?? "";
  }
  set inset(v: string) {
    this.parse();
    this.map.set("inset", v);
    this.flush();
  }
  get width() {
    this.parse();
    return this.map.get("width") ?? "";
  }
  set width(v: string) {
    this.parse();
    this.map.set("width", v);
    this.flush();
  }
  get height() {
    this.parse();
    return this.map.get("height") ?? "";
  }
  set height(v: string) {
    this.parse();
    this.map.set("height", v);
    this.flush();
  }
  get pointerEvents() {
    this.parse();
    return this.map.get("pointer-events") ?? "";
  }
  set pointerEvents(v: string) {
    this.parse();
    this.map.set("pointer-events", v);
    this.flush();
  }
  removeProperty(name: string) {
    this.parse();
    this.map.delete(name);
    this.flush();
  }
}

class MockElement {
  localName: string;
  tagName: string;
  attrs = new Map<string, string>();
  children: MockElement[] = [];
  parentElement: MockElement | null = null;
  nodeType = 1;
  private _text = "";
  classList: MockClassList;
  style: MockStyle;
  viewBox = { baseVal: { x: 0, y: 0, width: 320, height: 240 } };

  constructor(tag: string, attrs: Record<string, string> = {}, text = "") {
    this.localName = tag;
    this.tagName = tag;
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k, v);
    this._text = text;
    this.classList = new MockClassList(this);
    this.style = new MockStyle(this);
  }

  get id() {
    return this.attrs.get("id") ?? "";
  }
  set id(v: string) {
    this.attrs.set("id", v);
  }
  get parentNode() {
    return this.parentElement;
  }
  get firstChild() {
    return this.children[0] ?? null;
  }
  get nextSibling(): MockElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return this.parentElement.children[idx + 1] ?? null;
  }
  get previousElementSibling(): MockElement | null {
    if (!this.parentElement) return null;
    const idx = this.parentElement.children.indexOf(this);
    return idx > 0 ? this.parentElement.children[idx - 1] : null;
  }
  get nextElementSibling(): MockElement | null {
    return this.nextSibling;
  }
  get childElementCount() {
    return this.children.length;
  }
  get lastElementChild() {
    return this.children[this.children.length - 1] ?? null;
  }
  get isConnected(): boolean {
    let cur: MockElement | null = this;
    while (cur) {
      if (cur.localName === "__root__") return true;
      cur = cur.parentElement;
    }
    return false;
  }
  get textContent(): string {
    if (!this.children.length) return this._text;
    return this.children.map(c => c.textContent).join("");
  }
  set textContent(v: string) {
    this.children = [];
    this._text = v;
  }
  getAttribute(name: string) {
    return this.attrs.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attrs.set(name, String(value));
  }
  removeAttribute(name: string) {
    this.attrs.delete(name);
  }
  hasAttribute(name: string) {
    return this.attrs.has(name);
  }
  getAttributeNames() {
    return [...this.attrs.keys()];
  }
  get attributes() {
    return [...this.attrs.entries()].map(([name, value]) => ({ name, value }));
  }
  append(...nodes: MockElement[]) {
    for (const n of nodes) {
      n.remove();
      n.parentElement = this;
      this.children.push(n);
    }
  }
  replaceChildren(...nodes: MockElement[]) {
    for (const c of this.children) c.parentElement = null;
    this.children = [];
    this.append(...nodes);
  }
  insertBefore(node: MockElement, ref: MockElement | null) {
    node.remove();
    node.parentElement = this;
    if (!ref) {
      this.children.push(node);
      return node;
    }
    const idx = this.children.indexOf(ref);
    if (idx === -1) this.children.push(node);
    else this.children.splice(idx, 0, node);
    return node;
  }
  removeChild(node: MockElement) {
    const idx = this.children.indexOf(node);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      node.parentElement = null;
    }
    return node;
  }
  remove() {
    this.parentElement?.removeChild(this);
  }
  item(i: number) {
    return this.children[i] ?? null;
  }
  isEqualNode(other: MockElement): boolean {
    if (this.localName !== other.localName) return false;
    if (this.attrs.size !== other.attrs.size) return false;
    for (const [k, v] of this.attrs) if (other.attrs.get(k) !== v) return false;
    if (this.children.length !== other.children.length) return false;
    if (!this.children.length && this._text !== other._text) return false;
    return this.children.every((c, i) => c.isEqualNode(other.children[i]));
  }
  matches(selector: string): boolean {
    return selector.split(",").some(part => matchesSingle(this, part.trim()));
  }
  closest(selector: string): MockElement | null {
    let cur: MockElement | null = this;
    while (cur) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }
  querySelector(selector: string): MockElement | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }
  querySelectorAll(selector: string): MockElement[] {
    const out: MockElement[] = [];
    const parts = selector.split(",").map(s => s.trim()).filter(Boolean);
    const walk = (node: MockElement) => {
      for (const child of node.children) {
        if (parts.some(p => matchesSelectorChain(child, this, p))) out.push(child);
        walk(child);
      }
    };
    walk(this);
    return out;
  }
  getCTM() {
    return {
      a: 1,
      b: 0,
      c: 0,
      d: 1,
      e: 0,
      f: 0,
      inverse() {
        return { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };
      },
    };
  }
  getScreenCTM() {
    return this.getCTM();
  }
  getBBox() {
    const t = this.getAttribute("transform") ?? "";
    const m = /translate\(([-\d.]+)[,\s]+([-\d.]+)\)/.exec(t);
    const x = m ? Number(m[1]) : 0;
    const y = m ? Number(m[2]) : 0;
    return { x, y, width: 80, height: 32 };
  }
  getBoundingClientRect() {
    const b = this.getBBox();
    return { left: b.x, top: b.y, width: b.width, height: b.height };
  }
  getTotalLength() {
    return this.localName === "path" || this.localName === "line" ? 100 : 0;
  }
  getPointAtLength(d: number) {
    return { x: d, y: 0 };
  }
  getComputedTextLength() {
    return this.textContent.length * 8;
  }
}

// Wrap children helper so live.children.item(i) works cleanly
function wrapChildrenArray(el: MockElement) {
  const arr = el.children as MockElement[] & { item?: (i: number) => MockElement | null };
  arr.item = (i: number) => arr[i] ?? null;
}

function el(tag: string, attrs: Record<string, string> = {}, children: MockElement[] | string = ""): MockElement {
  const node = new MockElement(tag, attrs, typeof children === "string" ? children : "");
  wrapChildrenArray(node);
  if (Array.isArray(children)) node.append(...children);
  return node;
}

function matchesSingle(node: MockElement, sel: string): boolean {
  if (!sel) return false;
  let rest = sel.replace(/^:scope\s*>\s*/, "");
  const attrMatches = [...rest.matchAll(/\[([^=\]*^]+)(?:(\*?=|\^?=)["']?([^"'\]]*)["']?)?\]/g)];
  rest = rest.replace(/\[[^\]]+\]/g, "");
  const classMatches = [...rest.matchAll(/\.([a-zA-Z0-9_-]+)/g)].map(m => m[1]);
  rest = rest.replace(/\.[a-zA-Z0-9_-]+/g, "");
  const tag = rest.trim();
  if (tag && tag !== "*" && node.localName !== tag) return false;
  for (const cls of classMatches) if (!node.classList.contains(cls)) return false;
  for (const [, name, op, val] of attrMatches) {
    const actual = node.getAttribute(name);
    if (actual === null) return false;
    if (op === "=" && actual !== val) return false;
    if (op === "^=" && !actual.startsWith(val)) return false;
    if (op === "*=" && !actual.includes(val)) return false;
  }
  return true;
}

function matchesSelectorChain(node: MockElement, scopeRoot: MockElement, sel: string): boolean {
  if (sel.startsWith(":scope >")) {
    return node.parentElement === scopeRoot && matchesSingle(node, sel.slice(8).trim());
  }
  const direct = sel.split(">").map(s => s.trim());
  if (direct.length > 1) {
    let cur: MockElement | null = node;
    for (let i = direct.length - 1; i >= 0; i--) {
      if (!cur || !matchesSingle(cur, direct[i])) return false;
      cur = cur.parentElement;
    }
    return true;
  }
  const desc = sel.split(/\s+/).filter(Boolean);
  if (desc.length === 1) return matchesSingle(node, desc[0]);
  if (!matchesSingle(node, desc[desc.length - 1])) return false;
  let cur = node.parentElement;
  for (let i = desc.length - 2; i >= 0; i--) {
    while (cur && !matchesSingle(cur, desc[i])) cur = cur.parentElement;
    if (!cur) return false;
    cur = cur.parentElement;
  }
  return true;
}

function createFlowchartSvg(svgId: string, nodes: Array<{ id: string; text: string; x: number; y: number }>, edges: Array<{ id: string; d: string; style?: string; label?: string }>) {
  return el("svg", { id: svgId, viewBox: "0 0 320 240", "aria-roledescription": "flowchart-v2" }, [
    el("style", {}, `#${svgId} .node rect { fill: #fff; }`),
    el("g", {}, [
      el("marker", { id: `${svgId}_flowchart-v2-pointEnd-margin` }, [el("path", { d: "M0 0 L10 5 L0 10 z" })]),
      el("g", { class: "root" }, [
        el("g", { class: "clusters" }),
        el("g", { class: "edges edgePaths" }, edges.map(e =>
          el("path", {
            id: `${svgId}-${e.id}`,
            class: "edge-thickness-normal edge-pattern-solid flowchart-link",
            "data-et": "edge",
            "data-id": e.id,
            d: e.d,
            style: e.style ?? "stroke-dasharray: 0 0 96 4; stroke-dashoffset: 0;",
            "marker-end": `url(#${svgId}_flowchart-v2-pointEnd-margin)`,
          })
        )),
        el("g", { class: "edgeLabels" }, edges.map(e =>
          el("g", { class: "edgeLabel" }, [
            el("g", { class: "label", "data-id": e.id }, [el("text", {}, e.label ?? "")]),
          ])
        )),
        el("g", { class: "nodes" }, nodes.map((n, idx) =>
          el("g", { class: "node default", id: `${svgId}-flowchart-${n.id}-${idx}`, transform: `translate(${n.x}, ${n.y})` }, [
            el("rect", { class: "basic label-container", x: "-40", y: "-16", width: "80", height: "32" }),
            el("g", { class: "label" }, [el("text", {}, [el("tspan", { class: "text-outer-tspan row" }, n.text)])]),
          ])
        )),
      ]),
    ]),
  ]);
}

describe("mermaid motion semantic matching and lifecycle", () => {
  let reducedMatches = false;
  let reducedListeners: Array<() => void> = [];
  let rafQueue: Array<{ id: number; cb: FrameRequestCallback }> = [];
  let nextRafId = 1;
  let nowMs = 1000;
  let canvasCtxAvailable = true;

  beforeEach(() => {
    reducedMatches = false;
    reducedListeners = [];
    rafQueue = [];
    nextRafId = 1;
    nowMs = 1000;
    canvasCtxAvailable = true;

    vi.stubGlobal("performance", { now: () => nowMs });
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.push({ id, cb });
      return id;
    });
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      rafQueue = rafQueue.filter(item => item.id !== id);
    });
    vi.stubGlobal("window", {
      devicePixelRatio: 1,
      matchMedia: () => ({
        get matches() {
          return reducedMatches;
        },
        addEventListener: (_: string, fn: () => void) => reducedListeners.push(fn),
        removeEventListener: (_: string, fn: () => void) => {
          reducedListeners = reducedListeners.filter(x => x !== fn);
        },
      }),
    });
    vi.stubGlobal("document", {
      hidden: false,
      createElement: (tag: string) => {
        const node = el(tag);
        if (tag === "canvas") {
          (node as unknown as Record<string, unknown>).width = 0;
          (node as unknown as Record<string, unknown>).height = 0;
          (node as unknown as Record<string, unknown>).getContext = () =>
            canvasCtxAvailable
              ? {
                  setTransform: vi.fn(),
                  clearRect: vi.fn(),
                  save: vi.fn(),
                  restore: vi.fn(),
                  translate: vi.fn(),
                  rotate: vi.fn(),
                  scale: vi.fn(),
                  beginPath: vi.fn(),
                  moveTo: vi.fn(),
                  arc: vi.fn(),
                  fill: vi.fn(),
                  measureText: (t: string) => ({ width: t.length * 8, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
                  fillText: vi.fn(),
                  getImageData: () => ({ data: new Uint8ClampedArray(64).fill(255) }),
                  fillStyle: "#000",
                  globalAlpha: 1,
                }
              : null;
        }
        return node;
      },
    });
    vi.stubGlobal("getComputedStyle", () => ({
      color: "rgb(24, 24, 26)",
      fill: "rgb(24, 24, 26)",
      fontSize: "14px",
      fontFamily: "sans-serif",
      fontWeight: "500",
      display: "block",
      visibility: "visible",
      opacity: "1",
      strokeDasharray: "none",
    }));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stepAnimation(ms: number) {
    nowMs += ms;
    const batch = rafQueue.splice(0, rafQueue.length);
    for (const item of batch) item.cb(nowMs);
  }

  it("normalizes prefix counters and ER entity ids cleanly", () => {
    expect(stripSvgPrefix("m12-flowchart-A-0", "m12")).toBe("flowchart-A-0");
    expect(normalizeDiagramId("id_entity-USER-0_entity-ORDER-1_0", "er")).toBe("id_entity-USER_entity-ORDER_0");
    expect(isCoreFamily("flowchart-v2")).toBe(true);
    expect(isCoreFamily("sequence")).toBe(true);
    expect(isCoreFamily("radar")).toBe(false);
  });

  it("matches classDiagram nodes across counter shifts and attaches edgeTerminals to relations", () => {
    const c1 = el("svg", { id: "c1", "aria-roledescription": "classDiagram" }, [
      el("g", { class: "root" }, [
        el("g", { class: "edges edgePaths" }, [
          el("path", { id: "c1-id_A_B_1", "data-et": "edge", "data-id": "id_A_B_1", d: "M0,0 L0,50" }),
        ]),
        el("g", { class: "edgeLabels" }, [
          el("g", { class: "edgeLabel" }, [el("g", { class: "label", "data-id": "id_A_B_1" }, [el("text", {}, "uses")])]),
          el("g", { class: "edgeTerminals" }, [el("text", {}, "1")]),
          el("g", { class: "edgeTerminals" }, [el("text", {}, "*")]),
        ]),
        el("g", { class: "nodes" }, [
          el("g", { class: "node default", id: "c1-classId-A-0" }, [
            el("g", { class: "members-group" }, [el("g", { class: "label" }, [el("text", {}, "+int x")])]),
          ]),
          el("g", { class: "node default", id: "c1-classId-B-1" }),
        ]),
      ]),
    ]);
    const c2 = el("svg", { id: "c2", "aria-roledescription": "classDiagram" }, [
      el("g", { class: "root" }, [
        el("g", { class: "edges edgePaths" }, [
          el("path", { id: "c2-id_A_B_1", "data-et": "edge", "data-id": "id_A_B_1", d: "M0,0 L0,60" }),
        ]),
        el("g", { class: "edgeLabels" }, [
          el("g", { class: "edgeLabel" }, [el("g", { class: "label", "data-id": "id_A_B_1" }, [el("text", {}, "uses")])]),
          el("g", { class: "edgeTerminals" }, [el("text", {}, "1")]),
          el("g", { class: "edgeTerminals" }, [el("text", {}, "*")]),
        ]),
        el("g", { class: "nodes" }, [
          el("g", { class: "node default", id: "c2-classId-A-2" }, [
            el("g", { class: "members-group" }, [
              el("g", { class: "label" }, [el("text", {}, "+int x")]),
              el("g", { class: "label" }, [el("text", {}, "+bool ok")]),
            ]),
          ]),
          el("g", { class: "node default", id: "c2-classId-B-3" }),
        ]),
      ]),
    ]);

    const k1 = extractKeys(c1 as unknown as SVGSVGElement, "classDiagram");
    const k2 = extractKeys(c2 as unknown as SVGSVGElement, "classDiagram");
    const stats = analyzeMatch(k1, k2);
    expect(stats.matchedCount).toBe(stats.beforeCount);

    const nodeA1 = c1.querySelector('[id*="classId-A"]')!;
    reconcileSvg(c1 as unknown as SVGSVGElement, c2 as unknown as SVGSVGElement, k1, k2);
    expect(c1.querySelector('[id*="classId-A"]')).toBe(nodeA1);
    expect(nodeA1.id).toBe("c2-classId-A-2");
    expect(nodeA1.querySelectorAll(".members-group > .label")).toHaveLength(2);
  });

  it("matches sequence participants, bottom actors, messages, and control structures stably", () => {
    const buildSeq = (id: string, extraMsg: boolean) =>
      el("svg", { id, "aria-roledescription": "sequence" }, [
        el("g", {}, [el("rect", { class: "actor actor-bottom" }), el("text", { class: "actor actor-box" }, "Server")]),
        el("g", {}, [el("rect", { class: "actor actor-bottom" }), el("text", { class: "actor actor-box" }, "Client")]),
        el("g", {}, [
          el("line", { id: "actor1", class: "actor-line 200", "data-et": "life-line", "data-id": "S", x1: "200", y1: "40", x2: "200", y2: "200" }),
          el("g", { id: "root-1", "data-et": "participant", "data-id": "S" }, [el("text", {}, "Server")]),
        ]),
        el("g", {}, [
          el("line", { id: "actor0", class: "actor-line 200", "data-et": "life-line", "data-id": "C", x1: "60", y1: "40", x2: "60", y2: "200" }),
          el("g", { id: "root-0", "data-et": "participant", "data-id": "C" }, [el("text", {}, "Client")]),
        ]),
        el("text", { class: "messageText" }, "Ping"),
        el("line", { class: "messageLine0", "data-et": "message", "data-id": "i0", "data-from": "C", "data-to": "S", x1: "60", y1: "90", x2: "200", y2: "90" }),
        ...(extraMsg
          ? [
              el("text", { class: "messageText" }, "Pong"),
              el("line", { class: "messageLine1", "data-et": "message", "data-id": "i1", "data-from": "S", "data-to": "C", x1: "200", y1: "130", x2: "60", y2: "130" }),
            ]
          : []),
      ]);

    const s1 = buildSeq("s1", false);
    const s2 = buildSeq("s2", true);
    const k1 = extractKeys(s1 as unknown as SVGSVGElement, "sequence");
    const k2 = extractKeys(s2 as unknown as SVGSVGElement, "sequence");
    const stats = analyzeMatch(k1, k2);
    expect(stats.matchedCount).toBe(stats.beforeCount);

    const clientPart = s1.querySelector('[data-et="participant"][data-id="C"]')!;
    reconcileSvg(s1 as unknown as SVGSVGElement, s2 as unknown as SVGSVGElement, k1, k2);
    expect(s1.querySelector('[data-et="participant"][data-id="C"]')).toBe(clientPart);
    expect(s1.querySelectorAll('[data-et="message"]')).toHaveLength(2);
  });

  it("mounts static SVG directly when animate is false without starting rAF or canvas", () => {
    const container = el("__root__");
    const handle = mountMermaidMotion(container as unknown as HTMLElement);
    const svg = createFlowchartSvg("f1", [{ id: "A", text: "Start", x: 50, y: 40 }], []);

    handle.update(svg as unknown as SVGSVGElement, {
      family: "flowchart-v2",
      animate: false,
      motion: resolveCardMotion(),
    });

    expect(container.children).toEqual([svg]);
    expect(rafQueue).toHaveLength(0);
    expect(svg.getAttribute("opacity")).toBeNull();
    handle.dispose();
    expect(container.children).toHaveLength(0);
  });

  it("preserves existing nodes on incremental stream updates, restores Mermaid dasharray, and respects host switches", () => {
    const container = el("__root__");
    const handle = mountMermaidMotion(container as unknown as HTMLElement);
    const signature = resolveCardMotion({ preset: "signature" });

    const f1 = createFlowchartSvg("m1", [{ id: "A", text: "Ingest", x: 50, y: 40 }], []);
    const f2 = createFlowchartSvg(
      "m2",
      [
        { id: "A", text: "Ingest", x: 50, y: 40 },
        { id: "B", text: "Validate", x: 50, y: 140 },
      ],
      [{ id: "L_A_B_0", d: "M50,56 L50,124", style: "stroke-dasharray: 0 0 64 4; stroke-dashoffset: 0;" }]
    );

    handle.update(f1 as unknown as SVGSVGElement, { family: "flowchart-v2", animate: true, motion: signature });
    const nodeA = f1.querySelector('[id*="flowchart-A"]')!;
    stepAnimation(1000);

    handle.update(f2 as unknown as SVGSVGElement, { family: "flowchart-v2", animate: true, motion: signature });
    expect(f1.querySelector('[id*="flowchart-A"]')).toBe(nodeA);

    const edge = f1.querySelector('[data-id="L_A_B_0"]')!;
    const nodeB = f1.querySelector('[id*="flowchart-B"]')!;
    expect(edge.style.markerEnd).toBe("none");
    expect(nodeB.getAttribute("opacity")).toBe("0");

    stepAnimation(1200);
    expect(edge.style.strokeDasharray).toBe("0 0 64 4");
    expect(edge.style.markerEnd).toBe("");
    expect(nodeB.getAttribute("opacity")).toBeNull();
    expect(rafQueue).toHaveLength(0);

    // Host disables charts (line draw) and reveal on minimal/custom config
    const f3 = createFlowchartSvg(
      "m3",
      [
        { id: "A", text: "Ingest", x: 50, y: 40 },
        { id: "B", text: "Validate", x: 50, y: 140 },
        { id: "C", text: "Store", x: 50, y: 240 },
      ],
      [
        { id: "L_A_B_0", d: "M50,56 L50,124" },
        { id: "L_B_C_0", d: "M50,156 L50,224" },
      ]
    );
    const noDrawOrReveal: ResolvedCardMotion = resolveCardMotion({ charts: false, reveal: false, particles: false });
    handle.update(f3 as unknown as SVGSVGElement, { family: "flowchart-v2", animate: true, motion: noDrawOrReveal });
    const edge2 = f1.querySelector('[data-id="L_B_C_0"]')!;
    const nodeC = f1.querySelector('[id*="flowchart-C"]')!;
    expect(edge2.style.markerEnd).toBe("");
    expect(nodeC.getAttribute("opacity")).toBeNull();

    handle.dispose();
  });

  it("finishes animations immediately when prefers-reduced-motion changes dynamically and ignores updates after dispose", () => {
    const container = el("__root__");
    const handle = mountMermaidMotion(container as unknown as HTMLElement);
    const f1 = createFlowchartSvg("r1", [{ id: "A", text: "Start", x: 50, y: 40 }], [
      { id: "L_A_A_0", d: "M50,40 L80,80" },
    ]);

    handle.update(f1 as unknown as SVGSVGElement, {
      family: "flowchart-v2",
      animate: true,
      motion: resolveCardMotion(),
    });
    expect(f1.querySelector('[id*="flowchart-A"]')?.getAttribute("opacity")).toBe("0");

    reducedMatches = true;
    for (const fn of reducedListeners) fn();
    expect(f1.querySelector('[id*="flowchart-A"]')?.getAttribute("opacity")).toBeNull();
    expect(rafQueue).toHaveLength(0);

    handle.dispose();
    expect(container.children).toHaveLength(0);
    expect(reducedListeners).toHaveLength(0);

    handle.update(f1 as unknown as SVGSVGElement, {
      family: "flowchart-v2",
      animate: true,
      motion: resolveCardMotion(),
    });
    expect(container.children).toHaveLength(0);
  });

  it("gracefully handles missing 2D canvas context and enforces large diagram caps", () => {
    canvasCtxAvailable = false;
    const container = el("__root__");
    const handle = mountMermaidMotion(container as unknown as HTMLElement);
    const nodes = Array.from({ length: 150 }, (_, i) => ({
      id: `N${i}`,
      text: `Step ${i}`,
      x: 50,
      y: i * 40,
    }));
    const bigSvg = createFlowchartSvg("big", nodes, []);

    expect(() =>
      handle.update(bigSvg as unknown as SVGSVGElement, {
        family: "flowchart-v2",
        animate: true,
        motion: resolveCardMotion(),
      })
    ).not.toThrow();

    expect(container.querySelectorAll("canvas")).toHaveLength(0);
    // Performance cap keeps entrances bounded below total node count (150)
    expect(bigSvg.querySelectorAll("[opacity]").length).toBeLessThanOrEqual(96);
    stepAnimation(1000);
    expect(bigSvg.querySelectorAll("[opacity]")).toHaveLength(0);
    handle.dispose();
  });
});
