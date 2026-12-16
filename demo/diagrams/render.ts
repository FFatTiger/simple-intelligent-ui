import { isComplex, type Sample } from './catalog.js';
import { styleAdvanced } from './advanced.js';


const ns = 'http://www.w3.org/2000/svg';
const icons = {
  review:'M7 3h10a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM8 12l3 3 5-6',
  search:'M17 10a7 7 0 1 0-14 0 7 7 0 1 0 14 0Zm-2 5 6 6',
  ticket:'M2 5h20v5a2 2 0 1 0 0 4v5H2v-5a2 2 0 1 0 0-4V5Zm13 1v2m0 3v2m0 3v2',
  check:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0Zm-13 0 3 3 5-6',
  decision:'m12 2 10 10-10 10L2 12Z',
  unlock:'M7 10V7a5 5 0 0 1 9.8-1.4M5 10h14v11H5Zm7 4v3',
  order: 'M5 21V4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-3.5-2-3.5 2-3.5-2L5 21ZM9 8h6M9 12h4',
  stock: 'M3 7l9-5 9 5v10l-9 5-9-5V7Zm0 0 9 5 9-5m-9 5v10M7.5 4.5l9 5',
  coffee: 'M4 9h13v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9Zm13 1h1a3.5 3.5 0 1 1 0 7h-1M7 3v2m4-2v2m4-2v2',
  cancel: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9 9l6 6m-6 0 6-6',
  notify: 'M6 9a6 6 0 0 1 12 0c0 4 1 5 2 7H4c1-2 2-3 2-7Zm4 10a2.2 2.2 0 0 0 4 0',
  refund: 'M4 10a9 9 0 1 1 1 7M4 4v6h6m-1-2 3 3 3-3m-6 5h6m-3-2v6',
  person: 'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM5 21v-1a6 6 0 0 1 6-6h2a6 6 0 0 1 6 6v1',
  store: 'M4 11v9h16v-9M3 9l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Zm7 11v-6h4v6',
  service: 'M3 7l9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4',
};
const nodeIcons: Record<string, keyof typeof icons> = {
  提交订单: 'order', 核对库存: 'stock', 制作咖啡: 'coffee', 取消订单: 'cancel', 通知取餐: 'notify', 原路退款: 'refund',
  预留库存:'stock', 校验优惠券:'ticket', 确认营业状态:'store', 汇总校验结果:'review', 查支付流水:'search',
  支付结果:'decision', 门店接单:'decision', 退款结果:'decision', 可继续重试:'decision', 取消支付:'cancel',
  释放预留资源:'unlock', 整单退款:'refund', 发送取餐码:'notify', 核销取餐:'review', 订单完成:'check',
  转人工复核:'person', 订单已关闭:'cancel',
  顾客: 'person', 订单服务: 'service', 门店: 'store',
};
function el(tag: string, props: Record<string, string|number>, text?: string) {
  const x = document.createElementNS(ns,tag);
  for(const [k,v] of Object.entries(props)) x.setAttribute(k, String(v));
  if(text) x.textContent = text;
  return x;
}
function appear(x:Element, ms:number) {
  x.setAttribute('data-appear',String(ms));
}
function boxLabel(group:Element, x:number, y:number, title:string, size:number) {
  const icon = nodeIcons[title];
  const shift = icon ? 13 : 0;
  if(icon) group.append(el('path',{class:'dg-glyph',d:icons[icon],transform:`translate(${x-title.length*size/2-13},${y-9}) scale(.75)`}));
  group.append(el('text',{x:x+shift,y:y+0.75, 'text-anchor':'middle', 'dominant-baseline':'central','font-size':size, class:'dg-label'},title));
}
function setFlow(root:SVGSVGElement){
  const nodes=Array.from(root.querySelectorAll<SVGGElement>('.nodes > .node'));
  const levels=[...new Set(nodes.map(n=>n.transform.baseVal.consolidate()!.matrix.f))].sort((a,b)=>a-b);
  for(const n of nodes) {
    const title=n.textContent!.trim();const layer=levels.indexOf(n.transform.baseVal.consolidate()!.matrix.f);
    const rect=n.querySelector<SVGRectElement>('rect.basic')!;
    const w=rect.width.baseVal.value,h=rect.height.baseVal.value;
    n.replaceChildren(el('rect',{class:'dg-box',x:-w/2+6,y:-h/2,width:w-12,height:h,rx:12}));
    boxLabel(n,0,0,title,17);
    if(title==='通知取餐') n.classList.add('dg-ok');
    if(title==='原路退款') n.classList.add('dg-warn');
    appear(n,[20,490,1250,1800][layer]);
  }
  for(const path of root.querySelectorAll<SVGPathElement>('.edgePaths path')) {
    const layer=levels.findIndex(y=>y>=path.getPointAtLength(0).y)-1;
    appear(path, [245,700,1490][layer]??700);
  }
}
function setSequence(root:SVGSVGElement){
  const heads=root.querySelectorAll<SVGGElement>('[data-et="participant"]');
  let x0=Infinity,x1=-Infinity;
  for(const g of heads){
    const rect=g.querySelector('rect')!;const x=rect.x.baseVal.value+rect.width.baseVal.value/2;const y=rect.height.baseVal.value/2;
    const title=g.textContent!.trim();const width=title.length===4?119:92;
    x0=Math.min(x0,x-width/2);x1=Math.max(x1,x+width/2);
    g.replaceChildren(el('rect',{class:'dg-box',x:x-width/2,y:0,width,height:y*2,rx:11}));boxLabel(g,x,y,title,16);appear(g,x*.28);
  }
  const labels=root.querySelectorAll<SVGTextElement>('.messageText');
  let bottom=56;
  root.querySelectorAll<SVGLineElement>('line[data-et="message"]').forEach((line,i)=>{
    const y=line.y1.baseVal.value+i*9+6;line.setAttribute('y1',String(y));line.setAttribute('y2',String(y));bottom=Math.max(y,bottom);
    const label=labels[i];label.setAttribute('y',String(y-16));label.removeAttribute('dy');
    line.setAttribute('marker-end','url(#sequence-end)');
    const t=340+i*355;appear(label,t);appear(line,t+65);
    if(label.textContent==='发送取餐通知'){line.classList.add('dg-ok');label.classList.add('dg-ok');line.setAttribute('marker-end','url(#sequence-ok)');}
  });
  root.querySelectorAll('line.actor-line').forEach(l=>{l.setAttribute('y2',String(bottom+16));appear(l,165)});
  for(const kind of ['end','ok']){
    const marker=el('marker',{id:`sequence-${kind}`,markerWidth:9,markerHeight:10,refX:7,refY:5,orient:'auto',markerUnits:'userSpaceOnUse'});
    marker.append(el('path',{class:kind==='ok'?'dg-ok':'',d:'M1 1L8 5L1 9Z'}));root.prepend(marker);
  }
  root.setAttribute('viewBox',`${x0-7} -8 ${x1-x0+14} ${bottom+26}`);
}
function setClass(root:SVGSVGElement){
  // Reuse the measured Mermaid class compartments. Replace only their surface and typography.
  for(const g of root.querySelectorAll<SVGGElement>('.nodes > .node')){
    const r=g.querySelector<SVGGraphicsElement>('.outer-path')!.getBBox();
    const title=g.querySelector('.label-group')!.textContent!.trim();
    const members=[...g.querySelectorAll('.members-group text')].map(t=>t.textContent!.trim());
    const method=g.querySelector('.methods-group')!.textContent!.trim();
    const w=Math.max(r.width,151), x=-w/2, y=r.y, hh=r.height;
    g.replaceChildren(el('rect',{class:'dg-box',x,y,width:w,height:hh,rx:12}));
    g.append(el('path',{class:'dg-cap',d:`M${x},${y+40}V${y+12}q0-12 12-12h${w-24}q12 0 12 12v28Z`}));
    g.append(el('text',{class:'dg-name',x:x+13,y:y+26},title));
    for (const row of [40,hh-41]) g.append(el('path',{class:'dg-split',d:`M${x+0.5} ${y+row}h${w-1}`}));
    members.forEach((str,i)=>{
      const [type,name]=str.split(/\s+/);const yy=y+63+22*i;
      g.append(el('text',{class:'dg-key',x:x+12,y:yy},`${type.slice(0,1)} ${name}`));
      g.append(el('text',{class:'dg-type',x:w/2-12,y:yy,'text-anchor':'end'},type.slice(1)));
    });
    g.append(el('text',{class:'dg-method',x:x+12,y:y+hh-16},method.replace(/^\+/, '+ ')));
    appear(g,title==='Order'?10:950);
  }
  root.querySelectorAll('.edgePaths path').forEach(x=>appear(x,280));
  root.querySelectorAll('.edgeTerminals').forEach((x,index)=>{
    const text=x.querySelector('text');
    if(text)text.setAttribute('transform',`translate(${[-1,4,-4,4][index]||0},${index%2===0?4:-3})`);
    appear(x,860);
  });
  const b=root.viewBox.baseVal;root.setAttribute('viewBox',`${b.x-14} ${b.y-3} ${b.width+28} ${b.height+6}`);
}
export function styleDiagram(root:SVGSVGElement,sample:Sample){
  root.removeAttribute('style');root.removeAttribute('height');root.setAttribute('width','100%');root.setAttribute('role','img');
  root.setAttribute('aria-label',sample.title);root.classList.add('dg-svg');
  root.querySelectorAll('style').forEach(s=>s.remove());
  root.querySelectorAll('[style]').forEach(n=>n.removeAttribute('style'));
  if(isComplex(sample)) {
    if(sample.id==='flow') styleFulfillment(root);
    else styleAdvanced(root, sample.id);
    return;
  }
  if(sample.id==='flow')setFlow(root);
  if(sample.id==='sequence')setSequence(root);
  if(sample.id==='class')setClass(root);
  for(const edge of root.querySelectorAll<SVGGElement>('.edgeLabel')){
    const label=edge.textContent!.trim();if(!label)continue;
    const w=label.length*15+22;
    edge.replaceChildren(el('rect',{x:-w/2,y:-13,width:w,height:26,rx:7,class:'dg-edge-tag'}),el('text',{class:'dg-edge-text',x:0,y:.5,'text-anchor':'middle','dominant-baseline':'central'},label));
    appear(edge,sample.id==='flow'?900:585);
  }
}

// Route membership belongs to the curated example, not the Mermaid syntax.
const checkNodes = 'Create Check Lock Shop Confirm Pay'.split(' ');
const routes = {
  success: new Set([...checkNodes,'Accept','Brew','Ready','Verify','Done']),
  timeout: new Set([...checkNodes,'Query','Cancel','Release','Closed']),
  refund: new Set([...checkNodes,'Accept','Return','Result','Retry','Manual']),
};
function markRoute(node: SVGElement, ...names:string[]) {
  node.dataset.route = Object.entries(routes).filter(([,nodes])=>names.every(id=>nodes.has(id)))
    .filter(([route])=>!(route==='timeout' && names[0]==='Confirm' && names[1]==='Cancel'))
    .map(([route])=>route).join(' ');
}
function styleFulfillment(root: SVGSVGElement) {
  const when = (y:number)=>Math.round(2100 * y / root.viewBox.baseVal.height);
  for(const group of root.querySelectorAll<SVGGElement>('.nodes > .node')) {
    const title=group.textContent!.trim();
    const id=group.id.split('-').at(-2)!;
    const decision=!!group.querySelector('polygon');
    const box=group.querySelector<SVGGraphicsElement>('.label-container')!.getBBox();
    const w=box.width, h=box.height;
    const outline=decision
      ? el('path',{class:'dg-box dg-choice', d:`M${-w/2+11} ${-h/2}H${w/2-11}Q${w/2-7} ${-h/2} ${w/2-5} ${-h/2+5}L${w/2} 0l-5 ${h/2-5}q-2 5-6 5H${-w/2+11}q-4 0-6-5L${-w/2} 0l5 ${-h/2+5}q2-5 6-5Z`})
      : el('rect',{class:'dg-box',x:-w/2+5,y:-h/2,width:w-10,height:h,rx:12});
    group.replaceChildren(outline);
    boxLabel(group,0,0,title,decision?15:16);
    if(id==='Done')group.classList.add('dg-ok');
    if(id==='Manual')group.classList.add('dg-warn');
    if(id==='Closed')group.classList.add('dg-muted');
    appear(group,when(group.transform.baseVal.consolidate()!.matrix.f));
    markRoute(group,id);
  }
  for(const path of root.querySelectorAll<SVGPathElement>('.edgePaths path')) {
    const [,from,to]=path.dataset.id!.split('_');
    appear(path,when(path.getPointAtLength(0).y)+70);
    markRoute(path,from,to);
  }
  for(const g of root.querySelectorAll<SVGGElement>('.edgeLabel')) {
    const text=g.textContent!.trim();if(!text)continue;
    const [,from,to]=g.querySelector<SVGGElement>('[data-id]')!.dataset.id!.split('_');
    const w=text.length*15+16;
    g.replaceChildren(el('rect',{class:'dg-edge-tag',x:-w/2,y:-13,width:w,height:26,rx:7}),
      el('text',{class:'dg-edge-text',x:0,y:.5,'text-anchor':'middle','dominant-baseline':'central'},text));
    appear(g,when(g.transform.baseVal.consolidate()!.matrix.f));
    markRoute(g,from,to);
  }
}
