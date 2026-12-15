import { isComplex, type Sample } from './catalog.js';
import { styleDiagram } from './render.js';

declare const mermaid: {
  initialize(options: object):void;
  parse(source:string,opts:{suppressErrors:true}):Promise<unknown>;
  render(id:string, source:string):Promise<{svg:string}>;
};
let initialized=false;
const diagrams=new Map<string,Promise<string>>();
// The only allowed inputs are the bundled, reviewed examples, never arbitrary Markdown.
function initialize(){
  if(!initialized) {
    mermaid.initialize({startOnLoad:false,securityLevel:'strict',htmlLabels:false,look:'classic',theme:'base',
      fontFamily:'Arial, Noto Sans CJK SC, sans-serif',themeVariables:{fontSize:'15px'},
      flowchart:{htmlLabels:false,nodeSpacing:64,rankSpacing:42,padding:15},
      sequence:{actorMargin:55,width:98,height:44,boxMargin:12,mirrorActors:false,messageMargin:44},
      class:{nodeSpacing:64,rankSpacing:64,htmlLabels:false}});
    initialized=true;
  }
}

function decorate(svg:string,sample:Sample, live=false) {
    const stage=document.createElement('div');
    stage.style.cssText='position:absolute;visibility:hidden;pointer-events:none;inset:0 auto auto 0;width:620px';
    stage.innerHTML=svg;
    document.body.append(stage);
    try {
      const root=stage.querySelector('svg')!;
      styleDiagram(root,sample);
      if(live) {
        // A single early node should keep its normal size, even before the
        // stream has supplied the rest of the graph. No final layout is read.
        const box=root.viewBox.baseVal;
        const min=isComplex(sample)?576:sample.id==='class'?375:416;
        if(box.width<min)root.setAttribute('viewBox',`${box.x-(min-box.width)/2} ${box.y} ${min} ${box.height}`);
      }
      return root.outerHTML;
    }
    finally{stage.remove()}
}

export function getDiagram(sample:Sample) {
  const key=(isComplex(sample)?'advanced':'basic')+sample.id;
  initialize();
  const prev=diagrams.get(key);if(prev)return prev;
  const rendered=mermaid.render('siu'+key,sample.source).then(({svg})=>decorate(svg,sample));
  diagrams.set(key,rendered);return rendered;
}

let serial = 0;
// Keep the streaming renderer separate from the complete-example cache. Only
// newline-delimited prefixes of the local fixtures reach the diagram engine.
export async function renderPrefix(sample:Sample, source:string) {
  if (!source || !sample.source.startsWith(source) ||
      (source.length < sample.source.length && sample.source[source.length] !== '\n')) {
    throw new Error('Unexpected sample prefix');
  }
  initialize();
  if (!await mermaid.parse(source,{suppressErrors:true})) return null;
  const id='siuprefix'+(++serial);
  try {
    const {svg}=await mermaid.render(id,source);
    return decorate(svg,sample,true);
  } finally {
    document.getElementById('d'+id)?.remove();
  }
}
