export type ElementRole = "unit" | "edge" | "label" | "structural" | "ignore";

export interface KeyEntry {
  reconcileKey: string;
  semanticKey?: string;
  role: ElementRole;
}

const CORE_FAMILIES = new Set([
  "flowchart",
  "flowchart-v2",
  "flowchart-elk",
  "graph",
  "class",
  "classdiagram",
  "sequence",
  "state",
  "statediagram",
  "er",
  "mindmap",
  "block",
  "kanban",
  "c4",
  "requirement",
  "gitgraph",
  "timeline",
  "journey",
]);

export function isCoreFamily(family: string): boolean {
  const norm = family.trim().toLowerCase();
  return CORE_FAMILIES.has(norm) || /^(?:flowchart|class|sequence|state|er)\b/.test(norm);
}

export function stripSvgPrefix(id: string, svgId: string): string {
  if (!id || !svgId) return id;
  if (id.startsWith(svgId + "-")) return id.slice(svgId.length + 1);
  if (id.startsWith(svgId + "_")) return id.slice(svgId.length + 1);
  return id;
}

export function normalizeDiagramId(id: string, family: string): string {
  if (!id) return "";
  const norm = family.trim().toLowerCase();
  if (norm === "er" || id.includes("entity-")) {
    return id.replace(/entity-(.+?)-\d+(?=_|$)/g, "entity-$1");
  }
  return id;
}

function normalizeNodeId(el: Element, svgId: string, family: string): string {
  const dataId = el.getAttribute("data-id");
  if (dataId) return normalizeDiagramId(dataId, family);
  const raw = stripSvgPrefix(el.getAttribute("id") ?? "", svgId);
  if (!raw) return "";
  if (/^(?:flowchart|classId|state|entity)-/.test(raw)) {
    return raw.replace(/-\d+$/, "");
  }
  return raw;
}

function cleanText(el: Element | null | undefined): string {
  return el?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

function hasClass(el: Element, cls: string): boolean {
  return el.classList?.contains(cls) ?? false;
}

function isIgnoredElement(el: Element): boolean {
  const tag = el.localName;
  if (tag === "style" || tag === "defs" || tag === "marker" || tag === "title" || tag === "desc") {
    return false;
  }
  return (
    hasClass(el, "tick") ||
    hasClass(el, "ticks") ||
    hasClass(el, "grid") ||
    hasClass(el, "background") ||
    hasClass(el, "mermaid-tmp-group")
  );
}

function isStrokedEdge(el: Element): boolean {
  const tag = el.localName;
  if (tag === "line") return true;
  if (tag !== "path") return false;
  if (
    hasClass(el, "flowchart-link") ||
    hasClass(el, "relation") ||
    hasClass(el, "transition") ||
    hasClass(el, "relationshipLine") ||
    hasClass(el, "arrow") ||
    hasClass(el, "messageLine0") ||
    hasClass(el, "messageLine1") ||
    el.getAttribute("data-et") === "edge" ||
    el.getAttribute("data-et") === "message"
  ) {
    return true;
  }
  const d = el.getAttribute("d") ?? "";
  const fill = el.getAttribute("fill") ?? el.getAttribute("style") ?? "";
  if (/[zZ]\s*$/.test(d) && !fill.includes("fill:none") && !fill.includes("fill: none")) {
    return false;
  }
  return d.length > 0 && (el.hasAttribute("marker-end") || el.hasAttribute("marker-start"));
}

export function extractKeys(svg: SVGSVGElement, family: string): Map<Element, KeyEntry> {
  const result = new Map<Element, KeyEntry>();
  const counts = new Map<string, number>();
  const svgId = svg.getAttribute("id") ?? "";
  const normFamily = family.trim().toLowerCase() || (svg.getAttribute("aria-roledescription") ?? "").toLowerCase();

  const assign = (
    el: Element,
    baseKey: string,
    role: ElementRole,
    semantic = role !== "structural" && role !== "ignore"
  ) => {
    if (result.has(el)) return;
    const n = counts.get(baseKey) ?? 0;
    counts.set(baseKey, n + 1);
    const unique = `${baseKey}:${n}`;
    result.set(el, {
      reconcileKey: unique,
      semanticKey: semantic ? unique : undefined,
      role,
    });
  };

  for (const el of svg.querySelectorAll("style, defs, marker, linearGradient, radialGradient, clipPath, pattern, filter")) {
    const tag = el.localName;
    if (tag === "marker" || tag === "linearGradient" || tag === "radialGradient" || tag === "clipPath") {
      assign(el, `${tag}:${stripSvgPrefix(el.getAttribute("id") ?? "", svgId)}`, "structural");
    } else {
      assign(el, `__${tag}__`, "structural");
    }
  }

  // Sequence diagrams have flat top-level children in reverse participant order
  // and dynamic i0/i1 counters across fragments and notes.
  if (normFamily.startsWith("sequence")) {
    for (const child of svg.children) {
      if (result.has(child)) continue;
      const tag = child.localName;
      if (tag === "g") {
        const lifeLine = child.querySelector(':scope > line[data-et="life-line"], :scope > line.actor-line');
        const participant = child.querySelector(':scope > g[data-et="participant"]');
        if (lifeLine || participant) {
          const pid =
            participant?.getAttribute("data-id") ||
            lifeLine?.getAttribute("data-id") ||
            cleanText(participant);
          assign(child, `seq:actor-group:${pid}`, "structural");
          if (lifeLine) assign(lifeLine, `seq:lifeline:${pid}`, "edge");
          if (participant) assign(participant, `seq:participant:${pid}`, "unit");
          continue;
        }
        if (hasClass(child, "actor-man") && hasClass(child, "actor-bottom")) {
          assign(child, `seq:actor-bottom:${cleanText(child)}`, "unit");
          continue;
        }
        if (hasClass(child, "actor-man") || child.getAttribute("data-et") === "participant") {
          const pid = child.getAttribute("data-id") || cleanText(child);
          assign(child, `seq:participant:${pid}`, "unit");
          continue;
        }
        if (child.querySelector(":scope > rect.actor-bottom")) {
          assign(child, `seq:actor-bottom:${cleanText(child)}`, "unit");
          continue;
        }
        if (child.querySelector(":scope > rect.rect") && child.querySelector(":scope > text.text")) {
          assign(child, `seq:box:${cleanText(child)}`, "unit");
          continue;
        }
        const et = child.getAttribute("data-et");
        if (et === "note") {
          assign(child, `seq:note:${cleanText(child)}`, "unit");
          continue;
        }
        if (et === "control-structure") {
          const kind = cleanText(child.querySelector(".labelText"));
          const cond = cleanText(child.querySelector(".loopText"));
          assign(child, `seq:ctrl:${kind}:${cond}`, "unit");
          continue;
        }
        const activation = child.querySelector(':scope > rect[class^="activation"]');
        if (activation) {
          const cls = activation.getAttribute("class") ?? "activation";
          const xBucket = Math.round(Number(activation.getAttribute("x") ?? 0) / 12);
          assign(child, `seq:act-group:${cls}:${xBucket}`, "structural");
          assign(activation, `seq:act:${cls}:${xBucket}`, "unit");
          continue;
        }
      }
      if ((tag === "line" || tag === "path") && child.getAttribute("data-et") === "message") {
        const from = child.getAttribute("data-from") ?? "";
        const to = child.getAttribute("data-to") ?? "";
        const prev = child.previousElementSibling;
        const hasMsgText = prev && hasClass(prev, "messageText");
        const msgText = hasMsgText ? cleanText(prev) : "";
        const base = `seq:msg:${from}->${to}:${msgText}`;
        assign(child, base, "edge");
        if (hasMsgText && prev) {
          assign(prev, `seq:msg-text:${from}->${to}:${msgText}`, "label");
        }
        const next1 = child.nextElementSibling;
        if (
          next1 &&
          next1.localName === "line" &&
          (next1.getAttribute("marker-start")?.includes("sequencenumber") ?? false)
        ) {
          assign(next1, `seq:msg-num-line:${from}->${to}:${msgText}`, "structural");
          const next2 = next1.nextElementSibling;
          if (next2 && hasClass(next2, "sequenceNumber")) {
            assign(next2, `seq:msg-num:${cleanText(next2)}:${from}->${to}`, "label");
          }
        }
      }
    }
    for (const el of svg.querySelectorAll<Element>(
      "[data-et='message'], .messageText, [data-et='note'], [data-et='control-structure']"
    )) {
      if (result.has(el)) continue;
      const et = el.getAttribute("data-et");
      if (et === "message") {
        const from = el.getAttribute("data-from") ?? "";
        const to = el.getAttribute("data-to") ?? "";
        assign(el, `seq:msg:${from}->${to}:${el.getAttribute("data-id") ?? ""}`, "edge");
      } else if (hasClass(el, "messageText")) {
        assign(el, `seq:msg-text:${cleanText(el)}`, "label");
      } else {
        assign(el, `seq:${et}:${cleanText(el)}`, "unit");
      }
    }
    return result;
  }

  for (const el of svg.querySelectorAll(
    ".root, .clusters, .edges, .edgePaths, .edgeLabels, .nodes, .subgraphs, .main, .plot, .quadrants, .commit-bullets, .commit-labels, .commit-arrows, .bottom-axis, .left-axis, .block"
  )) {
    assign(el, `struct:${el.localName}:${el.getAttribute("class") ?? ""}`, "structural");
  }

  for (const el of svg.querySelectorAll(".tick, .ticks, .grid, .background, .mermaid-tmp-group")) {
    assign(el, `ignore:${el.localName}:${el.getAttribute("class") ?? ""}`, "ignore");
  }

  for (const el of svg.querySelectorAll(".cluster, .statediagram-cluster")) {
    const cid = normalizeNodeId(el, svgId, normFamily) || cleanText(el);
    assign(el, `cluster:${cid}`, "unit");
  }

  if (normFamily !== "sankey") {
    for (const el of svg.querySelectorAll(".node")) {
      const nid = normalizeNodeId(el, svgId, normFamily) || cleanText(el);
      assign(el, `node:${nid}`, "unit");
      if (normFamily.startsWith("class")) {
        for (const row of el.querySelectorAll(".members-group > .label, .methods-group > .label")) {
          assign(row, `cls-row:${nid}:${cleanText(row)}`, "unit");
        }
      }
    }
  }

  for (const el of svg.querySelectorAll(
    '.edgePaths path, .edges path, path[data-et="edge"], path.flowchart-link, path.relation, path.transition, path.relationshipLine'
  )) {
    const eid = normalizeDiagramId(
      el.getAttribute("data-id") || stripSvgPrefix(el.getAttribute("id") ?? "", svgId),
      normFamily
    );
    if (eid) assign(el, `edge:${eid}`, "edge");
  }

  for (const group of svg.querySelectorAll(".edgeLabels")) {
    let lastEdgeId = "";
    for (const child of group.children) {
      if (hasClass(child, "edgeLabel")) {
        const rawId =
          child.querySelector("[data-id]")?.getAttribute("data-id") ??
          child.getAttribute("data-id") ??
          "";
        const normId = normalizeDiagramId(rawId, normFamily);
        if (normId) lastEdgeId = normId;
        assign(child, `edge-label:${lastEdgeId}:${cleanText(child)}`, "label");
      } else if (hasClass(child, "edgeTerminals")) {
        assign(child, `edge-term:${lastEdgeId}:${cleanText(child)}`, "label");
      }
    }
  }
  for (const el of svg.querySelectorAll(".edgeLabel, .edgeTerminals")) {
    if (result.has(el)) continue;
    const rawId =
      el.querySelector("[data-id]")?.getAttribute("data-id") ??
      el.getAttribute("data-id") ??
      "";
    const normId = normalizeDiagramId(rawId, normFamily);
    assign(el, `edge-label:${normId}:${cleanText(el)}`, "label");
  }

  if (normFamily === "pie") {
    let sliceIdx = 0;
    let sliceTextIdx = 0;
    for (const el of svg.querySelectorAll("path.pieCircle")) {
      assign(el, `pie:slice:${sliceIdx++}`, "unit");
    }
    for (const el of svg.querySelectorAll("text.slice")) {
      assign(el, `pie:slice-text:${sliceTextIdx++}`, "label");
    }
    for (const el of svg.querySelectorAll("g.legend")) {
      assign(el, `pie:legend:${cleanText(el)}`, "unit");
    }
    for (const el of svg.querySelectorAll("text.pieTitleText")) {
      assign(el, `pie:title:${cleanText(el)}`, "label");
    }
  } else if (normFamily === "gantt") {
    for (const el of svg.querySelectorAll("rect.task")) {
      assign(el, `gantt:task:${stripSvgPrefix(el.getAttribute("id") ?? "", svgId)}`, "unit");
    }
    for (const el of svg.querySelectorAll("text.taskText")) {
      assign(el, `gantt:task-text:${stripSvgPrefix(el.getAttribute("id") ?? "", svgId)}:${cleanText(el)}`, "label");
    }
    for (const el of svg.querySelectorAll("text.sectionTitle")) {
      assign(el, `gantt:section:${cleanText(el)}`, "label");
    }
    for (const el of svg.querySelectorAll("text.titleText")) {
      assign(el, `gantt:title:${cleanText(el)}`, "label");
    }
  } else if (normFamily === "gitgraph") {
    let arrowIdx = 0;
    for (const el of svg.querySelectorAll("circle.commit")) {
      assign(el, `git:commit:${el.getAttribute("class") ?? ""}`, "unit");
    }
    for (const el of svg.querySelectorAll("path.arrow")) {
      assign(el, `git:arrow:${arrowIdx++}`, "edge");
    }
    for (const el of svg.querySelectorAll("line.branch")) {
      assign(el, `git:branch:${el.getAttribute("class") ?? ""}`, "edge");
    }
    for (const el of svg.querySelectorAll(".branchLabel")) {
      assign(el, `git:branch-label:${cleanText(el)}`, "label");
    }
    for (const el of svg.querySelectorAll("text.commit-label")) {
      const parent = el.parentElement;
      if (parent && parent.localName === "g" && !result.has(parent)) {
        assign(parent, `git:commit-label:${cleanText(el)}`, "label");
      } else {
        assign(el, `git:commit-label:${cleanText(el)}`, "label");
      }
    }
  } else if (normFamily === "timeline") {
    let lineIdx = 0;
    for (const el of svg.querySelectorAll(".taskWrapper, .eventWrapper")) {
      assign(el, `tl:${el.getAttribute("class") ?? ""}:${cleanText(el)}`, "unit");
    }
    for (const el of svg.querySelectorAll(".lineWrapper line")) {
      assign(el, `tl:line:${lineIdx++}`, "edge");
    }
  } else if (normFamily === "journey") {
    for (const el of svg.querySelectorAll("g")) {
      if (result.has(el)) continue;
      if (el.querySelector(":scope > rect.journey-section")) {
        assign(el, `jrn:section:${cleanText(el)}`, "unit");
      } else if (el.querySelector(":scope > rect.task")) {
        assign(el, `jrn:task:${cleanText(el)}`, "unit");
      }
    }
  } else if (normFamily === "quadrantchart") {
    let qIdx = 0;
    for (const el of svg.querySelectorAll(".quadrant")) {
      assign(el, `quad:q:${qIdx++}`, "unit");
    }
    for (const el of svg.querySelectorAll(".data-point")) {
      assign(el, `quad:pt:${cleanText(el)}`, "unit");
    }
    for (const el of svg.querySelectorAll(".title text, .labels text")) {
      assign(el, `quad:label:${cleanText(el)}`, "label");
    }
  } else if (normFamily === "xychart") {
    let barIdx = 0;
    let lineIdx = 0;
    for (const el of svg.querySelectorAll(".plot rect")) {
      assign(el, `xy:bar:${barIdx++}`, "unit");
    }
    for (const el of svg.querySelectorAll(".plot path")) {
      assign(el, `xy:line:${lineIdx++}`, "edge");
    }
    for (const el of svg.querySelectorAll(".chart-title text, .bottom-axis .label text, .title text")) {
      assign(el, `xy:label:${cleanText(el)}`, "label");
    }
  } else if (normFamily === "sankey") {
    const labelEls = Array.from(svg.querySelectorAll(".node-labels text"));
    const nodeEls = Array.from(svg.querySelectorAll(".nodes .node"));
    const sankeyNames = labelEls.map(t => {
      const firstTspan = t.querySelector("tspan");
      return cleanText(firstTspan ?? t).replace(/\s+\d+(?:\.\d+)?$/, "");
    });
    nodeEls.forEach((el, idx) => {
      const name = sankeyNames[idx] || String(idx);
      assign(el, `sankey:node:${name}`, "unit");
    });
    labelEls.forEach((el, idx) => {
      const name = sankeyNames[idx] || String(idx);
      assign(el, `sankey:label:${name}`, "label");
    });
    let linkIdx = 0;
    const links = svg.querySelectorAll(".links .link");
    for (const el of links.length ? links : svg.querySelectorAll(".links path")) {
      assign(el, `sankey:link:${linkIdx++}`, "edge");
    }
  }

  // Generic SVG fallback for remaining semantic leaves in non-core / unknown diagrams
  if (!isCoreFamily(normFamily) || result.size < 4) {
    for (const el of svg.querySelectorAll<Element>("[id], [data-id], text, path, line, rect, circle, polygon, ellipse")) {
      if (result.has(el) || isIgnoredElement(el)) continue;
      if (el.closest(".tick, .ticks, .grid, .mermaid-tmp-group, defs, marker")) continue;
      let anc: Element | null = el.parentElement;
      let insideSemantic = false;
      while (anc && anc !== svg) {
        const entry = result.get(anc);
        if (entry && (entry.role === "unit" || entry.role === "label" || entry.role === "ignore")) {
          insideSemantic = true;
          break;
        }
        anc = anc.parentElement;
      }
      if (insideSemantic) continue;

      const dataId = el.getAttribute("data-id");
      const rawId = stripSvgPrefix(el.getAttribute("id") ?? "", svgId);
      if (dataId) {
        assign(el, `gen:did:${normalizeDiagramId(dataId, normFamily)}`, isStrokedEdge(el) ? "edge" : "unit");
      } else if (rawId && rawId !== svgId) {
        assign(el, `gen:id:${rawId}`, isStrokedEdge(el) ? "edge" : el.localName === "text" ? "label" : "unit");
      } else if (el.localName === "text") {
        const t = cleanText(el);
        if (t) assign(el, `gen:text:${t}`, "label");
      } else if (isStrokedEdge(el)) {
        assign(el, `gen:edge:${el.localName}:${el.getAttribute("class") ?? ""}`, "edge");
      }
    }
  }

  return result;
}

export interface ReconcileStats {
  beforeCount: number;
  afterCount: number;
  matchedCount: number;
}

export function analyzeMatch(
  before: Map<Element, KeyEntry>,
  after: Map<Element, KeyEntry>
): ReconcileStats {
  const beforeSemantic = new Set<string>();
  for (const entry of before.values()) {
    if (entry.semanticKey) beforeSemantic.add(entry.semanticKey);
  }
  let afterCount = 0;
  let matchedCount = 0;
  for (const entry of after.values()) {
    if (!entry.semanticKey) continue;
    afterCount++;
    if (beforeSemantic.has(entry.semanticKey)) matchedCount++;
  }
  return { beforeCount: beforeSemantic.size, afterCount, matchedCount };
}

export interface ReconcileHooks {
  onBeforeRemove?: (el: Element) => void;
  onPatched?: (live: Element) => void;
}

export function reconcileSvg(
  root: SVGSVGElement,
  next: SVGSVGElement,
  before: Map<Element, KeyEntry>,
  after: Map<Element, KeyEntry>,
  hooks?: ReconcileHooks
): void {
  function patch(live: Element, fresh: Element) {
    if (live.isEqualNode(fresh)) return;
    for (const name of live.getAttributeNames()) {
      if (!fresh.hasAttribute(name)) live.removeAttribute(name);
    }
    for (const attr of fresh.attributes) {
      if (live.getAttribute(attr.name) !== attr.value) {
        live.setAttribute(attr.name, attr.value);
      }
    }
    if (!fresh.childElementCount) {
      if (live.textContent !== fresh.textContent || live.childElementCount) {
        live.textContent = fresh.textContent;
      }
      hooks?.onPatched?.(live);
      return;
    }
    for (let node = live.firstChild; node; ) {
      const sibling = node.nextSibling;
      if (node.nodeType !== 1) live.removeChild(node);
      node = sibling;
    }

    const oldChildren = Array.from(live.children);
    const oldByKey = new Map<string, Element>();
    const unkeyedCounts = new Map<string, number>();
    for (const child of oldChildren) {
      const key = before.get(child)?.reconcileKey;
      if (key) {
        if (!oldByKey.has(key)) oldByKey.set(key, child);
      } else {
        const n = unkeyedCounts.get(child.localName) ?? 0;
        unkeyedCounts.set(child.localName, n + 1);
        oldByKey.set(`__u:${child.localName}:${n}`, child);
      }
    }

    const used = new Set<Element>();
    const newUnkeyed = new Map<string, number>();
    const targets = Array.from(fresh.children);
    targets.forEach((child, i) => {
      let key = after.get(child)?.reconcileKey;
      if (!key) {
        const n = newUnkeyed.get(child.localName) ?? 0;
        newUnkeyed.set(child.localName, n + 1);
        key = `__u:${child.localName}:${n}`;
      }
      const candidate = oldByKey.get(key);
      const match = candidate && !used.has(candidate) ? candidate : undefined;
      if (match) {
        used.add(match);
        patch(match, child);
      }
      const chosen = match ?? child;
      const at = live.children.item(i);
      if (at !== chosen) live.insertBefore(chosen, at);
    });

    while (live.childElementCount > targets.length) {
      const removed = live.lastElementChild!;
      hooks?.onBeforeRemove?.(removed);
      removed.remove();
    }
    hooks?.onPatched?.(live);
  }

  patch(root, next);
}
