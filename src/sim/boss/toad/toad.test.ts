import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../../core/math.ts';
import type { Actor, Blow, Difficulty } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { foeDamage } from '../../../data/formulas.ts';
import { field, hurt, immortal, run } from '../../elite/probe.test.ts';

const { toad } = data.bosses;
const calm = (s: Sim): void => { for (const list of [s.w.zones, s.w.shots, s.w.timers]) for (const o of list) o.dead = true; for (const p of s.w.props) if (p.def === 'toad.gas') p.dead = true; };
/** Бой идёт, вступление кончилось, Жаба в покое в середине, герой в x метрах и сама ничего не начнёт. */
function duel(phase = 0, d: Difficulty = 'dusk', x = 6): { s: Sim; me: Actor; hero: Actor } {
  const s = field(d), me = s.boss.start('toad', 0, 0), hero = s.hero.actor();
  me.perks = me.perks.filter((p) => !p.id.startsWith('elite.'));
  const still = (): void => { immortal(s)(); s.place(hero, x, 0); if (!me.drive && !me.action) me.restUntil = s.w.time + 1; };
  run(s, 3.05, {}, still);
  for (let i = 0; i < phase; i++) { hurt(s, me, 1e7); run(s, 3.3, {}, still); }
  for (const a of s.w.actors) if (a.master === me.id) a.dead = true;
  s.ai.interrupt(me); calm(s);
  me.data.eatAt = 0; me.data.callAt = me.data.gasAt = me.restUntil = 1e9;
  s.place(me, 0, 0); s.place(hero, x, 0);
  run(s, 1 / 60);
  hero.hp = hero.maxHp; hero.safeUntil = 0;
  return { s, me, hero };
}
const lost = (s: Sim): number => s.hero.actor().maxHp - s.hero.actor().hp;
const hits = (seen: GameEvent[], tag: string): number => seen.filter((e) => e.type === 'hit' && e.tag === tag && e.amount > 0).length;
const cues = (seen: GameEvent[], id: string): number => seen.filter((e) => e.type === 'cue' && e.id === id).length;
const damage = (s: Sim, base: number): number => base * foeDamage(s.w.run.power);
const near = (a: number, b: number, e = 0.01): void => assert.ok(Math.abs(a - b) <= e, `${a} вместо ${b}`);
const stunned = (s: Sim, me: Actor): boolean => s.combat.has(me, 'stun');
const gas = (s: Sim) => s.w.props.filter((p) => p.def === 'toad.gas' && !p.dead);
const windup = (s: Sim, me: Actor, id: string): GameEvent[] => { assert.ok(s.ai.attack(me, id)); const seen = run(s, data.attacks[id].windup - 0.05); assert.equal(lost(s), 0, `${id} ранит до конца замаха`); return seen; };

test('язык: полоса 10 м, лёгкий удар, подтягивает на 3 м; шаг в сторону спасает; за камнем не достаёт', () => {
  const { s, me, hero } = duel(0, 'dusk', 8);
  windup(s, me, 'toad.tongue');
  assert.equal(hits(run(s, 0.5), 'toad.tongue'), 1);
  near(lost(s), damage(s, 14));
  near(hypot(hero.x - me.x, hero.z - me.z), 3, 0.2);
  const side = duel(0, 'dusk', 8);
  windup(side.s, side.me, 'toad.tongue');
  side.s.place(side.hero, 8, 0.6 + side.hero.r + 0.1);
  assert.equal(hits(run(side.s, 0.4), 'toad.tongue'), 0);
  const wall = duel(0, 'dusk', 8);
  wall.s.level.wall({ def: 'test', x: 5, z: -2, x2: 5, z2: 2 });
  windup(wall.s, wall.me, 'toad.tongue');
  assert.equal(hits(run(wall.s, 0.1), 'toad.tongue'), 0);
  assert.ok(wall.me.action!.data.far < 5.2, 'язык виден сквозь камень');
});

test('прыжок: тень 5 м секунду лежит на месте приземления, сама в воздухе недосягаема, удар тяжёлый; рядом с тенью цело', () => {
  const { s, me, hero } = duel();
  assert.ok(s.ai.attack(me, 'toad.jump'));
  const z = s.zone(me.action!.zone)!, at = { x: z.x, z: z.z };
  near(z.shape.r, 5);
  assert.ok(hypot(hero.x - z.x, hero.z - z.z) < 5, 'герой в тени');
  run(s, 0.6);
  assert.equal(me.layer, 'air');
  assert.equal(hurt(s, me, 10), 0);
  assert.equal(hits(run(s, 0.5), 'toad.jump'), 1);
  near(lost(s), damage(s, 28));
  near(me.x, at.x, 0.05); near(me.z, at.z, 0.05);
  assert.equal(me.layer, 'ground');
  const next = duel();
  next.s.ai.attack(next.me, 'toad.jump');
  const zone = next.s.zone(next.me.action!.zone)!;
  next.s.place(next.hero, zone.x + 5 + next.hero.r + 0.1, zone.z);
  assert.equal(hits(run(next.s, 1.2), 'toad.jump'), 0);
  assert.ok(!next.s.w.zones.some((o) => o.def === 'toad.wave'), 'в первой фазе волны нет');
});

test('прыжок со второй фазы: волна 8 м/с бьёт раз, сквозь неё можно перекатиться, а придавленного не добивает', () => {
  const far = duel(1, 'dusk', 9);
  far.s.ai.attack(far.me, 'toad.jump', { x: 3.5, z: 0 });
  const seen = run(far.s, 2.4);
  assert.equal(hits(seen, 'toad.jump'), 0);
  assert.equal(hits(seen, 'toad.wave'), 1);
  near(lost(far.s), damage(far.s, 14));
  const roll = duel(1, 'dusk', 9);
  roll.s.ai.attack(roll.me, 'toad.jump', { x: 3.5, z: 0 });
  let when = 0;
  for (let i = 0; i < 150; i++) {
    const w = roll.s.w.zones.find((z) => z.def === 'toad.wave' && !z.dead), go = !when && w && hypot(roll.hero.x - w.x, roll.hero.z - w.z) - w.shape.r < 0.9;
    if (go) when = roll.s.w.time;
    assert.equal(hits(run(roll.s, 1 / 60, go ? { moveX: -1, pressed: ['dodge'] } : when ? { moveX: -1 } : {}), 'toad.wave'), 0);
  }
  assert.ok(when > 0);
  const near2 = duel(1);
  near2.s.ai.attack(near2.me, 'toad.jump');
  const both = run(near2.s, 2);
  assert.equal(hits(both, 'toad.jump'), 1); assert.equal(hits(both, 'toad.wave'), 0);
});

test('плевок: три круга заранее, лужи ровно там, 4 в секунду, живут 6 с', () => {
  const { s, me, hero } = duel();
  windup(s, me, 'toad.spit');
  const marks = s.w.zones.filter((z) => z.def === 'warn' && !z.dead).map((z) => [z.x, z.z]);
  assert.equal(marks.length, 3);
  run(s, 0.6);
  const pools = s.w.zones.filter((z) => z.def === 'toad.puddle' && !z.dead);
  assert.deepEqual(pools.map((z) => [z.x, z.z]), marks);
  hero.hp = hero.maxHp;
  run(s, 2, {}, () => s.place(hero, marks[1][0], marks[1][1]));
  near(lost(s) / foeDamage(s.w.run.power), 8, 2.1);
  s.place(hero, -9, 9);
  run(s, 4.3);
  assert.ok(!s.w.zones.some((z) => z.def === 'toad.puddle' && !z.dead));
});

test('головастики: шестеро, через 6 с съедает живых и лечится по 3%, но не выше порога фазы', () => {
  const s = field(), me = s.boss.start('toad', 0, 0), kids = (): Actor[] => s.w.actors.filter((a) => a.def === 'golovastik' && a.master === me.id && !a.dead), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 40, 0); };
  run(s, 3.05, {}, each);
  hurt(s, me, 1e7);
  run(s, 0.1, {}, each);
  assert.equal(kids().length, toad.numbers.summon);
  me.hp = 0.5 * me.maxHp;
  for (const a of kids().slice(2)) a.dead = true;
  run(s, 5.5, {}, each);
  assert.equal(kids().length, 2, 'раньше срока не ест');
  run(s, 3.5, {}, each);
  assert.equal(kids().length, 0);
  near(me.hp / me.maxHp, 0.56, 1e-6);
  const top = field(), it = top.boss.start('toad', 0, 0), far = (): void => { immortal(top)(); top.place(top.hero.actor(), 40, 0); };
  run(top, 3.05, {}, far); hurt(top, it, 1e7); run(top, 10, {}, far);
  near(it.hp / it.maxHp, 0.65, 1e-6);
});

test('головастиков убили вовремя: есть некого, новых зовёт не сразу', () => {
  const s = field(), me = s.boss.start('toad', 0, 0), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 40, 0); };
  run(s, 3.05, {}, each); hurt(s, me, 1e7); run(s, 3.4, {}, each);
  for (const a of s.w.actors) if (a.def === 'golovastik') a.dead = true;
  me.hp = 0.5 * me.maxHp;
  const seen = run(s, 20, {}, each);
  assert.ok(!seen.some((e) => e.type === 'windup' && e.id === 'toad.gulp'));
  assert.equal(cues(seen, 'toad.call'), 0);
  assert.equal(cues(run(s, 10, {}, each), 'toad.call'), 1);
});

const spark = (s: Sim, x: number, z: number, o: Partial<Blow>): void => void s.combat.strike(shape({ r: 1 }), x, z, 0, blow({ tag: 'test', base: 1, ...o }), { source: s.w.hero.id, team: 'hero', x, z });
test('газ: поджигают огонь и вспышка, круг виден 0,7 с, 14 всем в 3 м, рядом с Жабой оглушает на 4 с, соседние вспыхивают следом', () => {
  const { s, me, hero } = duel(1), p = s.level.prop('toad.gas', 3, 0, { r: 0.6 }), q = s.level.prop('toad.gas', 6.3, 0, { r: 0.6 });
  spark(s, 3, 0, {});
  assert.equal(p.state, 'idle', 'простой удар не поджигает');
  spark(s, 3, 0, { element: 'fire' });
  assert.ok(s.w.zones.some((z) => z.def === 'warn' && z.x === 3 && z.shape.r === 3));
  run(s, 0.6);
  assert.equal(lost(s), 0);
  run(s, 0.2);
  assert.ok(p.dead && stunned(s, me));
  near(me.statuses.find((o) => o.id === 'stun')!.until - s.w.time, 4, 0.2);
  near(lost(s), damage(s, 14), 0.5);
  run(s, 0.3);
  assert.ok(q.dead, 'цепочкой');
  const far = duel(1), o = far.s.level.prop('toad.gas', 9, 0, { r: 0.6 });
  spark(far.s, 9, 0, { kind: 'flash' });
  run(far.s, 0.8);
  assert.ok(o.dead && !stunned(far.s, far.me), 'далёкий взрыв не глушит');
});

test('газ всплывает со второй фазы у краёв, не больше трёх; топнула рядом, лопнул ей в морду', () => {
  const s = field(), me = s.boss.start('toad', 0, 0), each = (): void => { immortal(s)(); s.place(s.hero.actor(), 40, 0); if (!me.action) me.restUntil = s.w.time + 1; };
  assert.equal(cues(run(s, 12, {}, each), 'toad.bubble'), 0);
  hurt(s, me, 1e7);
  let most = 0;
  run(s, 40, {}, () => { each(); most = Math.max(most, gas(s).length); for (const p of gas(s)) assert.ok(hypot(p.x, p.z) > 7); });
  assert.equal(most, 3);
  const it = duel(1), p = it.s.level.prop('toad.gas', 6, 0, { r: 0.6 });
  it.s.ai.attack(it.me, 'toad.jump', { x: 7, z: 0 });
  run(it.s, 1.9, {}, immortal(it.s));
  assert.ok(p.dead && stunned(it.s, it.me));
});

test('вдох: 3 с тянет на 3 м/с; вспышка в пасть 6% и поперхнулась, в спину и раньше 12 с нет', () => {
  const { s, me, hero } = duel(2, 'dusk', 9);
  s.ai.attack(me, 'toad.inhale');
  run(s, 1);
  near(9 - hypot(hero.x - me.x, hero.z - me.z), 3, 0.4);
  const was = me.hp, seen: GameEvent[] = [];
  hurt(s, me, 0.001, 'flash');
  near((was - me.hp) / me.maxHp, 0.06, 0.001);
  assert.ok(!me.action && !me.data.mouth, 'вдох сорван');
  seen.push(...run(s, 0.1));
  assert.ok(!s.w.zones.some((z) => z.pull && !z.dead));
  s.ai.attack(me, 'toad.inhale');
  const again = me.hp;
  hurt(s, me, 0.001, 'flash');
  near(me.hp, again, 0.1);
  const back = duel(2, 'dusk', 6), hp = back.me.hp;
  back.s.ai.attack(back.me, 'toad.inhale');
  back.s.place(back.hero, -6, 0);
  hurt(back.s, back.me, 0.001, 'flash');
  near(back.me.hp, hp, 0.1);
});

test('вдох тащит газ в пасть: не лопнул по дороге, проглотит без вреда', () => {
  const { s, me } = duel(2, 'dusk', 9), p = s.level.prop('toad.gas', 0, 7, { r: 0.6 });
  s.ai.attack(me, 'toad.inhale');
  run(s, 1, {}, immortal(s));
  assert.ok(hypot(p.x - me.x, p.z - me.z) < 5.6);
  const seen = run(s, 1.9, {}, immortal(s));
  assert.equal(cues(seen, 'toad.burp'), 1);
  assert.ok(p.dead && !stunned(s, me));
});

test('порядок: в первой фазе ни вдоха, ни головастиков; третья начинается вдохом, за ним три прыжка', () => {
  const s = field(), me = s.boss.start('toad', 0, 0), ids = (seen: GameEvent[]): string[] => seen.flatMap((e) => (e.type === 'windup' && e.actor === me.id ? [e.id] : []));
  const each = (): void => { immortal(s)(); s.w.hero.flash = 0; for (const a of s.w.actors) if (a.def === 'golovastik') a.dead = true; for (const p of gas(s)) p.dead = true; };
  assert.deepEqual([...new Set(ids(run(s, 30, {}, each)))].sort(), ['toad.jump', 'toad.spit', 'toad.tongue']);
  hurt(s, me, 1e7); run(s, 1, {}, each); hurt(s, me, 1e7); run(s, 3.3, {}, each); hurt(s, me, 1e7); run(s, 0.05, {}, each);
  assert.equal(s.boss.phase(me), 2);
  assert.deepEqual(ids(run(s, 18, {}, each)).slice(0, 4), ['toad.inhale', 'toad.jump', 'toad.jump', 'toad.jump']);
});

test('тройной прыжок: волну даёт только последний', () => {
  const { s, me, hero } = duel(2, 'dusk', 9);
  for (const link of [2, 1, 0]) {
    me.data.link = link;
    s.ai.attack(me, 'toad.jump', { x: 3.5, z: 0 });
    run(s, 1.1, {}, () => { immortal(s)(); s.place(hero, 40, 0); });
    assert.equal(s.w.zones.filter((z) => z.def === 'toad.wave' && !z.dead).length, link ? 0 : 1);
    run(s, 0.6, {}, immortal(s)); me.restUntil = 0; me.action = null;
  }
});

test('герой вплотную: Жаба не стоит столбом, а пятится вокруг него', () => {
  const { s, me, hero } = duel(0, 'dusk', 3);
  me.restUntil = s.w.time + 9;
  const x = me.x, z = me.z;
  run(s, 2, {}, () => s.place(hero, 3, 0));
  assert.ok(hypot(me.x - x, me.z - z) > 1);
});

test('Ночь: у прыжка вторая тень такого же вида, она не ранит; в сумерках одна', () => {
  const { s, me, hero } = duel(0, 'night');
  s.ai.attack(me, 'toad.jump');
  const marks = s.w.zones.filter((z) => z.def === 'warn' && !z.dead), real = s.zone(me.action!.zone)!, fake = marks.find((z) => z !== real)!;
  assert.equal(marks.length, 2);
  assert.deepEqual(fake.shape, real.shape);
  assert.ok(hypot(fake.x - real.x, fake.z - real.z) > 4.5);
  const a = atan2(fake.z - real.z, fake.x - real.x);
  s.place(hero, fake.x + cos(a), fake.z + sin(a));
  assert.equal(hits(run(s, 1.2), 'toad.jump'), 0);
  const dusk = duel();
  dusk.s.ai.attack(dusk.me, 'toad.jump');
  assert.equal(dusk.s.w.zones.filter((z) => z.def === 'warn' && !z.dead).length, 1);
});

test('Тьма: в третьей фазе вода поднимается выше кромки, после победы уходит; на Ночи нет', () => {
  const { s, me } = duel(2, 'dark');
  assert.ok(s.w.env.water > 1);
  me.hpFloor = 0;
  hurt(s, me, 1e7);
  run(s, 5);
  assert.equal(s.w.env.water, 0);
  assert.equal(duel(2, 'night').s.w.env.water, 0);
});

test('сорванный замах: зоны гаснут, никого не ранит, пасть закрыта', () => {
  const { s, me } = duel(2);
  for (const id of ['toad.tongue', 'toad.spit', 'toad.inhale']) {
    s.ai.attack(me, id);
    run(s, 0.3);
    s.ai.interrupt(me);
    run(s, 1.5);
    assert.equal(lost(s), 0, id);
    me.restUntil = 1e9;
  }
  assert.equal(me.data.mouth, 0);
});

test('победа: на месте Жабы сидит добрая, газа нет; новый бой её убирает', () => {
  const { s, me } = duel(2);
  s.level.prop('toad.gas', 5, 5, { r: 0.6 });
  me.hpFloor = 0;
  hurt(s, me, 1e7);
  run(s, 0.1);
  const bed = s.w.props.filter((p) => p.def === 'toad.asleep' && !p.dead);
  assert.equal(bed.length, 1); assert.equal(gas(s).length, 0);
  s.boss.start('toad', 0, 0);
  assert.ok(bed[0].dead);
});

test('прыжок не сажает в щель между камнем и водой, а у воды Жаба пятится туда, где сухо', () => {
  const { s, me, hero } = duel(1);
  // Берег углом и камень: в щели помещается только середина тела.
  s.map.grounds.push({ kind: 'deep', x: -13, z: 0, hw: 3, hd: 20, face: 0, level: 1e9 }, { kind: 'deep', x: -8, z: 5, hw: 8, hd: 1, face: 0, level: 1e9 }, { kind: 'deep', x: -8, z: 2.8, hw: 8, hd: 1, face: 0, level: 1e9 });
  s.map.walls.push({ x: -5.9, z: 3.9, x2: -5.9, z2: 3.9, r: 1.95, low: false });
  s.w.navVersion++;
  assert.ok(s.nav.free(-9.7, 3.9, me.r), 'щель есть');
  s.place(me, -9.7, 0); s.place(hero, -9.7, 7.9);
  me.face = Math.PI / 2;
  assert.ok(s.ai.attack(me, 'toad.jump'));
  assert.ok(hypot(me.action!.x + 9.7, me.action!.z - 3.9) > 1, `села в щель (${me.action!.x}; ${me.action!.z})`);

  const b = duel(1);
  b.s.map.grounds.push({ kind: 'deep', x: -10, z: 0, hw: 5, hd: 20, face: 0, level: 1e9 });
  b.s.w.navVersion++;
  for (const z of [3, -3]) {
    b.s.place(b.hero, -2, z); b.s.place(b.me, -4.5, 0);
    let still = 0, worst = 0, x = 0, last = 9;
    run(b.s, 5, {}, () => { still = hypot(b.me.x - x, b.me.z - last) > 0.005 ? 0 : still + 1; x = b.me.x; last = b.me.z; worst = Math.max(worst, still); });
    assert.ok(worst < 60, `герой сбоку ${z}: стоит ${worst} шагов в (${b.me.x}; ${b.me.z})`);
  }
});
