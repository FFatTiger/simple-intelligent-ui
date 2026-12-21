import { useRef, type RefObject } from "react";
import { defaultEasing, defaultSpring, playbackTime, type ResolvedCardMotion } from "./motion.js";
import { prefersReducedMotion, useBeforePaint } from "./theme.js";

// Precompute a bounded spring for the Web Animations timeline. The final part
// converges even for a deliberately underdamped spring. No persistent height or
// overflow styles to recover after a preference change, unmount or tab freeze.
export function springFrames(from: number, to: number, { stiffness, damping }: ResolvedCardMotion["growth"]) {
  let x = 0, v = 0;
  return Array.from({ length: 61 }, (_, i) => {
    if (i) for (let n = 0; n < 2; n++) {
      v += (stiffness * (1 - x) - damping * v) * 0.0075;
      x += v * 0.0075;
    }
    const tail = Math.max(0, (i - 42) / 18);
    const progress = x + (1 - x) * tail * tail * (3 - 2 * tail);
    return `${Math.max(0, from + (to - from) * progress)}px`;
  });
}

type Size = { width: number; height: number };
function observeGrowth(card: HTMLElement, previous: Size, motion: ResolvedCardMotion, streaming: boolean) {
  const { growth, speed, intensity, preset, easing } = motion;
  const duration = playbackTime(growth.duration, speed);
  let animation: Animation | undefined;
  let observer: ResizeObserver | undefined;
  let target = 0;
  const stop = () => {
    observer?.disconnect();
    animation?.cancel();
    animation = undefined;
  };
  const sync = () => {
    if (!card.isConnected || prefersReducedMotion() || card.style.height) return stop();
    // An important value wins over the animation during measurement. The
    // original timeline continues if the target is unchanged between tokens.
    const old = animation;
    const visible = old ? card.getBoundingClientRect().height : previous.height;
    if (old) card.style.setProperty("height", "auto", "important");
    const { height, width } = card.getBoundingClientRect();
    if (old) card.style.removeProperty("height");
    const resized = previous.width && Math.abs(width - previous.width) > 2;
    previous.width = width;
    if (!height || resized) {
      old?.cancel();
      animation = undefined;
      previous.height = target = height;
      return;
    }
    if (old && Math.abs(target - height) < 0.5) return;
    old?.cancel();
    animation = undefined;
    target = height;
    const from = visible || Math.min(height, Math.max(36, height * (1 - 0.48 * intensity)));
    previous.height = height;
    if (Math.abs(from - height) < 0.5) return;
    // Explicit spring tuning also opts a custom growth effect into physics.
    const spring = preset === "signature" || growth.stiffness !== defaultSpring.stiffness || growth.damping !== defaultSpring.damping;
    const heights = spring ? springFrames(from, height, growth) : [`${from}px`, `${height}px`];
    animation = card.animate({ height: heights, overflow: ["hidden", "hidden"] }, {
      duration, easing: spring && easing === defaultEasing ? "linear" : easing,
    });
    animation.onfinish = event => {
      if (event.target === animation) {
        animation = undefined;
        if (!streaming) {
          observer?.disconnect();
          observer = undefined;
        }
      }
    };
  };
  sync();
  // Track asynchronous content changes while live, or until a closing growth
  // animation finishes so late renders (such as Mermaid diagrams) expand
  // smoothly instead of clipping at a stale target height.
  const body = card.querySelector(":scope > .hc-elements");
  if ((streaming || animation) && body && typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(sync);
    observer.observe(body);
  }
  return {
    sync,
    stop() {
      if (animation && card.isConnected) previous.height = card.getBoundingClientRect().height;
      stop();
    },
  };
}

type Plot = { start?: number; top?: number };
function drawLines(card: HTMLElement, plots: Plot[], motion: ResolvedCardMotion, cleanups: Set<() => void>) {
  const { charts, speed, reveal } = motion;
  if (!charts.enabled || !charts.duration) return;
  const now = performance.now();
  const total = playbackTime(charts.duration, speed) + playbackTime(charts.delay, speed);
  card.querySelectorAll<HTMLElement>(".hc-trend").forEach((plot, index) => {
    const entry = plots[index] ??= {};
    if (plot.classList.contains("hc-pending-curve")) {
      entry.top = plot.getBoundingClientRect().top - card.getBoundingClientRect().top;
      return;
    }
    const data = plot.querySelector(".hc-trend-data, .hc-trend-cols");
    if (!data || plot.hasAttribute("data-drawing")) return;
    const elapsed = now - (entry.start ??= now);
    if (elapsed >= total) return;
    // Continue the first draw through the preview-to-interactive SVG remount.
    // A resolved condition can open space above the plot at that same instant.
    const notice = plot.previousElementSibling?.querySelector<HTMLElement>(":scope.hc-when-enter > .hc-callout:only-child");
    if (notice && entry.top !== undefined && reveal.enabled && motion.parts.chart.reveal && reveal.duration &&
        typeof plot.animate === "function") {
      const shift = entry.top - (plot.getBoundingClientRect().top - card.getBoundingClientRect().top);
      if (shift < -1 && reveal.distance) {
        const timing = { duration: playbackTime(reveal.duration, speed), delay: playbackTime(reveal.delay, speed),
          easing: motion.easing, fill: "backwards" as const };
        const move = plot.animate([{ translate: `0 ${shift}px` }, { translate: "0 0" }], timing);
        const open = notice.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }], timing);
        const cancel = () => { move.cancel(); open.cancel(); cleanups.delete(cancel); };
        cleanups.add(cancel);
        move.onfinish = cancel;
      }
    }
    plot.style.setProperty("--_siu-draw-offset", `${-elapsed}ms`);
    plot.dataset.drawing = "";
    const done = () => {
      plot.removeAttribute("data-drawing");
      plot.style.removeProperty("--_siu-draw-offset");
      data.removeEventListener("animationend", done);
      data.removeEventListener("animationcancel", done);
      clearTimeout(timer);
      cleanups.delete(done);
    };
    const timer = window.setTimeout(done, total - elapsed + 50);
    cleanups.add(done);
    data.addEventListener("animationend", done);
    data.addEventListener("animationcancel", done);
  });
}

/** The CardView survives the keyed CardInstance handoff. Keep only geometry
 * and timestamps here, never field values or a second evaluation of the card. */
export function useStreamMotion(root: RefObject<HTMLDivElement | null>, streaming: boolean, deferred: boolean,
    identity: string, motion: ResolvedCardMotion) {
  const session = useRef<{ id: string; previous: Size; plots: Plot[]; closed?: string; hadActions: boolean } | null>(null);
  const growth = useRef<ReturnType<typeof observeGrowth> | undefined>(undefined);
  const cleanups = useRef(new Set<() => void>());
  const { speed, intensity, preset, easing, growth: g, charts, reveal } = motion;
  const settled = !streaming && !!session.current && (!session.current.closed || session.current.closed === identity);
  const stop = () => {
    growth.current?.stop();
    growth.current = undefined;
    cleanups.current.forEach(dispose => dispose());
  };
  useBeforePaint(() => stop, [identity, streaming, deferred, speed, intensity, preset, easing,
    g.enabled, g.duration, g.stiffness, g.damping, charts.enabled, charts.duration, charts.delay,
    reveal.enabled, reveal.duration, reveal.delay, motion.parts.chart.reveal]);
  useBeforePaint(() => {
    const card = root.current;
    if (!card || !intensity || preset === "none" || prefersReducedMotion() || (!streaming && !settled)) {
      session.current = null;
      return;
    }
    if (streaming && (session.current?.closed || session.current?.id !== identity)) session.current = null;
    const stream = session.current ??= { id: identity, previous: { height: 0, width: 0 }, plots: [], hadActions: false };
    const firstClose = !streaming && !stream.closed;
    if (streaming) stream.hadActions = !!card.querySelector(".hc-actions, .hc-slide-content > .hob-btn");
    else if (deferred) stream.closed = identity;
    else session.current = null;
    if (!streaming && deferred && !firstClose) return;
    if (g.enabled && g.duration && !card.style.height && typeof card.animate === "function") {
      if (growth.current) growth.current.sync();
      else growth.current = observeGrowth(card, stream.previous, motion, streaming);
    } else if (growth.current) {
      growth.current.stop();
      growth.current = undefined;
    }
    drawLines(card, stream.plots, motion, cleanups.current);
    if (streaming) return;
    const revealParts = [
      firstClose && !stream.hadActions && reveal.enabled && card.querySelector(".hc-actions, .hc-slide-content > .hob-btn") && "actions",
      !deferred && reveal.enabled && card.querySelector('.hc-when-enter[data-entry="stream"]') && "condition",
      !deferred && motion.parts.chart.reveal && card.querySelector('.hc-trend[data-computed="true"]') && "trend",
    ].filter(Boolean);
    if (reveal.duration && revealParts.length) {
      card.dataset.streamReveal = revealParts.join(" ");
      const finish = () => {
        clearTimeout(timer);
        delete card.dataset.streamReveal;
        cleanups.current.delete(finish);
      };
      const timer = window.setTimeout(finish, playbackTime(reveal.duration, speed) + playbackTime(reveal.delay, speed) + 50);
      cleanups.current.add(finish);
    }
  });
  // A keyed child can detach before its parent's layout cleanup. Capture the
  // visible height in the child while its DOM is still connected.
  return { settled, beforeDetach: stop, interrupt: () => { if (!streaming) { stop(); session.current = null; } } };
}
