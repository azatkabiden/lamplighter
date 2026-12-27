import { kitOf, mindOf } from './mind.ts';
import type { Content, Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import type { Actor, Blow, RunSpec, Zone } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { content } from '../content.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

/** Shared by ai tests, no tests here. An arena where the hero doesn't die, and events per tick. */
export interface Probe { s: Sim; me: Actor; log: { t: number; e: GameEvent }[] }

export function probe(o: SimOptions = {}, spec: Partial<RunSpec> = {}): Probe {
  const log: Probe['log'] = [], s = quiet({ ...o, listeners: [(e) => { log.push({ t: s.w.time, e: { ...e } }); }] }, spec);
  return { s, me: s.hero.actor(), log };
}
export function run(p: Probe, seconds: number, each?: () => void | boolean): void {
  for (let n = Math.floor(seconds * 60 + 0.5); n > 0; n--) {
    p.me.hp = p.me.maxHp;
    p.s.step(emptyInput());
    if (each?.() === true) return;
  }
}
/** Run until it happens. Didn't happen: false. */
export function until(p: Probe, done: () => boolean, limit = 15): boolean {
  let ok = false;
  run(p, limit, () => (ok = done()));
  return ok;
}
export const of = <T extends GameEvent['type']>(p: Probe, type: T): Extract<GameEvent, { type: T }>[] =>
  p.log.map((l) => l.e).filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** A foe already in combat. */
export function foe(p: Probe, def: string, x: number, z: number, state = 'chase'): Actor {
  const a = p.s.ai.spawn(def, x, z);
  a.ai.state = state;
  return a;
}
/** Uses only this attack, the others "cool down". No id: the main one. */
export function only(p: Probe, a: Actor, id = data.foes[a.def].attacks[0]): Actor {
  mindOf(p.s, a).used = kitOf(p.s, a.def).attacks.map((it) => (it.id === id ? -1e6 : 1e6));
  return a;
}
/** A foe that started the main attack's windup. */
export function winding(p: Probe, def: string, x = 1.5): Actor {
  const a = only(p, foe(p, def, x, 0));
  if (!until(p, () => a.action?.phase === 'windup')) throw new Error(`${def} did not start the windup`);
  return a;
}
/** Hero hit on a foe with exact damage. */
export function strike(p: Probe, a: Actor, o: Partial<Blow> = {}, from: { x: number; z: number } = p.me): number {
  return p.s.combat.hit(a, blow({ tag: 'test', scale: 'raw', base: 5, ...o }), { source: p.me.id, team: 'hero', x: from.x, z: from.z });
}
export const wall = (p: Probe, x: number, z: number, x2: number, z2: number, low = false): void => {
  p.s.map.walls.push({ x, z, x2, z2, r: 0.4, low });
  p.s.w.navVersion++;
};
export const zones = (p: Probe, a: Actor): Zone[] => p.s.w.zones.filter((z) => z.owner === a.id && !z.dead);

/** Camera from src/view/camera: the sim layer can't import it, so the numbers are here and cases.test.ts checks they match that file. */
export const PITCH = Math.atan2(14.2 - 1.45, Math.hypot(2.6, 18.3)), FOV = 36.5, CHEST = 0.9, DISTANCE = Math.hypot(2.7 - 0.5, 14.2 - CHEST, 16 + 0.4);
const up = Math.sin(PITCH), along = Math.cos(PITCH), HALF = Math.tan((FOV * Math.PI) / 360);
/** Whether the player sees at least the upper body of a foe there: 16:9 screen, the ray to the camera eye doesn't hit a 1.8 m wall. */
export function visible(s: Sim, x: number, z: number): boolean {
  const h = s.hero.actor(), dx = x - h.x, dz = z - h.z, belt = 0.6, wall = 1.8, y = belt - CHEST;
  const depth = DISTANCE - dz * along - y * up, high = y * along - dz * up;
  if (depth <= 0 || Math.abs(high / depth) > HALF || Math.abs(dx / depth) > (HALF * 16) / 9) return false;
  const k = (wall - belt) / (CHEST + DISTANCE * up - belt);
  return s.nav.ray(x, z, x - dx * k, z + (DISTANCE * along - dz) * k, false) === 1;
}

/** No world behaviors yet: a simple hit from the table row instead. A real one takes its place when it appears. */
export function standIns(): Content {
  const out: Required<Pick<Content, 'mobs' | 'attacks'>> = { mobs: {}, attacks: {} };
  for (const foe of Object.values(data.foes)) {
    if (content.some((c) => c.mobs?.[foe.id])) continue;
    out.mobs[foe.id] = {};
    foe.attacks.forEach((id, i) => {
      const row = data.attacks[id], next = foe.attacks[i + 1], n = row.numbers;
      if (row.seat === 'free' || content.some((c) => c.attacks?.[id])) return;
      out.attacks[id] = {
        windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn ?? { kind: 'line', len: n.range, w: 0.5 }, atTarget: row.atTarget,
        blow: blow({ tag: id, base: row.damage, heavy: row.heavy }),
        tailStep(s, me, act) {
          if (!n.dash || act.data.went) return;
          act.data.went = 1;
          s.nav.dash(me, me.x + cos(act.face) * row.warn!.len!, me.z + sin(act.face) * row.warn!.len!, n.dash);
        },
        end(s, me) { if (next && data.attacks[next].numbers.follow) s.ai.attack(me, next); },
      };
    });
  }
  return out;
}
