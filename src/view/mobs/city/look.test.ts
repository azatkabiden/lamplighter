import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { checkFallen, checkModels, checkMoves } from '../common/check.test.ts';
import { look } from './index.ts';

const ALL = ['shade', 'mannequin', 'lampthief', 'sweeper', 'twins'];
for (const id of ALL) test(`${(foes[id] ?? guards[id]).name}: model within budget, motions complete, hit lands on contact`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('every city signal from the sim is visible and audible', () => {
  const text = ['shade', 'mannequin', 'lampthief'].map((f) => readFileSync(new URL(`../../../sim/mobs/city/${f}.ts`, import.meta.url), 'utf8')).join('\n'), cues = new Set([...text.matchAll(/'cue', \{ id: ([^,]+),/g)].flatMap((m) => [...m[1].matchAll(/'([\w.]+)'/g)].map((q) => q[1])));
  assert.equal(cues.size, 7);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} not visible`); assert.ok(look.sounds![`cue.${c}`], `${c} not audible`); }
  for (const [id, names] of [['shade', ['roll', 'fade']], ['mannequin', ['freeze', 'wake']], ['twins', ['freeze', 'wake']]] as const) for (const n of names) assert.ok(checkModels(id, look.mobs![id]).clips[n], `${id}: no ${n}`);
});
/** Bone position and point near it at a motion moment. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p?: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3), q = p ?? at;
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, clip === 'idle' ? null : { id: clip, t, touch, total: touch * 2 }, clip === 'idle' ? t : 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (q[0] - at[0]) + w[b + 1] * (q[1] - at[1]) + w[b + 2] * (q[2] - at[2]) + w[b + 3]; });
}
test('a watched Mannequin stands like an object: for a stance loop the body does not breathe, only the price tag sways and the head creaks once', () => {
  const kind = checkModels('mannequin', look.mobs!.mannequin), m = new Mob(kind), seen: number[][] = [];
  for (let i = 0; i < 60; i++) { m.update(0.1, 0, 0, null, 1); seen.push(['body', 'leg.L', 'leg.R', 'back'].flatMap((b) => [3, 7, 11].map((k) => m.world[kind.skeleton.index[b] * 12 + k]))); }
  for (let k = 0; k < seen[0].length; k++) { const v = seen.slice(20).map((s) => s[k]); assert.ok(Math.max(...v) - Math.min(...v) < 0.02); }
});
test('Mannequin palms and blades are low and forward at contact, the Street Sweeper broom arcs right to left', () => {
  const palm = where('mannequin', 'mannequin.slam', 0.7, 0.7, 'hand.L'), up = where('mannequin', 'mannequin.slam', 0.6, 0.7, 'hand.L');
  assert.ok(up[1] > 2.2 && palm[1] < 1 && palm[1] > 0 && palm[2] > 0.9, `${up} → ${palm}`);
  const brush = [-1.2, 0.5, 0.86], side = (t: number): number => { const [x, , z] = where('sweeper', 'sweeper.sweep', t, 0.9, 'maul', brush); const a = Math.atan2(x, z); return a > 2.2 ? a - 6.2832 : a; };
  assert.ok(Math.abs(side(0.9)) < 1.2, `contact ${side(0.9)}`);
  assert.ok(side(0.78) < -1.2, `windup ${side(0.78)}`); assert.ok(side(1.06) > 0.9, `end ${side(1.06)}`);
  const cap = [-0.6, 1.8, 0.95];
  assert.ok(where('lampthief', 'lampthief.snuff', 1.3, 1.5, 'fore.R', cap)[1] > where('lampthief', 'lampthief.snuff', 1.5, 1.5, 'fore.R', cap)[1] + 0.5);
});
test("the Shade's roll makes a full turn and ends in stance", () => {
  const start = where('shade', 'roll', 0, 0.15, 'head'), end = where('shade', 'roll', 0.3, 0.15, 'head'), mid = where('shade', 'roll', 0.08, 0.15, 'head');
  assert.ok(end[1] > 1.2 && mid[1] < 0.6, `${start} → ${mid} → ${end}`);
});

test('the dead lie on the ground: not hanging or sinking', () => checkFallen(look.mobs!));
