// Grip per docs/GRIP.md: stances of all 13 weapon kinds, lantern and hook, contact. Frame-by-frame check of all motions nearby: grip-moves.test.ts.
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
import { text } from './grip-run.ts';
import { fingers } from './check-fingers.ts';
import { checkGrip, handOf, segment, summary, type Problem, type Report, type Scene, type Things } from './check-grip.ts';
import { guard } from '../../src/view/hero/avoid.ts';
import { moveFiles } from './moves.ts';
import { rough } from './rough.ts';
import { scenes } from './scenes.ts';
import { readBaked, ROOT, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `no ${n}: node tools/bake/run.ts`); return m; };
const things = (): Things => ({ weapon: get('melee/hammer'), lantern: get('hero/lantern'), body: get('hero/body'), head: get('hero/head') });
/** Left arm capsules. */
const ARM = CAPSULES.flatMap((c, k) => (/^(arm|fore)\.L$/.test(RIG.bones[c.a].name) ? [k] : []));
const HITS = ['hammer.0', 'hammer.1', 'hammer.2'], still = (): HeroInput => ({ x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null });

test('the check catches sabotage: item in body and ground, fingers, thumb', () => {
  const t = things(), hammer = t.weapon!, scene = scenes(HITS).filter((s) => s.name.startsWith('hammer.0,'));
  const seen = (o: Partial<Things> = {}, setup?: (h: Hero) => void, list: Scene[] = scene): string => summary(checkGrip({ ...t, ...o }, list, setup)).join('\n');
  const big = { ...hammer, lods: hammer.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, g]) => [k, { ...g, position: g.position.map((v, i) => (i % 4 < 3 ? Math.max(-32767, Math.min(32767, v * 3)) : v)) }]))) };
  assert.match(seen({ weapon: big }, (h) => { h.weaponGuard = null; }), /weapon (through|in the ground)/); // without body avoidance: otherwise even such a hammer hits nobody
  const hand = (o: Record<string, number>) => (h: Hero): void => { Object.assign(h, { rightShape: { ...h.rightShape, ...o } }); };
  assert.match(seen({}, hand({ fingers: -0.5 })), /fingers\.R from the hilt/);
  assert.match(seen({}, hand({ thumb: -0.5 })), /thumb\.R from the hilt/);
});
test('no scene at all is an error, not a clean report', async () => {
  for (const args of [['no such scene'], ['hammer.0', '9999999/10000000'], ['3/3'], ['weapon=melee/none']]) await assert.rejects(promisify(execFile)(process.execPath, ['tools/bake/grip.ts', ...args], { cwd: ROOT }), (e: { code: number; stderr: string }) => e.code === 1 && /✗/.test(e.stderr), args.join(' '));
});
/** Heading flips instantly, and the leg passes through the lantern spot: it honestly pushes it aside for a third of a second. */
const JOLT = 'run there and back, 30 fps';
test('lantern on the belt for all who need both hands: hand, item and hook in place', async () => {
  // no models yet, so the item is rough and clothless; hits and own roll will be checked by the weapon ticket
  const hung = Object.keys(HOLDS).filter((id) => HOLDS[id].base.hook === 1); assert.deepEqual(hung.sort(), ['bow', 'crossbow', 'daggers', 'gloves', 'scythe', 'spear']);
  const run = async (id: string): Promise<Report> => JSON.parse((await promisify(execFile)(process.execPath, ['tools/bake/grip.ts', `weapon=${id in melee ? 'melee' : 'ranged'}/${id}`, 'rough', 'hard', 'json'], { cwd: ROOT, maxBuffer: 1 << 28 })).stdout) as Report;
  for (let k = 0; k < hung.length; k += 3) await Promise.all(hung.slice(k, k + 3).map(async (id) => {
    const r = await run(id); assert.ok(r.frames > 1000, `${id}: frames ${r.frames}`);
    assert.equal(text(r.problems.filter((p) => !(/askew: on average/.test(p.what) && p.scene === JOLT && p.size < 20) && /on its own|changed hands|hook|palm is not on|from the hilt|slides|head:|pelvis/.test(p.what))), '', id);
    if (HOLDS[id].offhand && HOLDS[id].body.length) assert.ok('left: palm from own weapon, mm' in r.worst, `${id}: left-hand item not checked`);
  }));
});
test('lantern on the belt hangs plumb: swung and settled within a second', () => {
  const t = things(), step = (total: number, o: object = {}) => ({ act: null, touch: 0, total, ...o }), stop = step(1.6);
  const list: Scene[] = [30, 60, 120].map((fps) => ({ name: `run, stance, turn, ${fps} fps`, fps, steps: [step(0.8, { vz: 5.2 }), stop, step(0.6, { turn: 6 }), stop, step(0.8, { vx: 5.2 }), stop] }));
  for (const id of ['spear', 'bow']) {
    const seen = (bend: number): Report => checkGrip({ ...t, weapon: rough(HOLDS[id])! }, list, (h) => { take(h, id); const hang = h.arms.hang.bind(h.arms); h.arms.hang = (o, axis, a, fling) => hang(o, axis, a + bend, fling); }, false);
    const slant = (r: Report): Problem[] => r.problems.filter((p) => /askew/.test(p.what)), good = seen(0);
    assert.equal(text(slant(good)), '', id); assert.ok(good.worst['lantern tilt on the hook, °'] > 3, `${id}: lantern does not swing`); assert.ok('lantern tilt on the hook at rest, °' in good.worst, `${id}: there was no idle`);
    const bad = text(slant(seen(0.6))); assert.match(bad, /at rest/, id); assert.match(bad, /on average/, id);
  }
});
test('the hand holding the lantern or taking the handle does not pass through the hook', () => {
  const h = new Hero(), i = still(), T = heroTiming('hammer.2'), m = get('hero/hook'), hips = RIG.index.hips, body = new Body(CAPSULES), at = vec(), P: number[][] = []; h.weaponGuard = guard(things().weapon!); h.lanternGuard = guard(things().lantern);
  const g = guard(m); for (let k = 0; k < g.points.length; k += 3) if (g.points[k] > -0.33) P.push([0, 1, 2].map((c) => g.points[k + c] + HOOK[c])); // at the strap body avoidance drives the arm
  const deep = (): number => { let d = 0; body.update(RIG, h.world); for (const p of P) { rest(at, RIG, h.world, hips, p); for (const c of ARM) d = Math.max(d, CAPSULES[c].r - segment(at[0], at[1], at[2], body.at[c], body.to[c])); } return d; };
  for (let k = 0; k < 90; k++) { h.update(i, 1 / 60); assert.ok(deep() < 0.02, `stance, frame ${k}: hand in the hook by ${(deep() * 1000).toFixed(0)} mm`); }
  let bad = 0; for (let t = 1 / 60; t <= T.total + 0.4; t += 1 / 60) { i.act = t <= T.total ? { id: 'hammer.2', t, ...T } : null; h.update(i, 1 / 60); if (deep() > 0.02) bad++; }
  assert.ok(bad <= 3, `hit: hand in the hook ${bad} frames`);
});
test('the left-hand item is checked like the right one', () => {
  const t = things(), list = scenes([]).filter((s) => s.name.startsWith('idle')), two = (h: Hero): void => take(h, 'daggers'), knife = rough(HOLDS.daggers)!;
  const seen = (setup: (h: Hero) => void, offhand = knife): string => summary(checkGrip({ ...t, weapon: knife, offhand }, list, setup, false)).join('\n');
  assert.equal(seen(two), '');
  assert.match(seen((h) => { two(h); h.leftShape = { ...h.leftShape, fingers: -0.5 }; }), /fingers\.L from the hilt/);
  assert.match(seen((h) => { two(h); h.leftShape = { ...h.leftShape, thin: h.leftShape.thin + 0.02 }; h.offhandGuard = null; }), /\.L from the hilt/);
  assert.match(seen((h) => { two(h); h.offhandGuard = null; }, rough({ ...HOLDS.daggers, body: [[[0, -1.4, 0], [0, 0.9, 0], 0.05]] })!), /item in the left hand (through|in the ground)/);
});
test('after any interrupted hit the hand takes the lantern from the hook', () => {
  // real models: the lantern leans on the leg and stands tilted, the hand mustn't wait for it forever
  const t = things(), W = guard(t.weapon!), L = guard(t.lantern); let n = 0, hung = 0;
  for (const sc of scenes(HITS, true)) {
    if (sc.fps !== 60 || !/(?:from|out of) hammer\.2|^hammer\.2/.test(sc.name)) continue;
    const h = new Hero(), i = still(); h.weaponGuard = W; h.lanternGuard = L; for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
    for (const s of sc.steps) if (s.act) for (let k = 1; k / 60 <= (s.until ?? s.total) + 1e-6; k++) { i.act = { id: s.act, t: k / 60, touch: s.touch, total: s.total }; h.update(i, 1 / 60); }
    i.act = null; if (h.hung) hung++; let wait = 0; while (h.hung && wait < 60) { wait++; h.update(i, 1 / 60); }
    n++; assert.ok(wait < 40, `${sc.name}: lantern on the hook for ${wait} more frames`);
  }
  assert.ok(n > 60 && hung > 20, `${n} scenes, ${hung} with lantern on the hook`);
});
test('the left hand opens between hook and handle', () => {
  const h = new Hero(), i = still(), T = heroTiming('hammer.2'), at = RIG.index['fingers.L'] * 8, axis = [0, 0, 0], curl = (): number => 2 * Math.asin(axis.reduce((a, x, c) => a + x * h.pose[at + c], 0)); let open = 0, held = 9, both = 0;
  h.update(i, 1 / 60); { const q = [0, 1, 2].map((c) => h.pose[at + c]), l = Math.hypot(...q); q.forEach((v, c) => { axis[c] = v / l; }); } const bail = curl();
  for (let t = 1 / 60; t <= T.total; t += 1 / 60) { i.act = { id: 'hammer.2', t, ...T }; h.update(i, 1 / 60); const e = h.arms.lamp.n[0], k = curl(); if (h.hung && e > 0.15 && e < 0.85) { open++; assert.ok(k < bail - 0.25, `${t.toFixed(3)} s: hand clenched empty, ${k.toFixed(2)} vs ${bail.toFixed(2)}`); } if (h.arms.both() > 0.99) { both++; held = Math.min(held, k); } }
  assert.ok(open >= 4 && both > 8, `open ${open} frames, on the handle ${both}`); assert.ok(held > bail - 0.35, `hand not closed on the handle: ${held.toFixed(2)}`);
});
test('hits from any file nearby are seen by checks, fitting and game', () => {
  const dir = join(ROOT, '.cache/check-test'), index = readFileSync(join(ROOT, 'src/view/hero/index.ts'), 'utf8'), tmp = mkdtempSync((mkdirSync(dir, { recursive: true }), join(dir, 'moves-')));
  try {
    writeFileSync(join(tmp, 'sword.ts'), "import { addMoves } from './moves.ts';\naddMoves(BASE, {});"); writeFileSync(join(tmp, 'sword.test.ts'), 'addMoves()'); writeFileSync(join(tmp, 'arm.ts'), 'export {}');
    assert.deepEqual(moveFiles(tmp), ['sword.ts']);
  } finally { rmSync(tmp, { recursive: true }); }
  // index.ts hooks them into the game: without a line there's no hit there
  for (const f of moveFiles()) assert.match(index, new RegExp(`from '\\./${f}'|import '\\./${f}'`), `src/view/hero/index.ts does not include ${f}`);
});
test('hammer contact: the head is at the hit spot exactly at the data moment', () => {
  // head place in hero axes: handle point 0.7 m from the palm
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
      // the circular hit strikes the ground, the rest reach farthest in front: that moment is contact
      const top = n === 2 ? path.find((p) => p.t > -0.2 && p.at[1] < now.at[1] + 0.03)! : path.filter((p) => Math.abs(p.t) < 0.2).reduce((a, b) => (b.at[2] > a.at[2] ? b : a));
      assert.ok(Math.abs(top.t) < 0.025, `${id}, ${fps} fps: hit ${(top.t * 1000).toFixed(0)} ms off contact`);
      assert.ok(now.at[2] > 0.9 && now.at[2] < hit.reach && Math.abs(now.at[0]) < 0.6, `${id}: head at contact ${now.at.map((v) => v.toFixed(2))}`);
      assert.ok(now.at[1] < 0.8, `${id}: head at height ${now.at[1].toFixed(2)}`);
      assert.ok(Math.max(...path.filter((p) => p.t > -0.06 && p.t < 0.01).map((p) => p.speed)) > 8, `${id}: hit sluggish`);
    }
  }
});
test('stances of all weapon kinds are valid standing, running and turning', () => {
  assert.deepEqual(Object.keys(HOLDS).sort(), [...Object.keys(melee), ...Object.keys(ranged)].sort());
  for (const id of Object.keys(HOLDS)) {
    const h = new Hero(), i = still();
    take(h, id);
    for (let k = 0; k < 150; k++) {
      if (k > 50) { i.vz = 5.2; i.z += 5.2 / 60; } if (k > 100) i.face += 0.05;
      h.update(i, 1 / 60);
      for (const n of ['L', 'R'] as const) { const a = handOf(h, n); assert.ok(inside(a.angles, false, -0.1) && a.stretch <= 1.001, `${id}, frame ${k}, ${n}: ${JSON.stringify(a.angles)} overhang ${a.stretch.toFixed(2)}`); }
    }
  }
});
test('fingers lie on the handle: gap up to 3 mm, penetration up to 2 mm', () => {
  const glove = get('hero/body');
  for (const n of ['grip', 'bail', 'string', 'pinch'] as const) for (const [k, v] of Object.entries(fingers(glove, SHAPES[n]))) assert.ok(v > -2 && v < 3, `${n}: ${k} ${v.toFixed(1)} mm`);
});
test('a transition started on any frame: lantern in palm or on hook, then the hand takes it', () => {
  // no items or models: only angles and palm, but from every hit frame at 30, 60 and 120 fps
  for (const id of HITS) for (const fps of [30, 60, 120]) {
    const T = heroTiming(id), D = heroTiming('dodge'), dt = 1 / fps;
    for (let cut = 1; cut <= T.total * fps; cut += fps / 30) {
      const h = new Hero(), i = still(); for (let k = 0; k < 10; k++) h.update(i, 1 / 60);
      const go = (act: string | null, t: number, o: typeof T): void => { i.act = act ? { id: act, t, ...o } : null; h.update(i, dt); const at = h.hung ? h.rack.at : h.offhand.at, off = Math.hypot(...[0, 1, 2].map((c) => h.lantern.at[c] - at[c])); assert.ok(off < (h.hung ? 1e-4 : 0.02), `${id} → ${act}, ${t.toFixed(3)} s at ${fps}: lantern ${(off * 1000).toFixed(0)} mm from ${h.hung ? 'the hook' : 'palms'}`); };
      for (let k = 1; k <= cut; k++) go(id, k * dt, T);
      for (let k = 1; k <= D.total * fps; k++) go('dodge', k * dt, D);
      for (let k = 1; k <= 0.9 * fps; k++) go(null, 0, D);
      for (const n of ['L', 'R'] as const) { const a = handOf(h, n); assert.ok(inside(a.angles, false, -0.1), `${id}, frame ${cut} at ${fps}: ${JSON.stringify(a.angles)}`); }
      assert.ok(!h.hung, `${id}, frame ${cut} at ${fps}: hand did not return for the lantern`);
    }
  }
});
