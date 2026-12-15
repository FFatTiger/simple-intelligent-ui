import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import { isComplex, type Sample } from './catalog.js';
import { renderPrefix } from './engine.js';
import { mountLiveDiagram } from './live-motion.js';
import './stream.css';

const speeds=[1,2,4,.5];

// Replay the original fixture at an uneven cadence. The consumer sees just the
// emitted text and only attempts a render on a line boundary or at EOF.
function useFeed(sample:Sample, speed:number, paused:boolean){
  const [text,receive]=useState('');
  const source=sample.source;
  const end=text.length===source.length;
  useEffect(()=>{
    if(end||paused)return;
    let handle=0;
    function deliver(){
      if(!document.hidden){
        const size=1+Math.floor(Math.random()*(isComplex(sample)?8:5));
        receive(prev=>source.slice(0,prev.length+size));
      }
      handle=window.setTimeout(deliver,(isComplex(sample)?35+Math.random()*48:67+Math.random()*58)/speed);
    }
    handle=window.setTimeout(deliver,75/speed);
    return ()=>clearTimeout(handle);
  },[end,sample,source,speed,paused]);
  return {text,end};
}

const first={svg:'',lines:0,draws:0,done:false,failed:false};
function usePrefix(sample:Sample,text:string,end:boolean){
  const [frame,update]=useState(first);
  const prefix=end?text:text.slice(0,Math.max(0,text.lastIndexOf('\n')));
  useEffect(()=>{
    const lines=prefix.split('\n').length;
    if(lines<2||prefix.trim().endsWith('direction TB'))return;
    let active=true;
    function hold(){if(active&&end)update(last=>({...last,done:true,failed:true}))}
    renderPrefix(sample,prefix).then(svg=>{
      if(!active)return;
      if(!svg){hold();return;}
      update(last=>({svg,lines,draws:last.draws+1,done:end,failed:false}));
    },hold);
    return ()=>{active=false};
  },[sample,prefix,end]);
  return frame;
}

function LiveCard({sample,speed,cycle,restart}:{sample:Sample;speed:number;cycle:()=>void;restart:()=>void}) {
  const [paused,pause]=useState(false);
  const [showCode,show]=useState(false);
  const {text,end}=useFeed(sample,speed,paused);
  const frame=usePrefix(sample,text,end);
  const streaming=!frame.done;
  const pre=useRef<HTMLPreElement>(null);
  const [stage]=useState(()=>{
    const el=document.createElement('div');
    el.className='dg-stage live-stage';
    return el;
  });
  const renderer=useRef<ReturnType<typeof mountLiveDiagram>|null>(null);
  // CardView hands the stream to its settled instance at close. Transfer the
  // existing SVG with its live canvas and timeline across that hand-off.
  // Attach before CardView measures its body. In particular, the last `end`
  // can make a large sequence fragment valid at the exact instant of close.
  const applied=useRef('');
  const attach=useCallback((slot:HTMLDivElement|null)=>{
    if(!slot)return;
    if(stage.parentElement!==slot)slot.append(stage);
    const live=renderer.current??=mountLiveDiagram(stage);
    if(frame.svg&&applied.current!==frame.svg){
      live.update(frame.svg);
      applied.current=frame.svg;
    }
  },[stage,frame.svg]);
  useLayoutEffect(()=>()=>{
    renderer.current?.dispose();
    renderer.current=null;
    applied.current='';
  },[]);
  useLayoutEffect(()=>{
    if(pre.current && !paused)pre.current.scrollTop=pre.current.scrollHeight;
  },[text,paused,showCode]);
  const message=`<card title="${sample.title}" badge="${sample.label}">\n\x60\x60\x60mermaid\n${text}${streaming?'':'\n```\n</card>'}`;
  const playing=!paused&&streaming;
  return <section className="d-play live-play" data-streaming={streaming} data-example-id={sample.id} data-motion="signature" data-complete={frame.done} data-paused={paused} data-received={text.length} data-draws={frame.draws} data-rendered-lines={frame.lines}>
    <div className="d-preview-stage">
      <div className="d-stage-wrap"><div className="d-conversation">
        <p className="d-user">{sample.prompt}</p>
        <div className="d-reply" aria-busy={streaming}>
          <InlineCardMessage text={message} streaming={streaming} messages={ZH_CARD_MESSAGES}
            renderMarkdown={()=> <div className="dg-chart live-slot" data-sample={sample.id} ref={attach}/>} />
        </div>
      </div></div>
      {frame.failed&&<p role="alert">这段图示没能完整渲染，可展开源码查看。</p>}
      <div className="d-banner-nav" role="group" aria-label="流式播放">
        <button type="button" className="d-play-toggle" aria-label={frame.done?'重播':paused?'继续':'暂停'} title={frame.done?'重播':paused?'继续':'暂停'} onClick={()=>frame.done?restart():pause(!paused)}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d={playing?'M4.5 3.2h2.3v9.6H4.5zM9.2 3.2h2.3v9.6H9.2z':'M5.2 3.2 12.6 8 5.2 12.8z'}/></svg>
        </button>
        <button className="live-speed" onClick={cycle} aria-label="播放速度" title="播放速度">{speed}×</button>
        <button aria-label="重新开始" title="重新开始" onClick={restart}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4v6h6M3.4 10A9 9 0 1 1 5 18"/></svg>
        </button>
        <button className="d-list" aria-label="Mermaid 源码" title="Mermaid 源码" aria-expanded={showCode} onClick={()=>show(x=>!x)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m7 7-5 5 5 5m10-10 5 5-5 5m-3-14-4 18"/></svg>
        </button>
      </div>
      {showCode&&<pre ref={pre} className="d-snippet live-source" tabIndex={0}><code>{text}</code></pre>}
    </div>
  </section>;
}

export function StreamPreview({sample}:{sample:Sample}){
  const [speed,setSpeed]=useState(1);
  const [run,setRun]=useState(0);
  return <main className="live-page" data-size={isComplex(sample)?'advanced':'basic'}>
    <LiveCard key={run} sample={sample} speed={speed} cycle={()=>setSpeed(speeds[(speeds.indexOf(speed)+1)%speeds.length])} restart={()=>setRun(x=>x+1)}/>
  </main>;
}
