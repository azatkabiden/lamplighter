// Герой: походка, переходы, память и время кадра.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Hero, RIG, type HeroInput } from './body.ts';
import { ARTIFACT, GESTURES } from './gestures.ts';
import { take } from './holds.ts';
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
const over = (id: string, t: number): { id: string; t: number; touch: number; total: number } => ({ id, t, touch: GESTURES[id].touch, total: GESTURES[id].total });
const warm = (h: Hero, i: HeroInput, n = 20): void => { for (let k = 0; k < n; k++) h.update(i, 1 / 60); };
const head = (h: Hero): number[] => { const t = RIG.index.head * 12; return [h.world[t + 3], h.world[t + 7], h.world[t + 11]]; };
test('жест и удар по герою ног на бегу не трогают', () => {
  for (const id of [...Object.keys(GESTURES), 'удар']) {
    const a = new Hero(), b = new Hero(), i = still(), j = still();
    for (let k = 0; k < 70; k++) {
      i.vz = j.vz = 5.2; i.z += 5.2 / 60; j.z = i.z; if (id === 'удар') { if (k === 10) a.hurt(1, -1, 1); } else i.over = k >= 10 && (k - 9) / 60 < GESTURES[id].total ? over(id, (k - 9) / 60) : null; a.update(i, 1 / 60); b.update(j, 1 / 60);
      for (const n of ['L', 'R'] as const) assert.ok(Math.hypot(a.feet[n].x - b.feet[n].x, a.feet[n].z - b.feet[n].z) < 0.01, `${id}, кадр ${k}`);
    }
  }
});
test('свободная рука отдаёт фонарь крюку, берёт вещь и забирает его назад', () => {
  for (const id of Object.keys(GESTURES).filter((g) => GESTURES[g].hand === 'free')) for (const fps of [30, 60, 120]) {
    const h = new Hero(), i = still(); warm(h, i); let seen = 0, hung = 0; const T = Math.min(1.2, GESTURES[id].total);
    for (let k = 1; k <= T * fps; k++) { i.over = over(id, k / fps); h.update(i, 1 / fps); if (h.hung) hung++; if (h.holding) { seen++; assert.ok(h.hung, `${id}: вещь и фонарь в одной руке`); } }
    assert.ok(hung > T * fps * 0.5, `${id}, ${fps}: фонарь на крюке ${hung} кадров`); if (GESTURES[id].item !== undefined) assert.ok(seen > 0.1 * fps, `${id}, ${fps}: вещь видна ${seen} кадров`);
    i.over = null; let wait = 0; while (h.hung && wait < fps) { wait++; h.update(i, 1 / fps); } assert.ok(wait < 0.8 * fps, `${id}: фонарь вернулся через ${wait} кадров из ${fps}`); assert.ok(!h.holding);
  }
});
test('жест с фонарём оставляет его в ладони, удар второй рукой жест гасит', () => {
  for (const id of Object.keys(GESTURES).filter((g) => GESTURES[g].hand === 'lamp')) { const h = new Hero(), i = still(); warm(h, i); for (let k = 1; k <= Math.min(1, GESTURES[id].total) * 60; k++) { i.over = over(id, k / 60); h.update(i, 1 / 60); assert.ok(!h.hung && !h.holding, id); } }
  const h = new Hero(), i = still(); warm(h, i); for (let k = 1; k <= 20; k++) { i.over = over('potion', k / 60); h.update(i, 1 / 60); } assert.ok(h.holding);
  for (let k = 1; k <= 12; k++) { i.over = over('potion', (20 + k) / 60); i.act = { id: 'dodge', t: k / 60, touch: 0.19, total: 0.38 }; h.update(i, 1 / 60); } assert.ok(!h.holding && h.over.arm[0] < 0.35, `${h.over.arm[0]}`);
});
test('жест виден: рука за касание уходит далеко, голова отвечает', () => {
  for (const id of ['potion', 'throw', 'place', 'boost', 'flash', 'light', 'dig']) {
    const h = new Hero(), i = still(); warm(h, i); const a = [...h.offhand.at]; let far = 0; for (let k = 1; k / 60 <= GESTURES[id].touch + 0.1; k++) { i.over = over(id, k / 60); h.update(i, 1 / 60); far = Math.max(far, Math.hypot(...a.map((v, c) => v - h.offhand.at[c]))); } assert.ok(far > 0.2, `${id}: рука прошла ${far.toFixed(2)} м`);
  }
});
test('толчок от удара: в сторону удара, сильный дальше слабого, за секунду затих', () => {
  for (const face of [0, 1.9]) for (const [x, z] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    const peak = [0.2, 1].map((power) => {
      const h = new Hero(), g = new Hero(), i = still(); i.face = face; warm(h, i); warm(g, i); h.hurt(x, z, power); let far = 0;
      for (let k = 0; k < 60; k++) { h.update(i, 1 / 60); g.update(i, 1 / 60); const a = head(h), b = head(g), s = Math.sin(face), c = Math.cos(face), dx = a[0] - b[0], dz = a[2] - b[2]; if (k < 12) far = Math.max(far, (dx * c + dz * s) * x + (dz * c - dx * s) * z); }
      assert.ok(h.sting.power < 0.05, `${h.sting.power}`); return far;
    });
    assert.ok(peak[0] > 0.05 && peak[1] > peak[0] * 1.1 && peak[1] < 0.6, `${face}, ${x}, ${z}: ${peak.map((v) => v.toFixed(2))}`);
  }
});
test('падение: от удара в лицо на спину, от удара в спину на колени', () => {
  const lie = (dash: number): number => { const h = new Hero(), i = still(); warm(h, i); let q = 0; for (let k = 1; k <= 18; k++) { i.act = { id: 'down', t: k / 60, touch: 0.3, total: 0.6 }; i.dash = dash; h.update(i, 1 / 60); const t = RIG.index.chest * 12; q = h.world[t + 9]; } return q; };
  // наклон груди вперёд: ось вверх кости смотрит вперёд или назад
  assert.ok(lie(Math.PI) < -0.4, `${lie(Math.PI)}`); assert.ok(lie(0) > 0.4, `${lie(0)}`);
});
test('покой живой: взгляд бродит, долгий покой поднимает фонарь, действие его обрывает сразу', () => {
  const h = new Hero(), i = still(); let lo = 9, hi = -9, top = 0; for (let k = 0; k < 60 * 13; k++) { h.update(i, 1 / 60); if (k < 540 && k > 80) { const y = h.pose[RIG.index.head * 8 + 1]; lo = Math.min(lo, y); hi = Math.max(hi, y); } top = Math.max(top, h.lantern.at[1]); }
  assert.ok(hi - lo > 0.12, `голова повернулась на ${(hi - lo).toFixed(2)}`); assert.ok(top > 1.15, `фонарь поднят до ${top.toFixed(2)}`);
  i.vz = 5.2; for (let k = 0; k < 20; k++) { i.z += 5.2 / 60; h.update(i, 1 / 60); } assert.ok(h.over.arm[0] < 0.1);
});
test('у вида с фонарём на крюке жест берёт вещь сразу, второе оружие на это время уходит', () => {
  for (const id of ['daggers', 'spear', 'bow']) { const h = new Hero(), i = still(); take(h, id); warm(h, i); let seen = 0; for (let k = 1; k <= 60; k++) { i.over = over('potion', k / 60); h.update(i, 1 / 60); assert.ok(h.hung, id); if (h.holding) { seen++; assert.ok(!h.armed, id); } } assert.ok(seen > 15, `${id}: ${seen}`); i.over = null; warm(h, i, 40); assert.ok(h.armed, id); }
});
test('у каждого артефакта есть жест', () => { for (const g of Object.values(ARTIFACT)) assert.ok(GESTURES[g]?.item !== undefined, g); });
