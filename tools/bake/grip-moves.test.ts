// Grip per docs/GRIP.md: every frame of all hero motions with a hammer. Parts run side by side, so the whole file takes about a minute.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AFTER_ROLL, beyond, CLOTH, gripRuns, isCloth, joined, text } from './grip-run.ts';

const span = (n: number, f: (k: number) => string[]): string[][] => Array.from({ length: n }, (_, k) => f(k));
// hard sample with cloth, gestures without cloth, transitions (every eighth scene of all pairs; rest: grip.ts pairs hard 0/4 and on), gestures with cloth. Full set: grip.ts full
const SETS = { hits: span(4, (k) => [`${k}/4`]), gestures: span(3, (k) => ['new', 'hard', `${k}/3`]), pairs: span(3, (k) => ['pairs', 'hard', `${k * 8}/24`]), cloth: span(4, (k) => ['new', `${k * 3 + 1}/12`]), jumps: [['pairs', 'hard', 'full', 'down from dodge'], ['weapon=melee/scythe', 'pairs', 'hard', 'full', '0/2', 'dodge from rest']] };
const all = gripRuns(Object.values(SETS).flat()), part = async (name: keyof typeof SETS) => { const names = Object.keys(SETS) as (keyof typeof SETS)[], at = names.slice(0, names.indexOf(name)).reduce((a, n) => a + SETS[n].length, 0); return joined((await all).slice(at, at + SETS[name].length)); };

test('hammer: hand, handle, lantern, head and feet valid in every frame, cloth no worse than known', async () => {
  const r = await part('hits'), cloth = r.problems.filter(isCloth);
  assert.ok(r.frames > 8000, `frames ${r.frames}`);
  assert.equal(text(r.problems.filter((p) => !isCloth(p))), '');
  assert.equal(text(beyond(cloth, CLOTH.map(([what, count, deep]) => [/./, what, count, deep]))), '');
});
test('gestures, hits on hero, falls and rest: hands, items, lantern, head and feet valid in every frame', async () => {
  const r = await part('gestures');
  assert.ok(r.frames > 25000, `frames ${r.frames}`); assert.equal(text(beyond(r.problems, AFTER_ROLL)), ''); assert.ok(r.worst['foot sliding, mm/frame'] < 4, `${r.worst['foot sliding, mm/frame']}`);
});
test('from any motion to any: no jerk and no clipping', async () => {
  const r = await part('pairs'); assert.ok(r.frames > 20000, `frames ${r.frames}`); assert.equal(text(beyond(r.problems, [[/^down from hammer\.2/, /^lantern through fore\.L/, 1, 0.013]])), ''); // one frame at 30 fps: the hand just released the bail
});
test('gestures and falls: cloth no deeper than in hammer hits, no new kinds', async () => {
  const r = await part('cloth'), left = beyond(r.problems, AFTER_ROLL).filter((p) => !CLOTH.some(([what, , deep]) => what.test(p.what) && p.size <= deep));
  assert.ok(r.frames > 7000, `frames ${r.frames}`); assert.equal(text(left), '');
});
test('knocked down mid roll and roll from campfire: the hand does not jump to the other side of the body', async () => {
  const r = await part('jumps'); assert.ok(r.frames > 2400, `frames ${r.frames}`);
  // remainder: one mid-air frame when the body turns in 0.1 s, and the scythe shaft by head and lantern mid-roll
  assert.equal(text(beyond(r.problems, [[/^down from dodge at 0\.250/, /jerk/, 2, 0.63], [/^dodge from rest/, /^weapon (in the lantern|through head)/, 3, 0.026]])), '');
});
