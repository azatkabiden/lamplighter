// Герой и враги на сцене без браузера: память, смена вещей, пауза, испорченные числа, лапы на земле, касание укуса.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { LIMITS } from '../../models/kit/define.ts';
import { foeAttacks } from '../../src/data/foes.ts';
import { HERO } from '../../src/data/rules.ts';
import { Mob } from '../../src/view/anim/clips.ts';
import { PAWS } from '../../src/view/anim/shoroh.ts';
import { pose, solve, STEP, world } from '../../src/view/anim/skeleton.ts';
import { createHero, Hero, type HeroInput } from '../../src/view/hero/index.ts';
import { BONE_LIMIT } from './check-models.ts';
import { fakeView } from './fake.ts';
import { MOBS } from './mobs.ts';
import { readBaked, ROOT, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };
const still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });
const tris = (n: string, lod = 0): number => Object.values(get(n).lods[lod]).reduce((a, g) => a + g.index.length / 3, 0);
const shoroh = MOBS['mobs/common/shoroh'], kind = shoroh.kind(get('mobs/common/shoroh').bones!);

test('пределы паспорта прежние, одетый герой в них помещается', () => {
  assert.equal(LIMITS.hero, 25000); assert.equal(LIMITS.small, 8000); assert.equal(LIMITS.weapon, 6000);
  assert.deepEqual(BONE_LIMIT, { hero: 40, small: 16 });
  const all = tris('hero/head') + tris('hero/body'); assert.ok(all <= 25000, `треугольников ${all}`);
  assert.ok(tris('mobs/common/shoroh', 1) < tris('mobs/common/shoroh') * 0.45, 'дальняя ступень Шороха дешевле');
});
test('смена вещей и уход героя не оставляют толп', () => {
  const view = fakeView(), models = { head: get('hero/head'), body: get('hero/body'), lantern: get('hero/lantern'), hook: get('hero/hook'), weapon: get('melee/hammer') }, h = createHero(view, models), count = (): number => view.crowds.size, on = (m: unknown): number => [...view.crowds].filter((c) => c.model === m).reduce((a, c) => a + c.actors.size, 0);
  assert.equal(count(), 5);
  const sword = { ...models.weapon };
  h.arm('sword', sword); assert.equal(on(models.weapon), 0); assert.equal(on(sword), 1); assert.equal(count(), 5);
  h.arm('daggers', sword, sword); assert.equal(on(sword), 2); assert.equal(count(), 5);
  h.arm('hammer', models.weapon); assert.equal(on(sword), 0); assert.equal(count(), 5);
  const armor = { ...models.body }; for (let k = 0; k < 20; k++) h.dress(k % 2 ? models.body : armor);
  assert.equal(count(), 5); assert.equal(on(armor), 0);
  h.free(); assert.equal(count(), 0);
});
test('кадр не выделяет память: герой и враг', async () => {
  // отдельный процесс с ручной сборкой мусора: чужая работа не попадает в счёт, а сборка посередине не прячет выделенное
  const { stdout } = await promisify(execFile)(process.execPath, ['--expose-gc', '--min-semi-space-size=128', '--max-semi-space-size=128', 'tools/bake/garbage.ts'], { cwd: ROOT }), n = (who: string): number => Number(new RegExp(`${who} (\\d+)`).exec(stdout)![1]);
  assert.ok(n('герой') < 2500, `герой ${n('герой')} байт за кадр`); assert.ok(n('враг') < 300, `враг ${n('враг')} байт за кадр`);
});
test('пауза не меняет позу, испорченный вход лечится сам, перенос лечит всё', () => {
  const run = (h: Hero, i: HeroInput, n: number): void => { for (let k = 0; k < n; k++) { i.x += i.vx / 60; i.z += i.vz / 60; h.update(i, 1 / 60); } };
  const h = new Hero(), i = still(); i.vz = 5.2; run(h, i, 40); i.act = { id: 'hammer.0', t: 0.2, ...heroTiming('hammer.0') }; h.update(i, 1 / 60);
  const was = [...h.pose, ...h.world, ...h.weapon.at, ...h.lantern.turn];
  for (let k = 0; k < 5; k++) h.update(i, 0);
  assert.deepEqual([...h.pose, ...h.world, ...h.weapon.at, ...h.lantern.turn], was);
  i.act = null; run(h, i, 60);
  const fine = (): boolean => [...h.pose, ...h.world, ...h.weapon.at, ...h.weapon.turn, ...h.lantern.at, ...h.lantern.turn].every(Number.isFinite);
  const calm = (): number[] => { const q = new Hero(), j = still(); run(q, j, 90); return [...q.pose]; }, good = calm();
  for (const [k, v] of [['vz', NaN], ['vx', Infinity], ['x', NaN], ['z', NaN], ['face', NaN]] as const) { const bad = { ...i, [k]: v }; h.update(bad, 1 / 60); assert.ok(fine(), `${k} = ${v}`); }
  for (const dt of [NaN, -1, Infinity, 0]) { h.update(i, dt); assert.ok(fine(), `dt = ${dt}`); }
  h.update({ ...i, act: { id: 'hammer.1', t: NaN, touch: NaN, total: NaN } }, 1 / 60); assert.ok(fine());
  // состояние испорчено изнутри: перенос возвращает в строй
  h.pose.fill(NaN); h.world.fill(NaN); h.state.fill(NaN); h.root.fill(NaN); h.feet.L.x = h.feet.R.yaw = h.feet.phase = NaN; h.arms.right.turn.fill(NaN); h.arms.lean = NaN;
  h.teleport(); const j = still(); h.update(j, 1 / 60); assert.ok(fine());
  run(h, j, 90); const off = Math.max(...good.map((v, k) => Math.abs(v - h.pose[k]))); assert.ok(off < 0.12, `поза после переноса отличается на ${off.toFixed(2)}`);
});
test('время движений из данных игры', () => {
  assert.equal(heroTiming('down').total, HERO.downTime); assert.equal(heroTiming('dodge').total, HERO.dodge.time);
});
test('Шорох: пасть щёлкает в касание, а не позже', () => {
  const a = foeAttacks.find((x) => x.id === 'shoroh.bite')!, T = shoroh.times['shoroh.bite'], m = new Mob(kind), jaw = kind.skeleton.index.jaw, head: { t: number; open: number; z: number }[] = [];
  assert.deepEqual(T, { touch: a.windup, total: a.windup + a.tail });
  for (let k = 0; k < 30; k++) m.update(0, 0, 0, null, 1 / 120);
  for (let t = 1 / 120; t <= T.total; t += 1 / 120) { m.update(0, 0, 0, { id: a.id, t, ...T }, 1 / 120); head.push({ t: t - T.touch, open: 2 * Math.asin(m.pose[jaw * STEP]), z: m.world[jaw * 12 + 11] }); }
  const wide = Math.max(...head.map((p) => p.open)), shut = head.find((p) => p.t > -0.2 && p.open < 0.12 && head.some((q) => q.t < p.t && q.open > wide * 0.9))!, far = head.reduce((x, y) => (y.z > x.z ? y : x));
  assert.ok(wide > 0.6 && Math.abs(shut.t) < 0.02, `пасть закрылась на ${(shut.t * 1000).toFixed(0)} мс мимо касания`);
  assert.ok(Math.abs(far.t) < 0.06, `бросок дальше всего на ${(far.t * 1000).toFixed(0)} мс мимо касания`);
});
test('Шорох: clear() возвращает новорождённого', () => {
  const m = new Mob(kind), fresh = [...new Mob(kind).pose], first = [...new Mob(kind).world];
  for (let k = 0; k < 40; k++) m.update(0, k * 0.1, 0, k > 20 ? { id: 'shoroh.bite', t: (k - 20) / 60, ...shoroh.times['shoroh.bite'] } : null, 1 / 60);
  m.flinch(1, 0, 0); m.update(0, 4, 0, null, 1 / 60); m.clear();
  assert.deepEqual([...m.pose], fresh); assert.equal(m.walk, 0); assert.ok(first.every((v) => v === 0) || m.world.every((v, k) => Math.abs(v - first[k]) < 1e-6));
  // и первый кадр новой жизни не помнит прежней
  const n = new Mob(kind); n.phase = m.phase; for (const q of [m, n]) q.update(9, 9, 1, { id: 'shoroh.bite', t: 0.02, ...shoroh.times['shoroh.bite'] }, 1 / 60);
  m.pose.forEach((v, k) => assert.ok(Math.abs(v - n.pose[k]) < 1e-5));
});
test('Шорох: лапы не уходят в землю и не скользят на бегу', () => {
  const s = kind.skeleton, w = world(s), m = new Mob(kind), dt = 1 / 120, at = (W: Float32Array, b: string, p: readonly number[]): number[] => { const i = s.index[b], t = i * 12, d = p.map((v, k) => v - s.rest[i * 3 + k]); return [0, 4, 8].map((r) => W[t + r] * d[0] + W[t + r + 1] * d[1] + W[t + r + 2] * d[2] + W[t + r + 3]); };
  solve(s, pose(s), w); let deep = 0, slip = 0; const was: Record<string, number[]> = {};
  for (let k = 0; k < 240; k++) {
    const z = k * shoroh.speed * dt; m.update(0, z, 0, null, dt); if (k < 60) continue; // разгон
    for (const p of PAWS) { const q = p.at.map((v) => at(m.world, p.bone, v)); deep = Math.max(deep, ...q.map((v) => -v[1])); if (!p.on) continue;
      const mid = (p.on[0] + p.on[1]) / 2, near = m.phase - mid - Math.round(m.phase - mid), on = Math.abs(near) < (p.on[1] - p.on[0]) / 2, here = [q[0][0], q[0][2] + z]; if (on && was[p.bone]) slip = Math.max(slip, Math.abs(here[1] - was[p.bone][1])); if (on) was[p.bone] = here; else delete was[p.bone]; }
  }
  assert.ok(deep < 0.012, `в земле ${(deep * 1000).toFixed(0)} мм`); assert.ok(Object.keys(was).length >= 0 && slip < 0.006, `скольжение ${(slip * 1000).toFixed(1)} мм за кадр`);
});
