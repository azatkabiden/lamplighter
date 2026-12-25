import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { atan2, hypot, TAU, turn } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { fingerprint, loadSim } from '../sim.ts';
import { emptyInput } from '../examples/fight.ts';
import { LOST } from './lost.ts';
import { inView } from './view.ts';
import { foe, of, probe, run, strike, until, visible, wall, winding, zones } from './probe.test.ts';
import type { Probe } from './probe.test.ts';

const dist = (p: Probe, a: Actor): number => hypot(a.x - p.me.x, a.z - p.me.z);
const near = (a: number, b: number, e = 0.03): boolean => Math.abs(a - b) <= e;

// ───────────── Сон, замечание, дом

test('бродит у своего места и замечает героя с 11 м, спящий с 5 м', () => {
  const p = probe(), a = foe(p, 'shoroh', 14, 0, 'idle'), b = foe(p, 'shoroh', -7, 0, 'sleep');
  let far = 0, moved = 0;
  run(p, 12, () => { far = Math.max(far, hypot(a.x - 14, a.z)); moved += hypot(a.vx, a.vz) / 60; });
  assert.ok(moved > 1 && far < 4, `прошёл ${moved}, отошёл на ${far}`);
  assert.equal(a.ai.state, 'idle');
  assert.equal(b.ai.state, 'sleep');
  assert.ok(hypot(b.x + 7, b.z) < 0.01, 'спящий не ходит');
  p.s.place(a, 10, 0); p.s.place(b, -4.5, 0);
  run(p, 0.3);
  assert.deepEqual([a.ai.state, b.ai.state], ['notice', 'notice']);
  assert.equal(of(p, 'noticed').length, 2, 'восклицание и звук');
  run(p, 0.5);
  assert.deepEqual([a.ai.state, b.ai.state], ['chase', 'chase']);
});

test('за стеной не замечает, от удара просыпается', () => {
  const p = probe();
  wall(p, 3, -4, 3, 4);
  const a = foe(p, 'shoroh', 6, 0, 'sleep');
  a.ai.state = 'idle'; a.ai.homeX = 6;
  p.s.place(a, 6, 0);
  run(p, 0.3);
  assert.equal(a.ai.state, 'idle');
  strike(p, a);
  run(p, 0.1);
  assert.equal(a.ai.state, 'notice');
});

test('группа встаёт следом вразнобой, чужая спит', () => {
  const p = probe(), pack = [0, 1, 2].map((k) => { const a = p.s.ai.spawn('shoroh', 10 + k, 6, { group: 5 }); a.ai.state = 'sleep'; return a; });
  const other = p.s.ai.spawn('shoroh', 14, 7, { group: 6 });
  other.ai.state = 'sleep';
  strike(p, pack[0]);
  run(p, 1);
  assert.ok(pack.every((a) => a.ai.state === 'chase'));
  assert.equal(other.ai.state, 'sleep');
  const at = p.log.filter((l) => l.e.type === 'noticed').map((l) => l.t);
  assert.ok(new Set(at).size === 3 && at[2] - at[0] <= 0.55, String(at));
});

test('дальше 25 м от героя возвращается домой и лечится', () => {
  const p = probe(), a = foe(p, 'schitnik', 12, 0);
  a.hp = 20;
  p.s.place(p.me, -14, 0);
  run(p, 0.2);
  assert.equal(a.ai.state, 'home');
  assert.ok(until(p, () => a.ai.state === 'idle', 12));
  assert.ok(a.hp === a.maxHp && hypot(a.x - 12, a.z) < 1);
});

test('потерял цель: идёт к последнему месту, через 4 с домой', () => {
  const p = probe(), a = foe(p, 'shoroh', 6, 0);
  run(p, 0.2);
  p.me.hidden = true;
  run(p, 2.5);
  assert.ok(a.ai.state === 'chase' && !a.action && dist(p, a) < 2);
  run(p, 2);
  assert.equal(a.ai.state, 'home');
});

// ───────────── Очередь и круг

test('бьют не больше трёх ближних и двух дальних, ждущие кружат в 3–5 м и не слипаются', () => {
  const p = probe();
  for (let i = 0; i < 16; i++) foe(p, 'shoroh', 5 + (i % 4), i % 8 - 4);
  for (let i = 0; i < 5; i++) foe(p, 'plevun', -8, i * 2 - 4);
  run(p, 4);
  let most = 0, far = 0, n = 0, ring = 0, moved = 0, tight = 1e9;
  run(p, 15, () => {
    const all = p.s.w.actors.filter((a) => a.team === 'foe'), seat = (kind: string): number => all.filter((a) => a.action && p.s.reg.attacks[a.action.id].seat === kind).length;
    most = Math.max(most, seat('melee')); far = Math.max(far, seat('ranged'));
    for (const a of all) {
      for (const b of all) if (b.id > a.id && !a.drive && !b.drive) tight = Math.min(tight, hypot(a.x - b.x, a.z - b.z) / (a.r + b.r));
      const m = p.s.w.mod.ai.minds[a.id];
      if (a.def !== 'shoroh' || a.action || m.turn > 0 || a.restUntil > p.s.w.time - 1) continue;
      n++;
      if (dist(p, a) > 2.6 && dist(p, a) < 5.6) ring++;
      if (hypot(a.vx, a.vz) > 0.5) moved++;
    }
  });
  assert.deepEqual([most, far], [3, 2]);
  assert.ok(n > 1000 && ring / n > 0.9, `в кольце ${ring / n}`);
  assert.ok(moved / n > 0.8, `в движении ${moved / n}`);
  assert.ok(tight > 0.6, `ближе всего ${tight}`);
});

test('ждущий не дрожит: направление не скачет туда-сюда', () => {
  const p = probe();
  for (let i = 0; i < 12; i++) foe(p, 'shoroh', 5 + (i % 3), i - 6);
  run(p, 3);
  const last = new Map<number, { x: number; z: number }>();
  let flips = 0, n = 0;
  run(p, 10, () => {
    for (const a of p.s.w.actors) {
      const v = last.get(a.id);
      last.set(a.id, { x: a.vx, z: a.vz });
      if (a.team !== 'foe' || !v || a.action || a.drive || hypot(a.vx, a.vz) < 1 || hypot(v.x, v.z) < 1) continue;
      n++;
      if (Math.abs(turn(atan2(v.z, v.x), atan2(a.vz, a.vx))) > TAU / 4) flips++;
    }
  });
  assert.ok(n > 2000 && flips / n < 0.005, `${flips} из ${n}`);
});

test('передышка после удара 0,8–1,6 с', () => {
  const p = probe(), a = foe(p, 'schitnik', 1.6, 0);
  let was = false, n = 0;
  run(p, 30, () => {
    if (was && !a.action) { const rest = a.restUntil - p.s.w.time; n++; assert.ok(rest > 0.75 && rest <= 1.6, String(rest)); }
    was = !!a.action;
  });
  assert.ok(n > 5);
});

test('из-за края экрана не бьёт, а входит в кадр', () => {
  const p = probe(), a = foe(p, 'plevun', 0, 7.5);
  assert.ok(!inView(p.s, a.x, a.z));
  run(p, 0.2);
  assert.equal(p.s.ai.attack(a, 'plevun.spit'), false);
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(inView(p.s, a.x, a.z));
});

test('видимость короче: стрелок подходит ближе', () => {
  const p = probe(), a = foe(p, 'plevun', 9, 0);
  p.s.w.env.shootRange = 5;
  assert.equal(p.s.ai.attack(a, 'plevun.spit'), false);
  assert.ok(until(p, () => !!a.action, 8));
  assert.ok(dist(p, a) <= 5);
});

// ───────────── Замах

test('замах: зона на земле и событие вперёд, урон ровно в конце', () => {
  const p = probe(), a = winding(p, 'schitnik'), w = of(p, 'windup')[0], z = zones(p, a)[0], from = p.s.w.time;
  assert.ok(w.id === 'schitnik.push' && w.time === 0.7 && z.def === 'warn' && near(z.hitAt, from + 0.7));
  assert.equal(of(p, 'hit').length, 0);
  assert.ok(until(p, () => of(p, 'hit').length > 0));
  assert.ok(near(p.s.w.time - from, 0.7, 0.02), String(p.s.w.time - from));
  assert.equal(zones(p, a).length, 0);
});

test('мелкого сбивает любой удар в первые 60% замаха, потом нет', () => {
  for (const [after, breaks] of [[0.1, true], [0.3, false]] as const) {
    const p = probe(), a = winding(p, 'shoroh');
    run(p, after);
    strike(p, a, { base: 1 });
    assert.equal(!a.action, breaks);
    assert.equal(zones(p, a).length, breaks ? 0 : 1);
  }
});

test('обычного сбивает удар с базой от 25 и не чаще раза в 3 с', () => {
  const p = probe(), a = winding(p, 'schitnik'), back = { x: 5, z: 0 };
  a.hp = a.maxHp = 1e6;
  strike(p, a, { base: 24 }, back);
  assert.ok(a.action);
  strike(p, a, { base: 25 }, back);
  assert.ok(!a.action);
  const at = p.s.w.time;
  assert.ok(until(p, () => a.action?.phase === 'windup'));
  assert.ok(p.s.w.time - at < 3);
  strike(p, a, { base: 90 }, back);
  assert.ok(a.action, 'второй раз рано');
  assert.ok(until(p, () => p.s.w.time - at > 3.05 && a.action?.phase === 'windup'));
  strike(p, a, { base: 25 }, back);
  assert.ok(!a.action, 'через 3 с снова сбивает');
});

test('тяжёлого и элитного сбивает только оглушение и заморозка, стража и босса заморозка нет', () => {
  const cases: [Partial<Actor>, 'stun' | 'frozen' | '', boolean][] = [
    [{ weight: 'heavy' }, '', false], [{ rank: 'elite' }, '', false],
    [{ weight: 'heavy' }, 'stun', true], [{ weight: 'heavy' }, 'frozen', true], [{ rank: 'elite' }, 'stun', true], [{ rank: 'elite' }, 'frozen', true],
    [{ rank: 'guard' }, '', false], [{ rank: 'guard' }, 'frozen', false],
  ];
  for (const [o, id, breaks] of cases) {
    const p = probe(), a = winding(p, 'schitnik'), act = a.action;
    Object.assign(a, o, { hp: 1e6, maxHp: 1e6 });
    if (id) p.s.emit('status', { target: a.id, source: p.me.id, status: id, on: true } as never);
    else strike(p, a, { base: 200, heavy: true }, { x: 5, z: 0 });
    run(p, 1 / 60);
    assert.equal(a.action !== act, breaks, `${JSON.stringify(o)} ${id}`);
  }
});

test('настоящее оглушение сбивает замах и держит на месте', () => {
  const p = probe(), a = winding(p, 'schitnik');
  p.s.combat.status(a, status({ id: 'stun', time: 1, scripted: true }), p.me.id, 0);
  run(p, 0.5);
  assert.ok(!a.action && a.tempo === 0 && zones(p, a).length === 0);
  assert.equal(of(p, 'hit').length, 0);
});

/** Атака со своими зонами: одна бьёт с ударом, вторая через 1,5 с после. Записывает крючки. */
function rig(calls: string[]): Content {
  const zone = (after: number) => (s: Probe['s'], me: Actor, act: { swing: number; windup: number }): void => {
    const hitAt = s.w.time + act.windup + after;
    s.addZone({ def: 'own', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: 3 }, blow: blow({ tag: 'own', base: 3 }), hitAt, until: hitAt + 5, swing: act.swing });
  };
  const note = (name: string) => (_s: unknown, me: Actor, _p: unknown, act: { id: string }) => { if (me.team === 'foe') calls.push(`${name} ${act.id}`); };
  return {
    attacks: {
      twin: {
        windup: 1, tail: 1, seat: 'melee',
        start(s, me, act) { calls.push('start'); zone(0)(s, me, act); zone(1.5)(s, me, act); },
        cancel() { calls.push('cancel'); }, touch() { calls.push('touch'); }, end() { calls.push('end'); },
      },
    },
    zones: { own: {} },
    perks: { spy: { swingStart: note('swingStart'), swingTouch: note('swingTouch'), swingDone: note('swingDone'), swingEnd: note('swingEnd') } },
  };
}

test('крючки swing* зовутся для врага, cancel вместо touch и end при срыве и гибели', () => {
  const calls: string[] = [], p = probe({ extra: [rig(calls)] }), a = foe(p, 'shoroh', 1.5, 0);
  p.s.addPerk(a, 'spy');
  assert.ok(p.s.ai.attack(a, 'twin'));
  run(p, 2.2);
  assert.deepEqual(calls.filter((c) => !c.includes('bite')).slice(0, 7), ['swingStart twin', 'start', 'swingTouch twin', 'touch', 'swingDone twin', 'end', 'swingEnd twin']);
  for (const kill of [false, true]) {
    const b = foe(p, 'shoroh', 1.5, 2);
    p.s.ai.attack(b, 'twin', p.me);
    calls.length = 0;
    if (!b.action) { b.restUntil = 0; for (const o of p.s.w.actors) if (o !== b && o.action) p.s.ai.interrupt(o); calls.length = 0; assert.ok(p.s.ai.attack(b, 'twin', p.me)); }
    assert.equal(zones(p, b).length, 2);
    if (kill) p.s.combat.kill(b, p.me.id, 'test'); else p.s.ai.interrupt(b);
    run(p, 1 / 60);
    assert.ok(calls.includes('cancel') && !calls.includes('touch') && !calls.includes('end'), calls.join());
    assert.equal(zones(p, b).length, 0);
  }
});

test('песочные часы: зоны идут вместе с атакой, где бы их ни сняли', () => {
  // Часы держатся off секунд. Замах 1 с, хвост 1 с, поздняя зона через 1,5 с после удара.
  for (const off of [0.6, 2.6, 6]) {
    const p = probe({ extra: [rig([])] }), a = foe(p, 'shoroh', 1.5, 0), env = p.s.w.env;
    env.foeTempo = 0.5;
    run(p, 1 / 60);
    a.restUntil = 0;
    if (a.action) p.s.ai.interrupt(a);
    a.restUntil = 0;
    assert.ok(p.s.ai.attack(a, 'twin'));
    const act = a.action!, own = zones(p, a).filter((z) => z.swing === act.swing), late = own[1];
    let struck = 0, hit = 0, gone = 0;
    run(p, 7, () => {
      gone += 1 / 60;
      if (gone >= off) env.foeTempo = 1;
      if (!struck && act.phase === 'tail') { struck = gone; assert.equal(own[0].hitAt, 0, 'зона ударила вместе с касанием'); }
      if (a.action === act) assert.equal(late.tempo, a.tempo, `часы ${off}: ${act.phase}`);
      else assert.equal(late.tempo, 1, `часы ${off}: атака кончилась`);
      if (!hit && late.hitAt === 0) hit = gone;
    });
    // Время атаки идёт вполовину, пока часы держатся; после конца атаки поздняя зона живёт обычным временем.
    const clock = (need: number): number => (need / 0.5 <= off ? need / 0.5 : off + need - off * 0.5);
    assert.ok(near(struck, clock(1), 0.05), `удар ${struck}, ждали ${clock(1)}`);
    assert.ok(near(hit, clock(2) + 0.5, 0.06), `зона ${hit}, ждали ${clock(2) + 0.5}`);
  }
});

test('эхо: свободный повторяет атаку целиком, занятый показывает то же предупреждение поверх своего дела', () => {
  for (const busy of [false, true]) {
    const calls: string[] = [], p = probe({ extra: [rig(calls)] }), a = foe(p, 'shoroh', 1.5, 0);
    assert.ok(p.s.ai.attack(a, 'twin'));
    const first = a.action!;
    p.s.ai.repeat(a, first, busy ? 0.3 : 2.1);
    run(p, busy ? 0.35 : 2.15);
    const again = p.s.w.zones.filter((z) => z.def === 'own' && z.swing !== first.swing && !z.dead);
    assert.equal(again.length, 2, 'зоны видны заново');
    assert.equal(calls.filter((c) => c === 'start').length, 2);
    assert.equal(of(p, 'windup').filter((e) => e.id === 'twin').length, 2, 'и слышны');
    assert.equal(a.action === first, busy, 'занятый продолжает своё');
    assert.ok(again[0].hitAt - p.s.w.time > 0.9, 'полный замах');
    run(p, 1.1);
    assert.equal(calls.filter((c) => c === 'touch').length, 2);
    assert.equal(again[0].hitAt, 0);
  }
});

test('эхо простого удара: занятый не двигается, а зона с земли бьёт', () => {
  const p = probe(), a = winding(p, 'schitnik');
  p.s.ai.repeat(a, a.action!, 0.2);
  run(p, 0.25);
  assert.equal(zones(p, a).length, 2);
  const { x, z } = a;
  run(p, 0.75);
  assert.equal(of(p, 'touch').filter((e) => e.actor === a.id).length, 2);
  assert.ok(near(a.x, x) && near(a.z, z));
});

test('эхо гаснет с гибелью и срывом хозяина', () => {
  for (const kill of [false, true]) {
    const p = probe(), a = winding(p, 'schitnik');
    p.s.ai.repeat(a, a.action!, 0.8);
    if (kill) p.s.combat.kill(a, p.me.id, 'test'); else { p.s.ai.interrupt(a); a.restUntil = 1e9; }
    run(p, 3);
    assert.equal(of(p, 'touch').length, 0);
    assert.equal(p.s.w.mod.ai.echoes.length, 0);
  }
});

test('продолжение вылазки снимает начатые замахи и эхо', () => {
  const p = probe(), a = winding(p, 'schitnik');
  p.s.ai.repeat(a, a.action!, 0.5);
  const s = loadSim(p.s.save(), { resume: true }), b = s.actor(a.id);
  if (b) assert.ok(!b.action);
  assert.ok(s.w.mod.ai.echoes.length === 0 && !s.w.zones.some((z) => z.owner === a.id && z.hitAt > 0 && !z.dead));
});

// ───────────── Приманка, укрытие

test('приманка: чужие в круге бьют её, босс только с разрешения, потом снова героя', () => {
  const p = probe(), a = foe(p, 'shoroh', 4, 0, 'sleep'), far = foe(p, 'shoroh', 14, 8, 'sleep'), boss = foe(p, 'schitnik', 5, 3);
  boss.rank = 'boss';
  const bait = p.s.addActor('bait', 6, 0);
  Object.assign(bait, { team: 'hero', hp: 500, maxHp: 500 });
  p.s.ai.lure(bait, 6, 3);
  assert.deepEqual([a, far, boss].map((it) => p.s.ai.target(it)?.id), [bait.id, p.me.id, p.me.id]);
  p.s.ai.lure(bait, 6, 3, true);
  assert.equal(p.s.ai.target(boss)?.id, bait.id);
  boss.rank = 'plain';
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.target === bait.id), 3));
  run(p, 3);
  assert.equal(p.s.ai.target(a)?.id, p.me.id);
});

test('куст прячет, удар и вспышка показывают', () => {
  const p = probe(), a = foe(p, 'shoroh', 5, 0, 'sleep');
  p.s.addZone({ def: 'bush', owner: 0, team: 'none', x: 5, z: 0, shape: { r: 1.5 }, cover: true, until: 1e9 });
  run(p, 0.1);
  assert.ok(a.hidden && a.revealUntil <= p.s.w.time);
  p.s.emit('flash', { actor: p.me.id, x: 0, z: 0, r: 7 } as never);
  run(p, 0.05);
  assert.ok(a.revealUntil > p.s.w.time + 3);
  p.s.place(a, 9, 0);
  run(p, 0.05);
  assert.ok(!a.hidden);
});

// ───────────── Не достал

test('правило 6 и 12 секунд: обход, потом рассыпается и появляется рядом с героем', () => {
  const p = probe();
  for (const [x, z, x2, z2] of [[6, -3, 12, -3], [12, -3, 12, 3], [12, 3, 6, 3], [6, 3, 6, -3]]) wall(p, x, z, x2, z2, true);
  const a = foe(p, 'shoroh', 9, 0);
  let way = 0;
  assert.ok(until(p, () => { const w = p.s.w.mod.ai.minds[a.id]?.way; if (w && w.until > 0 && !way) way = p.s.w.time; return a.ai.state === 'scatter'; }, 20), a.ai.state);
  assert.ok(p.s.w.time >= LOST.scatter - 0.1 && p.s.w.time < LOST.scatter + 3, `рассыпался в ${p.s.w.time}`);
  assert.ok(way >= LOST.detour - 0.1 && way < LOST.detour + 1.5, `обход в ${way}`);
  assert.equal(a.layer, 'under');
  assert.ok(until(p, () => a.ai.state === 'chase', 3));
  assert.ok(near(a.restUntil - p.s.w.time, 1), 'секунду не бьёт');
  assert.ok(String(a.layer) === 'ground' && !(Math.abs(a.x - 9) < 3 && Math.abs(a.z) < 3), 'вышел из загона');
  assert.ok(until(p, () => of(p, 'hit').some((e) => e.source === a.id), 10), 'и достал');
});

test('страж не рассыпается', () => {
  const p = probe();
  for (const [x, z, x2, z2] of [[6, -3, 12, -3], [12, -3, 12, 3], [12, 3, 6, 3], [6, 3, 6, -3]]) wall(p, x, z, x2, z2, true);
  const a = foe(p, 'schitnik', 9, 0);
  a.rank = 'guard';
  run(p, 25, () => assert.notEqual(a.ai.state, 'scatter'));
});

test('появляется не на глазах, даже если герой подошёл к выбранному месту', () => {
  const p = probe();
  const a = foe(p, 'shoroh', 6, 0);
  run(p, 0.1);
  a.ai.state = 'scatter'; a.ai.since = p.s.w.time;
  // Место выбрано давно, теперь оно прямо перед героем.
  p.s.w.mod.ai.minds[a.id].way = { x: 5, z: 0, until: 0, next: 0, home: false };
  assert.ok(until(p, () => a.ai.state === 'chase', 3));
  assert.ok(!visible(p.s, a.x, a.z), `появился в (${a.x}; ${a.z})`);
});

test('на глазах не рассыпается, пока может идти; невидимый рассыпается через 12 с', () => {
  for (const hidden of [false, true]) {
    const p = probe();
    // От камеры прячет стена с её стороны.
    if (hidden) wall(p, -14, -4.2, 14, -4.2);
    const a = foe(p, 'shoroh', hidden ? 3 : 5, hidden ? -5.2 : 0);
    if (hidden) a.speed = 0;
    // Ударить не может: каркас видит, что право было, а удара нет.
    a.restUntil = 1e9;
    let at = 0;
    run(p, 25, () => { const m = p.s.w.mod.ai.minds[a.id]; m.missed = 1; if (!at && a.ai.state === 'scatter') at = p.s.w.time; });
    if (hidden) assert.ok(at >= LOST.scatter - 0.1 && at < LOST.scatter + 1, `за стеной: ${at}`); else assert.equal(at, 0, 'на виду');
  }
});

test('кружит и у стены меняет сторону, а не упирается', () => {
  const p = probe();
  wall(p, 0, 2, 0, 7); wall(p, 0, -2, 0, -7);
  const a = foe(p, 'shoroh', 4, 0), sides = new Set<number>();
  a.restUntil = 1e9;
  let stuck = 0, z0 = 9, z1 = -9;
  run(p, 20, () => {
    a.restUntil = 1e9;
    sides.add(p.s.w.mod.ai.minds[a.id].side);
    stuck = Math.max(stuck, a.move.stuck); z0 = Math.min(z0, a.z); z1 = Math.max(z1, a.z);
  });
  assert.equal(sides.size, 2);
  assert.ok(stuck < 1 && z0 < -1 && z1 > 1, `упирался ${stuck}, ходил ${z0}…${z1}`);
});

// ───────────── Стены

test('стена, выросшая в замахе, закрывает от удара; удару по земле не помеха', () => {
  const quake: Content = { attacks: { quake: { windup: 0.5, tail: 0.3, seat: 'melee', warn: { r: 3 }, blow: blow({ tag: 'quake', base: 5 }), ground: true } } };
  for (const [id, low, struck] of [['schitnik.push', false, false], ['schitnik.push', true, false], ['quake', false, true]] as const) {
    const p = probe({ extra: [quake] }), a = foe(p, 'schitnik', 1.8, 0);
    a.face = Math.PI;
    assert.ok(p.s.ai.attack(a, id));
    run(p, 0.2);
    wall(p, 0.95, -4, 0.95, 4, low);
    assert.ok(until(p, () => a.action?.phase === 'tail'));
    run(p, 0.05);
    assert.equal(of(p, 'hit').some((e) => e.target === p.me.id), struck, `${id} ${low}`);
  }
});

test('зона со своим ударом сквозь стену не бьёт: трещина, облако лопнувшего Споровика, поле Вьюги', () => {
  const hurt = (def: string, shut: boolean): boolean => {
    const p = probe({}, { difficulty: 'dusk' });
    p.s.map.walls.length = 0;
    p.s.w.navVersion++;
    // Стенка чуть сбоку от середины: луч трещины проходит мимо, а героя она закрывает.
    const crack = def === 'kamenschik', a = foe(p, def, crack ? 5 : 2, 0);
    a.face = Math.PI;
    if (def === 'sporovik') p.s.combat.kill(a, p.me.id, 'x'); else assert.ok(p.s.ai.attack(a, def === 'vyuga' ? 'vyuga.field' : 'kamenschik.slam'));
    if (crack) p.s.place(p.me, 0, 0.7);
    if (shut) wall(p, crack ? 2 : 1, crack ? 0.45 : -4, crack ? 2 : 1, 5);
    a.restUntil = 1e9;
    run(p, 1.6, () => { p.s.place(a, crack ? 5 : 2, 0); });
    return of(p, 'hit').some((e) => e.target === p.me.id && e.amount > 0);
  };
  for (const def of ['kamenschik', 'sporovik', 'vyuga']) assert.deepEqual([hurt(def, false), hurt(def, true)], [true, false], def);
});

test('стрелок за краем кадра, которому туда не пройти, идёт к герою, а не стоит', () => {
  const p = probe();
  // Место на краю кадра в щели между столбами: луч проходит, тело нет.
  wall(p, -4, 5.5, -0.7, 5.5); wall(p, 0.7, 5.5, 4, 5.5);
  const a = foe(p, 'plevun', 0, 7.2);
  let still = 0, most = 0, x = a.x, z = a.z;
  run(p, 8, () => { if (a.action || a.restUntil > p.s.w.time || hypot(a.x - x, a.z - z) > 0.15) { still = 0; x = a.x; z = a.z; } else most = Math.max(most, still += 1 / 60); });
  assert.ok(most < 2.5 && of(p, 'shot').length > 0, `стоял ${most}, место ${a.x} ${a.z}`);
});

// ───────────── Сложность

test('Тьма: замах короче на 20%, но не ниже 0,35 с', () => {
  for (const [def, dusk, dark] of [['schitnik', 0.7, 0.56], ['golovastik', 0.35, 0.35], ['plevun', 0.6, 0.48]] as const) {
    assert.ok(near(winding(probe({}, { difficulty: 'dusk' }), def).action!.windup, dusk, 1e-6));
    assert.ok(near(winding(probe({}, { difficulty: 'dark' }), def).action!.windup, dark, 1e-6));
  }
});

test('Ночь: заходит сбоку, стрелок отступает быстрее', () => {
  const side = (difficulty: 'dusk' | 'night'): number => {
    const p = probe({}, { difficulty }), a = foe(p, 'shoroh', 8, 0);
    p.me.face = 0;
    assert.ok(until(p, () => !!a.action));
    return Math.abs(atan2(a.z - p.me.z, a.x - p.me.x));
  };
  assert.ok(side('night') > side('dusk') + 0.3, `${side('night')} и ${side('dusk')}`);
  const back = (difficulty: 'dusk' | 'night'): number => {
    const p = probe({}, { difficulty }), a = foe(p, 'plevun', 3, 0);
    a.restUntil = 1e9;
    run(p, 1);
    return dist(p, a);
  };
  assert.ok(back('night') > back('dusk') + 0.4, `${back('night')} и ${back('dusk')}`);
});

// ───────────── Сохранение

test('сохранение посреди замаха, эха и рассыпания: бой идёт точно так же', () => {
  const p = probe({}, { difficulty: 'dark', seed: 9 });
  const kinds = ['shoroh', 'plevun', 'schitnik', 'svechkoduv'];
  for (let i = 0; i < 14; i++) foe(p, kinds[i % 4], (i % 7) * 2 - 6, i < 7 ? 6 : -7, i % 5 ? 'chase' : 'sleep');
  let b = loadSim(p.s.save()), mid = 0, echo = 0;
  for (let n = 1; n <= 1800; n++) {
    for (const s of [p.s, b]) {
      const me = s.hero.actor();
      me.hp = me.maxHp;
      if (n % 97 === 0) { const a = s.w.actors.find((it) => it.action?.phase === 'windup'); if (a) s.ai.repeat(a, a.action!, 0.4); }
      s.step({ ...emptyInput(), moveX: n % 240 < 60 ? 1 : n % 240 < 120 ? -1 : 0 });
    }
    if (n % 31 !== 0) continue;
    if (p.s.w.actors.some((a) => a.action?.phase === 'windup')) mid++;
    if (p.s.w.mod.ai.echoes.length) echo++;
    assert.equal(fingerprint(b), fingerprint(p.s), `шаг ${n}`);
    b = loadSim(b.save());
    assert.equal(b.save(), p.s.save(), `шаг ${n}: загрузка`);
  }
  assert.ok(mid > 10 && echo > 1, `замахов ${mid}, эха ${echo}`);
});

test('память врагов в сохранении: у спящих её нет, в бою до 380 байт на врага', () => {
  const p = probe();
  for (let i = 0; i < 60; i++) foe(p, 'shoroh', (i % 10) * 0.8 + 11, Math.floor(i / 10) * 0.8 - 14, 'sleep');
  run(p, 1);
  assert.equal(Object.keys(p.s.w.mod.ai.minds).length, 0);
  for (let i = 0; i < 20; i++) foe(p, 'shoroh', (i % 5) - 8, Math.floor(i / 5) + 3);
  run(p, 5);
  const { minds } = p.s.w.mod.ai, n = Object.keys(minds).length;
  assert.ok(n >= 20 && JSON.stringify(minds).length / n < 380, `${JSON.stringify(minds).length / n}`);
});
