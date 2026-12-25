import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { foe, of, only, probe, run, until, zones } from '../probe.test.ts';

/** Новые удары: кто, какой, с какого расстояния, на сколько самое меньшее отбросит. */
const MOVES = [
  ['shoroh', 'shoroh.leap', 3.6, 0], ['plevun', 'plevun.fan', 6, 0], ['plevun', 'plevun.shove', 1.5, 0.8], ['schitnik', 'schitnik.rush', 3.6, 0.8], ['svechkoduv', 'svechkoduv.gust', 1.8, 1.2],
  ['kustar', 'kustar.spin', 1.6, 0], ['rogach', 'rogach.gore', 2, 1], ['rogach', 'rogach.stomp', 5, 0], ['rogach', 'rogach.stomp', 1.8, 0], ['utopets', 'utopets.wave', 2.4, 0.5], ['gnilushka', 'gnilushka.slap', 1.6, 0],
] as const;

test('каждый новый удар враг выбирает сам на своей дистанции, предупреждает и бьёт стоящего один раз на табличный урон', () => {
  for (const [def, id, dist, push] of MOVES) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id), row = data.attacks[id];
    assert.ok(until(p, () => a.action?.id === id, 3), `${id} не начался`);
    assert.ok(zones(p, a).some((z) => z.hitAt > 0), `${id}: нет предупреждения`);
    assert.equal(of(p, 'windup').find((e) => e.id === id)!.time, row.windup);
    const x = p.me.x;
    assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 4), `${id} не достал`);
    assert.equal(a.action?.id ?? id, id);
    run(p, 0.35);
    const hits = of(p, 'hit').filter((e) => e.source === a.id && e.tag === id);
    assert.equal(hits.length, 1, id);
    assert.ok(Math.abs(hits[0].amount - row.damage * foeDamage(1)) < 1e-6, `${id}: ${hits[0].amount}`);
    assert.ok(Math.abs(p.me.x - x) >= push, `${id}: отбросило на ${p.me.x - x}`);
  }
});

test('шаг в сторону спасает: от прыжка, между плевками веера и между камнями Рогача', () => {
  for (const [def, id, dist, x, z] of [['shoroh', 'shoroh.leap', 3.8, 0, 2], ['plevun', 'plevun.fan', 6, 0, 1.2], ['rogach', 'rogach.stomp', 5, 0, 1.45]] as const) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id);
    assert.ok(until(p, () => a.action?.id === id, 3), id);
    p.s.place(p.me, x, z);
    run(p, 2.2, () => { a.restUntil = 1e6; });
    assert.equal(of(p, 'hit').filter((e) => e.source === a.id).length, 0, id);
  }
});

test('Рогач чередует три удара по дистанции, одним и тем же трижды подряд не бьёт', () => {
  const p = probe(), a = foe(p, 'rogach', 8, 0), list: string[] = [], far: Record<string, number[]> = {};
  a.hp = a.maxHp = p.me.hp = p.me.maxHp = 1e9;
  run(p, 90, () => {
    p.me.hp = 1e9;
    // Герой то подходит, то отбегает.
    if (p.s.w.tick % 420 === 0) p.s.place(p.me, a.x > 0 ? -5 : 5, 0);
    for (const e of p.s.events) if (e.type === 'windup' && e.actor === a.id) { list.push(e.id); (far[e.id] ??= []).push(hypot(a.x - p.me.x, a.z - p.me.z)); }
  });
  const n = (id: string): number => list.filter((v) => v === id).length;
  assert.ok(list.length > 18 && ['rogach.charge', 'rogach.gore', 'rogach.stomp'].every((id) => n(id) >= list.length * 0.15), list.join(' '));
  assert.ok(!list.some((v, i) => v === list[i + 1] && v === list[i + 2]), list.join(' '));
  assert.ok(far['rogach.gore'].every((d) => d < 3.6) && far['rogach.stomp'].every((d) => d < 6), JSON.stringify(far));
});

test('стрелок на своей дистанции не замолкает: ближний удар ему издали не нужен', () => {
  for (const def of ['plevun', 'gnilushka']) {
    const p = probe(), a = foe(p, def, 7, 0);
    let n = 0;
    run(p, 30, () => { p.me.hp = p.me.maxHp; n += p.s.events.filter((e) => e.type === 'windup' && e.actor === a.id).length; });
    assert.ok(n >= 10, `${def}: ${n}`);
  }
});

test('стая Шорохов: часть прыгает, часть кусает', () => {
  const p = probe(), n = { 'shoroh.leap': 0, 'shoroh.bite': 0 } as Record<string, number>;
  for (let i = 0; i < 6; i++) { const a = foe(p, 'shoroh', 6 + (i % 2), i - 3); a.hp = a.maxHp = 1e9; }
  run(p, 20, () => { p.me.hp = p.me.maxHp; for (const e of p.s.events) if (e.type === 'windup') n[e.id]++; });
  const all = n['shoroh.leap'] + n['shoroh.bite'];
  assert.ok(n['shoroh.leap'] / all > 0.2 && n['shoroh.bite'] / all > 0.25, JSON.stringify(n));
});

test('сохранение посреди каждого нового удара: дальше идёт шаг в шаг', () => {
  for (const [def, id, dist] of MOVES) for (const part of [0.5, 1.03]) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id);
    assert.ok(until(p, () => a.action?.id === id && a.action.t > a.action.windup * part, 4), id);
    const b = loadSim(p.s.save());
    for (let i = 0; i < 90; i++) { p.s.step(emptyInput()); b.step(emptyInput()); }
    assert.equal(fingerprint(b), fingerprint(p.s), `${id}, ${part}`);
  }
});
