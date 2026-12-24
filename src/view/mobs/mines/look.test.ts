import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { attacksOf, checkFallen, checkModels, checkMoves, load } from '../common/check.test.ts';
import { triangles } from '../../render/model.ts';
import { cart, rails } from './cart.ts';
import { look } from './index.ts';

for (const id of ['oskolok', 'kamenschik', 'letuchka', 'prikazchik', 'hor']) test(`${(foes[id] ?? guards[id]).name}: модель по бюджету, движения полные, удар приходится на касание`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('каждый сигнал штолен из sim виден или двигает врага, и слышен', () => {
  const text = ['oskolok', 'kamenschik', 'letuchka'].map((f) => readFileSync(new URL(`../../../sim/mobs/mines/${f}.ts`, import.meta.url), 'utf8')).join('\n');
  const cues = new Set([...text.matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1])), notes = [...text.match(/NOTES = \[(.*?)\]/)![1].matchAll(/'([\w.]+)'/g)].map((m) => m[1]);
  assert.equal(cues.size, 6); assert.equal(notes.length, 3);
  cues.delete('hor.beat');
  assert.ok(look.mobs!.hor.kind!(load('mobs/mines/hor').bones!).clips.beat);
  for (const c of [...cues, ...notes]) { assert.ok(look.fx![0].effects![c], `${c} не виден`); assert.ok(look.sounds![`cue.${c}`], `${c} не слышен`); }
});
/** Точка модели, привязанная к кости, в миг движения. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3);
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, { id: clip, t, touch, total: touch * 2 }, 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (p[0] - at[0]) + w[b + 1] * (p[1] - at[1]) + w[b + 2] * (p[2] - at[2]) + w[b + 3]; });
}
test('кувалда в замахе выше головы, в миг касания бьёт в пол перед собой, не проваливаясь', () => {
  for (const [id, head] of [['kamenschik', [-1.02, 0.34, 0.92]], ['prikazchik', [-1.08, 0.3, 0.98]]] as const) {
    const up = where(id, 'kamenschik.slam', 0.79, 0.9, 'maul', head), hit = where(id, 'kamenschik.slam', 0.9, 0.9, 'maul', head);
    assert.ok(up[1] > 2.6, `${id} вверху ${up}`);
    assert.ok(hit[1] > 0 && hit[1] < 0.4 && hit[2] > 1.8 && Math.abs(hit[0]) < 0.3, `${id} внизу ${hit}`);
  }
});
test('Летучка в касании ниже, чем висит, и не под землёй', () => {
  const [a] = attacksOf('letuchka'), fly = look.mobs!.letuchka.fly!, y = (t: number): number => fly + where('letuchka', a.id, t, a.windup, 'body', [0, 0.36, 0])[1];
  assert.ok(y(a.windup) < y(0) - 0.3 && y(a.windup) > 0.5, `${y(0)} → ${y(a.windup)}`);
});
/** Кукла сцены: помнит, какие копии взяли и вернули. */
function stage() {
  const actors: { name: string; visible: boolean; x: number; y: number; z: number; turn: number; free: boolean }[] = [];
  return { actors, kit: { height: () => 0, copy(name: string) {
    const a = { name, visible: false, x: 0, y: 0, z: 0, turn: 0, free: false }; actors.push(a);
    return { bones: null, free: () => { a.free = true; }, actor: { set visible(v: boolean) { a.visible = v; }, position: { set(x: number, y: number, z: number) { Object.assign(a, { x, y, z }); } }, turn: { set(_x: number, y: number, _z: number, w: number) { a.turn = 2 * Math.atan2(y, w); } } } };
  } } as never };
}
test('рельсы покрывают всю полосу волной от начала, вагонетка едет носом вперёд, копии возвращаются', () => {
  const s = stage(), at = { x: 3, y: 0, z: 0, turn: Math.PI / 2 }, r = rails(s.kit, { w: 20 } as never);
  r.update({} as never, at, { time: 5 } as never);
  assert.equal(s.actors.length, 10); assert.ok(s.actors.every((a) => !a.visible));
  r.update({} as never, at, { time: 6 } as never);
  assert.ok(s.actors.every((a, i) => a.visible && Math.abs(a.x - (3 + i * 2 + 1)) < 1e-6 && Math.abs(a.z) < 1e-6 && Math.abs(a.y) < 1e-6 && Math.abs(a.turn - Math.PI / 2) < 1e-6));
  const c = cart(s.kit); c.update({} as never, at, { time: 6 } as never);
  assert.ok(s.actors[10].visible && Math.abs(s.actors[10].turn - Math.PI / 2) < 0.05);
  r.free(); c.free(); assert.ok(s.actors.every((a) => a.free));
  assert.ok(triangles(load('mobs/mines/cart').lods[0]) + 14 * triangles(load('mobs/mines/rails').lods[0]) < 12000, 'вагонетка с рельсами дороже тяжёлого врага');
});

test('погибшие лежат на земле: не висят и не проваливаются', () => checkFallen(look.mobs!));
