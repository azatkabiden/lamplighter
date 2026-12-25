import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cos, hypot, sin } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { foe, of, only, probe, run, strike, until, wall, winding, zones, type Probe } from '../../ai/probe.test.ts';
import { PATIENCE } from './kustar.ts';

const near = (a: number, b: number, e = 1e-6): void => assert.ok(Math.abs(a - b) <= e, `${a} вместо ${b}`);
const cues = (p: Probe, id: string) => of(p, 'cue').filter((e) => e.id === id);
const hits = (p: Probe, a: Actor) => of(p, 'hit').filter((e) => e.source === a.id);
const when = (p: Probe, type: string, id: number): number => p.log.find((l) => l.e.type === type && (l.e as { actor?: number; source?: number })[type === 'hit' ? 'source' : 'actor'] === id)!.t;

test('таблица леса: вес, здоровье, скорость, урон и замах', () => {
  const table = [['kustar', 'normal', 80, 4.5, 'kustar.lunge', 14, 0.5], ['rogach', 'heavy', 210, 2.6, 'rogach.charge', 17, 1], ['sporovik', 'small', 26, 3.4, 'sporovik.cloud', 12, 0.9]] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = probe(), a = only(p, foe(p, def, 3, 0));
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => hits(p, a).length > 0, 10), def);
    assert.equal(of(p, 'windup').find((e) => e.actor === a.id)!.id, id);
    near(when(p, 'touch', a.id) - when(p, 'windup', a.id), windup, 0.02);
    near(hits(p, a)[0].amount, damage * foeDamage(1));
  }
});

test('Кустарь: спит на месте, рядом шуршит, за 4 м выпрыгивает', () => {
  const p = probe(), a = p.s.ai.spawn('kustar', 9.5, 0);
  assert.equal(a.ai.state, 'sleep');
  run(p, 4);
  assert.deepEqual([a.x, a.z, cues(p, 'kustar.rustle').length], [9.5, 0, 0]);
  p.s.place(p.me, 3.5, 0);
  run(p, 4);
  assert.equal(a.ai.state, 'sleep');
  near(cues(p, 'kustar.rustle').length, 3, 1);
  p.s.place(p.me, 5.8, 0);
  assert.ok(until(p, () => a.action?.id === 'kustar.lunge', 2));
});

test('Кустарь: выпад приземляется у цели ровно в удар, а мимо пролетает всю полосу', () => {
  const p = probe(), a = winding(p, 'kustar', 3.5), from = a.x;
  assert.ok(until(p, () => a.action!.phase === 'tail'));
  near(a.x, p.me.r + a.r, 0.3);
  assert.equal(hits(p, a).length, 1);
  const q = probe(), b = winding(q, 'kustar', 3.5), at = b.x;
  q.s.place(q.me, 0, 5);
  run(q, 0.6);
  near(at - b.x, 4, 0.15);
  assert.equal(hits(q, b).length, 0);
  assert.ok(from > 2.5);
});

test('Кустарь: чужая тревога засаду сразу не снимает, но он выходит сам', () => {
  const p = probe(), a = p.s.ai.spawn('kustar', 9, 0, { group: 3 }), mate = p.s.ai.spawn('shoroh', 7, 3, { group: 3 });
  strike(p, mate, { base: 1 });
  run(p, PATIENCE - 1);
  assert.equal(a.ai.state, 'sleep');
  assert.ok(until(p, () => a.ai.state === 'chase', 3));
});

test('Кустарь: вернулся домой и снова куст', () => {
  const p = probe(), a = foe(p, 'kustar', 4, 0, 'idle');
  p.s.place(p.me, -15, 0);
  run(p, 0.1);
  assert.equal(a.ai.state, 'sleep');
});

test('Рогач: пробегает 9 м, бьёт один раз по пути, от прямой уходят вбок', () => {
  const p = probe(), a = winding(p, 'rogach', 5), x = a.x;
  run(p, 1.8);
  near(x - a.x, 9, 0.8);
  assert.equal(hits(p, a).length, 1);
  assert.ok(hits(p, a)[0].heavy);
  const q = probe(), b = winding(q, 'rogach', 5);
  const from = b.x;
  q.s.place(q.me, 0, 2);
  run(q, 1.8);
  near(from - b.x, 9, 0.1);
  assert.equal(hits(q, b).length, 0);
});

test('Рогач: задев героя, проносится мимо, а не сгребает его до конца полосы', () => {
  const p = probe(), a = only(p, foe(p, 'rogach', 3, 0)), h = p.s.hero.actor();
  assert.ok(until(p, () => hits(p, a).length > 0, 10));
  const x = h.x, z = h.z, dir = a.action!.face;
  run(p, 0.8);
  assert.ok(hypot(h.x - x, h.z - z) < 2.5, `героя унесло на ${hypot(h.x - x, h.z - z).toFixed(1)} м`);
  assert.ok((a.x - h.x) * cos(dir) + (a.z - h.z) * sin(dir) > 2, 'Рогач за спиной героя');
});

test('Рогач: стена оглушает на 2,5 с', () => {
  const p = probe(), a = foe(p, 'rogach', 5, 0);
  wall(p, -2, -4, -2, 4);
  assert.ok(until(p, () => a.action?.phase === 'windup'));
  p.s.place(p.me, 0, 5);
  assert.ok(until(p, () => p.s.combat.has(a, 'stun'), 3));
  const from = p.s.w.time;
  near(cues(p, 'rogach.crash')[0].value, 2.5);
  assert.ok(until(p, () => !p.s.combat.has(a, 'stun'), 4));
  near(p.s.w.time - from, 2.5, 0.05);
});

test('Споровик: раздувается вплотную, облако ранит всех, сам лопается один раз', () => {
  const p = probe(), a = foe(p, 'sporovik', 5, 0), mate = foe(p, 'schitnik', 0, 2.2);
  mate.restUntil = 1e9; mate.speed = 0;
  assert.ok(until(p, () => !!a.action));
  assert.ok(hypot(a.x - p.me.x, a.z - p.me.z) <= data.foes.sporovik.numbers.near + 0.25, `начал в ${hypot(a.x, a.z)}`);
  assert.ok(until(p, () => a.dead || !p.s.actor(a.id), 1.2));
  assert.deepEqual(hits(p, a).map((e) => e.target).sort(), [p.me.id, mate.id].sort());
  run(p, 2);
  assert.equal(hits(p, a).length, 2);
  assert.equal(cues(p, 'sporovik.cloud').length, 1);
  assert.equal(of(p, 'kill').filter((e) => e.target === a.id).length, 1);
});

test('Споровик: убитый лопается через 0,9 с, от облака можно уйти, соседей ранит', () => {
  for (const away of [false, true]) {
    const p = probe(), a = foe(p, 'sporovik', 1.5, 0), mate = foe(p, 'schitnik', 3, 0);
    mate.restUntil = 1e9; mate.speed = 0;
    run(p, 0.1);
    strike(p, a, { base: 1000 });
    if (away) p.s.place(p.me, -6, 0);
    const at = p.s.w.time;
    assert.equal(p.s.w.zones.filter((z) => z.owner === a.id && z.shape.r === 2.5 && !z.dead).length, 1, 'облако видно заранее');
    assert.ok(until(p, () => hits(p, a).length > 0, 2));
    near(p.s.w.time - at, 0.9, 0.04);
    assert.deepEqual(hits(p, a).map((e) => e.target).includes(p.me.id), !away);
    assert.ok(hits(p, a).some((e) => e.target === mate.id));
  }
});

test('Споровик: сбитый в начале замаха сдувается, элитный от облака не гибнет', () => {
  const p = probe(), a = winding(p, 'sporovik', 1.4);
  a.hp = a.maxHp = 1e4;
  strike(p, a);
  assert.equal(a.action, null);
  assert.equal(zones(p, a).length, 0);
  const q = probe(), b = q.s.ai.spawn('sporovik', 1.4, 0, { elite: ['elite.fast'] });
  b.ai.state = 'chase';
  assert.ok(until(q, () => hits(q, b).length > 0, 8));
  run(q, 0.2);
  assert.ok(!b.dead && b.hp > 0);
});

/** Страж в бою после вступления. */
function guard(def: string, x: number): { p: Probe; a: Actor } {
  const p = probe(), a = p.s.boss.start(def, x, 0);
  return { p, a };
}

test('Косолап: рывок с уроном стража 22, стена глушит, рёв зовёт трёх Шорохов', () => {
  const { p, a } = guard('kosolap', 6), ids = new Set<string>();
  assert.ok(until(p, () => a.action?.id === 'rogach.charge', 10));
  near(p.s.zone(a.action!.zone)!.shape.w, 2.3);
  run(p, 40, () => { for (const e of p.s.events) if (e.type === 'windup' && e.actor === a.id) ids.add(e.id); });
  assert.deepEqual([...ids].sort(), ['guard.swing', 'kosolap.roar', 'rogach.charge']);
  assert.ok(of(p, 'spawn').filter((e) => e.def === 'shoroh').length >= 3);
  const ram = hits(p, a).find((e) => e.tag === 'rogach.charge')!;
  near(ram.amount, 22 * foeDamage(1), 0.05);
  const roar = of(p, 'windup').find((e) => e.id === 'kosolap.roar')!;
  assert.equal(roar.time, 1);
});

test('Матка спор: облако не губит её, кольцо из шести спор с проходами по метру', () => {
  const { p, a } = guard('matka', 5);
  assert.ok(until(p, () => hits(p, a).some((e) => e.tag === 'sporovik.cloud'), 20));
  run(p, 0.3);
  assert.ok(!a.dead);
  assert.ok(until(p, () => a.action?.id === 'matka.ring', 30));
  const list = p.s.w.zones.filter((z) => z.owner === a.id && z.swing === a.action!.swing);
  assert.equal(list.length, 6);
  assert.equal(cues(p, 'matka.spore').length, 6);
  for (const [i, z] of list.entries()) {
    near(hypot(z.x - a.x, z.z - a.z), 5, 1e-6);
    const o = list[(i + 1) % 6];
    near(hypot(z.x - o.x, z.z - o.z) - 2 * z.shape.r, 1, 1e-6);
  }
  // В проходе между двумя спорами цел, под спорой ранен.
  const face = Math.atan2(list[0].z - a.z, list[0].x - a.x), stand = (turn: number): void => p.s.place(p.me, a.x + cos(turn) * 5, a.z + sin(turn) * 5), before = hits(p, a).length;
  stand(face + Math.PI / 6);
  run(p, 1.05);
  assert.equal(hits(p, a).slice(before).filter((e) => e.tag === 'matka.ring').length, 0);
  let got = 0;
  assert.ok(until(p, () => { if (a.action?.id === 'matka.ring' && a.action.t < 0.05) stand(Math.atan2(a.action.z - a.z, a.action.x - a.x)); got = hits(p, a).filter((e) => e.tag === 'matka.ring').length; return got > 0; }, 40));
  near(hits(p, a).find((e) => e.tag === 'matka.ring')!.amount, 22 * foeDamage(1), 0.05);
});

test('оглушение срывает замах: зоны гаснут, споры не падают', () => {
  const { p, a } = guard('matka', 5);
  assert.ok(until(p, () => a.action?.id === 'matka.ring', 40));
  p.s.ai.interrupt(a);
  const before = hits(p, a).length;
  assert.equal(p.s.w.zones.filter((z) => z.owner === a.id && !z.dead && z.hitAt > 0).length, 0);
  run(p, 1.2);
  assert.equal(hits(p, a).slice(before).filter((e) => e.tag === 'matka.ring').length, 0);
});
