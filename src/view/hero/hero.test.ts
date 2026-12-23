// Герой: походка, переходы, память и время кадра.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hero, RIG, type HeroInput } from './body.ts';
import { movesOf } from './moves.ts';
import { C } from './track.ts';

const still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });
const ALL = movesOf('hammer');
test('первый кадр сразу верен: поза не вырастает из нуля', () => {
  const h = new Hero(), i = still();
  h.update(i, 1 / 60); const a = [...h.weapon.at]; for (let k = 0; k < 30; k++) h.update(i, 1 / 60);
  assert.ok(Math.hypot(...a.map((v, c) => v - h.weapon.at[c])) < 0.04);
});
test('опорная стопа стоит в мире, шагов столько, сколько пройдено', () => {
  for (const [vx, vz] of [[0, 5.2], [0, 1.6], [5.2, 0], [0, -5.2], [3.7, 3.7]]) {
    const h = new Hero(), i = still(); let slip = 0, lifts = 0; const was = { L: [0, 0, 1], R: [0, 0, 1] };
    for (let k = 0; k < 180; k++) {
      i.vx = vx; i.vz = vz; i.x += vx / 60; i.z += vz / 60; h.update(i, 1 / 60);
      for (const n of ['L', 'R'] as const) { const f = h.feet[n]; if (!f.up && !was[n][2]) slip = Math.max(slip, Math.hypot(f.x - was[n][0], f.z - was[n][1])); if (f.up && !was[n][2]) lifts++; was[n] = [f.x, f.z, f.up ? 1 : 0]; }
    }
    assert.ok(slip < 0.004, `скольжение ${slip.toFixed(3)} при ${vx}, ${vz}`); assert.ok(lifts > 4, `шагов ${lifts}`);
  }
});
test('одинаково при 30 и 120 кадрах в секунду', () => {
  const run = (fps: number): number[] => { const h = new Hero(), i = still(); for (let k = 1; k <= fps * 0.5; k++) { i.act = { id: 'hammer.0', t: k / fps, touch: 0.34, total: 0.75 }; h.update(i, 1 / fps); } return [...h.weapon.at]; };
  const a = run(30), b = run(120);
  assert.ok(Math.hypot(...a.map((v, k) => v - b[k])) < 0.03, `${a} и ${b}`);
});
test('полный оборот кувырка не раскручивается назад', () => {
  const h = new Hero(), i = still();
  for (let k = 1; k <= 22; k++) { i.act = { id: 'dodge', t: k / 60, touch: 0.19, total: 0.38 }; h.update(i, 1 / 60); }
  i.act = null; for (let k = 0; k < 12; k++) { h.update(i, 1 / 60); assert.ok(Math.abs(h.state[C.roll]) < 0.6); }
});
test('кадр героя: быстро и почти без мусора', () => {
  const h = new Hero(), i = still(), T: number[] = [];
  const run = (n: number): void => { for (let k = 0; k < n; k++) { const id = ALL[Math.floor(k / 40) % ALL.length], t = ((k % 40) + 1) / 60; i.vz = 3; i.z += 0.05; i.act = k % 80 < 40 ? { id, t, touch: 0.3, total: 0.7 } : null; const a = performance.now(); h.update(i, 1 / 60); T.push(performance.now() - a); } };
  run(800); T.length = 0; run(1600);
  assert.ok(T.sort((a, b) => a - b)[800] < 1, `${T[800].toFixed(2)} мс`);
});
test('глаза открыты, а не только моргают', () => {
  const h = new Hero(), i = still(), lids = RIG.index.lids * 8 + 7; let open = 0, shut = 0;
  for (let k = 0; k < 720; k++) { h.update(i, 1 / 60); if (h.pose[lids] < 0.1) open++; if (h.pose[lids] > 0.8) shut++; }
  assert.ok(open > 600, `глаза открыты ${open} кадров из 720`); assert.ok(shut >= 2 && shut < 60, `закрыты ${shut}`);
});
test('взгляд, дрожащий у границы бега спиной, не переключает бег', () => {
  for (const edge of [1.65, 1.8, 2.0, -1.65, -2.0]) for (const fps of [30, 60, 120]) {
    const h = new Hero(), i = still(); i.vz = 5.2; let flips = 0, was = false, jump = 0; const T: number[] = [];
    for (let k = 0; k < fps * 3; k++) {
      i.face = -edge + Math.sin((k / fps) * 40) * 0.12; i.z += 5.2 / fps; h.update(i, 1 / fps); if (h.feet.back !== was) { flips++; was = h.feet.back; }
      T.push(h.feet.way); if (T.length > 2) jump = Math.max(jump, Math.abs(T.at(-1)! - T.at(-2)!));
    }
    assert.ok(flips <= 1, `у ${edge} при ${fps} к/с сторона сменилась ${flips} раз`); assert.ok(jump < 11 / fps, `у ${edge} при ${fps} к/с наклон прыгает на ${jump.toFixed(2)} за кадр`);
  }
});
