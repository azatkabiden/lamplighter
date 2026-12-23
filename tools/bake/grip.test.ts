// Хват по docs/GRIP.md: каждый кадр всех движений героя с молотом и стойки всех 13 видов оружия.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { melee, ranged } from '../../src/data/weapons.ts';
import { inside } from '../../src/view/hero/arm.ts';
import { Hero, type HeroInput } from '../../src/view/hero/body.ts';
import { SHAPES } from '../../src/view/hero/hands.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { fingers } from './check-fingers.ts';
import { checkGrip, handOf, kinds, summary, type Problem, type Report, type Scene, type Things } from './check-grip.ts';
import { scenes } from './scenes.ts';
import { readBaked, ROOT, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };
const things = (): Things => ({ weapon: get('melee/hammer'), lantern: get('hero/lantern'), body: get('hero/body'), head: get('hero/head') });
const HITS = ['hammer.0', 'hammer.1', 'hammer.2'], still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });
const text = (p: Problem[]): string => kinds({ frames: 0, problems: p, worst: {}, where: {} }).join('\n');

/** Известный остаток ткани в твёрдой выборке: [кадров, глубина, м]. Поднимать нельзя, только снижать. Снаружи игровой камерой его не видно: docs/evidence/T03.md. */
const CLOTH: readonly (readonly [RegExp, number, number])[] = [
  // край накидки лежит на предплечье и плече, которые из-под него выходят
  [/^ткань в fore\.R \(накидка\)/, 1692, 0.095], [/^ткань в arm\.[LR] \(накидка\)/, 550, 0.104], [/^arm\.[LR] сквозь накидку/, 720, 0.049], [/^(chest|spine) сквозь накидку/, 673, 0.045],
  // перекат, падение: ткань сложена между телом и землёй
  [/^ткань в (spine|thigh\.R) \(накидка\)/, 122, 0.136], [/^cloak[34] в земле/, 120, 0.271], [/^ткань в \S+ \(cloak[24]\)/, 11, 0.147],
  // шарф и кайма: третий удар и перекат
  [/^кайма накидки сквозь шарф/, 118, 0.048], [/^ткань в \S+ \(шарф\)/, 147, 0.1],
  // нога и сумка сквозь плащ
  [/^(bag|foot\.R|thigh\.[LR]|shin\.L) сквозь плащ/, 14, 0.039],
];
test('молот: кисть, рукоять, фонарь, голова и стопы годны в каждом кадре, ткань не хуже известного', async () => {
  // твёрдая выборка тремя частями рядом; полный набор: node tools/bake/grip.ts full
  const parts = await Promise.all([0, 1, 2].map(async (k) => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', `${k}/3`, 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report));
  const frames = parts.reduce((a, r) => a + r.frames, 0), all = parts.flatMap((r) => r.problems), cloth = all.filter((p) => /ткань|кайма|плащ|накидк|шарф|cloak|hood/.test(p.what));
  assert.ok(frames > 8000, `кадров ${frames}`);
  assert.equal(text(all.filter((p) => !cloth.includes(p))), '');
  const left = new Set(cloth);
  for (const [what, count, deep] of CLOTH) {
    const own = [...left].filter((p) => what.test(p.what)); own.forEach((p) => left.delete(p));
    assert.ok(own.length <= count && own.every((p) => p.size <= deep), `${what}: кадров ${own.length} из ${count}\n${text(own)}`);
  }
  assert.equal(text([...left]), '');
});
test('проверка ловит порчу: вещь в теле и земле, пальцы, большой палец', () => {
  const t = things(), scene = scenes(HITS).filter((s) => s.name.startsWith('hammer.0,'));
  const seen = (o: Partial<Things> = {}, setup?: (h: Hero) => void, list: Scene[] = scene): string => summary(checkGrip({ ...t, ...o }, list, setup)).join('\n');
  const big = { ...t.weapon, lods: t.weapon.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, g]) => [k, { ...g, position: g.position.map((v, i) => (i % 4 < 3 ? Math.max(-32767, Math.min(32767, v * 3)) : v)) }]))) };
  assert.match(seen({ weapon: big }, (h) => { h.weaponGuard = null; }), /оружие (сквозь|в земле)/); // без обхода тела: иначе и такой молот никого не заденет
  const hand = (o: Record<string, number>) => (h: Hero): void => { Object.assign(h, { rightShape: { ...h.rightShape, ...o } }); };
  assert.match(seen({}, hand({ fingers: -0.5 })), /fingers\.R от рукояти/);
  assert.match(seen({}, hand({ thumb: -0.5 })), /thumb\.R от рукояти/);
});
test('касание молота: боёк на месте удара ровно в миг из данных', () => {
  // место бойка в осях героя: точка рукояти в 0,7 м от ладони
  const run = (id: string, fps: number): { t: number; at: number[]; speed: number }[] => {
    const h = new Hero(), T = heroTiming(id), i = still(), out: { t: number; at: number[]; speed: number }[] = [], dt = 1 / fps;
    for (let k = 0; k < 40; k++) h.update(i, 1 / 60);
    for (let t = dt; t <= T.total; t += dt) { i.act = { id, t, ...T }; h.update(i, dt); const [x, y, z, w] = h.weapon.turn, p = h.weapon.at, at = [p[0] + 1.4 * (x * y - w * z), p[1] + 0.7 - 1.4 * (x * x + z * z), p[2] + 1.4 * (y * z + w * x)]; out.push({ t: t - T.touch, at, speed: out.length ? Math.hypot(...at.map((v, c) => v - out.at(-1)!.at[c])) / dt : 0 }); }
    return out;
  };
  for (const id of HITS) {
    const n = Number(id.at(-1)), hit = melee.hammer.hits[n];
    assert.deepEqual(heroTiming(id), { touch: hit.time * melee.hammer.touch, total: hit.time });
    for (const fps of [60, 120]) {
      const path = run(id, fps), now = path.reduce((a, b) => (Math.abs(b.t) < Math.abs(a.t) ? b : a));
      // круговой удар бьёт в землю, остальные дальше всего впереди: этот миг и есть касание
      const top = n === 2 ? path.find((p) => p.t > -0.2 && p.at[1] < now.at[1] + 0.03)! : path.filter((p) => Math.abs(p.t) < 0.2).reduce((a, b) => (b.at[2] > a.at[2] ? b : a));
      assert.ok(Math.abs(top.t) < 0.025, `${id}, ${fps} к/с: удар на ${(top.t * 1000).toFixed(0)} мс мимо касания`);
      assert.ok(now.at[2] > 0.9 && now.at[2] < hit.reach && Math.abs(now.at[0]) < 0.6, `${id}: боёк в касание ${now.at.map((v) => v.toFixed(2))}`);
      assert.ok(now.at[1] < 0.8, `${id}: боёк на высоте ${now.at[1].toFixed(2)}`);
      assert.ok(Math.max(...path.filter((p) => p.t > -0.06 && p.t < 0.01).map((p) => p.speed)) > 8, `${id}: удар вялый`);
    }
  }
});
test('стойки всех видов оружия годны стоя, на бегу и в развороте', () => {
  assert.deepEqual(Object.keys(HOLDS).sort(), [...Object.keys(melee), ...Object.keys(ranged)].sort());
  for (const id of Object.keys(HOLDS)) {
    const h = new Hero(), i = still();
    take(h, id);
    for (let k = 0; k < 150; k++) {
      if (k > 50) { i.vz = 5.2; i.z += 5.2 / 60; } if (k > 100) i.face += 0.05;
      h.update(i, 1 / 60);
      for (const n of ['L', 'R'] as const) { const a = handOf(h, n); assert.ok(inside(a.angles, false, -0.1) && a.stretch <= 1.001, `${id}, кадр ${k}, ${n}: ${JSON.stringify(a.angles)} вылет ${a.stretch.toFixed(2)}`); }
    }
  }
});
test('пальцы лежат на рукояти: зазор до 3 мм, вход до 2 мм', () => {
  const glove = get('hero/body');
  for (const n of ['grip', 'bail', 'string', 'pinch'] as const) for (const [k, v] of Object.entries(fingers(glove, SHAPES[n]))) assert.ok(v > -2 && v < 3, `${n}: ${k} ${v.toFixed(1)} мм`);
});
test('переход, начатый в любом кадре, возвращает руки в пределы', () => {
  // без вещей и моделей: только углы и ладонь, зато из каждого кадра удара при 30, 60 и 120 к/с
  for (const id of HITS) for (const fps of [30, 60, 120]) {
    const T = heroTiming(id), D = heroTiming('dodge'), dt = 1 / fps;
    for (let cut = 1; cut <= T.total * fps; cut += fps / 30) {
      const h = new Hero(), i = still(); for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
      const go = (act: string | null, t: number, o: typeof T): void => { i.act = act ? { id: act, t, ...o } : null; h.update(i, dt); };
      for (let k = 1; k <= cut; k++) go(id, k * dt, T);
      for (let k = 1; k <= D.total * fps; k++) go('dodge', k * dt, D);
      for (let k = 1; k <= 0.3 * fps; k++) go(null, 0, D);
      const palm = Math.hypot(...[0, 1, 2].map((c) => h.lantern.at[c] - h.offhand.at[c]));
      for (const n of ['L', 'R'] as const) { const a = handOf(h, n); assert.ok(inside(a.angles, false, -0.1), `${id}, кадр ${cut} при ${fps}: ${JSON.stringify(a.angles)}`); }
      assert.ok(palm < 0.02, `${id}, кадр ${cut} при ${fps}: фонарь в ${(palm * 1000).toFixed(0)} мм от ладони`);
    }
  }
});
