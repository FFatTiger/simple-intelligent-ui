export const sequenceSample = {
  id: 'sequence', label: '时序图', title: '咖啡自取 · 接单与超时退款',
  prompt: '付完钱门店一直没接单，系统会重试吗？什么时候退款？',
  source: `sequenceDiagram
    participant C as 顾客
    participant O as 订单服务
    participant I as 库存服务
    participant P as 支付平台
    participant S as 门店
    C->>O: 提交自取订单
    O->>I: 预留原料
    I-->>O: 返回预留单号
    O->>P: 发起扣款
    P-->>O: 支付成功
    O->>S: 发送制作单
    loop 未收到回执，每 10 秒重试一次，最多 2 次
        O->>S: 用原单号重新派单
    end
    alt 30 秒内接单
        S-->>O: 确认接单
        O->>I: 扣减预留库存
        O-->>C: 返回取餐号
        S->>O: 咖啡制作完成
        O-->>C: 通知取餐
        C->>S: 出示取餐码
        S-->>O: 核销完成
    else 30 秒后仍未接单
        O->>S: 撤销制作单
        S-->>O: 确认未制作
        O->>I: 释放预留库存
        O->>P: 发起原路退款
        P-->>O: 退款成功
        O-->>C: 通知已退款
    end`,
} as const;

export const classSample = {
  id: 'class', label: '类图', title: '咖啡自取 · 订单模型',
  prompt: '一单多杯，取餐核销和部分退款怎么建模？',
  source: `classDiagram
    direction TB
    class 顾客 {
        +String 用户号
        +String 昵称
        +提交订单()
    }
    class 门店 {
        +String 店号
        +String 店名
        +接单()
    }
    class 自取订单 {
        +String 订单号
        +Money 总额
        +确认支付()
    }
    class 订单明细 {
        +int 杯数
        +Money 单价
        +计算小计()
    }
    class 取餐凭证 {
        +String 取餐码
        +Time 到期时间
        +校验()
    }
    class 支付记录 {
        +String 流水号
        +Money 实付金额
        +申请退款()
    }
    class 饮品 {
        +String 品名
        +String 杯型
        +查询售价()
    }
    class 核销记录 {
        +String 店员号
        +Time 核销时间
        +确认交付()
    }
    class 退款单 {
        +Money 退款金额
        +String 原因
        +原路退回()
    }
    顾客 "1" --> "0..*" 自取订单 : 提交
    门店 "1" --> "0..*" 自取订单 : 受理
    自取订单 "1" *-- "1..*" 订单明细 : 包含
    自取订单 "1" *-- "0..1" 取餐凭证 : 签发
    自取订单 "1" --> "0..*" 支付记录 : 发起
    订单明细 "0..*" --> "1" 饮品 : 选购
    取餐凭证 "1" -- "0..1" 核销记录 : 对应
    支付记录 "1" -- "0..*" 退款单 : 关联`,
} as const;

function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, number | string>, text?: string) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, String(value));
  if (text) node.textContent = text;
  return node;
}

const glyphs: Record<string, string> = {
  顾客: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1',
  订单服务: 'M3 7l9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4',
  库存服务: 'M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5',
  支付平台: 'M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2ZM2 10h20M6 15h4',
  门店: 'M4 11v9h16v-9M3 9l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Zm7 11v-6h4v6',
};

// Keep the message coordinates and fragment boundaries from the same Mermaid layout.
function styleSequence(root: SVGSVGElement) {
  let left = Infinity, right = -Infinity;
  for (const head of root.querySelectorAll<SVGGElement>('[data-et="participant"]')) {
    const rect = head.querySelector('rect')!;
    const x = rect.x.baseVal.value + rect.width.baseVal.value / 2;
    const name = head.textContent!.trim();
    const width = name.length * 16 + 58;
    left = Math.min(left, x - width/2);
    right = Math.max(right, x + width/2);
    head.replaceChildren(
      svg('rect', { class:'dg-box', x:x-width/2, y:0, width, height:rect.height.baseVal.value, rx:11 }),
      svg('path', { class:'dg-glyph', d:glyphs[name], transform:`translate(${x-width/2+16} 13) scale(.75)` }),
      svg('text', { class:'dg-label', x:x+12, y:23, 'text-anchor':'middle', 'dominant-baseline':'central', 'font-size':16 }, name),
    );
    head.dataset.appear = String(Math.round(x * .23));
  }
  const time = (y: number) => String(Math.round(160 + 2.4*y));
  // Early prefixes can contain participants or messages without loop/alt frames.
  let bottom = 58;
  for (const line of root.querySelectorAll<SVGLineElement>('line[data-et="message"]')) {
    bottom = Math.max(bottom, line.y1.baseVal.value + 14);
  }
  for (const frame of root.querySelectorAll<SVGGElement>('[data-et="control-structure"]')) {
    const [top, side, , , split] = frame.querySelectorAll<SVGLineElement>('.loopLine');
    const x = top.x1.baseVal.value - 12, y = top.y1.baseVal.value;
    const width = top.x2.baseVal.value + 12 - x, end = side.y2.baseVal.value;
    const kind = frame.querySelector('.labelText')!.textContent!;
    const conditions = [...frame.querySelectorAll('.loopText,.sectionTitle')];
    bottom = Math.max(bottom, end);
    frame.replaceChildren(svg('rect', { x, y, width, height:end-y, rx:12, fill:'none', stroke:'var(--dg-line)', 'stroke-width':1.4, 'data-appear':time(y) }));
    conditions.forEach((condition, index) => {
      const row = index ? split.y1.baseVal.value : y;
      const tone = index ? 'dg-warn' : kind === 'alt' ? 'dg-ok' : '';
      const header = svg('g', { class:tone, 'data-appear':time(row), transform:`translate(${x} ${row})` });
      header.append(
        svg('path', { class:'dg-cap', d:index ? `M0 0h${width}v36H0Z` : `M0 36V12Q0 0 12 0H${width-12}q12 0 12 12v24Z` }),
        svg('rect', { class:'dg-box', x:10, y:6, width:48, height:24, rx:7 }),
        svg('text', { class:'dg-label', x:34, y:18, 'dominant-baseline':'central', 'text-anchor':'middle', 'font-size':14 }, index ? 'else' : kind),
        svg('text', { class:'dg-label', x:70, y:18, 'dominant-baseline':'central', 'font-size':15 }, condition.textContent!.replace(/^\[|\]$/g,'')),
      );
      if (index) header.append(svg('path', { d:`M0 0h${width}`, stroke:'var(--dg-stroke)', 'stroke-dasharray':'4 5' }));
      frame.append(header);
    });
  }
  for (const axis of root.querySelectorAll<SVGLineElement>('.actor-line')) {
    axis.setAttribute('y2', String(bottom));
    axis.dataset.appear = '180';
  }
  const labels = root.querySelectorAll<SVGTextElement>('.messageText');
  const arrow = root.querySelector<SVGMarkerElement>('marker[id$="-arrowhead"]')!;
  arrow?.querySelector('path')?.setAttribute('d','M1 1L10 5L1 9Z');
  root.querySelectorAll<SVGLineElement>('line[data-et="message"]').forEach((line, i) => {
    const y = line.y1.baseVal.value, label = labels[i];
    label.removeAttribute('dy');
    label.setAttribute('y', String(y - 16));
    // Mask the dashed lifelines where a message spans several participants.
    label.style.cssText = 'paint-order:stroke;stroke:var(--hc-surface);stroke-width:5;stroke-linejoin:round';
    label.dataset.appear = time(y);
    line.dataset.appear = time(y + 25);
    if (label.textContent === '通知取餐' || label.textContent === '通知已退款') {
      const tone = label.textContent === '通知取餐' ? 'dg-ok' : 'dg-warn';
      const marker = arrow.cloneNode(true) as SVGMarkerElement;
      marker.id = `${arrow.id}-${tone}`;
      marker.classList.add(tone);
      marker.querySelector('path')!.style.fill = 'var(--tone)';
      arrow.after(marker);
      line.classList.add(tone);
      label.classList.add(tone);
      label.style.fill = line.style.stroke = 'var(--tone)';
      line.setAttribute('marker-end', `url(#${marker.id})`);
    }
  });
  root.setAttribute('viewBox', `${left-8} -8 ${right-left+16} ${bottom+16}`);
}

function styleClasses(root: SVGSVGElement) {
  const time = (y: number) => String(Math.round(y * 2));
  for (const node of root.querySelectorAll<SVGGElement>('.nodes > .node')) {
    const box = node.querySelector<SVGGraphicsElement>('.outer-path')!.getBBox();
    const title = node.querySelector('.label-group')!.textContent!.trim();
    const members = [...node.querySelectorAll('.members-group text')];
    const method = node.querySelector('.methods-group')!.textContent!.trim();
    const width = Math.max(146, box.width), x = -width/2, { y, height } = box;
    node.dataset.appear = time(node.transform.baseVal.getItem(0).matrix.f + y);
    node.replaceChildren(
      svg('rect', { class:'dg-box', x, y, width, height, rx:12 }),
      svg('path', { class:'dg-cap', d:`M${x} ${y+40}v-28q0-12 12-12h${width-24}q12 0 12 12v28Z` }),
      svg('text', { class:'dg-name', x:x+12, y:y+26 }, title),
      svg('path', { class:'dg-split', d:`M${x} ${y+40}h${width}M${x} ${y+height-41}h${width}` }),
    );
    members.forEach((member, i) => {
      const [type, name] = member.textContent!.trim().split(/\s+/);
      const row = y + 64 + i*23;
      node.append(
        svg('text', { class:'dg-key', x:x+12, y:row }, `${type[0]} ${name}`),
        svg('text', { class:'dg-type', x:-x-12, y:row, 'text-anchor':'end' }, type.slice(1)),
      );
    });
    node.append(svg('text', { class:'dg-method', x:x+12, y:y+height-16 }, method.replace(/^\+/, '+ ')));
  }
  // Each relation has a label followed by its two cardinalities in Mermaid 12.4.1.
  const labels = root.querySelectorAll<SVGGElement>('.edgeLabel');
  root.querySelectorAll<SVGPathElement>('.edgePaths path').forEach((path, i) => {
    const label = labels[i], text = label.textContent!.trim();
    const start = path.getPointAtLength(0), end = path.getPointAtLength(path.getTotalLength());
    path.dataset.appear = time(start.y);
    label.dataset.appear = time(label.transform.baseVal.getItem(0).matrix.f);
    label.replaceChildren(
      svg('rect', { class:'dg-edge-tag', x:-24, y:-13, width:48, height:26, rx:7 }),
      svg('text', { class:'dg-edge-text', x:0, y:0, 'text-anchor':'middle', 'dominant-baseline':'central' }, text),
    );
    const from = label.nextElementSibling!, to = from.nextElementSibling!;
    for (const terminal of [from, to]) {
      const first = terminal === from;
      const point = first ? start : end;
      const side = first ? -1 : 1;
      const offset = first && path.hasAttribute('marker-start') ? 0 : 16;
      terminal.setAttribute('transform', `translate(${point.x + side*10} ${point.y - side*offset})`);
      terminal.setAttribute('data-appear', time(point.y));
      terminal.replaceChildren(svg('text', { 'text-anchor':first ? 'end' : 'start', 'dominant-baseline':'central' }, terminal.textContent!.trim()));
    }
  });
  const bounds = root.querySelector<SVGGElement>('.nodes')!.getBBox();
  root.setAttribute('viewBox', `${bounds.x-8} ${bounds.y-8} ${bounds.width+16} ${bounds.height+16}`);
}

export function styleAdvanced(root: SVGSVGElement, kind: 'sequence' | 'class'): void {
  if (kind === 'sequence') styleSequence(root);
  else styleClasses(root);
}
