import assert from 'node:assert/strict';
import { hypot } from '../../../core/math.ts';
import { FOREVER, type Actor, type Ground, type Prop, type Spot, type Vec, type World5 } from '../../../core/types.ts';
import { probe, type Probe } from '../../ai/probe.test.ts';
import { data } from '../../../data/index.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';

/** Общее для тестов мест, самих тестов здесь нет. */
export const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
export const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number): Ground => ({ kind, x, z, hw, hd, face: 0, level: FOREVER });
/** Пустая поляна мира: земля и места как с карты, механика мира включена. */
export function field(world: World5, lay: (p: Probe) => void = () => {}, grounds: Ground[] = [], seed = 1): Probe {
  const p = probe({}, { seed }), { s } = p;
  s.map.walls.length = 0;
  s.map.grounds.push(...grounds);
  s.map.world = world;
  // Без волн пробной арены.
  s.map.pieces[0].role = 'passage';
  s.w.navVersion++;
  s.place(p.me, -16, 8);
  lay(p);
  s.step(emptyInput());
  return p;
}
export const spot = (p: Probe, id: string, kind: string, x: number, z: number, tags: string[], face = 0): Spot => { const q = { id, kind, x, z, face, tags: [...tags, 'room=0'] }; p.s.map.spots.push(q); return q; };
export const put = (p: Probe, def: string, x: number, z: number, o: Partial<Prop> = {}): Prop => p.s.level.prop(def, x, z, { ...o, data: { room: 0, ...o.data } });
/** Место block и его стена поперёк взгляда вправо. */
export function gate(p: Probe, def: string, x: number, z: number): void {
  spot(p, `gate-${def}`, 'block', x, z, [def, 'w=4', 'd=0.8']);
  p.s.level.wall({ def, x, z: z - 1.6, x2: x, z2: z + 1.6, r: 0.4 });
}
export const fence = (p: Probe, x: number, z: number, x2: number, z2: number): void => { p.s.map.walls.push({ x, z, x2, z2, r: 0.4, low: false }); p.s.w.navVersion++; };
/** Мир после загрузки идёт так же. Карту тест поменял руками, поэтому её сверку подменяет отпечаток настоящей. */
export function same(p: Probe, seconds = 2, i = emptyInput()): void {
  const a = p.s, b = loadSim(JSON.stringify({ ...JSON.parse(a.save()), map: JSON.parse(quiet({}, { seed: a.w.run.seed }).save()).map }));
  Object.assign(b.map, structuredClone(a.map));
  assert.equal(fingerprint(b), fingerprint(a));
  for (let n = 0; n < seconds * 60; n++) { a.step(i); b.step(i); }
  assert.equal(b.save(), a.save());
}
/** Идёт кампания на этом уровне: впервые или повтор. Сверять сохранение надо вне её: у настоящего уровня своя карта. */
export function campaign(p: Probe, level: string, again = false): void { const { run, profile } = p.s.w; run.kind = 'campaign'; run.level = level; profile.beacons.dusk = data.levels[level].number + (again ? 1 : 0); }
/** Держать E. */
export function push(p: Probe, seconds: number): void { const i = emptyInput(); i.held.use = true; i.pressed = ['use']; for (let n = 0; n < seconds * 60; n++) { p.s.step(i); i.pressed = []; } }
/** Перебить всех врагов, и тех, что вот-вот выйдут. */
export const clear = (p: Probe): void => { for (const a of [...p.s.w.actors]) if (a !== p.me && !a.dead) p.s.combat.kill(a, p.me.id, 'test'); };
export const cold = (a: Actor): number => a.statuses.find((q) => q.id === 'cold')?.stacks ?? 0;
