import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getDiagram } from './engine.js';
import { animate } from './motion.js';
import type { Sample } from './catalog.js';

const routes = [['all','全部'],['success','正常取餐'],['timeout','支付超时'],['refund','退款重试']] as const;
const marks = {
  zoom:'M5 12h14M12 5v14', shrink:'M5 12h14', replay:'M3 4v6h6M3.4 10A9 9 0 1 1 5 18',
  expand:'M9 4H4v5m0-5 6 6m5 10h5v-5m0 5-6-6', close:'M5 5l14 14M19 5 5 19',
  code:'m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
};
function Mark({name}:{name:keyof typeof marks}) {
  return <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={marks[name]}/></svg>;
}

export function LargeDiagram({sample}:{sample:Sample}) {
  const [art,setArt]=useState('');
  const [route,setRoute]=useState('all');
  const [mode,setMode]=useState<'page'|'modal'>('page');
  const [zoom,setZoom]=useState(0);
  const [run,replay]=useState(0);
  const [source,toggleSource]=useState(false);
  const [error,setError]=useState(false);
  const stage=useRef<HTMLDivElement>(null);
  const panel=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const pointer=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
  const dims=useRef({width:0,height:0});
  const initial=useRef(true);
  const scaleOnPage=useRef(0);
  const modal=mode==='modal';
  useEffect(()=>{
    let current=true;
    getDiagram(sample).then(svg=>{if(current)setArt(svg)}).catch(e=>{console.error(e);if(current)setError(true)});
    return ()=>{current=false};
  },[sample]);
  useLayoutEffect(()=>{
    if(modal&&!dialog.current?.open)dialog.current?.showModal();
    const item=stage.current, container=panel.current;
    if(!item||!container||!art)return;
    item.innerHTML=art;
    const box=item.querySelector('svg')!.viewBox.baseVal;
    dims.current={width:box.width,height:box.height};
    item.style.setProperty('--native',`${box.width}px`);
    if(modal || (!initial.current && run===0))return;
    initial.current=false;
    return animate(item);
  },[art,mode,run]);
  function resize(value:number){
    const node=panel.current,figure=stage.current;
    if(!node||!figure)return;
    const center=(node.scrollLeft+node.clientWidth/2)/Math.max(1,node.scrollWidth);
    const location=(node.scrollTop+node.clientHeight/2)/Math.max(1,node.scrollHeight);
    const wasTop=node.scrollTop<4;
    setZoom(value);
    requestAnimationFrame(()=>{
      node.scrollLeft=Math.max(0,center*node.scrollWidth-node.clientWidth/2);
      node.scrollTop=wasTop?0:Math.max(0,location*node.scrollHeight-node.clientHeight/2);
    });
  }
  function openViewer(){scaleOnPage.current=zoom;setZoom(1);setMode('modal')}
  const toolbar=<div className="big-tools">
    <button aria-pressed={zoom===0} onClick={()=>resize(0)}>全图</button>
    <button aria-pressed={zoom===1} onClick={()=>resize(1)}>原尺寸</button>
    <span className="big-space"/>
    <button aria-label="缩小" disabled={!zoom} onClick={()=>resize(zoom<=1?0:zoom-.25)}><Mark name="shrink"/></button>
    <button aria-label="放大一级" disabled={zoom>=2.5} onClick={()=>resize(zoom?zoom+.25:1)}><Mark name="zoom"/></button>
    {!modal&&<button aria-label="重播" title="重播" disabled={!art} onClick={()=>{panel.current?.scrollTo(0,0);replay(x=>x+1)}}><Mark name="replay"/></button>}
    <button aria-label={modal?'关闭':'放大'} title={modal?'关闭':'放大'} onClick={()=>modal?dialog.current?.close():openViewer()}><Mark name={modal?'close':'expand'}/></button>
  </div>;
  const filters=sample.id==='flow'&&<div className="big-routes" aria-label="跟踪订单路径">
    {routes.map(([id,text])=><button key={id} aria-pressed={route===id} onClick={()=>setRoute(id)}>{text}</button>)}
  </div>;
  const scene=<><div className="big-bar">{filters}{toolbar}</div>
    <div className="big-scroll" aria-label={sample.title} tabIndex={0} ref={panel} data-fit={zoom===0}
      onPointerDown={e=>{
        const node=e.currentTarget;
        if(e.pointerType!=='mouse'||e.button!==0||(node.scrollWidth<=node.clientWidth &&node.scrollHeight<=node.clientHeight))return;
        node.setPointerCapture(e.pointerId);
        pointer.current={id:e.pointerId,x:e.clientX,y:e.clientY,left:node.scrollLeft,top:node.scrollTop};
      }}
      onPointerMove={e=>{const pos=pointer.current;if(pos?.id===e.pointerId){e.currentTarget.scrollLeft=pos.left+pos.x-e.clientX;e.currentTarget.scrollTop=pos.top+pos.y-e.clientY}}}
      onLostPointerCapture={()=>{pointer.current=null}}>
      <div className="dg-stage" ref={stage} style={{width:zoom?`calc(var(--native) * ${zoom})`:'min(100%,var(--native))'}}/>
    </div></>;
  if(error)return <pre className="dg-src">{sample.source}</pre>;
  return <div className="dg-chart dg-big" data-sample={sample.id} data-route={route} aria-busy={!art}>
    {!modal&&scene}
    <div className="dg-controls"><button aria-expanded={source} onClick={()=>toggleSource(x=>!x)}><Mark name="code"/>{source?'收起源码':'Mermaid 源码'}</button></div>
    {source&&<pre tabIndex={0} className="dg-src"><code>{sample.source}</code></pre>}
    <dialog className="dg-viewer" aria-label={sample.title} ref={dialog} onClose={()=>{setZoom(scaleOnPage.current);setMode('page')}}>{modal&&scene}</dialog>
  </div>;
}
