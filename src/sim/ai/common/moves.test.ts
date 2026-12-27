import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { emptyInput } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { foe, of, only, probe, run, until, zones } from '../probe.test.ts';

/** New strikes: who, which, from what distance, how far at the least it knocks back. */
const MOVES = [
  ['rustle', 'rustle.leap', 3.6, 0], ['spitter', 'spitter.fan', 6, 0], ['spitter', 'spitter.shove', 1.5, 0.8], ['shieldbearer', 'shieldbearer.rush', 3.6, 0.8], ['candlesnuff', 'candlesnuff.gust', 1.8, 1.2],
  ['bushling', 'bushling.spin', 1.6, 0], ['antlerback', 'antlerback.gore', 2, 1], ['antlerback', 'antlerback.stomp', 5, 0], ['antlerback', 'antlerback.stomp', 1.8, 0], ['drowner', 'drowner.wave', 2.4, 0.5], ['rotling', 'rotling.slap', 1.6, 0],
] as const;

test('each new strike is chosen at its own range, warns and hits a standing target once for table damage', () => {
  for (const [def, id, dist, push] of MOVES) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id), row = data.attacks[id];
    assert.ok(until(p, () => a.action?.id === id, 3), `${id} did not start`);
    assert.ok(zones(p, a).some((z) => z.hitAt > 0), `${id}: no warning`);
    assert.equal(of(p, 'windup').find((e) => e.id === id)!.time, row.windup);
    const x = p.me.x;
    assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 4), `${id} did not reach`);
    assert.equal(a.action?.id ?? id, id);
    run(p, 0.35);
    const hits = of(p, 'hit').filter((e) => e.source === a.id && e.tag === id);
    assert.equal(hits.length, 1, id);
    assert.ok(Math.abs(hits[0].amount - row.damage * foeDamage(1)) < 1e-6, `${id}: ${hits[0].amount}`);
    assert.ok(Math.abs(p.me.x - x) >= push, `${id}: knocked by ${p.me.x - x}`);
  }
});

test('a side step saves: from a jump, between fan spits and between Antlerback stones', () => {
  for (const [def, id, dist, x, z] of [['rustle', 'rustle.leap', 3.8, 0, 2], ['spitter', 'spitter.fan', 6, 0, 1.2], ['antlerback', 'antlerback.stomp', 5, 0, 1.45]] as const) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id);
    assert.ok(until(p, () => a.action?.id === id, 3), id);
    p.s.place(p.me, x, z);
    run(p, 2.2, () => { a.restUntil = 1e6; });
    assert.equal(of(p, 'hit').filter((e) => e.source === a.id).length, 0, id);
  }
});

test('Antlerback alternates three strikes by range, never the same three times in a row', () => {
  const p = probe(), a = foe(p, 'antlerback', 8, 0), list: string[] = [], far: Record<string, number[]> = {};
  a.hp = a.maxHp = p.me.hp = p.me.maxHp = 1e9;
  run(p, 90, () => {
    p.me.hp = 1e9;
    // The hero now approaches, now runs off.
    if (p.s.w.tick % 420 === 0) p.s.place(p.me, a.x > 0 ? -5 : 5, 0);
    for (const e of p.s.events) if (e.type === 'windup' && e.actor === a.id) { list.push(e.id); (far[e.id] ??= []).push(hypot(a.x - p.me.x, a.z - p.me.z)); }
  });
  const n = (id: string): number => list.filter((v) => v === id).length;
  assert.ok(list.length > 18 && ['antlerback.charge', 'antlerback.gore', 'antlerback.stomp'].every((id) => n(id) >= list.length * 0.15), list.join(' '));
  assert.ok(!list.some((v, i) => v === list[i + 1] && v === list[i + 2]), list.join(' '));
  assert.ok(far['antlerback.gore'].every((d) => d < 3.6) && far['antlerback.stomp'].every((d) => d < 6), JSON.stringify(far));
});

test('a shooter at its range does not go quiet: needs no melee strike from afar', () => {
  for (const def of ['spitter', 'rotling']) {
    const p = probe(), a = foe(p, def, 7, 0);
    let n = 0;
    run(p, 30, () => { p.me.hp = p.me.maxHp; n += p.s.events.filter((e) => e.type === 'windup' && e.actor === a.id).length; });
    assert.ok(n >= 10, `${def}: ${n}`);
  }
});

test('a Rustle pack: some jump, some bite', () => {
  const p = probe(), n = { 'rustle.leap': 0, 'rustle.bite': 0 } as Record<string, number>;
  for (let i = 0; i < 6; i++) { const a = foe(p, 'rustle', 6 + (i % 2), i - 3); a.hp = a.maxHp = 1e9; }
  run(p, 20, () => { p.me.hp = p.me.maxHp; for (const e of p.s.events) if (e.type === 'windup') n[e.id]++; });
  const all = n['rustle.leap'] + n['rustle.bite'];
  assert.ok(n['rustle.leap'] / all > 0.2 && n['rustle.bite'] / all > 0.25, JSON.stringify(n));
});

test('save mid each new strike: continues tick for tick', () => {
  for (const [def, id, dist] of MOVES) for (const part of [0.5, 1.03]) {
    const p = probe(), a = only(p, foe(p, def, dist, 0), id);
    assert.ok(until(p, () => a.action?.id === id && a.action.t > a.action.windup * part, 4), id);
    const b = loadSim(p.s.save());
    for (let i = 0; i < 90; i++) { p.s.step(emptyInput()); b.step(emptyInput()); }
    assert.equal(fingerprint(b), fingerprint(p.s), `${id}, ${part}`);
  }
});
