import type { Actor, Blow, Button, Hero, Mods, Shape, Shot, StatusSpec, Zone } from './types.ts';
import { BUTTONS, FOREVER, STATS } from './types.ts';
import { atan2, cos, sin, turn } from './math.ts';

/** Empty objects with all fields. Build only this way: field order goes into the fingerprint. */

export const shape = (o: Partial<Shape>): Shape => ({ kind: 'circle', r: 1, r0: 0, arc: 0, len: 0, w: 0, gaps: [], ...o });

/** Hit. A ready Blow is not changed: it is shared by attack, projectile and zone. */
export const blow = (o: Partial<Blow> & { tag: string }): Blow => ({
  kind: 'melee', element: 'none', scale: 'foe', base: 0, secondary: false, area: false, heavy: false, hitsAir: false,
  push: 0, critBonus: 0, step: -1, last: false, statuses: [], ...o,
});
export const status = (o: Partial<StatusSpec> & { id: StatusSpec['id'] }): StatusSpec => ({ chance: 1, stacks: 1, time: 0, power: 0, scripted: false, ...o });

export const emptyMods = (): Mods => Object.fromEntries(STATS.map((k) => [k, 0])) as Mods;

// A literal, not Object.assign onto an empty object: otherwise the engine stores fields as a dictionary and reads are twice as slow.
export const blankActor = (): Actor => ({
  id: 0, def: '', team: 'foe', rank: 'plain', weight: 'normal', power: 0, bornAt: 0,
  x: 0, z: 0, face: 0, px: 0, pz: 0, pface: 0, vx: 0, vz: 0, fx: 0, fz: 0, kx: 0, kz: 0,
  r: 0.4, speed: 0, layer: 'ground', platform: 0, safeX: 0, safeZ: 0,
  hp: 1, maxHp: 1, shield: 0, shieldUntil: 0, hpFloor: 0, hpCap: FOREVER, body: 0, safeUntil: 0, wardUntil: 0, tempo: 1,
  statuses: [], perks: [], mods: emptyMods(),
  move: { mode: 'stay', x: 0, z: 0, speed: 1, stop: 0, stuck: 0 },
  drive: null, action: null, restUntil: 0, target: 0, lure: 0, lureUntil: 0, hidden: false, revealUntil: 0,
  ai: { state: 'idle', since: 0, homeX: 0, homeZ: 0, group: 0 },
  master: 0, reward: 1, charge: 1, dead: false, data: {},
});
const noBlow = blow({ tag: '' });
export const blankShot = (): Shot => ({
  id: 0, def: '', owner: 0, team: 'none', x: 0, z: 0, px: 0, pz: 0, vx: 0, vz: 0, r: 0.15,
  total: 0, tx: 0, tz: 0, t: 0, dist: 0, maxDist: 12, pierce: 0, bounce: 0, returning: false, parry: false, ghost: false,
  tempo: 1, blow: noBlow, mul: 1, grown: 0, add: 0, chain: 0, swing: 0, hits: [], dead: false, data: {},
});
export const blankZone = (): Zone => ({
  id: 0, def: '', owner: 0, team: 'none', shape: shape({}), x: 0, z: 0, face: 0, px: 0, pz: 0, vx: 0, vz: 0, grow: 0, follow: 0,
  from: 0, hitAt: 0, until: 0, every: 0, nextTick: 0, blow: null, mul: 1, grown: 0, add: 0, chain: 0, tempo: 1, windX: 0, windZ: 0, pull: 0, light: false, cover: false,
  hits: null, swing: 0, dead: false, data: {},
});

const ACTOR = blankActor(), SHOT = blankShot(), ZONE = blankZone();
/** Return an object from the pool to initial state, keeping its own nested ones. */
export function resetActor(a: Actor): Actor {
  const { statuses, mods, move, ai } = a;
  statuses.length = 0;
  return Object.assign(a, ACTOR, { statuses, mods: Object.assign(mods, ACTOR.mods), move: Object.assign(move, ACTOR.move), ai: Object.assign(ai, ACTOR.ai), perks: [], data: {} });
}
export function resetShot(o: Shot): Shot {
  const { hits } = o;
  hits.length = 0;
  return Object.assign(o, SHOT, { hits, data: {} });
}
export const resetZone = (o: Zone): Zone => Object.assign(o, ZONE, { data: {} });

export const buttons = <T>(v: T): Record<Button, T> => Object.fromEntries(BUTTONS.map((b) => [b, v])) as Record<Button, T>;

/** A press waits 0.15 s. Returns true once and forgets it. */
export function takePress(h: Hero, b: Button, time: number): boolean {
  if (h.buffered[b] < 0 || time - h.buffered[b] > 0.15) return false;
  h.buffered[b] = -1;
  return true;
}

/** Whether circle (px, pz, r) touches a shape standing at (x, z) facing face. */
export function inside(s: Shape, x: number, z: number, face: number, px: number, pz: number, r: number): boolean {
  const dx = px - x, dz = pz - z;
  const d = Math.sqrt(dx * dx + dz * dz);
  if (s.kind === 'line') {
    const c = cos(face), n = sin(face);
    const along = dx * c + dz * n, side = Math.abs(dz * c - dx * n);
    return along >= -r && along <= s.len + r && side <= s.w / 2 + r;
  }
  if (d > s.r + r || d < s.r0 - r) return false;
  if (s.kind === 'circle') return true;
  const a = turn(face, atan2(dz, dx));
  if (s.kind === 'sector') return d <= r || Math.abs(a) <= s.arc / 2 + r / d;
  for (let i = 0; i < s.gaps.length; i += 2) if (d > r && Math.abs(turn(s.gaps[i], a)) <= s.gaps[i + 1] / 2 - r / d) return false;
  return true;
}
