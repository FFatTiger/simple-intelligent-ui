import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { InlineCardMessage, ZH_CARD_MESSAGES } from '../../src/react/index.js';
import type { Sample } from './catalog.js';
import { renderPrefix } from './engine.js';
import './stream.css';

const speeds=[1,2,4,.5];
function blockName(prefix:string){
  const stack:string[]=[];
  for(const line of prefix.split('\n')){
    const head=line.trim().split(/\s+/)[0];
    if(head==='alt'||head==='loop'||head==='class')stack.push(head);
    if(head==='end'||head==='}')stack.pop();
  }
  return stack.at(-1);
}

// Only the producer has a cursor into the fixture. A tick may cut a label,
// an arrow or a closing delimiter. The consumer handles newline and EOF.
function useFeed(source:string, speed:number, paused:boolean){
  const [text,receive]=useState('');
  const end=text.length===source.length;
  useEffect(()=>{
    if(end||paused)return;
    let handle=0;
    function deliver(){
      if(!document.hidden){
        const size=1+Math.floor(Math.random()*6);
        receive(prev=>source.slice(0,prev.length+size));
      }
      handle=window.setTimeout(deliver,(42+Math.random()*60)/speed);
    }
    handle=window.setTimeout(deliver,75/speed);
    return ()=>clearTimeout(handle);
  },[end,source,speed,paused]);
  return {text,end};
}

type Result = { svg:string; lines:number; draws:number; waiting:string; done:boolean };
const empty:Result={svg:'',lines:0,draws:0,waiting:'',done:false};
function usePrefix(sample:Sample, text:string, end:boolean){
  const [frame,update]=useState(empty);
  const prefix=end?text:text.slice(0,Math.max(0,text.lastIndexOf('\n')));
  useEffect(()=>{
    const lines=prefix.split('\n').length;
    if(lines<2||prefix.trim().endsWith('direction TB'))return;
    let active=true;
    const waiting=blockName(prefix);
    function hold(){if(active)update(last=>({...last,waiting:end?'渲染未完成':waiting?`等 ${waiting} 闭合`:'等待完整语句',done:end}))}
    // A slow render must never replace a more recent prefix or a new sample.
    renderPrefix(sample,prefix).then(svg=>{
      if(!active)return;
      if(!svg){hold();return;}
      update(last=>({svg,lines,draws:last.draws+1,waiting:'',done:end}));
    },hold);
    return ()=>{active=false};
  },[sample,prefix,end]);
  return frame;
}

function Diagram({frame,fit}:{frame:Result;fit:boolean}){
  const root=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const node=root.current;
    if(!node||!frame.svg)return;
    node.innerHTML=frame.svg;
    const svg=node.querySelector('svg')!;
    const {width,height}=svg.viewBox.baseVal;
    node.style.setProperty('--image-width',`${width}px`);
    node.style.setProperty('--ratio',String(width/height));
    // No predetermined animation or synthetic nodes. Let the user see every layout change.
    const panel=node.parentElement!;
    if(!fit&&panel.scrollHeight>panel.clientHeight)panel.scrollTop=panel.scrollHeight;
  },[frame.svg,fit]);
  return <div className="st-viewport" data-fit={fit} tabIndex={0} aria-label="当前图形">
    {!frame.svg&&<span className="st-empty">等待首条完整语句…</span>}
    <div className="st-image" ref={root}/>
  </div>;
}

function Receiver({sample,speed,cycle,restart}:{sample:Sample;speed:number;cycle:()=>void;restart:()=>void}){
  const [paused,pause]=useState(false);
  const [fit,setFit]=useState(true);
  const {text,end}=useFeed(sample.source,speed,paused);
  const frame=usePrefix(sample,text,end);
  const lines=text.split('\n');
  const source=useRef<HTMLDivElement>(null);
  const playing=!paused&&!frame.done;
  useLayoutEffect(()=>{
    if(source.current&&!paused)source.current.scrollTop=source.current.scrollHeight;
  },[text,paused]);
  const notice=paused?'已暂停':frame.waiting|| (frame.done?'已完成':end?'渲染中':'接收中');
  return <div className="st-wrap" data-complete={frame.done} data-paused={paused} data-received={text.length} data-draws={frame.draws} data-rendered-lines={frame.lines}>
    <div className="st-bar">
      <span className="st-info" data-active={playing}><span/>{notice}</span>
      <button onClick={cycle} aria-label="播放速度">{speed}×</button>
      <button onClick={()=>frame.done?restart():pause(!paused)}>{frame.done?'重播':paused?'继续':'暂停'}</button>
      <button className="st-reset" aria-label="重新开始" title="重新开始" onClick={restart}>
        <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4v6h6M3.4 10A9 9 0 1 1 5 18"/></svg>
      </button>
    </div>
    <div className="st-columns">
      <section className="st-codepane">
        <div className="st-meta"><strong>收到的源码</strong><span>{text.length} 字符</span></div>
        <div className="st-code" ref={source} tabIndex={0} aria-label="已接收的 Mermaid 源码">
          {lines.map((line,i)=><div key={i} data-applied={i<frame.lines} className="st-row"><span>{i+1}</span><code>{line}{i===lines.length-1&&!end&&<i/>}</code></div>)}
        </div>
      </section>
      <section className="st-figure">
        <div className="st-meta"><strong>图形</strong><span>{frame.draws} 次渲染</span><button onClick={()=>setFit(!fit)}>{fit?'原尺寸':'全图'}</button></div>
        <Diagram frame={frame} fit={fit}/>
      </section>
    </div>
  </div>;
}

export function StreamPreview({sample}:{sample:Sample}){
  const [speed,setSpeed]=useState(1);
  const [run,setRun]=useState(0);
  const message=`<card title="${sample.title}" badge="${sample.label}">\nMermaid\n</card>`;
  return <main className="st-page dg-example">
    <InlineCardMessage text={message} messages={ZH_CARD_MESSAGES} renderMarkdown={()=>
      <Receiver key={run} sample={sample} speed={speed} cycle={()=>setSpeed(speeds[(speeds.indexOf(speed)+1)%speeds.length])} restart={()=>setRun(x=>x+1)}/>}/>
  </main>;
}
