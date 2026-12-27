// Hero and foes on stage without a browser: memory, item swap, pause, corrupted numbers, paws on ground, bite contact.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { LIMITS } from '../../models/kit/define.ts';
import { foeAttacks } from '../../src/data/foes.ts';
import { HERO } from '../../src/data/rules.ts';
import { Mob } from '../../src/view/anim/clips.ts';
import { PAWS } from '../../src/view/anim/rustle.ts';
import { pose, solve, STEP, world } from '../../src/view/anim/skeleton.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { createHero, Hero, movesOf, type HeroInput } from '../../src/view/hero/index.ts';
import { UNIT, type Model } from '../../src/view/render/model.ts';
import { BONE_LIMIT } from './check-models.ts';
import { fakeView } from './fake.ts';
import { MOBS } from './mobs.ts';
import { scenes } from './scenes.ts';
import { readBaked, ROOT, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `no ${n}: node tools/bake/run.ts`); return m; };
const still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });
const tris = (n: string, lod = 0): number => Object.values(get(n).lods[lod]).reduce((a, g) => a + g.index.length / 3, 0);
/** Light faces at the mouth: teeth. */
const mouth = (m: Model, lod: number): number => { const g = m.lods[lod].solid!; let n = 0; for (let k = 0; k < g.index.length; k += 3) { const v = g.index[k] * 4, [x, y, z] = [0, 1, 2].map((c) => g.position[v + c] * UNIT), light = g.color[v] + g.color[v + 1] + g.color[v + 2]; if (Math.abs(x) < 0.22 && y > 0.3 && y < 0.55 && z > 0.2 && light > 480) n++; } return n; };
const rustle = MOBS['mobs/common/rustle'], kind = rustle.kind(get('mobs/common/rustle').bones!);

test('passport limits unchanged, the dressed hero fits in them', () => {
  assert.equal(LIMITS.hero, 25000); assert.equal(LIMITS.small, 8000); assert.equal(LIMITS.weapon, 6000);
  assert.deepEqual(BONE_LIMIT, { hero: 40, small: 16 });
  const all = tris('hero/head') + tris('hero/body'); assert.ok(all <= 25000, `${all} triangles`);
  assert.ok(tris('mobs/common/rustle', 1) < tris('mobs/common/rustle'), "Rustle's second LOD is cheaper");
  // on Low all foes use the second level: it has teeth and tongue too
  for (const lod of [0, 1]) assert.ok(mouth(get('mobs/common/rustle'), lod) > 40, `LOD ${lod}: ${mouth(get('mobs/common/rustle'), lod)} teeth`);
});
test('swapping items and the hero leaving leave no crowds', () => {
  const view = fakeView(), models = { head: get('hero/head'), body: get('hero/body'), lantern: get('hero/lantern'), hook: get('hero/hook'), weapon: get('melee/hammer') }, h = createHero(view, models), count = (): number => view.crowds.size, on = (m: unknown): number => [...view.crowds].filter((c) => c.model === m).reduce((a, c) => a + c.actors.size, 0);
  assert.equal(count(), 5);
  const sword = { ...models.weapon };
  h.arm('sword', sword); assert.equal(on(models.weapon), 0); assert.equal(on(sword), 1); assert.equal(count(), 5);
  h.arm('daggers', sword, sword); assert.equal(on(sword), 2); assert.equal(count(), 5);
  h.arm('hammer', models.weapon); assert.equal(on(sword), 0); assert.equal(count(), 5);
  const armor = { ...models.body }; for (let k = 0; k < 20; k++) h.dress(k % 2 ? models.body : armor);
  assert.equal(count(), 5); assert.equal(on(armor), 0);
  h.free(); assert.equal(count(), 0); assert.equal(view.layers.size, 0, 'silhouette layer removed');
});
test('hero in frame: stands and turns with the hero, hides whole, flashes, light at the lantern', () => {
  type Seen = { visible: boolean; flash: number; position: { x: number; y: number; z: number }; turn: { x: number; y: number; z: number; w: number } };
  const view = fakeView(), body = get('hero/body'), hammer = get('melee/hammer'), h = createHero(view, { head: get('hero/head'), body, lantern: get('hero/lantern'), hook: get('hero/hook'), weapon: hammer }), i = still(), all = (): Seen[] => [...view.crowds].flatMap((c) => [...c.actors] as Seen[]), of = (m: unknown): Seen => [...[...view.crowds].find((c) => c.model === m)!.actors][0] as Seen;
  for (let k = 0; k < 90; k++) {
    i.face += 0.05; i.vx = 3; i.x += 0.05; if (k === 40) i.act = { id: 'hammer.2', t: 0, ...heroTiming('hammer.2') }; if (i.act) i.act.t += 1 / 60; h.update(i, 1 / 60);
    const a = of(body), q = a.turn, sin = 2 * (q.x * q.z + q.w * q.y), cos = 1 - 2 * (q.x ** 2 + q.y ** 2);
    assert.ok(Math.hypot(a.position.x - i.x, a.position.z - i.z) < 1e-6 && Math.hypot(sin - Math.sin(i.face), cos - Math.cos(i.face)) < 1e-5, `model faces ${Math.atan2(sin, cos).toFixed(2)}, hero ${i.face.toFixed(2)}`);
    const l = h.hero.lantern.at, far = Math.hypot(h.fire[0] - l[0], h.fire[1] - l[1], h.fire[2] - l[2]); assert.ok(far > 0.2 && far < 0.95, `frame ${k}: light ${far.toFixed(2)} m from the lantern handle`);
  }
  h.flash(1); assert.ok(all().length === 5 && all().every((a) => a.flash === 1), 'flash on all parts'); h.flash(0); assert.ok(all().every((a) => a.flash === 0));
  assert.ok(all().every((a) => a.visible)); h.show(false); const armor = { ...body }; h.dress(armor); h.arm('daggers', { ...hammer }, { ...hammer }); h.update(i, 1 / 60);
  assert.ok(all().every((a) => !a.visible), 'a hidden hero shows neither new armor nor weapon'); h.show(true); h.arm('hammer', hammer); h.update(i, 1 / 60); assert.ok(all().length === 5 && all().every((a) => a.visible));
});
test('worst hero frame with items in hands under 1 ms', () => {
  const list = scenes(movesOf('hammer').filter((m) => m.includes('.')), true).filter((s, k) => s.fps === 60 && k % 9 === 0), best = new Map<string, number>(), W = guard(get('melee/hammer')), L = guard(get('hero/lantern'));
  // the same frame is measured five times, the best counts: others' machine load doesn't count
  for (let round = 0; round < 6; round++) for (const sc of list) {
    const h = new Hero(), i = still(); h.weaponGuard = W; h.lanternGuard = L; let n = 0; for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
    for (const s of sc.steps) for (let t = 1 / 60; t <= (s.until ?? s.total) + 1e-6; t += 1 / 60) { i.vx = s.vx ?? 0; i.vz = s.vz ?? 0; i.face += (s.turn ?? 0) / 60; i.x += i.vx / 60; i.z += i.vz / 60; i.act = s.act ? { id: s.act, t, touch: s.touch, total: s.total } : null; const a = performance.now(); h.update(i, 1 / 60); const d = performance.now() - a, key = `${sc.name} ${++n}`; if (round) best.set(key, Math.min(best.get(key) ?? 99, d)); }
  }
  const [name, ms] = [...best].reduce((a, b) => (b[1] > a[1] ? b : a)); assert.ok(best.size > 1500 && ms < 1, `${ms.toFixed(2)} ms: ${name}, frames ${best.size}`);
});
test('a frame allocates no memory: hero and foe', async () => {
  // separate process with manual GC: others' work doesn't count, and a mid-way GC doesn't hide allocations
  const { stdout } = await promisify(execFile)(process.execPath, ['--expose-gc', '--min-semi-space-size=128', '--max-semi-space-size=128', 'tools/bake/garbage.ts'], { cwd: ROOT }), n = (who: string): number => Number(new RegExp(`${who} (\\d+)`).exec(stdout)![1]);
  assert.ok(n('hero') < 2500, `hero ${n('hero')} bytes per frame`); assert.ok(n('enemy') < 300, `foe ${n('enemy')} bytes per frame`);
});
test('pause does not change the pose, bad input heals itself, transfer heals everything', () => {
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
  // state corrupted from inside: teleport restores it
  h.pose.fill(NaN); h.world.fill(NaN); h.state.fill(NaN); h.root.fill(NaN); h.feet.L.x = h.feet.R.yaw = h.feet.phase = NaN; h.arms.right.turn.fill(NaN); h.arms.lean = NaN;
  h.teleport(); const j = still(); h.update(j, 1 / 60); assert.ok(fine());
  run(h, j, 90); const off = Math.max(...good.map((v, k) => Math.abs(v - h.pose[k]))); assert.ok(off < 0.12, `pose after transfer differs by ${off.toFixed(2)}`);
});
test('motion times from game data', () => {
  assert.equal(heroTiming('down').total, HERO.downTime); assert.equal(heroTiming('dodge').total, HERO.dodge.time);
});
test('Rustle: the maw snaps at contact, not later', () => {
  const a = foeAttacks.find((x) => x.id === 'rustle.bite')!, T = rustle.times['rustle.bite'], m = new Mob(kind), jaw = kind.skeleton.index.jaw, head: { t: number; open: number; z: number }[] = [];
  assert.deepEqual(T, { touch: a.windup, total: a.windup + a.tail });
  for (let k = 0; k < 30; k++) m.update(0, 0, 0, null, 1 / 120);
  for (let t = 1 / 120; t <= T.total; t += 1 / 120) { m.update(0, 0, 0, { id: a.id, t, ...T }, 1 / 120); head.push({ t: t - T.touch, open: 2 * Math.asin(m.pose[jaw * STEP]), z: m.world[jaw * 12 + 11] }); }
  const wide = Math.max(...head.map((p) => p.open)), shut = head.find((p) => p.t > -0.2 && p.open < 0.12 && head.some((q) => q.t < p.t && q.open > wide * 0.9))!, far = head.reduce((x, y) => (y.z > x.z ? y : x));
  assert.ok(wide > 0.6 && Math.abs(shut.t) < 0.02, `maw closed ${(shut.t * 1000).toFixed(0)} ms off contact`);
  assert.ok(Math.abs(far.t) < 0.06, `lunge farthest ${(far.t * 1000).toFixed(0)} ms off contact`);
});
test('Rustle: clear() returns a newborn', () => {
  const m = new Mob(kind), fresh = [...new Mob(kind).pose], first = [...new Mob(kind).world];
  for (let k = 0; k < 40; k++) m.update(0, k * 0.1, 0, k > 20 ? { id: 'rustle.bite', t: (k - 20) / 60, ...rustle.times['rustle.bite'] } : null, 1 / 60);
  m.flinch(1, 0, 0); m.update(0, 4, 0, null, 1 / 60); m.clear();
  assert.deepEqual([...m.pose], fresh); assert.equal(m.walk, 0); assert.ok(first.every((v) => v === 0) || m.world.every((v, k) => Math.abs(v - first[k]) < 1e-6));
  // and the first frame of new life doesn't remember the old
  const n = new Mob(kind); n.phase = m.phase; for (const q of [m, n]) q.update(9, 9, 1, { id: 'rustle.bite', t: 0.02, ...rustle.times['rustle.bite'] }, 1 / 60);
  m.pose.forEach((v, k) => assert.ok(Math.abs(v - n.pose[k]) < 1e-5));
});
test('Rustle: paws do not sink into ground or slide while running', () => {
  const s = kind.skeleton, w = world(s), m = new Mob(kind), dt = 1 / 120, at = (W: Float32Array, b: string, p: readonly number[]): number[] => { const i = s.index[b], t = i * 12, d = p.map((v, k) => v - s.rest[i * 3 + k]); return [0, 4, 8].map((r) => W[t + r] * d[0] + W[t + r + 1] * d[1] + W[t + r + 2] * d[2] + W[t + r + 3]); };
  solve(s, pose(s), w); let deep = 0, slip = 0; const was: Record<string, number[]> = {};
  for (let k = 0; k < 240; k++) {
    const z = k * rustle.speed * dt; m.update(0, z, 0, null, dt); if (k < 60) continue; // acceleration
    for (const p of PAWS) { const q = p.at.map((v) => at(m.world, p.bone, v)); deep = Math.max(deep, ...q.map((v) => -v[1])); if (!p.on) continue;
      const mid = (p.on[0] + p.on[1]) / 2, near = m.phase - mid - Math.round(m.phase - mid), on = Math.abs(near) < (p.on[1] - p.on[0]) / 2, here = [q[0][0], q[0][2] + z]; if (on && was[p.bone]) slip = Math.max(slip, Math.abs(here[1] - was[p.bone][1])); if (on) was[p.bone] = here; else delete was[p.bone]; }
  }
  assert.ok(deep < 0.012, `${(deep * 1000).toFixed(0)} mm in the ground`); assert.ok(Object.keys(was).length >= 0 && slip < 0.006, `slip ${(slip * 1000).toFixed(1)} mm per frame`);
});
