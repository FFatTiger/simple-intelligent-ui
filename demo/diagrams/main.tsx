import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '../../styles.css';
import '../demo.css';
import './preview.css';
import { InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { Logo, useTheme } from '../Preferences.js';
import { samples } from './examples.js';
import { getDiagram } from './engine.js';
import { animate } from './motion.js';

import { complex, isComplex, type Sample } from './catalog.js';
import { LargeDiagram } from './Viewer.js';
import { StreamPreview } from './StreamPreview.js';
const paths = {
  sun: 'M16.5 12a4.5 4.5 0 1 1-9 0 4.5 4.5 0 1 1 9 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon: 'M20.8 14A9 9 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z',
  replay: 'M3 4v6h6M3.4 10A9 9 0 1 1 5 18',
  code: 'm7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18',
  expand: 'M9 4H4v5m0-5 6 6m5 10h5v-5m0 5-6-6',
  close: 'M5 5l14 14M19 5 5 19', plus: 'M5 12h14M12 5v14', minus: 'M5 12h14',
};
function Icon({name}:{name:keyof typeof paths}) {
  return <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

function Chart({sample}:{sample:Sample}) {
  const [source,setSource]=useState(false);
  const [zoom,setZoom]=useState(1);
  const [open,setOpen]=useState(false);
  const [art,setArt]=useState('');
  const [error,setError]=useState(false);
  const [run,setRun]=useState(0);
  const view=useRef<HTMLDivElement>(null);
  const modal=useRef<HTMLDialogElement>(null);
  const skipReplay=useRef(false);
  useEffect(()=>{
    let live=true;
    getDiagram(sample).then(svg=>{if(live)setArt(svg)}).catch(e=>{console.error(e);if(live)setError(true)});
    return ()=>{live=false};
  },[sample]);
  useLayoutEffect(()=>{
    if(!view.current || !art)return;
    view.current.innerHTML=art;
    if (open || skipReplay.current) {skipReplay.current = open;return;}
    return animate(view.current);
  },[run,art,open]);
  useLayoutEffect(()=>{if(open && !modal.current?.open)modal.current?.showModal();},[open]);
  const artwork=<div className="dg-stage" style={open?{width:`${zoom*100}%`}:undefined} ref={view}/>;
  if(error)return <pre className="dg-src">{sample.source}</pre>;
  return <div className="dg-chart" data-sample={sample.id}>
    <div className="dg-art" aria-busy={!art}>{!open&&artwork}</div>
    <div className="dg-controls">
      <button aria-expanded={source} onClick={()=>setSource(!source)}><Icon name="code"/>{source?'收起源码':'Mermaid 源码'}</button>
      <button title="重播" aria-label="重播" disabled={!art} onClick={()=>setRun(r=>r+1)}><Icon name="replay"/></button>
      <button title="放大" aria-label="放大" disabled={!art} onClick={()=>{setZoom(1);setOpen(true)}}><Icon name="expand"/></button>
    </div>
    {source&&<pre tabIndex={0} className="dg-src"><code>{sample.source}</code></pre>}
    <dialog className="dg-viewer" ref={modal} aria-label={sample.title} onClose={()=>setOpen(false)}>
      <header><strong>{sample.title}</strong>
        <button aria-label="缩小" disabled={zoom<=1} onClick={()=>setZoom(zoom-.5)}><Icon name="minus"/></button>
        <button aria-label="还原" onClick={()=>setZoom(1)}>{zoom*100}%</button>
        <button aria-label="放大一级" disabled={zoom>=3} onClick={()=>setZoom(zoom+.5)}><Icon name="plus"/></button>
        <button aria-label="关闭" onClick={()=>modal.current?.close()}><Icon name="close"/></button>
    </header>
      <div className="dg-scroll">{open&&artwork}</div>
    </dialog>
  </div>;
}
function Example({sample}:{sample:Sample}) {
  const fence='```mermaid\n'+sample.source+'\n```';
  const message=`<card title="${sample.title}" badge="${sample.label}">\n${fence}\n</card>`;
  return <article className="dg-example">
    <div className="d-user">{sample.prompt}</div>
    <div className="d-reply"><InlineCardMessage text={message} messages={ZH_CARD_MESSAGES} renderMarkdown={({text})=>text.trim()!==fence?<span>{text}</span>:isComplex(sample)?<LargeDiagram sample={sample}/>:<Chart sample={sample}/>}/></div>
  </article>;
}
function App(){
  const [theme,toggleTheme]=useTheme();
  const [advanced,setAdvanced]=useState(()=>new URLSearchParams(location.search).get('level')!=='basic');
  const [stream,setStream]=useState(()=>new URLSearchParams(location.search).get('mode')!=='preview');
  const [selected,setSelected]=useState(()=>samples.findIndex(s=>s.id===location.hash.slice(1)));
  const [small,setSmall]=useState(()=>matchMedia('(max-width: 1050px)').matches);
  useEffect(()=>{const mq=matchMedia('(max-width: 1050px)');const f=()=>setSmall(mq.matches);mq.addEventListener('change',f);return()=>mq.removeEventListener('change',f)},[]);
  const active=(small||advanced||stream)&&selected===-1?0:selected;
  const list=advanced?complex:samples;
  return <div className="dg-page">
    <header className="dg-top">
      <div className="d-brand"><Logo/>simple-intelligent-ui</div>
      <nav aria-label="图示类型">
        {!small&&!advanced&&!stream&&<button aria-pressed={active===-1} onClick={()=>setSelected(-1)}>全部</button>}
        {samples.map((s,i)=><button aria-pressed={active===i} key={s.id} onClick={()=>setSelected(i)}>{s.label}</button>)}
      </nav>
      <div className="dg-opts">
        <div className="dg-level" aria-label="示例难度">
          <button aria-pressed={!advanced} onClick={()=>setAdvanced(false)}>基础</button>
          <button aria-pressed={advanced} onClick={()=>setAdvanced(true)}>进阶</button>
        </div>
        <button className="dg-theme" aria-label={theme==='dark'?'浅色模式':'深色模式'} onClick={toggleTheme}><Icon name={theme==='dark'?'sun':'moon'}/></button>
      </div>
    </header>
    <div className="st-switch" aria-label="渲染模式">
      <button aria-pressed={stream} onClick={()=>setStream(true)}>流式模拟</button>
      <button aria-pressed={!stream} onClick={()=>setStream(false)}>完整图示</button>
    </div>
    {stream?<StreamPreview sample={list[active]} key={(advanced?'large-':'small-')+active}/>:<main className={advanced?'dg-expanded':active<0?'dg-all':'dg-single'}>{list.map((s,i)=>active<0||active===i?<Example sample={s} key={(advanced?'large-':'small-')+s.id}/>:null)}</main>}
  </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
