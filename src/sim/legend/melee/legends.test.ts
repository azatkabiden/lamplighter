import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { cues, doll, from, held, hold, N, near, only, run, series, strikes, UNIT } from './probe.test.ts';

const hits = data.melee, H = (id: string) => hits[data.legends[id].family].hits;
const close = (got: number, want: number, what = ''): void => assert.ok(near(got, want, 1e-6), `${what} ${got} вместо ${want}`);
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const has = (s: Sim, a: Actor, id: 'poison' | 'fire' | 'stun' | 'slow') => a.statuses.find((st) => st.id === id);
/** Чужой удар по герою без последствий для проб. */
const bite = (s: Sim, by: Actor): number => {
  const me = s.hero.actor();
  me.safeUntil = 0;
  return s.combat.hit(me, blow({ tag: 'try.bite', scale: 'raw', base: 10 }), { source: by.id, team: 'foe', x: by.x, z: by.z });
};
/** Перекат вправо. */
const roll = { pressed: ['dodge' as const], moveX: 1 };

test('Горн: земля горит после третьего удара, 8 в секунду 4 секунды; новая рядом заменяет старую', () => {
  const s = hold('forge'), a = doll(s, 1.5), n = N('forge');
  assert.deepEqual(from(strikes(s, 2, 60), a, 'legend.forge'), [], 'первые два не жгут');
  run(s, 60);
  const seen = strikes(s, 3, n.time * 60 + 10), burnt = from(seen, a, 'legend.forge');
  assert.equal(burnt.length, n.time / 0.5 - 1);
  close(burnt[0], n.damage * 0.5 * UNIT);
  assert.ok(only(seen, 'hit').every((e) => e.tag !== 'legend.forge' || e.secondary));
  strikes(s, 3);
  strikes(s, 3);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.forge').length, 1);
});

test('Тяжёлый вздох: удержание растит третий удар до 5 м и +40%, отпущенная сразу кнопка не меняет ничего', () => {
  const s = hold('deep-breath'), a = doll(s, 1.5), far = doll(s, -(N('deep-breath').radius + 0.2)), seen = strikes(s, 3);
  close(from(seen, a, 'hammer')[2], 41 * 1.4 * UNIT, 'полный замах');
  assert.equal(from(seen, far, 'hammer').length, 1, 'круг достал сзади до 5 м');
  assert.equal(cues(seen, 'deep-breath.full').length, 1);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.deep-breath' && !z.dead).length, 0, 'круг погас');

  const tap = hold('deep-breath'), b = doll(tap, 1.5), behind = doll(tap, -3.5), got = strikes(tap, 2, 25);
  got.push(...run(tap, 1, { pressed: ['melee'] }), ...run(tap, 70));
  close(from(got, b, 'hammer')[2], 41 * UNIT, 'без удержания');
  assert.deepEqual(from(got, behind, 'hammer'), []);
});

test('Тяжёлый вздох: сорванный перекатом замах гасит круг, «Размах» с ним складывается', () => {
  const s = hold('deep-breath');
  strikes(s, 2);
  run(s, 70, { held: held('melee') });
  assert.equal(s.w.zones.length, 1);
  run(s, 2, { ...roll, held: held() });
  assert.equal(s.w.zones.length, 0);
  const wide = hold('deep-breath', { sweep: 3 }), reach = N('deep-breath').radius * Math.sqrt(1 + data.charms.sweep.levels.area[2]);
  const far = doll(wide, -(reach + 0.3)), out = doll(wide, 0, reach + 0.6);
  const seen = strikes(wide, 3);
  assert.equal(from(seen, far, 'hammer').length, 1);
  assert.equal(from(seen, out, 'hammer').length, 0);
});

test('Рассветный: волна на 7 м, половина урона, тех, кого задел сам удар, и стоящих за стеной не трогает', () => {
  const s = hold('dawn'), a = doll(s, 1.5), far = doll(s, 6.5), out = doll(s, 8.6), side = doll(s, 5, 2);
  const seen = strikes(s, 3, 60);
  assert.deepEqual(from(seen, a, 'legend.dawn'), []);
  assert.deepEqual(from(seen, far, 'legend.dawn').map((v) => +v.toFixed(6)), [+(22 * 0.5 * UNIT).toFixed(6)]);
  assert.deepEqual([...from(seen, out, 'legend.dawn'), ...from(seen, side, 'legend.dawn')], []);
  s.level.wall({ def: 'test', x: 4, z: -2, x2: 4, z2: 2 });
  run(s, 60);
  assert.deepEqual(from(strikes(s, 3, 60), far, 'legend.dawn'), []);
});

test('Долг: перекат сквозь атаку удваивает один удар, промах долга не гасит, через 2 с он забыт', () => {
  const dodge = (s: Sim, by: Actor): void => { run(s, 4, roll); assert.equal(bite2(s, by), 0); run(s, 20); s.place(s.hero.actor(), 0, 0); };
  const bite2 = (s: Sim, by: Actor): number => s.combat.hit(s.hero.actor(), blow({ tag: 'try.bite', scale: 'raw', base: 10 }), { source: by.id, team: 'foe', x: by.x, z: by.z });
  const s = hold('debt'), a = doll(s, 1.5, 0), away = { aimX: -1, aimZ: 0 };
  dodge(s, a);
  const seen = [...strikes(s, 1, 0, away), ...strikes(s, 2)];
  assert.deepEqual(from(seen, a, 'sword').map((v) => Math.round((v / UNIT) * 100) / 100), [30, 22]);
  assert.equal(cues(seen, 'debt.paid').length, 1);
  run(s, 60);
  dodge(s, a);
  run(s, N('debt').window * 60);
  close(from(strikes(s, 1), a, 'sword')[0], 15 * UNIT, 'срок вышел');
});

test('Шёпот и Крик: шестой удар бьёт ещё раз всех раненных за 3 с в 6 м, остальных нет', () => {
  const s = hold('whisper'), a = doll(s, 1), b = doll(s, 0, 1), whole = doll(s, -2), n = N('whisper');
  strikes(s, 1, 0, { aimX: 0, aimZ: 1 });
  const seen = strikes(s, 5, 5), base = H('whisper')[1].damage * n.share * UNIT;
  assert.deepEqual(from(seen, whole, 'legend.whisper'), []);
  for (const o of [a, b]) { assert.equal(from(seen, o, 'legend.whisper').length, 1); close(from(seen, o, 'legend.whisper')[0], base); }
  s.place(b, 0, 7);
  run(s, 10);
  const again = strikes(s, 6);
  assert.equal(from(again, a, 'legend.whisper').length, 1);
  assert.deepEqual(from(again, b, 'legend.whisper'), [], 'дальше 6 м');
});

test('Осиное жало: перекат сквозь врага вешает 2 яда, как от удара в 10; потолок зарядов общий', () => {
  const s = hold('wasp'), a = doll(s, 1.5);
  run(s, 25, roll);
  const st = has(s, a, 'poison')!;
  assert.equal(st.stacks, 2);
  close(st.power, 10 * UNIT * 0.08);
  for (let i = 0; i < 3; i++) { run(s, 160); s.place(s.hero.actor(), 0, 0); run(s, 25, roll); }
  assert.equal(has(s, a, 'poison')!.stacks, data.statuses.poison.max);
});

test('Маячная игла: копьё летит на 9 м, ранит каждого один раз и возвращается', () => {
  const s = hold('needle'), a = doll(s, 2), far = doll(s, 8.5), out = doll(s, 10);
  const seen = strikes(s, 3), first = s.w.shots[0];
  assert.equal(first.def, 'legend.needle');
  s.place(s.hero.actor(), 0, 3);
  const cross = doll(s, 5, 1.6);
  seen.push(...run(s, 90, { aimZ: 3 }));
  assert.equal(from(seen, a, 'legend.needle').length, 0, 'задетый самим ударом');
  assert.equal(from(seen, far, 'legend.needle').length, 1);
  assert.equal(from(seen, cross, 'legend.needle').length, 1, 'на обратном пути');
  assert.equal(from(seen, out, 'legend.needle').length, 0);
  close(from(seen, far, 'legend.needle')[0], 26 * UNIT);
  assert.equal(only(seen, 'shotEnd').at(-1)!.why, 'caught');
  assert.equal(s.w.shots.length, 0);
});

test('Маячная игла: стена и зеркало копьё не отнимают', () => {
  const s = hold('needle');
  s.level.wall({ def: 'test', x: 5, z: -2, x2: 5, z2: 2 });
  assert.equal(only(strikes(s, 3, 90), 'shotEnd').at(-1)!.why, 'caught');
  const m = hold('needle'), a = doll(m, 6);
  strikes(m, 3);
  run(m, 8);
  m.ranged.reflect(m.w.shots[0], a);
  run(m, 90);
  assert.equal(m.w.shots.length, 0, 'отражённое улетело и кончилось');
});

test('Коновязь: третий удар держит первого врага 1,5 с, соседи получают 30% его урона', () => {
  const s = hold('hitch'), a = doll(s, 2), b = doll(s, 3.2), side = doll(s, 2, 2), out = doll(s, 2, 4);
  const seen = strikes(s, 3), st = has(s, a, 'stun')!;
  close(st.until - s.w.time, N('hitch').pin);
  assert.equal(has(s, b, 'stun'), undefined);
  for (const o of [b, side]) assert.deepEqual(from(seen, o, 'legend.hitch').map((v) => +v.toFixed(6)), [+(26 * UNIT * 0.3).toFixed(6)]);
  assert.deepEqual(from(seen, out, 'legend.hitch'), []);
  assert.deepEqual(from(seen, a, 'legend.hitch'), []);
});

test('Жатва: третий удар стягивает врагов из 5 м, стража с места не сдвинуть', () => {
  const s = hold('harvest'), a = doll(s, 5), b = doll(s, 0, -4), guard = doll(s, -4, 0, { rank: 'guard' }), out = doll(s, 6, 6);
  strikes(s, 2);
  assert.ok(a.x > 4.9);
  strikes(s, 1, 30);
  for (const o of [a, b]) assert.ok(Math.hypot(o.x, o.z) < N('harvest').stop + o.r + 0.3, `${o.x} ${o.z}`);
  assert.ok(guard.x < -3.9 && out.x > 5.9);
});

test('Лунный серп: каждый убитый ускоряет следующий удар на 8%, не больше 40%, один раз', () => {
  const speed = (kills: number): number[] => {
    const s = hold('moon-sickle');
    for (let i = 0; i < kills; i++) doll(s, 1.5, (i - kills / 2) * 0.2, { hp: 1 });
    return only(strikes(s, 3), 'swing').map((e) => e.total);
  };
  const [, bare, third] = speed(0);
  close(bare / speed(2)[1], 1.16);
  close(bare / speed(8)[1], 1.4);
  close(speed(8)[2], third);
});

test('Лесоруб: удар по одной цели подряд +6%, до 18%; сосед счёт не сбивает, другая цель начинает заново', () => {
  const s = hold('woodcutter'), a = doll(s, 1.4), blows = (list: number[]): number[] => list.map((v, i) => Math.round((v / UNIT / [20, 20, 36][i % 3]) * 100) / 100);
  assert.deepEqual(blows(from(strikes(s, 6), a, 'axe')), [1, 1.06, 1.12, 1.18, 1.18, 1.18]);
  const b = doll(s, 1, 0.3);
  assert.deepEqual(blows(from(strikes(s, 3), a, 'axe')), [1.18, 1.18, 1.18]);
  a.dead = true;
  assert.deepEqual(blows(from(strikes(s, 3), b, 'axe')), [1, 1.06, 1.12]);
});

test('Два дыма: третий удар повторяется через 0,4 с на том же месте, 30%', () => {
  const s = hold('two-smokes'), a = doll(s, 1.5), seen = strikes(s, 3), hit = s.w.time;
  assert.deepEqual(from(seen, a, 'legend.two-smokes'), []);
  s.place(s.hero.actor(), 0, 9);
  let at = 0, amount = 0;
  for (let i = 0; i < 40; i++) for (const v of from(run(s, 1), a, 'legend.two-smokes')) { at = s.w.time - hit; amount += v; }
  assert.ok(Math.abs(at - N('two-smokes').delay) < 0.02, `${at}`);
  close(amount, 36 * 0.3 * UNIT);
});

test('Пасхальный дым: враги в дыму бьют на 15% слабее, вышедшие в полную силу, через 3 с дыма нет', () => {
  const s = hold('easter-smoke'), a = doll(s, 1.5), out = doll(s, 6);
  close(bite(s, a), 10);
  strikes(s, 1);
  close(bite(s, a), 8.5);
  close(bite(s, out), 10);
  strikes(s, 5);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.easter-smoke').length, 1, 'дым один');
  run(s, N('easter-smoke').time * 60 + 2);
  close(bite(s, a), 10);
});

test('Созвездие: после серии шесть кругов за 3 с по 35% среднего удара, летит за героем, новая серия начинает заново', () => {
  const s = hold('constellation'), a = doll(s, 1.5), n = N('constellation');
  strikes(s, 3, 26);
  s.place(s.hero.actor(), 20, 0);
  const b = doll(s, 22), seen = run(s, 220, { aimX: 21 });
  const got = [...from(seen, b, 'legend.constellation')];
  assert.equal(got.length, n.time / n.every);
  close(got[0], (54 / 3) * n.share * UNIT);
  assert.deepEqual(from(seen, a, 'legend.constellation'), []);
  strikes(s, 9);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.constellation').length, 1);
});

test('Жар-кулаки: полная серия зажигает руки на 5 с, до неё и после удары не жгут', () => {
  const s = hold('ember-fists'), a = doll(s, 1);
  strikes(s, 6);
  assert.equal(has(s, a, 'fire'), undefined);
  strikes(s, 1);
  close(has(s, a, 'fire')!.power, (7 * UNIT * 0.3) / 3);
  run(s, N('ember-fists').time * 60);
  a.statuses.length = 0;
  strikes(s, 1);
  assert.equal(has(s, a, 'fire'), undefined);
});
test('Жар-кулаки: жжёт только сам кулак, огонь себя не подновляет', () => {
  const s = hold('ember-fists'), a = doll(s, 1), me = s.hero.actor(), far = doll(s, 6);
  strikes(s, 7);
  const until = has(s, a, 'fire')!.until;
  run(s, 40);
  assert.equal(has(s, a, 'fire')!.until, until);
  s.combat.hit(far, blow({ tag: 'bow', kind: 'ranged', scale: 'raw', base: 5 }), { source: me.id, team: me.team, x: me.x, z: me.z });
  assert.equal(has(s, far, 'fire'), undefined);
});

test('Гром ладоней: последний удар оглушает всех в 3 м, раз в 7 с, впустую не тратится', () => {
  const s = hold('thunderclap');
  strikes(s, 6, 20);
  const a = doll(s, 1), back = doll(s, -2.5), out = doll(s, -4);
  strikes(s, 6);
  assert.ok(has(s, a, 'stun') && has(s, back, 'stun'));
  assert.equal(has(s, out, 'stun'), undefined);
  a.statuses.length = 0;
  strikes(s, 6);
  assert.equal(has(s, a, 'stun'), undefined, 'перезарядка');
  // Сменил вещь и вернул: перезарядка та же.
  assert.equal(Object.keys(s.w.cooldowns).filter((k) => k.endsWith(':clap')).length, 1);
});

test('у каждой из 16 вещей есть черта', () => {
  const s = hold('forge');
  for (const l of Object.values(data.legends).filter((it) => it.slot === 'melee')) { assert.ok(s.reg.perks[`legend.${l.id}`], l.id); assert.ok(series(l.id)); }
});
