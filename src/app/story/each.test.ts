// Каждая подсказка сама по себе: без повода её нет, повод держится wait секунд, она появляется, дело её гасит навсегда, время нет.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Actor, Profile } from '../../core/types.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { homeRun } from '../../sim/campaign/index.ts';
import { makeItem, starter } from '../../sim/loot/index.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { HINTS, PATIENCE } from './hints.ts';
import { makeStory } from './index.ts';
import { quietView } from './view.ts';

const DT = 1 / 60;
interface Stage { s: Sim; p: Profile; me: Actor; emit(e: GameEvent): void; foe(dx: number, dz: number): Actor; top: string }
interface Case { camp?: boolean; known?: string[]; /** Повода ещё нет, но он близко. */ almost?(x: Stage): void; cause(x: Stage): void; /** Не то дело: не засчитывается. */ other?(x: Stage): void; deed(x: Stage): void }

const hit = (x: Stage, kind: 'melee' | 'ranged', source = x.me.id): void => x.emit({ type: 'hit', source, target: 9, targetDef: 'shoroh', tag: '', kind, element: 'none', amount: 5, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: 0, z: 0, dirX: 0, dirZ: 0 } as GameEvent);
const swing = (x: Stage, a: Actor): void => x.emit({ type: 'windup', actor: a.id, def: a.def, id: 'shoroh.bite', time: 1, x: a.x, z: a.z } as GameEvent);
const cases: Record<string, Case> = {
  walk: { cause() {}, deed(x) { for (let i = 0; i < 10; i++) { x.me.x += 0.2; tick(x); } } },
  melee: { almost: (x) => void x.foe(9, 0), cause: (x) => void x.foe(2.5, 0), other: (x) => { hit(x, 'ranged'); hit(x, 'melee', 77); }, deed: (x) => hit(x, 'melee') },
  dodge: { known: ['melee'], almost: (x) => void x.foe(2.5, 0), cause: (x) => swing(x, x.foe(2.5, 0)), other: (x) => x.emit({ type: 'dodge', actor: 77 } as GameEvent), deed: (x) => x.emit({ type: 'dodge', actor: x.me.id } as GameEvent) },
  ranged: { known: ['melee'], almost: (x) => void x.foe(3, 0), cause: (x) => { for (const a of x.s.w.actors) if (a.team === 'foe') a.dead = true; x.foe(8, 0); }, other: (x) => hit(x, 'melee'), deed: (x) => x.emit({ type: 'shot', owner: x.me.id } as GameEvent) },
  flash: { almost: (x) => void x.foe(3, 0), cause: (x) => { x.s.w.hero.flash = 100; }, deed: (x) => x.emit({ type: 'flash' } as GameEvent) },
  potion: { almost: (x) => { x.me.hp = x.me.maxHp * 0.6; }, cause: (x) => { x.me.hp = x.me.maxHp * 0.4; }, other: (x) => x.emit({ type: 'heal', target: x.me.id, amount: 1 } as GameEvent), deed: (x) => x.emit({ type: 'potion', id: 'resin' } as GameEvent) },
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
const item = (x: Stage, more: number) => { const it = makeItem(x.p, 'melee', 'hammer', (x.s.hero.weapon('melee')?.power ?? 1) + more, 'rare'); it.fresh = true; return it; };
let view = quietView(), story = makeStory(view, { label: (k) => k });
/** Кадр мира. Враги стоят и не бьют: повод меняет только проверка. */
function tick(x: Stage, input = emptyInput()): void {
  x.s.step(input);
  for (const a of x.s.w.actors) if (a.team === 'foe') { a.restUntil = 1e9; a.move.mode = 'stay'; a.vx = a.vz = 0; a.x = a.px = a.ai.homeX; a.z = a.pz = a.ai.homeZ; }
  story.update(DT, x.top);
}
/** Настоящее нажатие у предмета def (пусто: у того, что под рукой). */
function press(x: Stage, def: string, seconds: number): void {
  const p = def && x.s.w.props.filter((q) => q.def === def).at(-1);
  if (p) { x.me.x = x.me.px = p.x - 1.1; tick(x); }
  const input = emptyInput();
  input.held.use = true;
  tick(x, { ...input, pressed: ['use'] });
  for (let t = 0; t < seconds; t += DT) tick(x, input);
}
function stage(id: string, c: Case, done: string[]): Stage {
  const p = starter(newProfile()), x = { p, top: '' } as Stage, o = { listeners: [(e: GameEvent) => story.event(e)] };
  if (c.camp) p.beacons.dusk = 1;
  view = quietView();
  story = makeStory(view, { label: (k) => k, random: () => 0 });
  x.s = createSim(c.camp ? homeRun(p, { difficulty: 'dusk', power: 1 }, 1) : { kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, p, o);
  // Открытия своего маяка мир дописал сам: их скажут жители, а не подсказки.
  if (c.camp) p.unlocked = id === 'forge' ? ['person:zahar'] : p.unlocked;
  p.parts.story = { done, shown: {}, said: ['person:zahar', 'service:upgrade', 'service:scrap', 'camp:map'].map((u) => `open.${u}`), read: [], last: {}, sad: false };
  if (!c.camp) x.s.w.props.length = 0;
  x.me = x.s.hero.actor();
  x.emit = (e) => { const { type, ...rest } = e; x.s.emit(type, rest as never); };
  x.foe = (dx, dz) => { x.s.ai.spawn('shoroh', x.me.x + dx, x.me.z + dz); const a = x.s.w.actors.at(-1)!; a.x = a.px = a.ai.homeX = x.me.x + dx; a.z = a.pz = a.ai.homeZ = x.me.z + dz; return a; };
  story.world(x.s);
  return x;
}
/** Через сколько секунд подсказка появилась, −1: не появилась. */
function until(x: Stage, id: string, limit: number): number { for (let t = 0; t < limit; t += DT) { tick(x); if (story.now.hint?.id === id) return t; } return -1; }

test('у каждой подсказки есть своя проверка', () => { assert.deepEqual(Object.keys(cases).sort(), HINTS.map((h) => h.id).sort()); });
for (const h of HINTS) test(`${h.id}: вовремя, по делу, один раз`, () => {
  const c = cases[h.id], rest = HINTS.map((o) => o.id).filter((o) => o !== h.id), x = stage(h.id, c, [...rest]), part = (): string[] => x.p.parts.story!.done;
  if (c.almost) { c.almost(x); assert.equal(until(x, h.id, 3), -1, 'раньше времени'); }
  c.cause(x);
  const at = until(x, h.id, 6);
  assert.ok(at >= h.wait - 0.15 && at < h.wait + 0.6, `через ${at.toFixed(2)} с вместо ${h.wait}`);
  if (c.other) { c.other(x); tick(x); tick(x); assert.ok(!part().includes(h.id), 'засчитано не то дело'); }
  assert.ok(!part().includes(h.id));
  c.deed(x);
  tick(x);
  for (let i = 0; i < 8; i++) tick(x);
  assert.ok(part().includes(h.id), 'дело не засчитано');
  assert.ok(!story.now.hint || story.now.hint.done, 'сделано, а подсказка зовёт дальше');
  // Повод снова тот же: больше не показывают.
  until(x, '-', 1.2);
  c.cause(x);
  assert.equal(until(x, h.id, 8), -1, 'вернулась после дела');
});
test('умеет сам: сделал до подсказки, и её нет', () => {
  for (const h of HINTS) {
    const c = cases[h.id];
    if (h.id === 'use' || h.id === 'hold') continue;
    const x = stage(h.id, c, HINTS.map((o) => o.id).filter((o) => o !== h.id));
    if (h.id === 'walk') { x.me.vx = 0; }
    c.deed(x);
    c.cause(x);
    assert.equal(until(x, h.id, h.wait + 4), -1, h.id);
  }
});
test('не сделал: гаснет сама, напоминает реже и отстаёт, но сделанным это не считает', () => {
  const x = stage('melee', cases.melee, HINTS.map((o) => o.id).filter((o) => o !== 'melee')), shows: number[] = [];
  x.foe(2.5, 0);
  let was = false;
  for (let t = 0; t < 260; t += DT) { x.me.hp = x.me.maxHp; tick(x); const is = !!story.now.hint; if (is && !was) shows.push(t); was = is; }
  assert.equal(shows.length, PATIENCE.perPlace);
  assert.ok(shows[1] - shows[0] >= PATIENCE.show + PATIENCE.again[0] - 0.2 && shows[2] - shows[1] > shows[1] - shows[0], shows.join());
  assert.deepEqual(x.p.parts.story!.done.includes('melee'), false);
});
