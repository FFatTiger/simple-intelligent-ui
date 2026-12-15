/** Host options only. Card payloads and semantic markup never supply motion. */
export type CardMotionPreset = "none" | "minimal" | "smooth" | "signature";

type Effect<T> = boolean | Partial<T & { enabled: boolean }>;
type PartEffects = { particles?: boolean; reveal?: boolean };
export interface CardMotion {
  /** An explicit preset starts a fresh configuration at this layer. */
  preset?: CardMotionPreset;
  /** Playback rate, 0.25–4. Durations and delays are specified in ms. */
  speed?: number;
  /** Strength of motion, 0–2. Zero suspends all effects. */
  intensity?: number;
  /** CSS easing keyword or cubic-bezier(). */
  easing?: string;
  growth?: Effect<{ stiffness: number; damping: number; duration: number }>;
  particles?: Effect<{
    color: string;
    size: number;
    density: number;
    speed: number;
    mode: "assemble" | "scatter";
    duration: number;
  }>;
  reveal?: Effect<{ duration: number; distance: number; opacity: number; delay: number }>;
  charts?: Effect<{ duration: number; delay: number; direction: "left-to-right" | "right-to-left" }>;
  interactions?: Effect<{ duration: number; pressScale: number }>;
  parts?: {
    stat?: PartEffects;
    item?: PartEffects;
    chart?: PartEffects;
    button?: { interactions?: boolean };
  };
}

type Complete<T> = T extends object ? { [K in keyof T]-?: Complete<T[K]> } : T;
export type ResolvedCardMotion = Complete<{
  [K in keyof CardMotion]: K extends "parts" ? CardMotion[K] : Exclude<CardMotion[K], boolean>;
}>;

export const defaultSpring = { stiffness: 115, damping: 21.6 } as const;
export const defaultEasing = "cubic-bezier(0.22, 1, 0.36, 1)";
const presets: CardMotionPreset[] = ["none", "minimal", "smooth", "signature"];
const bounded = (value: unknown, fallback: number, min: number, max: number) =>
  typeof value === "number" && Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
const flag = (value: unknown, fallback: boolean) => typeof value === "boolean" ? value : fallback;
const duration = (value: unknown, fallback: number) => bounded(value, fallback, 0, 3000);
const delay = (value: unknown, fallback: number) => bounded(value, fallback, 0, 1500);

// Validate the same subset on the server and client. Never interpolate arbitrary
// strings into a style declaration or pass an invalid timing function to WAAPI.
function validEasing(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 100 || /[^\x20-\x7e]/.test(value)) return false;
  if (/^(linear|ease|ease-in|ease-out|ease-in-out)$/.test(value)) return true;
  const args = /^cubic-bezier\(([^()]+)\)$/.exec(value)?.[1].split(",");
  return args?.length === 4 && args.every((v, i) => /^-?(?:\d*\.)?\d+$/.test(v.trim()) &&
    (i % 2 ? Math.abs(+v) <= 4 : +v >= 0 && +v <= 1));
}

function mergeDefined<T extends object>(previous?: T, next?: T) {
  const result = { ...previous } as T;
  if (next) for (const key of Object.keys(next) as (keyof T)[]) {
    if (next[key] !== undefined && key !== "__proto__") result[key] = next[key];
  }
  return result;
}

function effect<T extends object>(previous: Effect<T> | undefined, next?: Effect<T>) {
  const options = (value?: Effect<T>) => typeof value === "boolean" ? { enabled: value } : value;
  return mergeDefined(options(previous), options(next)) as Partial<T & { enabled: boolean }>;
}

/** Merge before filling defaults so inherited per-part switches stay optional. */
export function resolveMotionLayers(layers: readonly (CardMotion | undefined)[]) {
  let preset: CardMotionPreset = "signature";
  let config: CardMotion = {};
  for (const layer of layers) {
    if (!layer) continue;
    if (layer.preset && presets.includes(layer.preset)) {
      preset = layer.preset;
      config = {};
    }
    const parts = config.parts;
    config = {
      speed: layer.speed ?? config.speed,
      intensity: layer.intensity ?? config.intensity,
      easing: layer.easing ?? config.easing,
      growth: effect(config.growth, layer.growth),
      particles: effect(config.particles, layer.particles),
      reveal: effect(config.reveal, layer.reveal),
      charts: effect(config.charts, layer.charts),
      interactions: effect(config.interactions, layer.interactions),
      parts: {
        stat: mergeDefined(parts?.stat, layer.parts?.stat),
        item: mergeDefined(parts?.item, layer.parts?.item),
        chart: mergeDefined(parts?.chart, layer.parts?.chart),
        button: mergeDefined(parts?.button, layer.parts?.button),
      },
    };
  }
  const minimal = preset === "minimal", signature = preset === "signature";
  const speed = bounded(config.speed, 1, 0.25, 4);
  const intensity = bounded(config.intensity, 1, 0, 2);
  const active = preset !== "none" && intensity > 0;
  const growth = effect(config.growth), particles = effect(config.particles);
  const reveal = effect(config.reveal), charts = effect(config.charts);
  const interactions = effect(config.interactions);
  const show = active && flag(reveal.enabled, true);
  const dots = active && flag(particles.enabled, signature);
  const interactive = active && flag(interactions.enabled, true);
  const part = (local?: PartEffects) => ({
    particles: active && flag(local?.particles, dots), reveal: active && flag(local?.reveal, show),
  });
  const customEase = validEasing(config.easing) ? config.easing : undefined;
  const motion: ResolvedCardMotion = {
    preset, speed, intensity, easing: customEase ?? defaultEasing,
    growth: {
      enabled: active && flag(growth.enabled, !minimal),
      stiffness: bounded(growth.stiffness, defaultSpring.stiffness, 20, 500),
      damping: bounded(growth.damping, defaultSpring.damping, 4, 80),
      duration: duration(growth.duration, signature ? 900 : 360),
    },
    particles: {
      enabled: dots,
      color: typeof particles.color === "string" && particles.color.trim() && particles.color.length <= 128 &&
        !/[;{}<>]/.test(particles.color) ? particles.color.trim() : "auto",
      size: bounded(particles.size, 1, 0.25, 3), density: bounded(particles.density, 1, 0.25, 2),
      speed: bounded(particles.speed, 1, 0.25, 4),
      mode: particles.mode === "scatter" ? "scatter" : "assemble",
      duration: duration(particles.duration, 780),
    },
    reveal: {
      enabled: show,
      duration: duration(reveal.duration, minimal ? 140 : signature ? 420 : 320),
      distance: bounded(reveal.distance, minimal ? 0 : signature ? 10 : 8, -48, 48),
      opacity: bounded(reveal.opacity, minimal ? 0.8 : signature ? 0 : 0.18, 0, 1),
      delay: delay(reveal.delay, 0),
    },
    charts: {
      enabled: active && flag(charts.enabled, !minimal),
      duration: duration(charts.duration, signature ? 1260 : 820), delay: delay(charts.delay, signature ? 180 : 80),
      direction: charts.direction === "right-to-left" ? "right-to-left" : "left-to-right",
    },
    interactions: {
      enabled: interactive, duration: duration(interactions.duration, minimal ? 100 : 180),
      pressScale: bounded(interactions.pressScale, minimal ? 0.99 : 0.97, 0.8, 1.2),
    },
    parts: {
      stat: part(config.parts?.stat), item: part(config.parts?.item), chart: part(config.parts?.chart),
      button: { interactions: active && flag(config.parts?.button?.interactions, interactive) },
    },
  };
  return { motion, customEase, customTime: minimal || Number.isFinite(interactions.duration) };
}

/** Pure, SSR-safe preset expansion. Values do not include playback multipliers. */
export function resolveCardMotion(motion?: CardMotion): ResolvedCardMotion {
  return resolveMotionLayers([motion]).motion;
}

/** Keep even compounded low playback rates bounded. */
export const playbackTime = (ms: number, speed: number) => Math.min(6000, ms / speed);
