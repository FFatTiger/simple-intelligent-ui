import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { resolveCardMotion, type CardMotion, type CardMotionPreset } from "../src/react/index.js";
import { T, param, type Lang } from "./strings.js";

const presets: CardMotionPreset[] = ["none", "minimal", "smooth", "signature"];
const families = ["growth", "reveal", "particles", "charts", "interactions"] as const;
type Family = typeof families[number];
export function initialMotion(): CardMotion {
  return { preset: presets.find(preset => preset === param("motion")) ?? "signature" };
}

function Range({ label, value, min, max, step, unit, change }: {
  label: string; value: number; min: number; max: number; step: number; unit: string; change: (n: number) => void;
}) {
  return <label className="d-tune-range">
    <span>{label}</span>
    <input type="range" aria-label={label} min={min} max={max} step={step} value={value}
      style={{ "--fill": `${100 * (value - min) / (max - min)}%` } as CSSProperties}
      aria-valuetext={`${value}${unit}`} onChange={event => change(event.currentTarget.valueAsNumber)} />
    <span>{value}{unit}</span>
  </label>;
}

function Segments<K extends string>({ options, value, label, change }: {
  options: readonly (readonly [K, string])[]; value: K; label: string; change: (key: K) => void;
}) {
  return <div className="d-tune-segments" role="group" aria-label={label}>
    {options.map(([key, text]) => <button key={key} type="button" aria-pressed={key === value}
      data-value={key} onClick={() => change(key)}>{text}</button>)}
  </div>;
}

export function MotionPanel({ lang, options, change, replay, close, reduced }: {
  lang: Lang; options: CardMotion; change: (value: CardMotion) => void;
  replay: () => void; close: () => void; reduced: boolean;
}) {
  const s = T[lang];
  const tr = (zh: string, en: string) => lang === "zh" ? zh : en;
  const [open, setOpen] = useState<Family | "global" | null>(null);
  const [code, setCode] = useState(false);
  const [copied, setCopied] = useState<"ok" | "error" | null>(null);
  const config = useRef<HTMLPreElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const resolved = resolveCardMotion(options);
  const { preset, growth, reveal, particles, charts, interactions } = resolved;
  const off = preset === "none";
  const disabled = off || resolved.intensity === 0;
  const labels = {
    global: tr("全局参数", "Global"), growth: tr("卡片生长", "Card growth"), reveal: tr("元素入场", "Element reveal"),
    particles: tr("粒子", "Particles"), charts: tr("图表绘制", "Chart drawing"), interactions: tr("交互反馈", "Interactions"),
  };
  const notes = {
    none: tr("即时呈现，关闭所有卡片动效。", "Show cards instantly with all motion off."),
    minimal: tr("轻微淡入，保留简短的交互反馈。", "A subtle fade with short interaction feedback."),
    smooth: tr("组件库默认。卡片平滑展开，折线逐步绘出。", "Library default. Smooth growth and progressive charts."),
    signature: tr("演示站默认。粒子重排成新内容。", "Demo default. Dots assemble into incoming content."),
  };
  const presetNames = lang === "zh" ? ["关闭", "轻柔", "平滑", "完整"] : ["Off", "Minimal", "Smooth", "Signature"];
  const snippet = `motion={${JSON.stringify(options, null, 2)}}`;
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(null), 1900);
    return () => window.clearTimeout(timer);
  }, [copied]);
  useEffect(() => {
    const box = panel.current?.getBoundingClientRect();
    if (box && (box.top < 56 || box.top > window.innerHeight - 170)) {
      panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, []);
  async function copy() {
    try { await navigator.clipboard.writeText(snippet); setCopied("ok"); }
    catch { setCode(true); setCopied("error"); }
  }
  useEffect(() => {
    if (copied === "error" && config.current) window.getSelection()?.selectAllChildren(config.current);
  }, [copied, code]);
  function update(next: CardMotion) { setCopied(null); change(next); }
  function patch<K extends Family>(key: K, next: Exclude<CardMotion[K], boolean | undefined>) {
    const old: CardMotion[Family] = options[key];
    update({ ...options, [key]: Object.assign({}, typeof old === "boolean" ? { enabled: old } : old, next) });
  }
  function row(key: Family | "global", controls: ReactNode) {
    const global = key === "global";
    const active = open === key;
    const enabled = global || resolved[key].enabled;
    return <div key={key} className="d-tune-row" data-family={key}>
      <div className="d-tune-head">
        <button type="button" className="d-tune-expand" aria-expanded={active} aria-controls={`tune-${key}`}
          onClick={() => setOpen(active ? null : key)}>{labels[key]}<i className="d-arrow" aria-hidden="true" /></button>
        {global ? <span>{resolved.speed}×</span> :
          <button type="button" className="d-tune-switch" role="switch" aria-label={labels[key]} aria-checked={enabled}
            disabled={disabled} onClick={() => patch(key, { enabled: !enabled })} />}
      </div>
      <fieldset id={`tune-${key}`} aria-label={labels[key]} hidden={!active} disabled={off || !enabled}>{controls}</fieldset>
    </div>;
  }
  const duration = (key: Family) => <Range label={tr("时长", "Duration")} value={resolved[key].duration} min={0} max={3000} step={10}
    unit="ms" change={duration => patch(key, { duration })} />;
  const delay = (key: "charts" | "reveal") => <Range label={tr("延迟", "Delay")} value={resolved[key].delay} min={0} max={1500} step={10}
    unit="ms" change={delay => patch(key, { delay })} />;
  return <div ref={panel} className="d-panel d-tune" role="region" id="motion" aria-label={s.motion}>
    <div className="d-tune-heading">
      <h3>{s.motion}</h3>
      <button type="button" className="d-tune-replay" onClick={replay} disabled={disabled || reduced}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 4v5h5M3.5 8.5a6.7 6.7 0 1 1 1 5" /></svg>{s.replay}
      </button>
      <button type="button" className="d-icon" aria-label={s.close} onClick={close}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4 4 16" stroke="currentColor" strokeWidth="1.5" /></svg>
      </button>
    </div>
    <Segments label={tr("动效预设", "Motion preset")} options={presets.map((k, i) => [k, presetNames[i]] as const)} value={preset}
      change={next => { if (next !== preset) { setOpen(null); update({ preset: next }); } }} />
    <p className="d-tune-note" aria-live="polite">{reduced ? tr("系统已开启减少动态效果，预览保持静止。", "Reduced motion is on. Preview animations are paused.") :
      !off && disabled ? tr("强度为 0，动效已暂停。", "Intensity is zero. Motion is paused.") :
      Object.keys(options).length === 1 ? notes[preset] : tr("自定义设置已应用，点重播查看完整过程。", "Settings applied. Replay to see the full sequence.")}</p>
    {!off && <>
      {row("global", <>
        <Range label={tr("速度", "Speed")} min={0.25} max={4} step={0.05} value={resolved.speed} unit="×" change={speed => update({ ...options, speed })} />
        <Range label={tr("强度", "Intensity")} min={0} max={2} step={0.05} value={resolved.intensity} unit="×" change={intensity => update({ ...options, intensity })} />
        <Segments label={tr("缓动曲线", "Easing")} options={[["auto",tr("默认", "Default")],["linear",tr("线性", "Linear")],["ease-in-out",tr("缓入缓出", "Ease in/out")]]}
          value={options.easing ?? "auto"} change={easing => {
            const next: CardMotion = { ...options, easing };
            if (easing === "auto") delete next.easing;
            update(next);
          }} />
      </>)}
      {row("growth", <>
        <Range label={tr("刚度", "Stiffness")} min={20} max={500} step={1} value={growth.stiffness} unit="" change={stiffness => patch("growth", { stiffness })} />
        <Range label={tr("阻尼", "Damping")} min={4} max={80} step={0.1} value={growth.damping} unit="" change={damping => patch("growth", { damping })} />
        {duration("growth")}
      </>)}
      {row("reveal", <>
        {duration("reveal")}{delay("reveal")}
        <Range label={tr("位移", "Distance")} min={-48} max={48} step={1} value={reveal.distance} unit="px" change={distance => patch("reveal", { distance })} />
        <Range label={tr("初始不透明度", "Start opacity")} min={0} max={1} step={0.01} value={reveal.opacity} unit="" change={opacity => patch("reveal", { opacity })} />
      </>)}
      {row("particles", <>
        <Segments label={tr("粒子模式", "Particle mode")} options={[["assemble",tr("聚合", "Assemble")],["scatter",tr("散开", "Scatter")]]} value={particles.mode} change={mode => patch("particles", { mode })} />
        <div className="d-tune-color"><span>{tr("颜色", "Color")}</span><button type="button" aria-pressed={particles.color === "auto"} onClick={() => patch("particles", { color: "auto" })}>{tr("跟随主题", "Auto")}</button>
          <label><span>{particles.color === "auto" ? tr("自定义", "Custom") : particles.color}</span>
            <input type="color" aria-label={tr("粒子颜色", "Particle color")} value={particles.color === "auto" ? "#888888" : particles.color} onChange={e => patch("particles", { color: e.target.value })} />
          </label></div>
        <Range label={tr("大小", "Size")} min={0.25} max={3} step={0.05} value={particles.size} unit="×" change={size => patch("particles", { size })} />
        <Range label={tr("密度", "Density")} min={0.25} max={2} step={0.05} value={particles.density} unit="×" change={density => patch("particles", { density })} />
        <Range label={tr("粒子速度", "Particle speed")} min={0.25} max={4} step={0.05} value={particles.speed} unit="×" change={speed => patch("particles", { speed })} />
        {duration("particles")}
      </>)}
      {row("charts", <>
        <Segments label={tr("绘制方向", "Direction")} options={[["left-to-right",tr("从左到右", "Left to right")],["right-to-left",tr("从右到左", "Right to left")]]}
          value={charts.direction} change={direction => patch("charts", { direction })} />
        {duration("charts")}{delay("charts")}
      </>)}
      {row("interactions", <>
        {duration("interactions")}
        <Range label={tr("按压缩放", "Press scale")} min={0.8} max={1.2} step={0.01} value={interactions.pressScale} unit="×" change={pressScale => patch("interactions", { pressScale })} />
      </>)}
    </>}
    <div className="d-tune-footer">
      <button type="button" onClick={() => { setOpen(null); update({ preset }); }}>{tr("重置", "Reset")}</button>
      <button type="button" aria-expanded={code} aria-controls="motion-code" onClick={() => setCode(!code)}>{tr("代码", "Code")} <i className="d-arrow" /></button>
      <button type="button" className="d-tune-copy" onClick={copy} aria-live="polite">{copied === "ok" ? s.copied : copied === "error" ? s.copyFailed : tr("复制配置", "Copy config")}</button>
    </div>
    <pre ref={config} id="motion-code" hidden={!code}><code>{snippet}</code></pre>
  </div>;
}
