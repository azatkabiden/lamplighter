import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { foes, guards } from '../../../data/foes.ts';
import { Mob } from '../../anim/clips.ts';
import { checkModels, checkMoves, lowest } from '../common/check.test.ts';
import { look } from './index.ts';

const ALL = ['ten', 'maneken', 'fonarnik', 'dvornik', 'bliznetsy'];
for (const id of ALL) test(`${(foes[id] ?? guards[id]).name}: модель по бюджету, движения полные, удар приходится на касание`, () => checkMoves(id, checkModels(id, look.mobs![id])));
test('каждый сигнал города из sim виден и слышен', () => {
  const text = ['ten', 'maneken', 'fonarnik'].map((f) => readFileSync(new URL(`../../../sim/mobs/city/${f}.ts`, import.meta.url), 'utf8')).join('\n'), cues = new Set([...text.matchAll(/'cue', \{ id: ([^,]+),/g)].flatMap((m) => [...m[1].matchAll(/'([\w.]+)'/g)].map((q) => q[1])));
  assert.equal(cues.size, 6);
  for (const c of cues) { assert.ok(look.fx![0].effects![c], `${c} не виден`); assert.ok(look.sounds![`cue.${c}`], `${c} не слышен`); }
  for (const [id, names] of [['ten', ['roll', 'fade']], ['maneken', ['freeze', 'wake']], ['bliznetsy', ['freeze', 'wake']]] as const) for (const n of names) assert.ok(checkModels(id, look.mobs![id]).clips[n], `${id}: нет ${n}`);
});
/** Место кости и точки при ней в миг движения. */
function where(id: string, clip: string, t: number, touch: number, bone: string, p?: readonly number[]): number[] {
  const kind = checkModels(id, look.mobs![id]), m = new Mob(kind), i = kind.skeleton.index[bone], at = kind.skeleton.rest.slice(i * 3, i * 3 + 3), q = p ?? at;
  for (let k = 0; k < 2; k++) m.update(0, 0, 0, clip === 'idle' ? null : { id: clip, t, touch, total: touch * 2 }, clip === 'idle' ? t : 1);
  return [0, 4, 8].map((r) => { const w = m.world, b = i * 12 + r; return w[b] * (q[0] - at[0]) + w[b + 1] * (q[1] - at[1]) + w[b + 2] * (q[2] - at[2]) + w[b + 3]; });
}
test('Манекен под взглядом стоит как вещь: за круг стойки тело не дышит, качается только ценник и раз скрипнет голова', () => {
  const kind = checkModels('maneken', look.mobs!.maneken), m = new Mob(kind), seen: number[][] = [];
  for (let i = 0; i < 60; i++) { m.update(0.1, 0, 0, null, 1); seen.push(['body', 'leg.L', 'leg.R', 'back'].flatMap((b) => [3, 7, 11].map((k) => m.world[kind.skeleton.index[b] * 12 + k]))); }
  for (let k = 0; k < seen[0].length; k++) { const v = seen.slice(20).map((s) => s[k]); assert.ok(Math.max(...v) - Math.min(...v) < 0.02); }
});
test('ладони Манекена и клинки в касании низко и впереди, метла Дворника идёт дугой справа налево', () => {
  const palm = where('maneken', 'maneken.slam', 0.7, 0.7, 'hand.L'), up = where('maneken', 'maneken.slam', 0.6, 0.7, 'hand.L');
  assert.ok(up[1] > 2.2 && palm[1] < 1 && palm[1] > 0 && palm[2] > 0.9, `${up} → ${palm}`);
  const brush = [-1.2, 0.5, 0.86], side = (t: number): number => { const [x, , z] = where('dvornik', 'dvornik.sweep', t, 0.9, 'maul', brush); const a = Math.atan2(x, z); return a > 2.2 ? a - 6.2832 : a; };
  assert.ok(Math.abs(side(0.9)) < 1.2, `касание ${side(0.9)}`);
  assert.ok(side(0.78) < -1.2, `замах ${side(0.78)}`); assert.ok(side(1.06) > 0.9, `конец ${side(1.06)}`);
  const cap = [-0.6, 1.8, 0.95];
  assert.ok(where('fonarnik', 'fonarnik.snuff', 1.3, 1.5, 'fore.R', cap)[1] > where('fonarnik', 'fonarnik.snuff', 1.5, 1.5, 'fore.R', cap)[1] + 0.5);
});
test('перекат Тени делает полный оборот и кончается стойкой', () => {
  const start = where('ten', 'roll', 0, 0.15, 'head'), end = where('ten', 'roll', 0.3, 0.15, 'head'), mid = where('ten', 'roll', 0.08, 0.15, 'head');
  assert.ok(end[1] > 1.2 && mid[1] < 0.6, `${start} → ${mid} → ${end}`);
});
test('погибший лежит на земле, а не висит над ней', () => {
  for (const [id, m] of Object.entries(look.mobs!)) { const d = m.death!, y = lowest(m, 'death', d * 0.7, 0.25, d); assert.ok(y < 0.06, `${id} висит на ${y}`); }
});
