// Хват по docs/GRIP.md: каждый кадр всех движений героя с молотом. Части идут рядом, поэтому весь файл около минуты.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AFTER_ROLL, beyond, CLOTH, gripRuns, isCloth, joined, text } from './grip-run.ts';

const span = (n: number, f: (k: number) => string[]): string[][] => Array.from({ length: n }, (_, k) => f(k));
// твёрдая выборка с тканью, жесты без ткани, переходы (каждая восьмая сцена всех пар; остальное: grip.ts pairs hard 0/4 и дальше), жесты с тканью. Полный набор: grip.ts full
const SETS = { hits: span(4, (k) => [`${k}/4`]), gestures: span(3, (k) => ['new', 'hard', `${k}/3`]), pairs: span(3, (k) => ['pairs', 'hard', `${k * 8}/24`]), cloth: span(4, (k) => ['new', `${k * 3 + 1}/12`]), jumps: [['pairs', 'hard', 'full', 'down из dodge'], ['weapon=melee/scythe', 'pairs', 'hard', 'full', '0/2', 'dodge из rest']] };
const all = gripRuns(Object.values(SETS).flat()), part = async (name: keyof typeof SETS) => { const names = Object.keys(SETS) as (keyof typeof SETS)[], at = names.slice(0, names.indexOf(name)).reduce((a, n) => a + SETS[n].length, 0); return joined((await all).slice(at, at + SETS[name].length)); };

test('молот: кисть, рукоять, фонарь, голова и стопы годны в каждом кадре, ткань не хуже известного', async () => {
  const r = await part('hits'), cloth = r.problems.filter(isCloth);
  assert.ok(r.frames > 8000, `кадров ${r.frames}`);
  assert.equal(text(r.problems.filter((p) => !isCloth(p))), '');
  assert.equal(text(beyond(cloth, CLOTH.map(([what, count, deep]) => [/./, what, count, deep]))), '');
});
test('жесты, удары по герою, падения и отдых: руки, вещи, фонарь, голова и стопы годны в каждом кадре', async () => {
  const r = await part('gestures');
  assert.ok(r.frames > 25000, `кадров ${r.frames}`); assert.equal(text(beyond(r.problems, AFTER_ROLL)), ''); assert.ok(r.worst['скольжение стопы, мм/кадр'] < 4, `${r.worst['скольжение стопы, мм/кадр']}`);
});
test('из любого движения в любое: ни рывка, ни прохода', async () => {
  const r = await part('pairs'); assert.ok(r.frames > 20000, `кадров ${r.frames}`); assert.equal(text(beyond(r.problems, [[/^down из hammer\.2/, /^фонарь сквозь fore\.L/, 1, 0.013]])), ''); // один кадр при 30 к/с: рука только что отпустила дужку
});
test('жесты и падения: ткань не глубже, чем у ударов молота, новых видов нет', async () => {
  const r = await part('cloth'), left = beyond(r.problems, AFTER_ROLL).filter((p) => !CLOTH.some(([what, , deep]) => what.test(p.what) && p.size <= deep));
  assert.ok(r.frames > 7000, `кадров ${r.frames}`); assert.equal(text(left), '');
});
test('сбит с ног посреди переката и перекат от костра: рука не прыгает на другую сторону тела', async () => {
  const r = await part('jumps'); assert.ok(r.frames > 2400, `кадров ${r.frames}`);
  // остаток: один кадр в полёте, когда тело делает оборот за 0,1 с, и древко косы у головы и фонаря в середине кувырка
  assert.equal(text(beyond(r.problems, [[/^down из dodge на 0\.250/, /рывок/, 2, 0.63], [/^dodge из rest/, /^оружие (в фонаре|сквозь head)/, 3, 0.026]])), '');
});
