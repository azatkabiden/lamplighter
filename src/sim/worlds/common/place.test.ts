import assert from 'node:assert/strict';
import { hypot } from '../../../core/math.ts';
import { FOREVER, type Actor, type Ground, type Prop, type Spot, type Vec, type World5 } from '../../../core/types.ts';
import { probe, type Probe } from '../../ai/probe.test.ts';
import { data } from '../../../data/index.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';

/** Shared by spot tests, no tests here. */
export const far = (a: Vec, b: Vec): number => hypot(a.x - b.x, a.z - b.z);
export const ground = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number): Ground => ({ kind, x, z, hw, hd, face: 0, level: FOREVER });
/** Empty world clearing: ground and spots as from a map, world mechanic on. */
export function field(world: World5, lay: (p: Probe) => void = () => {}, grounds: Ground[] = [], seed = 1): Probe {
  const p = probe({}, { seed }), { s } = p;
  s.map.walls.length = 0;
  s.map.grounds.push(...grounds);
  s.map.world = world;
  // No trial arena waves.
  s.map.pieces[0].role = 'passage';
  s.w.navVersion++;
  s.place(p.me, -16, 8);
  lay(p);
  s.step(emptyInput());
  return p;
}
export const spot = (p: Probe, id: string, kind: string, x: number, z: number, tags: string[], face = 0): Spot => { const q = { id, kind, x, z, face, tags: [...tags, 'room=0'] }; p.s.map.spots.push(q); return q; };
export const put = (p: Probe, def: string, x: number, z: number, o: Partial<Prop> = {}): Prop => p.s.level.prop(def, x, z, { ...o, data: { room: 0, ...o.data } });
/** A block spot and its wall across the view to the right. */
export function gate(p: Probe, def: string, x: number, z: number): void {
  spot(p, `gate-${def}`, 'block', x, z, [def, 'w=4', 'd=0.8']);
  p.s.level.wall({ def, x, z: z - 1.6, x2: x, z2: z + 1.6, r: 0.4 });
}
export const fence = (p: Probe, x: number, z: number, x2: number, z2: number): void => { p.s.map.walls.push({ x, z, x2, z2, r: 0.4, low: false }); p.s.w.navVersion++; };
/** The world goes on the same after loading. The test edited the map by hand, so the real map's fingerprint substitutes its check. */
export function same(p: Probe, seconds = 2, i = emptyInput()): void {
  const a = p.s, b = loadSim(JSON.stringify({ ...JSON.parse(a.save()), map: JSON.parse(quiet({}, { seed: a.w.run.seed }).save()).map }));
  Object.assign(b.map, structuredClone(a.map));
  assert.equal(fingerprint(b), fingerprint(a));
  for (let n = 0; n < seconds * 60; n++) { a.step(i); b.step(i); }
  assert.equal(b.save(), a.save());
}
/** Campaign on this level is running: first time or replay. Check saves outside it: a real level has its own map. */
export function campaign(p: Probe, level: string, again = false): void { const { run, profile } = p.s.w; run.kind = 'campaign'; run.level = level; profile.beacons.dusk = data.levels[level].number + (again ? 1 : 0); }
/** Hold E. */
export function push(p: Probe, seconds: number): void { const i = emptyInput(); i.held.use = true; i.pressed = ['use']; for (let n = 0; n < seconds * 60; n++) { p.s.step(i); i.pressed = []; } }
/** Kill all foes, including those about to come out. */
export const clear = (p: Probe): void => { for (const a of [...p.s.w.actors]) if (a !== p.me && !a.dead) p.s.combat.kill(a, p.me.id, 'test'); };
export const cold = (a: Actor): number => a.statuses.find((q) => q.id === 'cold')?.stacks ?? 0;
