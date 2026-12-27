import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { triangles } from '../../render/model.ts';
import { checkFallen, checkModels, checkMoves, load } from '../common/check.test.ts';
import { greatBall } from './ball.ts';
import { look } from './index.ts';

for (const id of ['snowling', 'icepick', 'blizzard', 'conductor', 'avalancher']) test(`${(foes[id] ?? guards[id]).name}: model within budget, motions complete, hit lands on contact`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('every pass signal from the sim is visible and audible', () => {
  const text = ['snowling', 'icepick', 'blizzard'].map((f) => readFileSync(new URL(`../../../sim/mobs/pass/${f}.ts`, import.meta.url), 'utf8')).join('\n'), cues = new Set([...text.matchAll(/emit\('cue', \{ id: '([\w.]+)'/g)].map((m) => m[1]));
  assert.equal(cues.size, 7);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} not visible`); assert.ok(look.sounds![`cue.${c}`], `${c} not audible`); }
});
/** Model point bound to a bone at a motion moment. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3);
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, { id: clip, t, touch, total: touch * 2 }, 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (p[0] - at[0]) + w[b + 1] * (p[1] - at[1]) + w[b + 2] * (p[2] - at[2]) + w[b + 3]; });
}
test('beaks and picks at contact are ahead of the body above ground, behind in windup', () => {
  for (const [id, tip] of [['icepick', [0.5, 0.65, 0.95]], ['conductor', [0.98, 0.5, 0.86]]] as const) for (const [clip, touch, side] of [['icepick.lunge', 0.45, -1], ['icepick.second', 0.35, 1]] as const) {
    const bone = side < 0 ? 'fore.R' : 'fore.L', p = [tip[0] * side, tip[1], tip[2]], hit = where(id, clip, touch, touch, bone, p), back = where(id, clip, touch * 0.5, touch, bone, p);
    assert.ok(hit[2] > 0.9 && hit[2] > back[2] + 0.4, `${id} ${clip}: ${back} → ${hit}`);
    assert.ok(hit[1] > -0.05 && hit[1] < 2, `${id} ${clip}: point at ${hit[1]}`);
  }
});
test("the avalancher's shovel hits the snow in front, the hump before the snowball grows", () => {
  const blade = [-1.24, 0.14, 1.14], up = where('avalancher', 'snowling.wall', 0.5, 0.6, 'maul', blade), hit = where('avalancher', 'snowling.wall', 0.6, 0.6, 'maul', blade);
  assert.ok(up[1] > 2.6 && hit[1] < 0.6 && hit[1] > -0.35 && hit[2] > 1.6, `${up} → ${hit}`);
  const top = (t: number): number => { const a = where('avalancher', 'avalancher.ball', t, 1.1, 'peak', [0, 3.2, -0.4]), b = where('avalancher', 'avalancher.ball', t, 1.1, 'hump', [0, 1.3, -0.2]); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  assert.ok(top(0.95) > top(0) * 1.15);
});
test('the snowball rolls without sliding, the wall rises from snow and settles before the end', () => {
  const a = { y: 0, q: [0, 0, 0, 1], free: false }, kit = { copy: () => ({ bones: null, free: () => { a.free = true; }, actor: { visible: false, position: { set(_x: number, y: number) { a.y = y; } }, turn: { set(...q: number[]) { a.q = q; } } } }) } as never;
  const ball = greatBall(kit), at = { x: 0, y: 0, z: 0, turn: 0 };
  ball.update({} as never, at, { time: 1 } as never);
  ball.update({} as never, { ...at, z: 1.38 * Math.PI / 2 }, { time: 2 } as never);
  // traveled a quarter of the circumference, turned a quarter, top moved forward
  assert.ok(Math.abs(2 * Math.asin(a.q[0]) - Math.PI / 2) < 1e-6 && Math.abs(a.y - 1.28) < 0.1);
  ball.free(); assert.ok(a.free);
  const wall = look.walls!['snowling.wall'], y = (time: number): number => { const o = { y: 0 }; wall.move!(o as never, { since: 0, until: 8 } as never, { time } as never); return o.y; };
  assert.ok(y(0) < -1 && Math.abs(y(1)) < 1e-6 && y(7.9) < -0.5);
  assert.ok(triangles(load('mobs/pass/great-ball').lods[0]) < 6000 && triangles(load('mobs/pass/wall').lods[0]) < 3000);
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
