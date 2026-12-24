import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { triangles } from '../../render/model.ts';
import { checkModels, checkMoves, load, lowest } from '../common/check.test.ts';
import { greatBall } from './ball.ts';
import { look } from './index.ts';

for (const id of ['snezhnik', 'ledorub', 'vyuga', 'konduktor', 'lavinschik']) test(`${(foes[id] ?? guards[id]).name}: модель по бюджету, движения полные, удар приходится на касание`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('каждый сигнал перевала из sim виден и слышен', () => {
  const text = ['snezhnik', 'ledorub', 'vyuga'].map((f) => readFileSync(new URL(`../../../sim/mobs/pass/${f}.ts`, import.meta.url), 'utf8')).join('\n'), cues = new Set([...text.matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1]));
  assert.equal(cues.size, 6);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} не виден`); assert.ok(look.sounds![`cue.${c}`], `${c} не слышен`); }
});
/** Точка модели, привязанная к кости, в миг движения. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3);
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, { id: clip, t, touch, total: touch * 2 }, 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (p[0] - at[0]) + w[b + 1] * (p[1] - at[1]) + w[b + 2] * (p[2] - at[2]) + w[b + 3]; });
}
test('клювы и пики в миг касания впереди тела и над землёй, в замахе позади', () => {
  for (const [id, tip] of [['ledorub', [0.5, 0.65, 0.95]], ['konduktor', [0.98, 0.5, 0.86]]] as const) for (const [clip, touch, side] of [['ledorub.lunge', 0.45, -1], ['ledorub.second', 0.35, 1]] as const) {
    const bone = side < 0 ? 'fore.R' : 'fore.L', p = [tip[0] * side, tip[1], tip[2]], hit = where(id, clip, touch, touch, bone, p), back = where(id, clip, touch * 0.5, touch, bone, p);
    assert.ok(hit[2] > 0.9 && hit[2] > back[2] + 0.4, `${id} ${clip}: ${back} → ${hit}`);
    assert.ok(hit[1] > -0.05 && hit[1] < 2, `${id} ${clip}: остриё на ${hit[1]}`);
  }
});
test('лопата лавинщика бьёт в снег перед собой, а горб перед комом растёт', () => {
  const blade = [-1.24, 0.14, 1.14], up = where('lavinschik', 'snezhnik.wall', 0.5, 0.6, 'maul', blade), hit = where('lavinschik', 'snezhnik.wall', 0.6, 0.6, 'maul', blade);
  assert.ok(up[1] > 2.6 && hit[1] < 0.6 && hit[1] > -0.35 && hit[2] > 1.6, `${up} → ${hit}`);
  const top = (t: number): number => { const a = where('lavinschik', 'lavinschik.ball', t, 1.1, 'peak', [0, 3.2, -0.4]), b = where('lavinschik', 'lavinschik.ball', t, 1.1, 'hump', [0, 1.3, -0.2]); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  assert.ok(top(0.95) > top(0) * 1.15);
});
test('ком катится без скольжения, стенка встаёт из снега и перед концом оседает', () => {
  const a = { y: 0, q: [0, 0, 0, 1], free: false }, kit = { copy: () => ({ bones: null, free: () => { a.free = true; }, actor: { visible: false, position: { set(_x: number, y: number) { a.y = y; } }, turn: { set(...q: number[]) { a.q = q; } } } }) } as never;
  const ball = greatBall(kit), at = { x: 0, y: 0, z: 0, turn: 0 };
  ball.update({} as never, at, { time: 1 } as never);
  ball.update({} as never, { ...at, z: 1.38 * Math.PI / 2 }, { time: 2 } as never);
  // четверть окружности проехал, на четверть и повернулся, верх ушёл вперёд
  assert.ok(Math.abs(2 * Math.asin(a.q[0]) - Math.PI / 2) < 1e-6 && Math.abs(a.y - 1.28) < 0.1);
  ball.free(); assert.ok(a.free);
  const wall = look.walls!['snezhnik.wall'], y = (time: number): number => { const o = { y: 0 }; wall.move!(o as never, { since: 0, until: 8 } as never, { time } as never); return o.y; };
  assert.ok(y(0) < -1 && Math.abs(y(1)) < 1e-6 && y(7.9) < -0.5);
  assert.ok(triangles(load('mobs/pass/great-ball').lods[0]) < 6000 && triangles(load('mobs/pass/wall').lods[0]) < 3000);
});
test('погибший лежит на земле, а не висит над ней', () => {
  for (const [id, m] of Object.entries(look.mobs!)) { const d = m.death!, y = lowest(m, 'death', d * 0.7, 0.25, d); assert.ok(y < 0.06, `${id} висит на ${y}`); }
});
