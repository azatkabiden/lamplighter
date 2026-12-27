import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { attacksOf, checkFallen, checkModels, checkMoves, load } from '../common/check.test.ts';
import { triangles } from '../../render/model.ts';
import { cart, rails } from './cart.ts';
import { look } from './index.ts';

for (const id of ['shard', 'stonemason', 'flitter', 'overseer', 'choir']) test(`${(foes[id] ?? guards[id]).name}: model within budget, motions complete, hit lands on contact`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('every mine signal from the sim is visible or moves a foe, and audible', () => {
  const text = ['shard', 'stonemason', 'flitter'].map((f) => readFileSync(new URL(`../../../sim/mobs/mines/${f}.ts`, import.meta.url), 'utf8')).join('\n');
  const cues = new Set([...text.matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])), notes = [...text.match(/NOTES = \[(.*?)\]/)![1].matchAll(/'([\w.]+)'/g)].map((m) => m[1]);
  assert.equal(cues.size, 6); assert.equal(notes.length, 3);
  cues.delete('choir.beat');
  assert.ok(look.mobs!.choir.kind!(load('mobs/mines/choir').bones!).clips.beat);
  for (const c of [...cues, ...notes]) { assert.ok(look.fx![0].effects![c], `${c} not visible`); assert.ok(look.sounds![`cue.${c}`], `${c} not audible`); }
});
/** Model point bound to a bone at a motion moment. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3);
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, { id: clip, t, touch, total: touch * 2 }, 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (p[0] - at[0]) + w[b + 1] * (p[1] - at[1]) + w[b + 2] * (p[2] - at[2]) + w[b + 3]; });
}
test('sledgehammer above the head in windup, at contact hits the floor in front without sinking', () => {
  for (const [id, head] of [['stonemason', [-1.02, 0.34, 0.92]], ['overseer', [-1.08, 0.3, 0.98]]] as const) {
    const up = where(id, 'stonemason.slam', 0.79, 0.9, 'maul', head), hit = where(id, 'stonemason.slam', 0.9, 0.9, 'maul', head);
    assert.ok(up[1] > 2.6, `${id} at top ${up}`);
    assert.ok(hit[1] > 0 && hit[1] < 0.4 && hit[2] > 1.8 && Math.abs(hit[0]) < 0.3, `${id} at bottom ${hit}`);
  }
});
test('Flitter at contact is lower than it hovers, and not underground', () => {
  const [a] = attacksOf('flitter'), fly = look.mobs!.flitter.fly!, y = (t: number): number => fly + where('flitter', a.id, t, a.windup, 'body', [0, 0.36, 0])[1];
  assert.ok(y(a.windup) < y(0) - 0.3 && y(a.windup) > 0.5, `${y(0)} → ${y(a.windup)}`);
});
/** Scene puppet: remembers which copies were taken and returned. */
function stage() {
  const actors: { name: string; visible: boolean; x: number; y: number; z: number; turn: number; free: boolean }[] = [];
  return { actors, kit: { height: () => 0, copy(name: string) {
    const a = { name, visible: false, x: 0, y: 0, z: 0, turn: 0, free: false }; actors.push(a);
    return { bones: null, free: () => { a.free = true; }, actor: { set visible(v: boolean) { a.visible = v; }, position: { set(x: number, y: number, z: number) { Object.assign(a, { x, y, z }); } }, turn: { set(_x: number, y: number, _z: number, w: number) { a.turn = 2 * Math.atan2(y, w); } } } };
  } } as never };
}
test('rails cover the whole lane as a wave from the start, the cart goes nose first, copies return', () => {
  const s = stage(), at = { x: 3, y: 0, z: 0, turn: Math.PI / 2 }, r = rails(s.kit, { w: 20 } as never);
  r.update({} as never, at, { time: 5 } as never);
  assert.equal(s.actors.length, 10); assert.ok(s.actors.every((a) => !a.visible));
  r.update({} as never, at, { time: 6 } as never);
  assert.ok(s.actors.every((a, i) => a.visible && Math.abs(a.x - (3 + i * 2 + 1)) < 1e-6 && Math.abs(a.z) < 1e-6 && Math.abs(a.y) < 1e-6 && Math.abs(a.turn - Math.PI / 2) < 1e-6));
  const c = cart(s.kit); c.update({} as never, at, { time: 6 } as never);
  assert.ok(s.actors[10].visible && Math.abs(s.actors[10].turn - Math.PI / 2) < 0.05);
  r.free(); c.free(); assert.ok(s.actors.every((a) => a.free));
  assert.ok(triangles(load('mobs/mines/cart').lods[0]) + 14 * triangles(load('mobs/mines/rails').lods[0]) < 12000, 'a cart with rails costs more than a heavy foe');
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
