import assert from 'node:assert/strict';
import { test } from 'node:test';
import { status } from '../../../core/make.ts';
import { hypot, PI } from '../../../core/math.ts';
import { foeDamage, foeHealth } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { foe, of, only, probe, run, strike, until, winding, zones } from '../probe.test.ts';
import { OPEN } from './schitnik.ts';

test('таблица общих врагов: вес, здоровье, скорость, урон, замах', () => {
  // docs/ENEMIES.md, «Общие для всех миров». Рост по Р считается отдельно.
  const table = [
    ['shoroh', 'small', 30, 4.2, 'shoroh.bite', 9, 0.4], ['plevun', 'normal', 70, 3, 'plevun.spit', 10, 0.6],
    ['schitnik', 'normal', 110, 2.8, 'schitnik.push', 9, 0.7], ['svechkoduv', 'normal', 60, 3.2, 'svechkoduv.thread', 0, 0.8],
  ] as const;
  for (const [def, weight, hp, speed, id, damage, windup] of table) {
    const p = probe(), a = only(p, foe(p, def, def === 'plevun' ? 8 : def === 'svechkoduv' ? 7 : 1.6, 0)), mate = def === 'svechkoduv' ? foe(p, 'schitnik', 4, 2, 'sleep') : null;
    assert.deepEqual([a.weight, a.maxHp, a.speed], [weight, hp * foeHealth(1), speed]);
    assert.ok(until(p, () => a.action?.id === id, 8), def);
    assert.equal(of(p, 'windup').find((e) => e.actor === a.id)!.time, windup);
    if (mate) continue;
    assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 6), def);
    const dealt = of(p, 'hit').find((e) => e.source === a.id)!.amount;
    assert.ok(Math.abs(dealt - damage * foeDamage(1)) < 1e-6, `${def}: ${dealt}`);
  }
});

test('Шорох прыгает до 1,5 м: достаёт с двух с половиной, ходит с табличной скоростью', () => {
  const p = probe(), a = only(p, foe(p, 'shoroh', 9, 0));
  let top = 0;
  assert.ok(until(p, () => { top = Math.max(top, hypot(a.vx, a.vz)); return !!a.action; }));
  assert.ok(Math.abs(top - 4.2) < 0.1, String(top));
  const x = a.x;
  assert.ok(until(p, () => a.action?.phase === 'tail'));
  run(p, 0.1);
  assert.ok(x - a.x > 0.3 && x - a.x <= 1.55, `прыгнул на ${x - a.x}`);
});

test('Плевун держит 7–10 м, снаряд 9 м/с по нарисованной полосе, его можно отбить', () => {
  const p = probe(), a = only(p, foe(p, 'plevun', 4, 0));
  run(p, 5);
  let min = 99, max = 0;
  run(p, 8, () => { const d = hypot(a.x, a.z); min = Math.min(min, d); max = Math.max(max, d); });
  assert.ok(min > 6 && max < 10.2, `${min}–${max}`);
  a.restUntil = 0;
  assert.ok(until(p, () => zones(p, a).length > 0 && a.action!.t > 0.5));
  const face = zones(p, a)[0].face;
  assert.ok(until(p, () => p.s.w.shots.some((o) => o.owner === a.id && !o.dead), 1));
  const o = p.s.w.shots.find((it) => it.owner === a.id)!;
  assert.ok(Math.abs(hypot(o.vx, o.vz) - 9) < 1e-6 && o.parry);
  assert.ok(Math.abs(o.vx * Math.sin(face) - o.vz * Math.cos(face)) < 1e-6);
});

test('Плевун перестаёт доводить прицел в конце замаха: можно уйти', () => {
  const p = probe(), a = winding(p, 'plevun', 8);
  run(p, 0.42);
  const face = a.action!.face;
  p.s.place(p.me, 0, 5);
  run(p, 0.1);
  assert.equal(a.action!.face, face);
});

test('Щитник: спереди держит 80%, сзади нет, тяжёлый удар сбивает щит на 3 с', () => {
  const p = probe(), a = foe(p, 'schitnik', 3, 0);
  a.hp = a.maxHp = 1000; a.face = PI; a.restUntil = 1e9;
  const front = { x: 0, z: 0 }, back = { x: 6, z: 0 }, hurt = (o: object, at: object): number => strike(p, a, { base: 100, critBonus: -1, ...o }, at as { x: number; z: number });
  assert.ok(Math.abs(hurt({}, front) - 20) < 1e-6);
  assert.ok(Math.abs(hurt({}, back) - 100) < 1e-6);
  assert.ok(Math.abs(hurt({ heavy: true }, front) - 100) < 1e-6, 'сбивающий проходит целиком');
  run(p, 1 / 60);
  assert.ok(of(p, 'cue').some((e) => e.id === 'schitnik.open'));
  assert.ok(Math.abs(hurt({}, front) - 100) < 1e-6, 'щит опущен');
  p.s.place(p.me, 0, 0);
  run(p, OPEN - 0.1);
  a.face = PI;
  assert.ok(Math.abs(hurt({}, { x: a.x - 3, z: a.z }) - 100) < 1e-6, 'почти три секунды прошло, щит ещё опущен');
  run(p, 0.1);
  a.face = PI;
  assert.ok(Math.abs(hurt({}, { x: a.x - 3, z: a.z }) - 20) < 1e-6, 'щит поднят');
});

test('Щитник: серия в лоб на 25% здоровья опускает щит на 3 с, у стража щит держится', () => {
  for (const rank of ['plain', 'elite', 'guard'] as const) {
    const p = probe(), a = foe(p, 'schitnik', 3, 0);
    a.rank = rank; a.hp = a.maxHp = 1000; a.restUntil = 1e9;
    const push = (): number => { a.face = PI; const v = strike(p, a, { base: 100, critBonus: -1 }, { x: a.x - 3, z: a.z }); run(p, 1 / 60); return v; };
    const got = [push(), push(), push(), push()].map((v) => Math.round(v));
    assert.deepEqual(got, rank === 'guard' ? [20, 20, 20, 20] : [20, 20, 20, 100], rank);
    if (rank === 'guard') continue;
    run(p, OPEN);
    assert.equal(Math.round(push()), 20, 'поднял снова, счёт с нуля');
  }
});

test('Щитник поворачивается медленно, а оглушённый щит не держит', () => {
  const p = probe(), a = foe(p, 'schitnik', 3, 0);
  run(p, 0.1);
  a.face = PI; a.restUntil = 1e9;
  p.s.place(p.me, 6, 0.1);
  run(p, 0.5);
  assert.ok(Math.abs(Math.abs(a.face - PI) % (2 * PI)) < 1.3 || Math.abs(a.face + PI) < 1.3, String(a.face));
  a.hp = a.maxHp = 1000; a.face = 0;
  p.s.combat.status(a, status({ id: 'stun', time: 1, scripted: true }), p.me.id, 0);
  run(p, 1 / 60);
  assert.ok(Math.abs(strike(p, a, { base: 100, critBonus: -1 }, { x: a.x + 3, z: a.z }) - 100) < 1e-6);
});

test('Щитник толкает', () => {
  const p = probe();
  winding(p, 'schitnik');
  run(p, 1);
  assert.ok(p.me.x < -1, `отодвинул на ${p.me.x}`);
});

test('Свечкодув: раз в 6 с до трёх нитей, целым щит, раненым 20% лечения, себе и стражу ничего', () => {
  const p = probe(), a = foe(p, 'svechkoduv', 6, 0), pack = [0, 1, 2, 3, 4].map((i) => foe(p, 'schitnik', 7, i * 1.5 - 3, 'sleep'));
  pack[4].rank = 'guard';
  for (const it of pack) it.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => !!a.action, 1));
  const from = p.s.w.time;
  assert.equal(zones(p, a).filter((z) => z.def === 'thread').length, 3, 'нити видны');
  run(p, 0.9);
  assert.equal(pack.filter((it) => Math.abs(it.shield - it.maxHp * 0.2) < 1e-6).length, 3);
  assert.ok(pack[4].shield === 0 && a.shield === 0);
  pack[0].hp = 40;
  assert.ok(until(p, () => !a.action, 1));
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(Math.abs(p.s.w.time - from - 6) < 0.1, `через ${p.s.w.time - from}`);
  run(p, 0.9);
  assert.ok(Math.abs(pack[0].hp - 40 - pack[0].maxHp * 0.2) < 1e-6, String(pack[0].hp));
});

test('Свечкодув помогает элитному вдвое слабее', () => {
  const p = probe(), a = foe(p, 'svechkoduv', 6, 0), big = foe(p, 'schitnik', 7, 1, 'sleep');
  big.rank = 'elite'; big.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => big.shield > 0, 3));
  assert.ok(Math.abs(big.shield - big.maxHp * 0.1) < 1e-6, String(big.shield));
});

test('вспышка рвёт нити и гасит теневой щит', () => {
  const p = probe(), a = foe(p, 'svechkoduv', 9.5, 0), mate = foe(p, 'schitnik', 3, 1, 'sleep');
  mate.restUntil = 1e9;
  a.data.next = 0;
  assert.ok(until(p, () => !!a.action, 1));
  p.s.w.hero.flash = 100;
  p.s.step({ ...emptyInput(), pressed: ['flash'] });
  assert.equal(of(p, 'flash').length, 1);
  run(p, 1);
  assert.ok(of(p, 'cue').some((e) => e.id === 'svechkoduv.cut'));
  assert.equal(mate.shield, 0);
  mate.shield = 10; mate.shieldUntil = 1e9;
  p.s.place(mate, 5, 1);
  p.s.emit('flash', { actor: p.me.id, x: 0, z: 0, r: 7 } as never);
  run(p, 0.05);
  assert.equal(mate.shield, 0);
});
