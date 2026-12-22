import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Blow, RunSpec, Zone } from '../../core/types.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import type { SimOptions } from '../sim.ts';

/** Общее для тестов ai, самих тестов здесь нет. Арена, где герой не умирает, и события по шагам. */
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
/** Крутить, пока не случится. Не случилось: false. */
export function until(p: Probe, done: () => boolean, limit = 15): boolean {
  let ok = false;
  run(p, limit, () => (ok = done()));
  return ok;
}
export const of = <T extends GameEvent['type']>(p: Probe, type: T): Extract<GameEvent, { type: T }>[] =>
  p.log.map((l) => l.e).filter((e): e is Extract<GameEvent, { type: T }> => e.type === type);

/** Враг, который уже в бою. */
export function foe(p: Probe, def: string, x: number, z: number, state = 'chase'): Actor {
  const a = p.s.ai.spawn(def, x, z);
  a.ai.state = state;
  return a;
}
/** Враг, начавший замах. */
export function winding(p: Probe, def: string, x = 1.5): Actor {
  const a = foe(p, def, x, 0);
  if (!until(p, () => a.action?.phase === 'windup')) throw new Error(`${def} не начал замах`);
  return a;
}
/** Удар героя по врагу с точным уроном. */
export function strike(p: Probe, a: Actor, o: Partial<Blow> = {}, from: { x: number; z: number } = p.me): number {
  return p.s.combat.hit(a, blow({ tag: 'test', scale: 'raw', base: 5, ...o }), { source: p.me.id, team: 'hero', x: from.x, z: from.z });
}
export const wall = (p: Probe, x: number, z: number, x2: number, z2: number, low = false): void => {
  p.s.map.walls.push({ x, z, x2, z2, r: 0.4, low });
  p.s.w.navVersion++;
};
export const zones = (p: Probe, a: Actor): Zone[] => p.s.w.zones.filter((z) => z.owner === a.id && !z.dead);
