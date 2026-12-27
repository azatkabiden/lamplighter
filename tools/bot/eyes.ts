import type { Sim } from '../../src/core/api.ts';
import { inside } from '../../src/core/make.ts';
import { cos, sin, hypot } from '../../src/core/math.ts';
import { next } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import type { Actor, Id, Prop, Shape, Shot, Zone } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import { makeRoad } from './road.ts';
import type { Road } from './road.ts';
import type { Skill } from './skill.ts';

/** F2-0 camera screen, as in sim/ai/view: take less upward than drawn, the far edge is blurry. */
const SCREEN = { up: 15, down: 8, side: 11, narrow: 0.43 };
const ROLL = HERO.dodge;
/** Margin around zone and projectile: the body isn't a point, and the eye isn't a ruler. */
const MARGIN = 0.25;

export interface Memo { id: Id; x: number; z: number; r: number; at: number }
export interface Thing { id: Id; def: string; x: number; z: number; r: number; kind: 'use' | 'hit' | 'drop' | 'ride' }
/** Where the hero can go: walk or roll aside. */
export interface Way { x: number; z: number; roll: boolean; speed: number }

/** Memory of a place: survives exit and return. */
export interface Memory { road: Road; foes: Map<Id, Memo>; things: Map<Id, Thing>; /** When it last looked at a TILE × TILE cell. */ looked: Map<string, number> }
export const TILE = 4;
export const tileOf = (x: number, z: number): string => `${Math.floor(x / TILE)},${Math.floor(z / TILE)}`;

/** Everything the bot knows about a place. Filled only with what got on screen. */
export function makeEyes(s: Sim, skill: Skill, rng: RngState, before: Memory | null) {
  const road: Road = makeRoad(s, before?.road.known ?? null);
  const foes: Map<Id, Memo> = before?.foes ?? new Map(), things: Map<Id, Thing> = before?.things ?? new Map(), looked: Map<string, number> = before?.looked ?? new Map();
  /** When the bot answers a threat and how much it errs in time. */
  const noticed = new Map<Id, { from: number; err: number }>();
  let live: Actor[] = [], zones: Zone[] = [], shots: Shot[] = [], seenX = 1e9, seenZ = 1e9, rooms = -1;

  const inFrame = (x: number, z: number): boolean => {
    const me = s.hero.actor(), dz = z - me.z;
    return dz >= -SCREEN.up && dz <= SCREEN.down && Math.abs(x - me.x) <= SCREEN.side - SCREEN.narrow * dz * (dz > 0 ? 1 : 0.4) && (hypot(x - me.x, dz) <= s.w.env.sight || s.level.lit(x, z));
  };
  const visible = (x: number, z: number): boolean => { const me = s.hero.actor(); return inFrame(x, z) && (!s.w.env.dark || hypot(x - me.x, z - me.z) <= HERO.light || s.level.lit(x, z)); };
  const shown = (a: Actor): boolean => !a.dead && a.team === 'foe' && a.layer !== 'under' && (!a.hidden || a.revealUntil > s.w.time) && visible(a.x, a.z);

  function attend<T extends { id: Id }>(list: readonly T[], see: (t: T) => boolean): T[] {
    const now = s.w.time, out: T[] = [];
    for (const it of list) {
      if (!see(it)) continue;
      let n = noticed.get(it.id);
      if (!n) noticed.set(it.id, n = { from: next(rng) < skill.notice ? now + skill.react * (0.8 + 0.6 * next(rng)) : 1e9, err: (next(rng) - 0.5) * 2 * skill.timing });
      if (n.from <= now) out.push(it);
    }
    return out;
  }
  const usable = (p: Prop): boolean => { const b = s.reg.props[p.def]; return !!b?.use && (!b.usable || b.usable(s, p)); };

  const eyes = {
    s, road, foes, things, looked, visible,
    get live(): readonly Actor[] { return live; },
    look(): void {
      const me = s.hero.actor(), { mod, time } = s.w;
      road.sync();
      if (hypot(me.x - seenX, me.z - seenZ) > 0.8) {
        seenX = me.x; seenZ = me.z;
        const w = SCREEN.side + SCREEN.narrow * 0.4 * SCREEN.up;
        road.reveal(me.x - w, me.z - SCREEN.up, me.x + w, me.z + SCREEN.down, visible);
        for (let x = me.x - w; x <= me.x + w; x += TILE) for (let z = me.z - SCREEN.up; z <= me.z + SCREEN.down; z += TILE) {
          const cx = (Math.floor(x / TILE) + 0.5) * TILE, cz = (Math.floor(z / TILE) + 0.5) * TILE;
          if (visible(cx, cz)) looked.set(tileOf(cx, cz), time);
        }
      }
      // Minimap reveals a chunk whole.
      if (mod.level.seen.length !== rooms) {
        rooms = mod.level.seen.length;
        for (const i of mod.level.seen) { const p = s.map.pieces[i], turned = p.quarter % 2, w = (turned ? p.d : p.w) / 2, d = (turned ? p.w : p.d) / 2; road.reveal(p.x - w, p.z - d, p.x + w, p.z + d); }
      }
      live = s.w.actors.filter(shown);
      for (const a of live) {
        const m = foes.get(a.id);
        if (m) { m.x = a.x; m.z = a.z; m.at = time; } else foes.set(a.id, { id: a.id, x: a.x, z: a.z, r: a.r, at: time });
      }
      // Arrived, nothing there: forgot.
      for (const m of foes.values()) if (m.at < time && visible(m.x, m.z) && hypot(m.x - me.x, m.z - me.z) < 7) foes.delete(m.id);
      for (const p of s.w.props) {
        // Descent is remembered by the revealed chunk: in Long Night one passes six meters by without seeing it.
        if (!visible(p.x, p.z) && !(p.def === 'descent' && road.known[road.grid.cellAt(p.x, p.z)])) continue;
        // Burning frame: approach it and foes come out.
        if (p.def.startsWith('city.portal.')) { if (p.state === 'lit' && !p.data.out && !p.dead) things.set(p.id, { id: p.id, def: p.def, x: p.x + 2.5 * cos(p.face), z: p.z + 2.5 * sin(p.face), r: 0, kind: 'ride' }); else things.delete(p.id); continue; }
        const kind = p.dead ? null : usable(p) ? 'use' : s.reg.props[p.def]?.hit && p.hp > 0 && p.state === 'idle' ? 'hit' : null;
        if (kind) things.set(p.id, { id: p.id, def: p.def, x: p.x, z: p.z, r: p.r, kind }); else things.delete(p.id);
      }
      // Raft and cage. Reclaimed ones carry too: died or returned, and the road continues on the other shore.
      for (const p of s.w.platforms) {
        const home = p.path[0];
        // Not visible: go back to path start. An empty one comes itself to whoever stands there.
        if (!visible(p.x, p.z)) {
          if (me.platform !== p.id && !p.dead && p.path.length > 1 && (!p.data.done || p.at === 0) && road.known[road.grid.cellAt(home.x, home.z)]) things.set(p.id, { id: p.id, def: p.def, x: home.x, z: home.z, r: 0, kind: 'ride' });
          continue;
        }
        if (!p.dead && !p.moving && p.path.length > 1) things.set(p.id, { id: p.id, def: p.def, x: p.x, z: p.z, r: 0, kind: 'ride' }); else things.delete(p.id);
      }
      for (const d of s.w.drops) if (!d.dead && visible(d.x, d.z) && (d.kind !== 'spark' || me.hp < me.maxHp)) things.set(d.id, { id: d.id, def: d.kind, x: d.x, z: d.z, r: 0, kind: 'drop' });
      for (const t of things.values()) if (visible(t.x, t.z) && (t.kind === 'drop' ? !s.w.drops.some((d) => d.id === t.id && !d.dead)  : t.kind === 'ride' ? !s.platform(t.id) && !s.prop(t.id) : !s.prop(t.id))) things.delete(t.id);

      zones = attend(s.w.zones, (z) => !z.dead && z.team !== 'hero' && (z.blow ? true : z.def === 'warn') && (visible(z.x, z.z) || inside(z.shape, z.x, z.z, z.face, me.x, me.z, 2)));
      shots = attend(s.w.shots, (o) => !o.dead && o.team !== 'hero' && visible(o.x, o.z) && (o.total > 0 || (me.x - o.x) * o.vx + (me.z - o.z) * o.vz > 0));
      if (noticed.size > 400) { const here = new Set([...s.w.zones, ...s.w.shots].map((o) => o.id)); for (const id of noticed.keys()) if (!here.has(id)) noticed.delete(id); }
    },
    threatened: (): boolean => zones.length + shots.length > 0,
    /** How many hits the bot expects on this path in the next second. brave — walks into this zone on purpose. */
    pain(way: Way, brave: Id = 0): number {
      const me = s.hero.actor(), now = s.w.time;
      const at = (t: number): number => (way.roll ? (t < ROLL.time ? (ROLL.distance * t) / ROLL.time : ROLL.distance + (t - ROLL.time) * way.speed) : t * way.speed);
      const safe = way.roll ? ROLL.safe - 0.02 : Math.max(0, me.safeUntil - now);
      let sum = 0;
      for (const z of zones) {
        if (z.id === brave) continue;
        const err = noticed.get(z.id)!.err;
        if (z.hitAt > now) {
          const t = Math.max(0, z.hitAt - now + err), d = at(t);
          if (t < safe) continue;
          if (inside(z.shape, z.x + z.vx * t, z.z + z.vz * t, z.face, me.x + way.x * d, me.z + way.z * d, me.r + MARGIN)) sum += 1;
        } else if (z.blow) {
          let wet = 0;
          for (let t = 0.1; t < 1; t += 0.15) {
            const d = at(t);
            if (z.hits && t < safe) continue;
            const grown: Shape = z.grow ? { ...z.shape, r: z.shape.r + z.grow * t, r0: z.shape.r0 ? z.shape.r0 + z.grow * t : 0 } : z.shape;
            if (inside(grown, z.x + z.vx * t, z.z + z.vz * t, z.face, me.x + way.x * d, me.z + way.z * d, me.r)) wet++;
          }
          sum += z.hits ? Math.min(1, wet) : wet * 0.12;
        }
      }
      for (const o of shots) {
        const err = noticed.get(o.id)!.err;
        if (o.total > 0) {
          const t = Math.max(0, o.total - o.t + err), d = at(t);
          if (t >= safe && hypot(me.x + way.x * d - o.tx, me.z + way.z * d - o.tz) < (o.data.area ?? o.r) + me.r + MARGIN) sum += 1;
          continue;
        }
        for (let t = safe; t < 1; t += 0.05) {
          const d = at(t), k = t + err;
          if (hypot(me.x + way.x * d - o.x - o.vx * k, me.z + way.z * d - o.z - o.vz * k) >= o.r + me.r + MARGIN * 0.6) continue;
          sum += 1;
          break;
        }
      }
      return sum;
    },
  };
  return eyes;
}
export type Eyes = ReturnType<typeof makeEyes>;
