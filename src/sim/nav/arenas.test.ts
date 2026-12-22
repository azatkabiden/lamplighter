import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { Actor } from '../../core/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { createSim, newProfile } from '../sim.ts';
import { arena, crowdIn, distance, maze, yard } from './proving.ts';

/** 1000 случайных мест, 40 существ шести размеров. Всё меряется своими формулами, а не признаками nav. */
const COUNT = 1000, THREADS = 4, SECONDS = 9;
type Kind = 'погоня на арене' | 'погоня в лабиринте' | 'встречные на арене' | 'встречные в лабиринте';
const KINDS: Kind[] = ['погоня на арене', 'погоня в лабиринте', 'встречные на арене', 'встречные в лабиринте'];
interface Trial { seed: number; kind: Kind; /** За стеной, м. */ out: number; /** Перекрытие тел, м. */ over: number; /** Сколько тел стояло друг в друге, протискиваясь, тело × шаг. */ squeezed: number; shakes: number; stuck: number; lost: number; arrived: number; first: string }

export function trial(seed: number): Trial {
  const kind = KINDS[seed % 4], rng = makeRng(seed, 'nav'), chase = seed % 4 < 2, map = seed % 2 ? maze(rng) : arena(rng);
  const s: Sim = createSim({ kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed, conditions: [] }, newProfile(), { modules: yard(map) });
  const hero = s.hero.actor(), b = s.map.bounds, at = s.nav.nearest(0, 0, 0.8), t: Trial = { seed, kind, out: 0, over: 0, squeezed: 0, shakes: 0, stuck: 0, lost: 0, arrived: 0, first: '' };
  s.place(hero, at.x, at.z);
  const all = crowdIn(s, rng, 40);
  const goal = (a: Actor, r: number, near = 1e9): void => {
    for (let i = 0; i < 300; i++) {
      const x = range(rng, b.x0, b.x1), z = range(rng, b.z0, b.z1);
      if (hypot(x - a.x, z - a.z) < near && s.nav.free(x, z, r)) { Object.assign(a.move, { mode: 'to', x, z, stop: 0.5 }); return; }
    }
  };
  // Во встречном движении героя нет: иначе он пробка посреди прохода.
  if (!chase) { hero.layer = 'under'; for (const a of all) goal(a, a.r + 0.1); }
  const soft = (a: Actor): boolean => (s.w.mod.nav.agents[a.id]?.trouble?.soft ?? 0) > s.w.time - 0.2;
  const past = all.map((a) => ({ x: a.x, z: a.z, dx: 0, dz: 0, turns: [] as number[], sx: a.x, sz: a.z, far: 0 }));
  const note = (n: number, a: Actor, what: string): void => { t.first ||= `${what}: ${(n / 60).toFixed(1)} с, #${a.id} r ${a.r} (${a.x.toFixed(2)}, ${a.z.toFixed(2)})`; };
  const input = emptyInput(), steps = SECONDS * 60;
  for (let n = 1; n <= steps; n++) {
    if (chase) {
      // Герой бегает первые две трети, потом стоит.
      if (n % 90 === 1 && n < steps * 0.6) goal(hero, 0.6, 9);
      for (const a of all) Object.assign(a.move, { mode: 'to', x: hero.x, z: hero.z, stop: hero.r + a.r + 0.3 });
    }
    s.step(input);
    const bodies = chase ? [hero, ...all] : all;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      let out = Math.max(b.x0 + a.r - a.x, a.x + a.r - b.x1, b.z0 + a.r - a.z, a.z + a.r - b.z1);
      for (const w of s.map.walls) out = Math.max(out, a.r + w.r - distance(w, a.x, a.z));
      if (out > 0.001) note(n, a, 'в стене');
      t.out = Math.max(t.out, out);
      for (let j = 0; j < i; j++) {
        const o = bodies[j], over = a.r + o.r - hypot(a.x - o.x, a.z - o.z);
        if (over <= 0.03) continue;
        if (soft(a) && soft(o)) { t.squeezed++; continue; }
        if (over > 0.08) note(n, a, `в другом на ${over.toFixed(2)}`);
        t.over = Math.max(t.over, over);
      }
    }
    all.forEach((a, k) => {
      t.stuck = Math.max(t.stuck, a.move.stuck);
      if (a.move.stuck > 5) note(n, a, 'застрял');
      if (!chase && hypot(a.move.x - a.x, a.move.z - a.z) < 0.6) { t.arrived++; goal(a, a.r + 0.1); }
      if (n === steps - 180) Object.assign(past[k], { sx: a.x, sz: a.z, far: 0 });
      past[k].far = Math.max(past[k].far, hypot(a.x - past[k].sx, a.z - past[k].sz));
      if (n % 3) return;
      // Дрожь: четыре разворота за секунду с заметным ходом.
      const p = past[k], dx = a.x - p.x, dz = a.z - p.z, l = hypot(dx, dz), m = hypot(p.dx, p.dz);
      if (l > 0.012 && m > 0.012 && dx * p.dx + dz * p.dz < -0.3 * l * m) {
        p.turns = [...p.turns.filter((v) => v > n - 60), n];
        if (p.turns.length === 4) { t.shakes++; note(n, a, 'дрожит'); }
      }
      Object.assign(p, { x: a.x, z: a.z, dx, dz });
    });
  }
  if (chase) {
    // К концу каждый либо у героя, либо в толпе, которая до него достаёт, либо за последние три секунды сходил с места.
    const reach = new Set([hero]);
    for (const a of reach) for (const o of all) if (hypot(a.x - o.x, a.z - o.z) < a.r + o.r + 1.2) reach.add(o);
    for (const [k, a] of all.entries()) if (!reach.has(a) && past[k].far < 0.2) { t.lost++; note(steps, a, 'отстал и стоит'); }
  }
  return t;
}

if (isMainThread) {
  test('1000 случайных арен и лабиринтов по 40 существ', { timeout: 600_000 }, async () => {
    const parts = await Promise.all(Array.from({ length: THREADS }, (_, k) => new Promise<Trial[]>((done, fail) => {
      new Worker(new URL(import.meta.url), { workerData: k }).once('message', done).once('error', fail);
    })));
    const all = parts.flat();
    assert.equal(all.length, COUNT);
    const report = KINDS.map((kind) => {
      const list = all.filter((t) => t.kind === kind), max = (f: (t: Trial) => number): number => Math.max(...list.map(f)), sum = (f: (t: Trial) => number): number => list.reduce((v, t) => v + f(t), 0);
      return `${kind}: за стеной ${Math.max(0, max((t) => t.out)).toFixed(4)} м, перекрытие ${max((t) => t.over).toFixed(3)} м, протискивались ${sum((t) => t.squeezed)}, дрожь ${sum((t) => t.shakes)}, без хода до ${max((t) => t.stuck).toFixed(1)} с, отстали ${sum((t) => t.lost)}, дошли ${sum((t) => t.arrived)}`;
    });
    console.log(report.join('\n'));
    const names = (list: Trial[]): string[] => list.map((t) => `${t.seed} ${t.kind}: ${t.first} | ${JSON.stringify(t)}`);
    // Без исключений: стена, застрявшие, отставшие.
    assert.deepEqual(names(all.filter((t) => t.out > 0.001 || t.stuck > 5 || t.lost)), []);
    // Редкое на 360 000 «тело × секунда»: давка между стеной и бегущим героем. Числа держим, чтобы не росли.
    const rough = all.filter((t) => t.over > 0.08 || t.shakes || (t.squeezed && t.kind !== 'встречные в лабиринте'));
    assert.ok(rough.length <= 15 && rough.every((t) => t.over < 0.2), names(rough).join('\n'));
  });
} else {
  const out: Trial[] = [];
  for (let seed = workerData as number; seed < COUNT; seed += THREADS) out.push(trial(seed));
  parentPort!.postMessage(out);
}
