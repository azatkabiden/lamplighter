// Legendary armor hat for item avoidance: brim and crown as capsules. Measured from the model, so nothing needs writing for a new hat.
import type { Capsule } from '../anim/chain.ts';
import { vec } from '../anim/vec.ts';
import { UNIT, type Model } from '../render/model.ts';
import { B } from './rig.ts';

/** Capsules per hat: three brim strips and the crown. */
export const HAT = 4;
/** Below this the head has only face and collar, m. Narrower than this a hat is no wider than the head. */
const LOW = 1.35, SLIM = 0.24, THICK = 0.075;
const known = new WeakMap<Model, readonly Capsule[] | null>();

/** Hat capsules in rest axes; null: no hat. */
export function hatOf(m: Model): readonly Capsule[] | null {
  let hat = known.get(m);
  if (hat === undefined) known.set(m, (hat = measure(m)));
  return hat;
}
function measure(m: Model): readonly Capsule[] | null {
  const p: [number, number, number][] = [];
  for (const g of Object.values(m.lods[0])) if (g.skin) for (let i = 0; i < g.position.length / 4; i++) if (g.skin[i * 4] === B.head && g.position[i * 4 + 1] * UNIT > LOW) p.push([g.position[i * 4] * UNIT, g.position[i * 4 + 1] * UNIT, g.position[i * 4 + 2] * UNIT]);
  if (p.length < 40) return null;
  // Tails, feathers and bells don't count: extreme points are dropped.
  const most = (v: number[], k: number): number => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * k)];
  const cz = (most(p.map((q) => q[2]), 0.04) + most(p.map((q) => q[2]), 0.96)) / 2, far = (q: readonly number[]): number => Math.hypot(q[0], q[2] - cz);
  const R = most(p.map(far), 0.95), top = most(p.map((q) => q[1]), 0.99);
  if (R < SLIM) return null;
  const brim = p.filter((q) => far(q) > R * 0.75), r = Math.max(THICK, R * 0.3), out: Capsule[] = [];
  const put = (from: number[], to: number[], w: number): void => { out.push({ a: B.head, from: vec(...from), b: B.head, to: vec(...to), r: w }); };
  for (const k of [-1, 0, 1]) {
    const z = cz + k * (R - r), near = brim.filter((q) => Math.abs(q[2] - z) < r), list = near.length ? near : brim, y = list.reduce((s, q) => s + q[1], 0) / list.length, half = k ? R * 0.45 : R - r;
    put([-half, y, z], [half, y, z], r);
  }
  const base = most(brim.map((q) => q[1]), 0.5), crown = p.filter((q) => q[1] > (base + top) / 2), w = Math.max(0.05, crown.length ? most(crown.map((q) => Math.hypot(q[0], q[2] - cz)), 0.6) : 0.1), tip = crown.length ? [0, 2].map((c) => crown.reduce((s, q) => s + q[c], 0) / crown.length) : [0, cz];
  put([0, base, cz], [tip[0], Math.max(base, top - w), tip[1]], w);
  return out;
}
