import { ease, glyph, transfer, type Shape } from '../../src/react/particle-shapes.js';

const seed: Shape = {
  width: 15, radius: .76,
  dots: Array.from({length:35},(_,i)=>({ x: (Math.floor(i/5)-3)*2.3, y:(i%5-2)*2.3 })),
};

// The same point-to-glyph transition used in streamed cards, placed over the
// measured SVG text. The SVG is always the final, selectable content.
export function animate(container: HTMLElement) {
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches||!container.animate)return;
  const animations:Animation[]=[];
  const canvas=document.createElement('canvas');
  const ctx=canvas.getContext('2d');
  const bounds=container.getBoundingClientRect();
  const dpr=Math.min(devicePixelRatio,2);
  const labels=Array.from(container.querySelectorAll<SVGTextElement>('.dg-label,.dg-name,.messageText')).flatMap(label=>{
    if(!ctx)return [];
    const start=Number(label.closest('[data-appear]')?.getAttribute('data-appear'));
    const br=label.getBoundingClientRect();const style=getComputedStyle(label);
    const size=parseFloat(style.fontSize)*(label.getScreenCTM()?.a||1);
    if(!br.width||!br.height||!size)return [];
    const target=glyph(label.textContent||'',size,style.fontFamily,'0px',Math.ceil(br.width)+1,style.fontWeight);
    if(!target.dots.length)return [];
    const end=start+560;
    animations.push(label.animate([{opacity:0},{opacity:1}],{delay:start+347,duration:190,fill:'backwards'}));
    return [{x:br.x+br.width/2-bounds.x,y:br.y+br.height/2-bounds.y,start,end,target}];
  });
  for(const el of container.querySelectorAll<SVGGraphicsElement>('[data-appear]')) {
    const delay=Number(el.dataset.appear);
    const edge=el.matches('.edgePaths path,.messageLine0,.messageLine1,.actor-line');
    const timing={delay,duration:edge?380:340,fill:'backwards' as const,easing:'cubic-bezier(.24,.68,.3,1)'};
    if(edge && el instanceof SVGGeometryElement && !el.matches('.messageLine1,.actor-line')) {
      const length=el.getTotalLength();
      animations.push(el.animate([{opacity:0,strokeDasharray:`0 ${length}`},{opacity:1,strokeDasharray:`${length} ${length}`}],timing));
    } else if(!el.matches('.messageText')||!labels.length){
      animations.push(el.animate([{opacity:0,translate:edge?'0 0':'0 5px'},{opacity:1,translate:'0 0'}],timing));
    }
  }
  let frame=0;
  if(ctx&&labels.length){
    canvas.setAttribute('aria-hidden','true');canvas.width=Math.ceil(bounds.width*dpr);canvas.height=Math.ceil(bounds.height*dpr);
    canvas.className='dg-dots';container.append(canvas);
    const started=performance.now();
    function draw(time:number){
      const elapsed=time-started;
      if(!ctx||!labels.some(l=>l.end>elapsed)){canvas.remove();return;}
      ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,bounds.width,bounds.height);
      ctx.fillStyle=getComputedStyle(container).color;
      for(const sprite of labels){
        const t=(elapsed-sprite.start)/560;
        if(t<=0||t>=1)continue;
        ctx.save();ctx.translate(sprite.x,sprite.y);
        transfer(ctx,seed,sprite.target,(t-.05)/.59,-sprite.target.width*.36,ease(t/.14)*(1-ease((t-.62)/.35)));
        ctx.restore();
      }
      frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }
  const stop=()=>{cancelAnimationFrame(frame);canvas.remove();animations.forEach(a=>a.cancel())};
  motion.addEventListener('change',stop);window.addEventListener('resize',stop);
  return ()=>{stop();motion.removeEventListener('change',stop);window.removeEventListener('resize',stop)};
}
