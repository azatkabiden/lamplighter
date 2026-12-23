// Хват по docs/GRIP.md: каждый кадр всех движений героя с молотом и стойки всех 13 видов оружия.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { melee, ranged } from '../../src/data/weapons.ts';
import { inside } from '../../src/view/hero/arm.ts';
import { Body, rest } from '../../src/view/anim/chain.ts';
import { vec } from '../../src/view/anim/vec.ts';
import { CAPSULES, Hero, RIG, type HeroInput } from '../../src/view/hero/body.ts';
import { SHAPES } from '../../src/view/hero/hands.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { HOOK } from '../../src/view/hero/lamp.ts';
import { fingers } from './check-fingers.ts';
import { checkGrip, handOf, kinds, segment, summary, type Problem, type Report, type Scene, type Things } from './check-grip.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { moveFiles } from './moves.ts';
import { rough } from './rough.ts';
import { scenes } from './scenes.ts';
import { readBaked, ROOT, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };
const things = (): Things => ({ weapon: get('melee/hammer'), lantern: get('hero/lantern'), body: get('hero/body'), head: get('hero/head') });
/** Капсулы левой руки. */
const ARM = CAPSULES.flatMap((c, k) => (/^(arm|fore)\.L$/.test(RIG.bones[c.a].name) ? [k] : []));
const HITS = ['hammer.0', 'hammer.1', 'hammer.2'], still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });
const text = (p: Problem[]): string => kinds({ frames: 0, problems: p, worst: {}, where: {} }).join('\n');

/** Известный остаток ткани в твёрдой выборке: [вид, кадров, глубина, м]. Поднимать нельзя, только снижать. Снаружи игровой камерой его не видно: docs/evidence/T03.md. */
const CLOTH: readonly (readonly [RegExp, number, number])[] = [
  // край накидки лежит на предплечье и плече, которые из-под него выходят
  [/^ткань в fore\.R \(накидка\)/, 1345, 0.095], [/^ткань в (arm\.[LR]|fore\.L) \(накидка\)/, 530, 0.104], [/^arm\.[LR] сквозь накидку/, 650, 0.05], [/^(chest|spine) сквозь накидку/, 835, 0.047],
  // перекат, падение: ткань сложена между телом и землёй, углы подола у самой земли
  [/^ткань в (spine|chest|thigh\.[LR]) \(накидка\)/, 200, 0.174], [/^cloak[34] в земле/, 158, 0.271], [/^ткань в \S+ \(cloak[234]\)/, 10, 0.136],
  // шарф и кайма: третий удар, рука на поясе и перекат
  [/^кайма накидки сквозь шарф/, 76, 0.046], [/^ткань в fore\.L \(шарф\)/, 125, 0.095], [/^ткань в \S+ \(шарф\)/, 54, 0.098],
];
test('молот: кисть, рукоять, фонарь, голова и стопы годны в каждом кадре, ткань не хуже известного', async () => {
  // твёрдая выборка четырьмя частями рядом; полный набор: node tools/bake/grip.ts full
  const parts = await Promise.all([0, 1, 2, 3].map(async (k) => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', `${k}/4`, 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report));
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
/** Части набора рядом, в четыре процесса. */
const parts = async (...sets: string[][]): Promise<Report> => {
  const all: Report[] = []; for (let k = 0; k < sets.length; k += 4) all.push(...(await Promise.all(sets.slice(k, k + 4).map(async (a) => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', ...a, 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report))));
  return { frames: all.reduce((a, r) => a + r.frames, 0), problems: all.flatMap((r) => r.problems), worst: Object.fromEntries(all.flatMap((r) => Object.entries(r.worst)).sort((x, y) => x[1] - y[1])), where: {} };
};
test('жесты, удары по герою, падения и отдых: руки, вещи, фонарь, голова и стопы годны в каждом кадре', async () => {
  const r = await parts(...[0, 1, 2, 3].map((k) => ['new', 'hard', `${k}/4`]));
  assert.ok(r.frames > 25000, `кадров ${r.frames}`); assert.equal(text(r.problems), ''); assert.ok(r.worst['скольжение стопы, мм/кадр'] < 4, `${r.worst['скольжение стопы, мм/кадр']}`);
});
test('из любого движения в любое: ни рывка, ни прохода', async () => {
  // каждая двенадцатая сцена всех пар; остальное: node tools/bake/grip.ts pairs hard 0/4 и дальше
  const r = await parts(...[0, 1, 2, 3].map((k) => ['pairs', 'hard', `${k * 3}/48`])); assert.ok(r.frames > 20000, `кадров ${r.frames}`); assert.equal(text(r.problems), '');
});
test('жесты и падения: ткань не глубже, чем у ударов молота, новых видов нет', async () => {
  const r = await parts(...[0, 1, 2, 3].map((k) => ['new', `${k * 3 + 1}/12`])), left = r.problems.filter((p) => !CLOTH.some(([what, , deep]) => what.test(p.what) && p.size <= deep));
  assert.ok(r.frames > 7000, `кадров ${r.frames}`); assert.equal(text(left), '');
});
test('проверка ловит порчу: вещь в теле и земле, пальцы, большой палец', () => {
  const t = things(), hammer = t.weapon!, scene = scenes(HITS).filter((s) => s.name.startsWith('hammer.0,'));
  const seen = (o: Partial<Things> = {}, setup?: (h: Hero) => void, list: Scene[] = scene): string => summary(checkGrip({ ...t, ...o }, list, setup)).join('\n');
  const big = { ...hammer, lods: hammer.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, g]) => [k, { ...g, position: g.position.map((v, i) => (i % 4 < 3 ? Math.max(-32767, Math.min(32767, v * 3)) : v)) }]))) };
  assert.match(seen({ weapon: big }, (h) => { h.weaponGuard = null; }), /оружие (сквозь|в земле)/); // без обхода тела: иначе и такой молот никого не заденет
  const hand = (o: Record<string, number>) => (h: Hero): void => { Object.assign(h, { rightShape: { ...h.rightShape, ...o } }); };
  assert.match(seen({}, hand({ fingers: -0.5 })), /fingers\.R от рукояти/);
  assert.match(seen({}, hand({ thumb: -0.5 })), /thumb\.R от рукояти/);
});
test('ни одной сцены это ошибка, а не чистый отчёт', async () => {
  for (const args of [['такой сцены нет'], ['hammer.0', '9999999/10000000'], ['3/3'], ['weapon=melee/нет']]) await assert.rejects(promisify(execFile)(process.execPath, ['tools/bake/grip.ts', ...args], { cwd: ROOT }), (e: { code: number; stderr: string }) => e.code === 1 && /✗/.test(e.stderr), args.join(' '));
});
/** Ход меняется мгновенно на обратный, и нога проносится через место фонаря: она честно отводит его на треть секунды. */
const JOLT = 'бег туда и обратно, 30 к/с';
test('фонарь на поясе у всех, кому нужны обе руки: рука, вещь и крюк на местах', async () => {
  // моделей ещё нет, поэтому вещь грубая и без ткани; удары и свой перекат проверит тикет оружия
  const hung = Object.keys(HOLDS).filter((id) => HOLDS[id].base.hook === 1); assert.deepEqual(hung.sort(), ['bow', 'crossbow', 'daggers', 'gloves', 'scythe', 'spear']);
  const run = async (id: string): Promise<Report> => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', `weapon=${id in melee ? 'melee' : 'ranged'}/${id}`, 'rough', 'hard', 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report;
  for (let k = 0; k < hung.length; k += 3) await Promise.all(hung.slice(k, k + 3).map(async (id) => {
    const r = await run(id); assert.ok(r.frames > 1000, `${id}: кадров ${r.frames}`);
    assert.equal(text(r.problems.filter((p) => !(/наискось: в среднем/.test(p.what) && p.scene === JOLT && p.size < 20) && /сам по себе|хозяин|крюк|ладонь не на|от рукояти|скользит|голова|таз/.test(p.what))), '', id);
    if (HOLDS[id].offhand && HOLDS[id].body.length) assert.ok('левая: ладонь от своём оружии, мм' in r.worst, `${id}: вещь в левой руке не проверена`);
  }));
});
test('фонарь на поясе висит отвесно: качнулся и за секунду затих', () => {
  const t = things(), step = (total: number, o: object = {}) => ({ act: null, touch: 0, total, ...o }), stop = step(1.6);
  const list: Scene[] = [30, 60, 120].map((fps) => ({ name: `бег, стойка, поворот, ${fps} к/с`, fps, steps: [step(0.8, { vz: 5.2 }), stop, step(0.6, { turn: 6 }), stop, step(0.8, { vx: 5.2 }), stop] }));
  for (const id of ['spear', 'bow']) {
    const seen = (bend: number): Report => checkGrip({ ...t, weapon: rough(HOLDS[id])! }, list, (h) => { take(h, id); const hang = h.arms.hang.bind(h.arms); h.arms.hang = (o, axis, a, fling) => hang(o, axis, a + bend, fling); }, false);
    const slant = (r: Report): Problem[] => r.problems.filter((p) => /наискось/.test(p.what)), good = seen(0);
    assert.equal(text(slant(good)), '', id); assert.ok(good.worst['наклон фонаря на крюке, °'] > 3, `${id}: фонарь не качается`); assert.ok('наклон фонаря на крюке в покое, °' in good.worst, `${id}: покоя не было`);
    const bad = text(slant(seen(0.6))); assert.match(bad, /в покое/, id); assert.match(bad, /в среднем/, id);
  }
});
test('рука, держащая фонарь или берущая рукоять, не проходит сквозь крюк', () => {
  const h = new Hero(), i = still(), T = heroTiming('hammer.2'), m = get('hero/hook'), hips = RIG.index.hips, body = new Body(CAPSULES), at = vec(), P: number[][] = []; h.weaponGuard = guard(things().weapon!); h.lanternGuard = guard(things().lantern);
  const g = guard(m); for (let k = 0; k < g.points.length; k += 3) if (g.points[k] > -0.33) P.push([0, 1, 2].map((c) => g.points[k + c] + HOOK[c])); // у самого ремня руку ведёт обход тела
  const deep = (): number => { let d = 0; body.update(RIG, h.world); for (const p of P) { rest(at, RIG, h.world, hips, p); for (const c of ARM) d = Math.max(d, CAPSULES[c].r - segment(at[0], at[1], at[2], body.at[c], body.to[c])); } return d; };
  for (let k = 0; k < 90; k++) { h.update(i, 1 / 60); assert.ok(deep() < 0.02, `стойка, кадр ${k}: рука в крюке на ${(deep() * 1000).toFixed(0)} мм`); }
  let bad = 0; for (let t = 1 / 60; t <= T.total + 0.4; t += 1 / 60) { i.act = t <= T.total ? { id: 'hammer.2', t, ...T } : null; h.update(i, 1 / 60); if (deep() > 0.02) bad++; }
  assert.ok(bad <= 3, `удар: рука в крюке ${bad} кадров`);
});
test('вещь в левой руке проверяется как в правой', () => {
  const t = things(), list = scenes([]).filter((s) => s.name.startsWith('покой')), two = (h: Hero): void => take(h, 'daggers'), knife = rough(HOLDS.daggers)!;
  const seen = (setup: (h: Hero) => void, offhand = knife): string => summary(checkGrip({ ...t, weapon: knife, offhand }, list, setup, false)).join('\n');
  assert.equal(seen(two), '');
  assert.match(seen((h) => { two(h); h.leftShape = { ...h.leftShape, fingers: -0.5 }; }), /fingers\.L от рукояти/);
  assert.match(seen((h) => { two(h); h.leftShape = { ...h.leftShape, thin: h.leftShape.thin + 0.02 }; h.offhandGuard = null; }), /\.L от рукояти/);
  assert.match(seen((h) => { two(h); h.offhandGuard = null; }, rough({ ...HOLDS.daggers, body: [[[0, -1.4, 0], [0, 0.9, 0], 0.05]] })!), /вещь в левой руке (сквозь|в земле)/);
});
test('после любого прерванного удара рука забирает фонарь с крюка', () => {
  // настоящие модели: фонарь опирается о ногу и стоит наклонённым, рука не должна ждать его вечно
  const t = things(), W = guard(t.weapon!), L = guard(t.lantern); let n = 0, hung = 0;
  for (const sc of scenes(HITS, true)) {
    if (sc.fps !== 60 || !/из hammer\.2|^hammer\.2/.test(sc.name)) continue;
    const h = new Hero(), i = still(); h.weaponGuard = W; h.lanternGuard = L; for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
    for (const s of sc.steps) if (s.act) for (let k = 1; k / 60 <= (s.until ?? s.total) + 1e-6; k++) { i.act = { id: s.act, t: k / 60, touch: s.touch, total: s.total }; h.update(i, 1 / 60); }
    i.act = null; if (h.hung) hung++; let wait = 0; while (h.hung && wait < 60) { wait++; h.update(i, 1 / 60); }
    n++; assert.ok(wait < 40, `${sc.name}: фонарь на крюке ещё ${wait} кадров`);
  }
  assert.ok(n > 60 && hung > 20, `сцен ${n}, с фонарём на крюке ${hung}`);
});
test('левая кисть раскрывается между крюком и рукоятью', () => {
  const h = new Hero(), i = still(), T = heroTiming('hammer.2'), at = RIG.index['fingers.L'] * 8, axis = [0, 0, 0], curl = (): number => 2 * Math.asin(axis.reduce((a, x, c) => a + x * h.pose[at + c], 0)); let open = 0, held = 9, both = 0;
  h.update(i, 1 / 60); { const q = [0, 1, 2].map((c) => h.pose[at + c]), l = Math.hypot(...q); q.forEach((v, c) => { axis[c] = v / l; }); } const bail = curl();
  for (let t = 1 / 60; t <= T.total; t += 1 / 60) { i.act = { id: 'hammer.2', t, ...T }; h.update(i, 1 / 60); const e = h.arms.lamp.n[0], k = curl(); if (h.hung && e > 0.15 && e < 0.85) { open++; assert.ok(k < bail - 0.25, `${t.toFixed(3)} с: кисть сжата пустой, ${k.toFixed(2)} против ${bail.toFixed(2)}`); } if (h.arms.both() > 0.99) { both++; held = Math.min(held, k); } }
  assert.ok(open >= 4 && both > 8, `раскрыта ${open} кадров, на рукояти ${both}`); assert.ok(held > bail - 0.35, `на рукояти кисть не сомкнута: ${held.toFixed(2)}`);
});
test('удары из любого файла рядом видны проверкам, подгонке и игре', () => {
  const dir = join(ROOT, '.cache/check-test'), index = readFileSync(join(ROOT, 'src/view/hero/index.ts'), 'utf8'), tmp = mkdtempSync((mkdirSync(dir, { recursive: true }), join(dir, 'moves-')));
  try {
    writeFileSync(join(tmp, 'sword.ts'), "import { addMoves } from './moves.ts';\naddMoves(BASE, {});"); writeFileSync(join(tmp, 'sword.test.ts'), 'addMoves()'); writeFileSync(join(tmp, 'arm.ts'), 'export {}');
    assert.deepEqual(moveFiles(tmp), ['sword.ts']);
  } finally { rmSync(tmp, { recursive: true }); }
  // в игру их подключает index.ts: без строки там удара не будет
  for (const f of moveFiles()) assert.match(index, new RegExp(`from '\\./${f}'|import '\\./${f}'`), `src/view/hero/index.ts не подключает ${f}`);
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
test('переход, начатый в любом кадре: фонарь в ладони или на крюке, потом рука его забирает', () => {
  // без вещей и моделей: только углы и ладонь, зато из каждого кадра удара при 30, 60 и 120 к/с
  for (const id of HITS) for (const fps of [30, 60, 120]) {
    const T = heroTiming(id), D = heroTiming('dodge'), dt = 1 / fps;
    for (let cut = 1; cut <= T.total * fps; cut += fps / 30) {
      const h = new Hero(), i = still(); for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
      const go = (act: string | null, t: number, o: typeof T): void => { i.act = act ? { id: act, t, ...o } : null; h.update(i, dt); const at = h.hung ? h.rack.at : h.offhand.at, off = Math.hypot(...[0, 1, 2].map((c) => h.lantern.at[c] - at[c])); assert.ok(off < (h.hung ? 1e-4 : 0.02), `${id} → ${act}, ${t.toFixed(3)} с при ${fps}: фонарь в ${(off * 1000).toFixed(0)} мм от ${h.hung ? 'крюка' : 'ладони'}`); };
      for (let k = 1; k <= cut; k++) go(id, k * dt, T);
      for (let k = 1; k <= D.total * fps; k++) go('dodge', k * dt, D);
      for (let k = 1; k <= 0.9 * fps; k++) go(null, 0, D);
      for (const n of ['L', 'R'] as const) { const a = handOf(h, n); assert.ok(inside(a.angles, false, -0.1), `${id}, кадр ${cut} при ${fps}: ${JSON.stringify(a.angles)}`); }
      assert.ok(!h.hung, `${id}, кадр ${cut} при ${fps}: рука не вернулась за фонарём`);
    }
  }
});
