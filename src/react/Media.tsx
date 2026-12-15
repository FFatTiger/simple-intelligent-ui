import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { safeHttps } from "../semantic.js";
import {useBeforePaint, useMotion, usePart, usePortalTheme} from "./theme.js";
import { CardIcon } from "./icons.js";
import type { createMessageLookup } from "./messages.js";

type Message = ReturnType<typeof createMessageLookup>;
type Image = { src: string; alt: string };
type Gallery = { images: Image[]; msg: Message; enabled: boolean };

/** What a host receives when it takes over image previews: the gallery the image belongs to and which one was opened. */
export type CardImageOpen = { images: ReadonlyArray<{ src: string; alt: string }>; index: number; trigger: HTMLElement };
type OpenImage = (detail: CardImageOpen) => void;
const ImageAccess=createContext<{click:boolean; allowed:ReadonlySet<string>; grant:(url:string)=>void; openImage?:OpenImage}>({click:false,allowed:new Set(),grant:()=>{}});
export function MediaPolicy({click,openImage,children}:{click:boolean;openImage?:OpenImage;children:ReactNode}) {
  const [allowed,set]=useState(new Set<string>());
  return <ImageAccess.Provider value={{click,allowed,grant:url=>set(prev=>new Set([...prev,url])),openImage}}>{children}</ImageAccess.Provider>;
}
export const useImagePolicy=()=>useContext(ImageAccess).click;
function useGate(image:Image|undefined,msg:Message,enabled=true) {
  const {click,allowed,grant}=useContext(ImageAccess);
  if(!click || !image || !safeHttps(image.src))return null;
  const url=new URL(image.src);
  if(allowed.has(url.href))return null;
  return <button type="button" className="hc-image-gate" disabled={!enabled} onClick={ev=>{ev.stopPropagation();
    ev.currentTarget.closest('.hc-lightbox')?.querySelector<HTMLButtonElement>('.hc-close-preview')?.focus({preventScroll:true});
    if(safeHttps(image.src))grant(url.href)}}>
    <span>{image.alt}</span><small>{url.host}</small><strong>{msg('loadImage')}</strong>
  </button>;
}
function CardImage({ image: { src, alt }, msg, large = false, more = 0 }: { image: Image; msg: Message; large?: boolean; more?: number }) {
  const [status, set] = useState<"loading" | "ready" | "failed">("loading");
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) set("ready");
  }, []);
  const count = more > 0 && <span className="hc-img-more">+{more}</span>;
  if (status === "failed" || !safeHttps(src)) {
    const error = <span className="hc-img-error"><CardIcon name="image" size={20} />{msg("imageFailed")}{!more && ` ${alt}`}</span>;
    // Keep the entire tile clickable, but reserve a separate row for the count.
    return more ? <span className="hc-img-failure" title={alt}>{error}{count}</span> : error;
  }
  return <>
    <img ref={ref} className={`hc-media-img ${status}`} src={src} alt={alt} referrerPolicy="no-referrer"
      loading={large ? "eager" : "lazy"} decoding="async" onLoad={() => set("ready")} onError={() => set("failed")} />
    {count}
  </>;
}

function Lightbox({ images, msg, initial, trigger, close }: Omit<Gallery, "enabled"> & { initial: number; trigger: HTMLElement; close: () => void }) {
  const [index, select] = useState(initial);
  const [changed, setChanged] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const lightbox=usePortalTheme('lightbox',root,trigger,'hc-lightbox');
  useEffect(() => {
    const el = root.current!;
    const fallback = trigger.closest(".hc")?.querySelector<HTMLElement>(".qt");
    const siblings = Array.from(document.body.children).filter((e): e is HTMLElement => e !== el && e instanceof HTMLElement && !e.hasAttribute("inert"));
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    siblings.forEach(e => e.setAttribute("inert", ""));
    el.querySelector("button")?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = overflow;
      siblings.forEach(e => e.removeAttribute("inert"));
      (trigger.isConnected ? trigger : fallback)?.focus({ preventScroll: true });
    };
  }, [trigger]);
  const move = (delta: number) => {
    const next = index + delta;
    if (next < 0 || next >= images.length) return;
    // Transfer focus before disabling an endpoint arrow, or Escape and Tab
    // will be sent to the document instead of the dialog.
    if (next === 0 || next === images.length - 1) {
      root.current?.querySelector<HTMLButtonElement>(".hc-close-preview")?.focus({ preventScroll: true });
    }
    setChanged(true);
    select(next);
  };
  const image = images[index];
  const gate=useGate(image,msg);
  if (!image || typeof document === "undefined") return null;
  return createPortal(<div ref={root} {...lightbox} role="dialog" data-changed={changed || undefined} aria-modal="true" aria-label={image.alt || msg("viewImage")} data-siu-gesture=""
    onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}
    onClick={e => { e.stopPropagation(); if (e.target === e.currentTarget) close(); }}
    onKeyDown={e => {
      e.stopPropagation();
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") move(-1);
      if (e.key === "ArrowRight") move(1);
      if (e.key === "Tab") {
        const buttons = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)"));
        const pos = buttons.indexOf(document.activeElement as HTMLButtonElement);
        e.preventDefault();
        buttons[(pos + (e.shiftKey ? -1 : 1) + buttons.length) % buttons.length]?.focus();
      }
    }}>
    <button type="button" className="hc-close-preview" aria-label={msg("closePreview")} onClick={close}><CardIcon name="close" /></button>
    {gate??<CardImage key={image.src} image={image} msg={msg} large />}
    <div className="hc-img-nav">
      <button type="button" aria-label={msg("previousImage")} disabled={!index} onClick={() => move(-1)}>‹</button>
      <span aria-live="polite">{index + 1}/{images.length} · {image.alt}</span>
      <button type="button" aria-label={msg("nextImage")} disabled={index === images.length - 1} onClick={() => move(1)}>›</button>
    </div>
  </div>, document.body);
}

function Preview({ images, msg, enabled, index, className, more = 0, children }: Gallery & { index: number; className: string; more?: number; children?: ReactNode }) {
  const [trigger, open] = useState<HTMLElement | null>(null);
  const { openImage } = useContext(ImageAccess);
  const image = images[index];
  const gate=useGate(image,msg,enabled);
  if(gate)return gate;
  if (!image) return null;
  const start = more ? 4 : index;
  return <>
    <button type="button" className={`hc-preview ${className}`} disabled={!enabled || !safeHttps(images[start]?.src)}
      aria-label={more ? msg("moreImages", { count: more }) : `${msg("viewImage")} · ${image.alt}`} aria-haspopup="dialog"
      onClick={e => {
        e.stopPropagation();
        if (!safeHttps(images[start]?.src)) return;
        // A host viewer gets the whole gallery (only the HTTPS images) and replaces the built-in lightbox.
        if (openImage) {
          const safe = images.filter(image => safeHttps(image.src));
          openImage({ images: safe, index: Math.max(0, safe.indexOf(images[start]!)), trigger: e.currentTarget });
        } else open(e.currentTarget);
      }}>
      <CardImage image={image} key={image.src} msg={msg} more={more} />
      {children}
    </button>
    {trigger && <Lightbox images={images} initial={start} msg={msg} trigger={trigger} close={() => open(null)} />}
  </>;
}
export function ImageGroup(props: Gallery & { thumb?: boolean; streaming?: boolean }) {
  const part=usePart();
  const count = props.images.length;
  if (count === 1 && !props.streaming) return <Preview {...props} index={0} className={props.thumb ? "hc-item-thumb" : "hc-img"} />;
  return <div {...part("collage","hc-collage")} data-count={count}>{props.images.slice(0, 4).map((_, i) =>
    <Preview key={i} {...props} index={i} className={count === 1 ? "hc-img" : "hc-tile"} more={i === 3 ? count - 4 : 0} />)}</div>;
}

// Align the leading slide with the native snap inset so the previous arrow
// rests over the exposed edge, clear of the slide title.
function slideStops(track: HTMLElement) {
  const inset = parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0;
  return Array.from(track.children, child => Math.max(0, (child as HTMLElement).offsetLeft - inset));
}

export function Carousel({ selected, render, ...props }: Gallery & { selected: number; render: (i: number, cover: (source: string) => ReactNode) => ReactNode }) {
  const part=usePart();
  const track = useRef<HTMLDivElement>(null);
  const { interactions } = useMotion();
  const animated = interactions.enabled && interactions.duration > 0;
  useBeforePaint(() => {
    const el = track.current;
    if (!animated && el) el.scrollTo?.({ left: el.scrollLeft, behavior: "instant" });
  }, [animated]);
  const [at, setAt] = useState({ index: 0, start: true, end: false });
  const { images, enabled, msg } = props;
  const sync = () => {
    const el = track.current;
    if (!el) return;
    const left = el.scrollLeft;
    const max = el.scrollWidth - el.clientWidth;
    const end = left >= max - 1;
    const positions = slideStops(el);
    const index = end && max > 1 ? positions.length - 1 : positions.reduce((best, pos, i) => Math.abs(pos - left) < Math.abs(positions[best] - left) ? i : best, 0);
    setAt({ index, start: left < 1, end });
  };
  const scroll = (left: number, smooth = true) => {
    const el = track.current;
    if (!el) return;
    el.scrollTo({ left, behavior: smooth && animated ? "smooth" : "instant" });
  };
  const jump = (delta: number) => {
    const el = track.current!;
    const positions = slideStops(el);
    const i = delta > 0 ? positions.findIndex(x => x > el.scrollLeft + 1) : positions.findLastIndex(x => x < el.scrollLeft - 1);
    if (i >= 0) scroll(positions[i]);
  };
  useEffect(() => {
    const el = track.current!;
    if (selected >= 0) scroll(slideStops(el)[selected] ?? 0, false);
    sync();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(sync);
    observer.observe(el);
    return () => observer.disconnect();
  }, [selected, images.length]);
  return <div {...part("carousel","hc-carousel")}>
    <div className="hc-carousel-stage" data-siu-gesture="" onPointerDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()}>
      <div ref={track} className="hc-track" onScroll={sync}>
        {images.map((_, i) => <div key={i} className="hc-slide">{render(i, source => <Preview {...props} index={i} className="hc-cover">
          {source && <span className="hc-credit">{source}</span>}
        </Preview>)}</div>)}
      </div>
      <button className="hc-carousel-arrow hc-carousel-prev" type="button" aria-label={msg("previousImage")}
        disabled={!enabled || at.start} onClick={e => { e.stopPropagation(); jump(-1); }}>
        <CardIcon name="down" size={20} w={2} />
      </button>
      <button className="hc-carousel-arrow hc-carousel-next" type="button" aria-label={msg("nextImage")}
        disabled={!enabled || at.end} onClick={e => { e.stopPropagation(); jump(1); }}>
        <CardIcon name="down" size={20} w={2} />
      </button>
    </div>
    <div className="hc-img-nav"><span aria-live="polite">{at.index + 1}/{images.length}</span></div>
  </div>;
}
