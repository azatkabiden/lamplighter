// Weather as a pure function of time: same after loading and on pause. No Three.
import type { Zone, DeepReadonly } from '../../core/types.ts';

/** Strength of each phenomenon, 0…1. breeze: light wind, storm: sheet lightning. */
export const CHANNELS = ['mist', 'rain', 'snow', 'motes', 'leaves', 'breeze', 'storm'] as const;
export type Channel = (typeof CHANNELS)[number];
export type Air = Record<Channel, number>;
/** Cycle of weathers: name, how many seconds, what's in the air. */
export type Plan = readonly (readonly [string, number, Partial<Air>])[];

export const makeAir = (): Air => ({ mist: 0, rain: 0, snow: 0, motes: 0, leaves: 0, breeze: 0, storm: 0 });
/** One weather turns into another over this many seconds. */
export const BLEND = 12;
export const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Place in the weather cycle: current, next number and transition share. */
function moment(plan: Plan, time: number, out: Spot): void {
  let total = 0;
  for (const p of plan) total += p[1];
  let t = ((time % total) + total) % total, i = 0;
  while (t >= plan[i][1]) t -= plan[i++][1];
  out.at = i;
  out.next = (i + 1) % plan.length;
  out.k = plan.length > 1 ? smooth(plan[i][1] - BLEND, plan[i][1], t) : 0;
}
type Spot = { at: number; next: number; k: number };
const spot: Spot = { at: 0, next: 0, k: 0 };

/** A name from env.weather holds that weather while set. Empty: cycle by time. */
function read(plan: Plan, time: number, forced: string, c: Channel): number {
  if (forced) for (const p of plan) if (p[0] === forced) return p[2][c] ?? 0;
  moment(plan, time, spot);
  const a = plan[spot.at][2][c] ?? 0, b = plan[spot.next][2][c] ?? 0;
  return a + (b - a) * spot.k;
}

export function weatherAt(plan: { cold: Plan; warm: Plan }, time: number, warm: number, forced: string, out: Air): Air {
  for (const c of CHANNELS) { const a = read(plan.cold, time, forced, c); out[c] = a + (read(plan.warm, time, forced, c) - a) * warm; }
  return out;
}

export type Wind = { x: number; z: number; /** 0…1: how strong the gust is now */ gust: number };
/** This long before a gust snow already drifts its way. */
export const OMEN = 1.5;

type ZoneView = DeepReadonly<Zone>;
const covers = (z: ZoneView, x: number, y: number): boolean => {
  const dx = x - z.x, dz = y - z.z, s = z.shape;
  if (s.kind !== 'line') return dx * dx + dz * dz <= s.r * s.r;
  const f = Math.cos(z.face) * dx + Math.sin(z.face) * dz, a = Math.cos(z.face) * dz - Math.sin(z.face) * dx;
  return f >= -1 && f <= s.len + 1 && Math.abs(a) <= s.w / 2 + 1;
};

/** Gust from sim zones with windX, windZ. Before a gust it rises to a third strength: that's a warning. */
export function windAt(zones: readonly ZoneView[], time: number, x: number, z: number, out: Wind): Wind {
  out.x = out.z = out.gust = 0;
  for (const o of zones) {
    if (o.dead || (!o.windX && !o.windZ) || !covers(o, x, z)) continue;
    const k = time < o.from ? 0.35 * smooth(o.from - OMEN, o.from, time) : 0.35 + 0.65 * smooth(o.from, o.from + 0.35, time) - smooth(o.until - 0.5, o.until, time);
    if (k <= 0) continue;
    out.x += o.windX * k;
    out.z += o.windZ * k;
    out.gust = Math.max(out.gust, k);
  }
  return out;
}

// ───────────── Beacon warmth wave

/** Width of the wave's soft edge, m. */
export const EDGE = 7;
/** How far the wave has gone: at the end it passed the whole screen plus the edge. */
export const waveRadius = (warm: number, reach: number): number => warm ** 1.4 * (reach + EDGE * 2) - EDGE;
/** Warmth at a spot distance d from the beacon. */
export const waveAt = (warm: number, reach: number, d: number): number => (warm <= 0 ? 0 : warm >= 1 ? 1 : 1 - smooth(waveRadius(warm, reach) - EDGE, waveRadius(warm, reach) + EDGE, d));
/** Overall frame light runs slightly ahead: shadows have time to turn smoothly, and the wave layer covers the difference between places. */
export const baseWarm = (warm: number): number => smooth(0, 0.8, warm);
