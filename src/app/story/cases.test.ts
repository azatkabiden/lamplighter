// Cue, deed and scene of each hint. Checks nothing itself: each.test.ts calls it.
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Actor, Profile } from '../../core/types.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { homeRun } from '../../sim/campaign/index.ts';
import { makeItem, starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { makeStory } from './index.ts';
import { quietView } from './view.ts';

export const DT = 1 / 60;
export interface Stage { s: Sim; p: Profile; me: Actor; emit(e: GameEvent): void; /** Hold every frame: the world manages to fix its own. */ keep: (() => void)[]; foe(dx: number, dz: number): Actor; top: string }
export interface Case { camp?: boolean; known?: string[]; /** No cue yet, but it is close. */ almost?(x: Stage): void; cause(x: Stage): void; /** Wrong deed: does not count. */ other?(x: Stage): void; deed(x: Stage): void }

const hit = (x: Stage, kind: 'melee' | 'ranged', source = x.me.id): void => x.emit({ type: 'hit', source, target: 9, targetDef: 'rustle', tag: '', kind, element: 'none', amount: 5, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: 0, z: 0, dirX: 0, dirZ: 0 } as GameEvent);
const swing = (x: Stage, a: Actor): void => x.emit({ type: 'windup', actor: a.id, def: a.def, id: 'rustle.bite', time: 1, x: a.x, z: a.z } as GameEvent);
/** Slope far aside, shelter far m from the hero. */
function slope(x: Stage, far: number): void {
  x.s.level.prop('pass.avalanche', x.me.x, x.me.z - 60, { data: { x: 500, z: 500, w: 6, run: 6 } });
  x.s.map.spots.push({ id: 'refuge', kind: 'block', x: x.me.x + far, z: x.me.z, face: 0, tags: ['pass.refuge'] } as never);
}
export const cases: Record<string, Case> = {
  walk: { cause() {}, /** Moved, not walked. */ other(x) { x.me.x += 5; tick(x); x.me.drive = {} as never; for (let i = 0; i < 10; i++) { x.me.x += 0.2; story.update(DT); x.s.w.tick++; } x.me.drive = null; }, deed(x) { for (let i = 0; i < 10; i++) { x.me.x += 0.2; tick(x); } } },
  melee: { almost: (x) => void x.foe(9, 0), cause: (x) => void x.foe(2.5, 0), other: (x) => { hit(x, 'ranged'); hit(x, 'melee', 77); }, deed: (x) => hit(x, 'melee') },
  dodge: { known: ['melee'], almost: (x) => void x.foe(2.5, 0), cause: (x) => swing(x, x.foe(2.5, 0)), other: (x) => x.emit({ type: 'dodge', actor: 77 } as GameEvent), deed: (x) => x.emit({ type: 'dodge', actor: x.me.id } as GameEvent) },
  ranged: { known: ['melee'], almost: (x) => void x.foe(3, 0), cause: (x) => { for (const a of x.s.w.actors) if (a.team === 'foe') a.dead = true; x.foe(8, 0); }, other: (x) => hit(x, 'melee'), deed: (x) => x.emit({ type: 'shot', owner: x.me.id } as GameEvent) },
  flash: { almost: (x) => void x.foe(3, 0), cause: (x) => { x.s.w.hero.flash = 100; }, deed: (x) => x.emit({ type: 'flash' } as GameEvent) },
  potion: { almost: (x) => { x.me.hp = x.me.maxHp * 0.6; }, cause: (x) => { x.me.hp = x.me.maxHp * 0.4; }, other: (x) => x.emit({ type: 'heal', target: x.me.id, amount: 1 } as GameEvent), deed: (x) => x.emit({ type: 'potion', id: 'resin' } as GameEvent) },
  shelter: { almost: (x) => slope(x, 20), cause: (x) => { const near = x.s.map.spots.find((p) => p.tags.includes('pass.refuge')); if (near) near.x = x.me.x + 8; else slope(x, 8); }, other: (x) => x.emit({ type: 'cue', id: 'pass.settle' } as GameEvent), deed: (x) => x.emit({ type: 'cue', id: 'pass.calm' } as GameEvent) },
  artifact: { almost: (x) => { x.p.artifacts = ['top']; x.p.artifactSlots = ['top', '', '']; }, cause: (x) => void x.foe(4, 0), deed: (x) => x.emit({ type: 'artifact', id: 'top' } as unknown as GameEvent) },
  use: { known: ['walk'], almost: (x) => void x.s.level.prop('chest', x.me.x + 12, x.me.z), cause: (x) => void x.s.level.prop('chest', x.me.x + 4, x.me.z), other: (x) => x.emit({ type: 'prop', prop: 999 } as GameEvent), deed: (x) => press(x, 'chest', 0.2) },
  hold: { known: ['walk'], almost: (x) => void x.s.level.prop('mound', x.me.x + 4, x.me.z), cause: (x) => void x.s.level.prop('mound', x.me.x + 1.1, x.me.z), other: (x) => press(x, '', 0.25), deed: (x) => press(x, '', 3) },
  wear: { almost: (x) => { x.p.bag.push(item(x, 0)); }, cause: (x) => { x.p.bag.push(item(x, 5)); }, other: (x) => { x.top = 'bag'; tick(x); x.top = ''; }, deed: (x) => x.emit({ type: 'equipped' } as GameEvent) },
  slot: { cause: (x) => { x.p.artifacts = ['top']; }, other: (x) => { x.top = 'bag'; tick(x); x.top = ''; }, deed: (x) => { x.p.artifactSlots[0] = 'top'; } },
  charm: { cause: (x) => { x.p.level = 2; }, deed: (x) => { for (const k of ['melee', 'ranged', 'armor'] as const) for (const c of x.s.hero.weapon(k)?.charms ?? []) c.level = 1; } },
  map: { almost: (x) => { x.s.w.mod.level.seen = [0, 1, 2, 3]; }, cause: (x) => { x.s.w.tick = 95 * 60; }, other: (x) => { x.top = 'bag'; tick(x); x.top = ''; }, deed: (x) => { x.top = 'level-map'; tick(x); x.top = ''; } },
  forge: { camp: true, cause: (x) => { x.p.unlocked = ['person:zahar', 'service:upgrade']; }, deed: (x) => x.emit({ type: 'cue', id: 'loot.upgrade' } as GameEvent) },
  road: { camp: true, known: ['forge'], cause() {}, other: (x) => { x.top = 'world'; tick(x); x.top = ''; }, deed: (x) => x.emit({ type: 'travel' } as GameEvent) },
};
export const item = (x: Stage, more: number) => { const it = makeItem(x.p, 'melee', 'hammer', (x.s.hero.weapon('melee')?.power ?? 1) + more, 'rare'); it.fresh = true; return it; };
export let view = quietView(), story = makeStory(view, { label: (k) => k });
/** World frame. Foes stand and do not strike: only the check changes the cue. */
export function tick(x: Stage, input = emptyInput()): void {
  x.s.step(input);
  for (const a of x.s.w.actors) if (a.team === 'foe') { a.restUntil = 1e9; a.move.mode = 'stay'; a.vx = a.vz = 0; a.x = a.px = a.ai.homeX; a.z = a.pz = a.ai.homeZ; }
  for (const f of x.keep) f();
  story.update(DT, x.top);
}
/** A real press at item def (empty: at the one at hand). */
function press(x: Stage, def: string, seconds: number): void {
  const p = def && x.s.w.props.filter((q) => q.def === def).at(-1);
  if (p) { x.me.x = x.me.px = p.x - 1.1; tick(x); }
  const input = emptyInput();
  input.held.use = true;
  tick(x, { ...input, pressed: ['use'] });
  for (let t = 0; t < seconds; t += DT) tick(x, input);
}
export function stage(id: string, c: Case, done: string[]): Stage {
  const p = starter(newProfile()), x = { p, top: '', keep: [] } as unknown as Stage, o = { listeners: [(e: GameEvent) => story.event(e)] };
  if (c.camp) p.beacons.dusk = 1;
  view = quietView();
  story = makeStory(view, { label: (k) => k, random: () => 0 });
  x.s = createSim(c.camp ? homeRun(p, { difficulty: 'dusk', power: 1 }, 1) : { kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, p, o);
  // The world added its beacon's unlocks itself: villagers tell them, not hints.
  if (c.camp) p.unlocked = id === 'forge' ? ['person:zahar'] : p.unlocked;
  p.parts.story = { done, shown: {}, said: ['person:zahar', 'service:upgrade', 'service:scrap', 'camp:map'].map((u) => `open.${u}`), owed: [], read: [], last: {}, sad: false };
  if (!c.camp) x.s.w.props.length = 0;
  x.me = x.s.hero.actor();
  x.emit = (e) => { const { type, ...rest } = e; x.s.emit(type, rest as never); };
  x.foe = (dx, dz) => { x.s.ai.spawn('rustle', x.me.x + dx, x.me.z + dz); const a = x.s.w.actors.at(-1)!; a.x = a.px = a.ai.homeX = x.me.x + dx; a.z = a.pz = a.ai.homeZ = x.me.z + dz; return a; };
  story.world(x.s);
  return x;
}
/** After how many seconds the hint appeared, −1: it did not. */
export function until(x: Stage, id: string, limit: number): number { for (let t = 0; t < limit; t += DT) { tick(x); if (story.now.hint?.id === id) return t; } return -1; }
