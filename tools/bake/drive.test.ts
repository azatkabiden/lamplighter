// World-to-motions adapter on the real sim: what is pressed and what happened is what the hero plays. Lives here because the view may not take the world.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../src/core/api.ts';
import type { Input } from '../../src/core/commands.ts';
import { HERO } from '../../src/data/rules.ts';
import { arena, held, run, strike, wear } from '../../src/sim/hero/probe.test.ts';
import { cast, IDS } from '../../src/sim/artifacts/probe.test.ts';
import { Hero } from '../../src/view/hero/body.ts';
import { Drive } from '../../src/view/hero/drive.ts';
import { ARTIFACT, GESTURES } from '../../src/view/hero/gestures.ts';

type Seen = { act: string; t: number; touch: number; total: number; over: string; item: string; pushed: number };
function play(s: Sim): { hero: Hero; drive: Drive; go: (steps: number, i?: Partial<Input>) => Seen[]; look: () => Seen } {
  const hero = new Hero(), drive = new Drive(hero);
  const look = (): Seen => { for (const e of s.events) drive.hear(e, s); const i = drive.step(s, 1 / 60); hero.update(i, 1 / 60); return { act: i.act?.id ?? '', t: i.act?.t ?? 0, touch: i.act?.touch ?? 0, total: i.act?.total ?? 0, over: i.over?.id ?? '', item: drive.item, pushed: hero.sting.power }; };
  return { hero, drive, look, go: (steps, i = {}) => Array.from({ length: steps }, (_, k) => { run(s, 1, { ...i, pressed: k ? [] : (i.pressed ?? []) }); return look(); }) };
}
const acts = (l: Seen[]): string => [...new Set(l.map((x) => x.act))].join(' ');

test('hammer hit: motion, time and contact from the world', () => {
  const s = arena(); wear(s, 'melee', 'hammer'); const p = play(s); p.go(5); assert.equal(p.look().act, '');
  const l = p.go(20, { pressed: ['melee'], held: held('melee') }).filter((x) => x.act); assert.ok(l.length > 5); assert.equal(l[0].act, 'hammer.0');
  const a = s.hero.actor().action!; assert.ok(a); const now = p.look(); assert.deepEqual([now.t, now.touch, now.total], [a.t, a.windup, a.total]);
});
test('roll: time from the world, running does not interfere', () => {
  const s = arena(), p = play(s), l = p.go(60, { moveX: 1, pressed: ['dodge'] }), roll = l.filter((x) => x.act === 'dodge');
  assert.ok(Math.abs(roll.length / 60 - HERO.dodge.time) < 0.05, `${roll.length}`); assert.ok(Math.abs(roll[0].total - HERO.dodge.time) < 0.03); assert.equal(l.at(-1)!.act, '');
});
test('every artifact plays its own gesture and takes out its own item', () => {
  assert.deepEqual(Object.keys(ARTIFACT).sort(), [...IDS].sort());
  for (const id of IDS) { const s = arena(), p = play(s); p.go(2); if (!cast(s, id, 4)) { assert.match(id, /^(hook|thunder-jar)$/, 'does not work without a foe nearby'); s.emit('artifact', { id, slot: 0, x: 4, z: 0 }); } run(s, 0); const now = p.look(); assert.deepEqual([now.over, now.item], [ARTIFACT[id], id]); const l = p.go(80); assert.equal(l.at(-1)!.over, '', id); assert.ok(l.filter((x) => x.over).length <= GESTURES[ARTIFACT[id]].total * 60 + 1, id); }
});
test('potion and flash go over running, last gesture wins', () => {
  const s = arena(), p = play(s); s.hero.actor().hp = 20; s.w.hero.flash = 100;
  const l = p.go(12, { moveX: 1, pressed: ['potion'] }); assert.equal(l.at(-1)!.over, 'potion'); assert.equal(l.at(-1)!.act, ''); assert.ok(Math.hypot(s.hero.actor().vx, s.hero.actor().vz) > 3);
  const f = p.go(3, { moveX: 1, pressed: ['flash'] }); assert.equal(f.at(-1)!.over, 'flash');
});
test('a hit on the hero pushes, a poison tick does not', () => {
  const s = arena(), p = play(s); p.go(2); strike(s, 10); assert.ok(Math.max(...p.go(4).map((x) => x.pushed)) > 0.05);
  const q = arena(), r = play(q); r.go(2); strike(q, 10, { status: 1 }); assert.equal(Math.max(...r.go(4).map((x) => x.pushed)), 0);
});
test('a heavy hit knocks down for the time from the rules', () => {
  const s = arena(), p = play(s); p.go(2); strike(s, 10, { heavy: 1 }); const l = p.go(90), down = l.filter((x) => /^(down|fall)$/.test(x.act));
  assert.ok(Math.abs(down.length / 60 - HERO.downTime) < 0.05, `${down.length}`); assert.equal(down[0].total, HERO.downTime);
});
test('death, transfer and getting up; running breaks it', () => {
  for (const walk of [false, true]) {
    const s = arena(), p = play(s); p.go(2); strike(s, 1e5); const l = p.go(Math.round(HERO.reviveDelay * 60) + 20); assert.match(acts(l), /death rise$/, acts(l));
    assert.ok(l.findIndex((x) => x.act === 'death') < 4); const after = p.go(walk ? 8 : 70, walk ? { moveX: 1 } : {}); assert.equal(after.at(-1)!.act, '');
  }
});
test('a shot without an action in the world is still visible', () => {
  const s = arena(); wear(s, 'ranged', 'bow'); const p = play(s); p.go(5); const l = [...p.go(20, { aimX: 6, held: held('ranged'), pressed: ['ranged'] }), ...p.go(8, { aimX: 6 })];
  assert.ok(l.some((x) => /shoot|^bow/.test(x.act)), acts(l)); assert.equal(p.drive.slot, 'ranged');
});
test('holding E: digs or lights, release and the hand returns', () => {
  const s = arena(), me = s.hero.actor(); for (const x of s.w.props) x.dead = true; s.reg.props.mound = { hold: 1, use() {} }; s.level.prop('mound', me.x + 0.8, me.z);
  const p = play(s); p.go(2); const l = p.go(30, { held: held('use'), pressed: ['use'] }); assert.equal(l.at(-1)!.over, 'dig'); assert.equal(p.go(2).at(-1)!.over, '');
});
test('rest holds until the player moves', () => {
  const s = arena(), p = play(s); p.go(2); p.drive.hear({ type: 'rest', prop: 1 }, s); assert.equal(p.go(120).at(-1)!.act, 'rest'); assert.equal(p.go(12, { moveZ: 1 }).at(-1)!.act, ''); assert.equal(p.go(30).at(-1)!.act, '');
});
