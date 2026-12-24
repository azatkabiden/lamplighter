import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../core/math.ts';
import { makeRng, range } from '../../core/rng.ts';
import type { Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { foeHealth } from '../../data/formulas.ts';
import { arena, foe, held, item, run } from './probe.test.ts';

type Charms = Record<string, number>;
const slotOf = (family: string): Slot => (data.melee[family] ? 'melee' : data.ranged[family] ? 'ranged' : 'armor');
function dressed(family: string, charms: Charms, seed: number): Sim {
  const s = arena({ seed });
  // Плащ копит вспышку сам, для мерки он не нужен.
  s.command({ type: 'equip', uid: item(s, 'armor', 'miner').uid });
  s.command({ type: 'equip', uid: item(s, slotOf(family), family, charms).uid });
  run(s, 1);
  s.hero.actor().safeUntil = 1e9;
  return s;
}
const button = (family: string): 'melee' | 'ranged' => (slotOf(family) === 'ranged' ? 'ranged' : 'melee');

/** Урон в секунду по бессмертным мишеням, запас не кончается. Цели стоят на своих местах. */
function dps(family: string, charms: Charms, spots: [number, number][], seconds: number, seed = 1): number {
  const s = dressed(family, charms, seed), list = spots.map(([x, z]) => foe(s, x, z, { hp: 1e9, maxHp: 1e9 })), me = s.hero.actor();
  for (let n = 0; n < seconds * 60; n++) {
    s.w.hero.ammo = Math.max(s.w.hero.ammo, s.w.hero.ammoMax - 1);
    list.forEach((a, i) => { a.x = spots[i][0]; a.z = spots[i][1]; });
    me.x = me.z = 0;
    run(s, 1, { held: held(button(family)), aimX: spots[0][0], aimZ: spots[0][1] });
  }
  return list.reduce((sum, a) => sum + 1e9 - a.hp, 0) / seconds;
}
/** Сколько секунд уходит на одного за другим врагов с таким здоровьем. Вспышка по готовности. */
function killTime(family: string, charms: Charms, hp: number, count: number, rank: 'plain' | 'boss', seed: number): number {
  const s = dressed(family, charms, seed), me = s.hero.actor(), full = hp * foeHealth(1);
  let left = count, a = foe(s, 1.5, 0, { hp: full, maxHp: full, rank }), n = 0;
  for (; left > 0; n++) {
    if (a.dead) { if (--left) a = foe(s, 1.5, 0, { hp: full, maxHp: full, rank }); else break; }
    a.x = 1.5; a.z = 0; me.x = me.z = 0;
    run(s, 1, { held: held(button(family)), pressed: s.w.hero.flash >= 100 ? ['flash'] : [] });
  }
  return n / 60;
}
const ONE: [number, number][] = [[1.3, 0]];
const more = (id: string, family: string, spots: [number, number][], seconds = 120): number => dps(family, { [id]: 3 }, spots, seconds) / dps(family, {}, spots, seconds) - 1;
/** Пятеро случайным строем, у чары и без неё строй один. Для меча как в BALANCE: трое рядом, двое ждут, все в 240°. Для выстрелов: кучкой впереди. Бьёт в ближайшего. */
function crowd(id: string, family: string, layouts: number): number {
  const far = slotOf(family) === 'ranged', x = family === 'wand' ? 4.5 : 6.5;
  let with3 = 0, bare = 0;
  for (let n = 1; n <= layouts; n++) {
    const rng = makeRng(n, 'crowd'), spots: [number, number][] = [];
    while (spots.length < 5) {
      const r = far ? 3 * Math.sqrt(range(rng, 0, 1)) : spots.length < 3 ? range(rng, 0.9, 2.6) : range(rng, 3, 5), at = far ? range(rng, 0, TAU) : range(rng, -TAU / 3, TAU / 3);
      const spot: [number, number] = [(far ? x : 0) + r * cos(at), r * sin(at)];
      if (spots.every((o) => hypot(o[0] - spot[0], o[1] - spot[1]) > 0.8)) spots.push(spot);
    }
    spots.sort((p, q) => hypot(p[0], p[1]) - hypot(q[0], q[1]));
    with3 += dps(family, { [id]: 3 }, spots, 12, n);
    bare += dps(family, {}, spots, 12, n);
  }
  return with3 / bare - 1;
}
function faster(id: string, family: string, hp: number, count: number, rank: 'plain' | 'boss', runs: number): number {
  let with3 = 0, bare = 0;
  for (let seed = 1; seed <= runs; seed++) { with3 += killTime(family, { [id]: 3 }, hp, count, rank, seed); bare += killTime(family, {}, hp, count, rank, seed); }
  return bare / with3 - 1;
}

/** Какую долю времени одна цель стоит замороженной. */
function frozen(id: string, family: string): number {
  const s = dressed(family, { [id]: 3 }, 1), a = foe(s, 1.3, 0, { hp: 1e9, maxHp: 1e9 });
  let n = 0;
  for (let i = 0; i < 14400; i++) { s.w.hero.ammo = Math.max(s.w.hero.ammo, s.w.hero.ammoMax - 1); run(s, 1, { held: held(button(family)) }); if (s.combat.has(a, 'frozen')) n++; }
  return n / 14400;
}
/** Урон выстрелов за две минуты, как меряет BALANCE: стреляет, пока есть чем, пустой запас возвращает мечом. */
function supply(charms: Charms): number {
  const s = dressed('crossbow', charms, 1), spots = [[1.3, 0], [1.3, 1.2], [1.3, -1.2]], me = s.hero.actor(), list = spots.map(([x, z]) => foe(s, x, z, { hp: 1e9, maxHp: 1e9 }));
  let sum = 0;
  for (let n = 0; n < 7200; n++) {
    list.forEach((a, i) => { a.x = spots[i][0]; a.z = spots[i][1]; });
    me.x = me.z = 0;
    for (const e of run(s, 1, { held: held(s.w.hero.ammo >= 1 ? 'ranged' : 'melee'), aimX: 1.3, aimZ: 0 })) if (e.type === 'hit' && e.kind === 'ranged') sum += e.amount;
  }
  return sum;
}
/** Доля шипов в уроне героя: трое шорохов бьют, герой отвечает мечом. */
function thornShare(): number {
  const s = arena();
  s.command({ type: 'equip', uid: item(s, 'armor', 'miner', { thorns: 3 }).uid });
  let own = 0, back = 0;
  for (let n = 0; n < 7200; n++) {
    const me = s.hero.actor();
    me.hp = me.maxHp;
    if (s.ai.alive() < 3) s.ai.spawn('shoroh', 4, (n % 5) - 2).ai.state = 'chase';
    const near = s.w.actors.filter((a) => a.team === 'foe' && !a.dead).sort((a, b) => (a.x - me.x) ** 2 + (a.z - me.z) ** 2 - (b.x - me.x) ** 2 - (b.z - me.z) ** 2)[0];
    for (const e of run(s, 1, { held: held('melee'), aimX: near?.x ?? 1, aimZ: near?.z ?? 0 })) if (e.type === 'hit' && e.source === me.id) { if (e.tag === 'charm.thorns') back += e.amount; else own += e.amount; }
  }
  return back / own;
}

const show = (v: number): string => `${Math.floor(v * 1000 + 0.5) / 10}%`;
const MELEE = Object.keys(data.melee), RANGED = Object.keys(data.ranged);
const FAR: [number, number][] = [[6.8, 0]];
// Полная таблица для отчёта: POWER=melee, ranged, crowd или kill.
const part = process.env.POWER;
if (part) test(`таблица силы: ${part}`, (t) => {
  const line = (id: string, list: string[], f: (family: string) => number): void => t.diagnostic(`${id}: ${list.map((it) => `${it} ${show(f(it))}`).join(', ')}`);
  if (part === 'melee') {
    for (const id of ['sharp', 'tempo', 'precise', 'finale', 'coal', 'venom']) line(id, MELEE, (f) => more(id, f, ONE, 200));
    line('иней, заморожен', MELEE, (f) => frozen('frost', f));
  }
  if (part === 'ranged') {
    for (const id of ['aim', 'farsight', 'quick-hands', 'fuel', 'mark']) line(id, RANGED, (f) => more(id, f, FAR, 200));
    line('наконечник, заморожен', RANGED, (f) => frozen('ice-tip', f));
    t.diagnostic(`запасливость ${show(supply({ stock: 3 }) / supply({}) - 1)}, шипы ${show(thornShare())}`);
  }
  if (part === 'crowd') { for (const id of ['sweep', 'coal']) line(id, MELEE, (f) => crowd(id, f, 60)); for (const id of ['ricochet', 'pierce']) line(id, RANGED, (f) => crowd(id, f, 60)); }
  if (part === 'kill') for (const id of ['execute', 'opener', 'lantern-steel']) t.diagnostic(`${id}: босс ${show(faster(id, 'sword', 3400, 1, 'boss', 16))}, тяжёлые ${show(faster(id, 'sword', 210, 20, 'plain', 4))}, обычные ${show(faster(id, 'sword', 90, 40, 'plain', 4))}, мелкие ${show(faster(id, 'sword', 30, 60, 'plain', 4))}`);
});

// ───────────── Всегда: быстрая сверка с коридором 10–20%

const inside = (name: string, v: number): void => assert.ok(v >= 0.1 && v <= 0.2 + 1e-6, `${name}: ${show(v)} вне 10–20%`);
test('третья ступень чар урона даёт 10–20%', () => {
  for (const id of ['sharp', 'tempo', 'precise', 'finale', 'coal', 'venom']) inside(id, more(id, 'sword', ONE, 100));
  for (const id of ['aim', 'farsight']) inside(id, more(id, 'bow', FAR, 20));
  for (const family of ['bow', 'sling']) inside(`fuel, ${family}`, more('fuel', family, FAR, 100));
  inside('stock', supply({ stock: 3 }) / supply({}) - 1);
  inside('opener', faster('opener', 'sword', 90, 40, 'plain', 8));
  inside('ricochet', crowd('ricochet', 'disc', 30));
});
// Эти числа из таблицы data/charms.ts выходят за коридор. Тест держит их на месте: исправят таблицу, строка уйдёт наверх.
test('известные выходы за 10–20% не выросли и не пропали', () => {
  const known = (name: string, v: number, from: number, to: number): void => assert.ok(v >= from && v <= to, `${name}: ${show(v)}, ждали ${show(from)}–${show(to)}`);
  known('quick-hands без счёта запаса', more('quick-hands', 'bow', FAR, 60), 0.2, 0.23);
  known('fuel не для лука и пращи: диск', more('fuel', 'disc', FAR, 60), 0.05, 0.09);
  known('mark только себе', more('mark', 'bow', FAR, 60), 0.09, 0.101);
  known('execute, обычные', faster('execute', 'sword', 90, 40, 'plain', 1), 0.02, 0.1);
});
