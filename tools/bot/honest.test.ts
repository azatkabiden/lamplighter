import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isDeepStrictEqual } from 'node:util';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import { makeRng } from '../../src/core/rng.ts';
import type { Actor } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { makeEyes } from './eyes.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import { open } from './follow.ts';
import { makeGuard } from './guard.ts';
import { makePlay, playAll } from './play.ts';
import { readRecord } from './record.ts';
import { longFights } from './run.ts';
import { begin, options, readPlan } from './scene.ts';
import { skills } from './skill.ts';
import { makeWalk } from './walk.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));
/** Пустая арена с одним врагом в стороне (dx, dz) от героя. */
function meet(dx: number, dz: number, seed = 1): { s: Sim; foe: Actor; eyes: Eyes } {
  const s = begin(plan(`scene=test seed=${seed}`), options()), me = s.hero.actor();
  const foe = s.ai.spawn('gnilushka', me.x + dx, me.z + dz);
  return { s, foe, eyes: makeEyes(s, skills.medium, makeRng(1, 'bot'), null) };
}

test('запись хулигана: мир по зерну и по записи один и тот же на каждом шаге', () => {
  const text = 'scene=campaign bot=hooligan seed=805 min=3', a = playAll(plan(text), true), byRecord = open(a.record), bySeed = open(text), ops = new Set<string>();
  assert.equal(a.found, null, JSON.stringify(a.found));
  for (const t of readRecord(a.record).turns) for (const o of t.ops) ops.add(o.op === 'command' ? o.c.type : o.op);
  for (const op of ['pause', 'hide', 'reload', 'clock']) assert.ok(ops.has(op), `в прогоне не было ${op}`);
  while (bySeed.step()) {
    byRecord.step();
    // Целиком, а не отпечатком: и строже, и впятеро быстрее.
    if (!isDeepStrictEqual(byRecord.game.s.w, bySeed.game.s.w)) assert.fail(`мир разошёлся на шаге ${bySeed.game.steps}`);
  }
  // Последний ход прогон закончил, но сделал.
  byRecord.step();
  assert.deepEqual([byRecord.game.steps, bySeed.game.steps], [a.steps, a.steps]);
  assert.equal(fingerprint(byRecord.game.s), fingerprint(bySeed.game.s));
});

test('глаза: враг за краем экрана, в темноте, спрятанный и под землёй не виден', () => {
  const sees = (dx: number, dz: number, change: (s: Sim, a: Actor) => void = () => {}): boolean => { const { s, foe, eyes } = meet(dx, dz); change(s, foe); eyes.look(); return eyes.live.includes(foe) || eyes.foes.has(foe.id); };
  assert.ok(sees(5, 0) && sees(0, -10) && sees(0, 6));
  assert.ok(!sees(25, 0) && !sees(0, 12) && !sees(0, -19));
  assert.ok(!sees(5, 0, (_s, a) => { a.hidden = true; }) && !sees(5, 0, (_s, a) => { a.layer = 'under'; }));
  const dark = (s: Sim): void => { s.w.env.dark = true; };
  assert.ok(!sees(0, -HERO.light - 1, dark) && sees(0, -HERO.light - 1) && sees(2, 0, dark));
});

test('дорога: бот знает только те клетки, что были на экране', () => {
  const s = begin(plan('scene=4-1 seed=1'), options()), eyes = makeEyes(s, skills.medium, makeRng(1, 'bot'), null), me = s.hero.actor();
  eyes.look();
  const known = [...eyes.road.known.keys()].filter((c) => eyes.road.known[c]).map((c) => eyes.road.at(c)), pieces = s.w.mod.level.seen.map((i) => s.map.pieces[i]);
  assert.ok(known.length > 100 && known.length < eyes.road.known.length / 2, `${known.length} из ${eyes.road.known.length}`);
  for (const c of known) assert.ok(hypot(c.x - me.x, c.z - me.z) < 24 || pieces.some((p) => hypot(c.x - p.x, c.z - p.z) < (p.w + p.d) / 2 + 1), `(${c.x}, ${c.z})`);
});

test('умения: слабый медленнее, невнимательнее и мажет сильнее, сильный тоже не без промаха', () => {
  const kinds = ['weak', 'medium', 'strong'] as const;
  const measure = (kind: (typeof kinds)[number]): { miss: number; late: number; blind: number } => {
    let miss = 0, late = 0, blind = 0, n = 0;
    const { s, foe } = meet(6, 0), rng = makeRng(7, 'bot'), eyes = makeEyes(s, skills[kind], rng, null), fight = makeFight(s, eyes, skills[kind], rng);
    eyes.look();
    for (let i = 0; i < 300; i++) { const a = fight.act([foe])!; miss += hypot(a.aim.x - foe.x, a.aim.z - foe.z) / 300; }
    // Рисуют круг под ногами: через сколько бот его заметит.
    for (let i = 0; i < 300; i++) {
      const me = s.hero.actor(), from = (s.w.time = i * 5), hitAt = from + 3;
      s.addZone({ def: 'warn', owner: foe.id, team: 'foe', x: me.x, z: me.z, shape: { kind: 'circle', r: 2 }, hitAt, until: hitAt + 0.5 });
      while (s.w.time < from + 1 && !eyes.threatened()) { s.w.time += 1 / 60; eyes.look(); }
      if (eyes.threatened()) { late += s.w.time - from; n++; } else blind++;
      s.w.zones.length = 0;
      eyes.look();
    }
    return { miss, late: late / n, blind: blind / 300 };
  };
  const [weak, medium, strong] = kinds.map(measure), row = JSON.stringify([weak, medium, strong]);
  assert.ok(weak.miss > medium.miss * 1.4 && medium.miss > strong.miss * 1.4 && strong.miss > 0.02, row);
  assert.ok(weak.late > medium.late * 1.2 && medium.late > strong.late * 1.2 && strong.late > 0.15, row);
  assert.ok(weak.blind > 0.2 && medium.blind > 0.03 && medium.blind < weak.blind && strong.blind < medium.blind, row);
});

test('средний на уровне: стреляет, бьёт, открывает сундуки и тайники, читает записки', () => {
  const p = makePlay(plan('scene=1-1 bot=medium seed=3')), n: Record<string, number> = {}, me = p.game.s.w.hero.id;
  while (p.step()) for (const e of p.game.events) {
    const key = e.type === 'shot' && e.owner === me ? 'выстрел' : e.type === 'swing' && e.actor === me ? 'взмах' : e.type === 'secret' ? 'тайник' : e.type === 'pickup' ? `подобрал ${e.kind}` : e.type === 'prop' && e.state !== 'idle' ? `предмет ${e.def}` : '';
    if (key) n[key] = (n[key] ?? 0) + 1;
  }
  for (const [key, least] of [['выстрел', 30], ['взмах', 100], ['предмет chest', 2], ['предмет note', 1], ['подобрал note', 1], ['тайник', 1], ['подобрал item', 2]] as const) assert.ok(n[key] >= least, `${key}: ${JSON.stringify(n)}`);
});

test('в меню и лагере не больше двух дел в секунду', () => {
  const at: number[] = [];
  let peak = 0, all = 0, n = 0;
  for (const t of readRecord(playAll(plan('scene=campaign seed=2 until=2'), true).record).turns) {
    for (const o of t.ops) if (o.op === 'command') { at.push(n); all++; }
    n++;
    while (at.length && at[0] <= n - 60) at.shift();
    peak = Math.max(peak, at.length);
  }
  assert.ok(peak <= 2 && all > 15, `${peak} дел за секунду, всего ${all}`);
});

test('хулиган шлёт почти все команды', () => {
  const sent = new Set<string>();
  for (const seed of [1, 2]) for (const t of readRecord(playAll(plan(`scene=camp bot=hooligan seed=${seed} min=1`), true).record).turns) for (const o of t.ops) if (o.op === 'command') sent.add(o.c.type);
  assert.ok(sent.size > 22, [...sent].join());
});

test('бой, где враг теряет здоровье, не вечный, а долгий: идёт отдельной строкой', () => {
  const fight = (loss: number): { found: string; long: number } => {
    const p = plan('scene=test seed=1'), guard = makeGuard(p), { s, foe } = meet(3, 0), hit = { type: 'hit', source: s.w.hero.id, target: foe.id, amount: 1 } as GameEvent;
    for (let i = 0; i < 330 * 60; i++) {
      s.w.time += 1 / 60;
      s.w.hero.combatUntil = s.w.time + 3;
      foe.ai.state = 'chase';
      if (i % 600 === 0) foe.hp -= loss * foe.maxHp;
      const f = guard.after(s, i % 60 ? [] : [hit], i);
      if (f) return { found: f.kind, long: 0 };
    }
    return { found: '', long: guard.long[0]?.seconds ?? 0 };
  };
  assert.deepEqual(fight(0), { found: 'endless', long: 0 });
  const slow = fight(0.02);
  assert.ok(slow.found === '' && slow.long > 320, JSON.stringify(slow));
  const r = playAll(plan('scene=boss.toad diff=night gear=-30 bot=strong seed=1'));
  assert.equal(r.found, null, JSON.stringify(r.found));
  assert.match(longFights([r]), /^долгие бои: toad night strong ×1, до \d+ с \(scene=boss\.toad seed=1\)/);
});
