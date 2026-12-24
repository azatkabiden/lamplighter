import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import type { Input } from '../../../core/commands.ts';
import { hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { AMMO } from '../../../data/rules.ts';
import { emptyInput, quiet } from '../../examples/fight.ts';
import { fingerprint, loadSim } from '../../sim.ts';
import { boss, cues, doll, from, held, hold, N, near, only, options, run, strikes, UNIT } from '../melee/probe.test.ts';

const { bow, crossbow, sling, wand, disc } = data.ranged;
const close = (got: number, want: number, what = ''): void => assert.ok(near(got, want, 1e-6), `${what} ${got} вместо ${want}`);
const sum = (list: number[]): number => list.reduce((a, b) => a + b, 0);
const all = (seen: GameEvent[], a: Actor): number[] => only(seen, 'hit').filter((e) => e.target === a.id).map((e) => e.amount);
/** Нажал, отпустил и подождал. */
const shoot = (s: Sim, aimX: number, after = 60): GameEvent[] => [...run(s, 1, { pressed: ['ranged'], aimX }), ...run(s, after, { aimX })];
/** Держит кнопку. */
const keep = (s: Sim, aimX: number, steps: number, o: Partial<Input> = {}): GameEvent[] => [...run(s, 1, { pressed: ['ranged'], held: held('ranged'), aimX, ...o }), ...run(s, steps - 1, { held: held('ranged'), aimX, ...o })];
/** Стоит там, где поставили. */
const post = (s: Sim, x: number, z = 0, o: Partial<Actor> = {}): Actor => Object.assign(doll(s, x, z, o), { move: { x: 0, z: 0, speed: 0 } });

test('Веер: вблизи пять стрел по 45%, вплотную не больше 120%, дальше 8 м одна на 25% сильнее; заряд один', () => {
  const s = hold('fan'), n = N('fan'), a = post(s, 1.2, 0, { r: 0.6 }), ammo = s.w.hero.ammo;
  const seen = shoot(s, 3);
  assert.equal(only(seen, 'shot').length, n.arrows);
  assert.equal(s.w.hero.ammo, ammo - 1);
  close(sum(all(seen, a)), bow.damage * AMMO.maxShare * UNIT);
  a.dead = true;
  const b = post(s, 6);
  assert.deepEqual(all(shoot(s, 6), b).map((v) => near(v, bow.damage * n.share * UNIT)), [true]);
  b.dead = true;
  const far = post(s, 10), one = shoot(s, 10);
  assert.equal(only(one, 'shot').length, 1);
  close(all(one, far)[0], bow.damage * (1 + n.damage) * UNIT);
});

test('Нить: попал в двоих, связаны; удар по одному отдаёт 30% другому 5 с, и только между ними', () => {
  const s = hold('thread'), n = N('thread'), a = post(s, 4), third = post(s, 4, 2.5), b = post(s, 4, -5);
  shoot(s, 4);
  const link = () => s.w.zones.filter((z) => z.def === 'legend.thread' && !z.dead);
  assert.deepEqual(link().map((z) => [z.follow, z.data.to]), [[a.id, third.id]], 'одинокая стрела тянет нить к ближайшему');
  s.place(third, 0, 20);
  run(s, 3);
  assert.equal(link().length, 0, 'натянулась и лопнула');
  s.place(third, 4, 3);
  const go = (z: number): GameEvent[] => [...run(s, 1, { pressed: ['ranged'], aimX: 4, aimZ: z }), ...run(s, 40, { aimX: 4, aimZ: z })];
  go(0);
  const seen = go(-5);
  assert.deepEqual(link().map((z) => [z.follow, z.data.to]), [[b.id, a.id]], 'второй после первого, а не ближний');
  assert.deepEqual(all(seen, a), [], 'связавшая стрела ещё не делится');
  const more = go(-5);
  close(all(more, a)[0], bow.damage * n.share * UNIT);
  assert.deepEqual(all(more, third), []);
  const back = go(0);
  close(from(back, b, 'legend.thread')[0], bow.damage * n.share * UNIT, 'и обратно');
  s.place(third, 4, 2.6);
  go(2.6);
  go(-5);
  assert.deepEqual(link().map((z) => [z.follow, z.data.to]), [[b.id, third.id]], 'к прошлой цели, хотя есть ближе');
  run(s, n.time * 60);
  assert.equal(link().length, 0);
});

test('Часовщик: третья очередь подряд бесплатна, пауза сбивает счёт', () => {
  const s = hold('clockmaker'), h = s.w.hero, spent = (): number => { const was = h.ammo; const seen = shoot(s, 6, 50); assert.equal(only(seen, 'shot').length, crossbow.burst); return was - h.ammo; };
  assert.deepEqual([spent(), spent(), spent(), spent()], [1, 1, 0, 1]);
  run(s, N('clockmaker').window * 60);
  h.ammo = 8;
  assert.deepEqual([spent(), spent()], [1, 1]);
  assert.equal(spent(), 0);
});

test('Гвоздодёр: ближний удар взрывает застрявшие болты по 60%, не больше шести, один раз и не позже 10 с', () => {
  const s = hold('nail-puller'), n = N('nail-puller'), a = post(s, 1.6);
  const blast = (): number[] => { s.place(a, 1.4, 0); return from(strikes(s, 1, 30), a, 'legend.nail-puller'); };
  shoot(s, 1.6, 50);
  close(blast()[0], crossbow.damage * n.share * crossbow.burst * UNIT);
  assert.deepEqual(blast(), [], 'болты потрачены');
  for (let i = 0; i < 3; i++) shoot(s, 1.6, 50);
  close(blast()[0], crossbow.damage * n.share * n.max * UNIT);
  shoot(s, 1.6, 50);
  run(s, n.time * 60);
  assert.deepEqual(blast(), [], 'болты выпали');
});

test('Тыквач: вокруг места падения рвутся ещё четыре по 35%, одной цели не больше 120%', () => {
  const s = hold('pumpkin'), n = N('pumpkin'), mid = post(s, 6, 0, { r: 1.2 }), side = post(s, 6 + 1.9, 1.9 + 0.9), seen = shoot(s, 6, 120);
  assert.equal(only(seen, 'shot').filter((e) => e.def === 'legend.pumpkin.seed').length, n.count);
  close(sum(all(seen, mid)), sling.damage * AMMO.maxShare * UNIT);
  assert.deepEqual(all(seen, side).map((v) => near(v, sling.damage * n.share * UNIT)), [true]);
  assert.ok(only(seen, 'hit').filter((e) => e.target === side.id).every((e) => e.secondary));
  assert.ok(only(seen, 'shot').length === 1 + n.count, 'осколки новых не дают');
});

test('Светляк: бомба ложится, 2 с светит и тянет мелочь, потом рвётся в полную силу; тяжёлых не двигает', () => {
  const s = hold('firefly'), n = N('firefly'), small = post(s, 10, 0, { weight: 'small' }), heavy = post(s, 6, 4.2, { weight: 'heavy' });
  const fly = shoot(s, 6, sling.numbers.flight * 60 + 6);
  assert.deepEqual(all(fly, small), []);
  assert.ok(s.w.zones.find((z) => z.def === 'legend.firefly')!.light);
  const wait = run(s, n.time * 60 - 15, { aimX: 6 });
  assert.deepEqual(all(wait, small), [], 'ещё лежит');
  assert.ok(hypot(small.x - 6, small.z) < 1, `притянуло: ${small.x}`);
  assert.ok(Math.abs(heavy.z - 4.2) < 0.1);
  close(all(run(s, 30, { aimX: 6 }), small)[0], sling.damage * UNIT);
  assert.equal(s.w.shots.length, 0);
});

test('Фитиль: земля под лучом горит 2 с, 8 в секунду, и полосы внахлёст не жгут вдвое', () => {
  const s = hold('wick'), n = N('wick'), a = post(s, 4), me = s.hero.actor();
  keep(s, 6, 30);
  assert.equal(s.w.zones.filter((z) => z.def === 'legend.wick').length, 1, 'луч стоит, полоса одна');
  const seen = run(s, 90, { aimX: 6 });
  const ticks = from(seen, a, 'legend.wick');
  assert.ok(ticks.length >= 3 && ticks.length <= 4, `${ticks.length}`);
  close(ticks[0], n.damage * 0.5 * UNIT);
  run(s, 60);
  assert.equal(s.w.zones.length, 0);
  // Водит лучом: полос много, жжёт одна.
  me.hp = me.maxHp;
  let burnt = 0;
  for (let i = 0; i < 120; i++) burnt += from(run(s, 1, { held: held('ranged'), pressed: i ? [] : ['ranged'], aimX: 6, aimZ: i % 40 < 20 ? -0.8 : 0.8 }), a, 'legend.wick').length;
  assert.ok(burnt <= 4, `${burnt} ожогов за 2 с`);
});

test('Северный провод: 1,5 с на одном враге, и молния бьёт пятерых на секунду луча; сорвался, копит заново', () => {
  const s = hold('north-wire'), n = N('north-wire'), a = post(s, 4), rest = [1, 2, 3, 4, 5].map((i) => post(s, 4 + i * 0.7, i % 2 ? 1.5 : -1.5)), zap = (seen: GameEvent[]): number => only(seen, 'hit').filter((e) => e.tag === 'legend.north-wire').length;
  assert.equal(zap(keep(s, 4, n.hold * 60 - 10)), 0);
  const seen = run(s, 20, { held: held('ranged'), aimX: 4 });
  assert.equal(zap(seen), n.targets);
  close(from(seen, a, 'legend.north-wire')[0], (wand.damage / wand.time) * n.damage * UNIT);
  assert.equal(rest.filter((o) => from(seen, o, 'legend.north-wire').length).length, n.targets - 1);
  run(s, 60, { aimX: 4 });
  s.w.hero.ammo = 4;
  assert.equal(zap(keep(s, 4, 60)), 0);
  run(s, 20, { held: held('ranged'), aimX: 0, aimZ: 4 });
  s.w.hero.ammo = 4;
  assert.equal(zap(run(s, 60, { held: held('ranged'), aimX: 4 })), 0, 'заряд сбит');
  const side = post(s, 0, 4);
  run(s, 60, { aimX: 4 });
  keep(s, 4, 60);
  s.w.hero.ammo = 4;
  run(s, 6, { held: held('ranged'), aimX: 0, aimZ: 4 });
  assert.ok(s.w.zones.some((z) => z.def === 'legend.north-wire' && z.follow === side.id));
  assert.equal(zap(run(s, 40, { held: held('ranged'), aimX: 4 })), 0, 'мазнул по другому: заново');
});

test('Луна и Месяц: диск секунду кружит у прицела, ранит вокруг дважды по 50% и возвращается', () => {
  const s = hold('moon-pair'), n = N('moon-pair'), side = post(s, 5, 1.2), on = post(s, 3);
  let hang = 0;
  const seen = shoot(s, 5, 0);
  for (let i = 0; i < 200; i++) { seen.push(...run(s, 1, { aimX: 5 })); const o = s.w.shots[0]; if (o?.data.hover) { hang++; close(o.x, 5); } }
  assert.ok(Math.abs(hang - n.time * 60) <= 1, `${hang}`);
  assert.deepEqual(all(seen, side).map((v) => near(v, disc.damage * n.share * UNIT)), [true, true]);
  assert.deepEqual(all(seen, on).map((v) => near(v, disc.damage * UNIT)), [true, true], 'туда и обратно');
  assert.equal(s.w.hero.ammo, s.w.hero.ammoMax);
  side.dead = on.dead = true;
  const both = post(s, 4.5);
  close(sum(all(shoot(s, 5, 200), both)), disc.damage * 2 * AMMO.maxShare * UNIT);
});

test('Бумеранг Галки: каждый пойманный диск злее на 10%, до 30%; у трёх дисков прибавки свои', () => {
  const s = hold('galka-boomerang'), n = N('galka-boomerang'), a = post(s, 4), first = (): number => all(shoot(s, 4, 110), a)[0];
  for (const k of [0, 1, 2, 3, 3]) close(first(), disc.damage * (1 + n.damage * k) * UNIT, `${k}`);
  // Три подряд: злой только один, два других брошены впервые.
  const seen = keep(s, 4, 100);
  const adds = only(seen, 'hit').filter((e) => e.target === a.id).map((e) => e.amount / disc.damage / UNIT);
  assert.ok(near(adds[0], 1.3) && adds.some((v) => near(v, 1)), adds.join(' '));
});

test('снаряд со своим видом назван своим именем через шаг после вылета, и Пробой диска всё равно даёт осколок', () => {
  for (const [id, want] of [['pumpkin', 'legend.pumpkin'], ['firefly', 'legend.firefly'], ['moon-pair', 'legend.moon-pair'], ['galka-boomerang', 'legend.galka-boomerang']]) {
    const s = hold(id);
    for (let i = 0; i < 40 && !s.w.shots.length; i++) run(s, 1, { pressed: i ? [] : ['ranged'], aimX: 6 });
    run(s, 1, { aimX: 6 });
    assert.deepEqual(s.w.shots.map((o) => o.def), [want]);
  }
  const s = hold('moon-pair', { pierce: 3 }), a = post(s, 3), b = post(s, 3, 1.6), seen = shoot(s, 6, 20);
  assert.ok(all(seen, a).length && all(seen, b).length, 'осколок достал соседа');
});

test('чары на выстрел работают с каждой вещью: Рикошет и Пробой одной цели не дают больше 120%', () => {
  for (const id of ids) {
    const s = hold(id, { ricochet: 3, pierce: 3 }), family = data.legends[id].family, drop = family === 'sling' ? 5 : 3, a = post(s, drop, 0, { r: 0.6 }), b = post(s, drop + 1.6, 0.4);
    const seen = family === 'wand' ? keep(s, drop, 2) : shoot(s, drop, family === 'sling' ? 240 : 150), full = { bow: bow.damage, crossbow: crossbow.damage * 3, sling: sling.damage, wand: wand.damage, disc: disc.damage * 2 }[family]!;
    for (const o of [a, b]) assert.ok(sum(only(seen, 'hit').filter((e) => e.target === o.id && e.kind !== 'zone' && e.kind !== 'status').map((e) => e.amount)) <= full * AMMO.maxShare * 1.05 * UNIT + 1e-6, `${id}: ${all(seen, o)}`);
  }
});

const ids = Object.values(data.legends).filter((l) => l.slot === 'ranged').map((l) => l.id);
for (const id of ids) test(`${id}: толпа с элитными и боссом, бьёт и стреляет; своё только вторично и конечно; тот же бой из сохранения`, () => {
  const s = hold(id, { ricochet: 3 }, quiet(options));
  boss(s, 4);
  for (let i = 0; i < 6; i++) s.ai.spawn('shoroh', 2.2 + (i % 3) * 0.8, (i - 2.5) * 0.5);
  for (const [x, z, elite] of [[3, 1.2, 'elite.mirror'], [2.8, -1.4, 'elite.fast']] as const) s.ai.spawn('shoroh', x, z, { rank: 'elite', elite: [elite] });
  s.hero.actor().maxHp = s.hero.actor().hp = 1e6;
  const go = (to: Sim, n: number): void => {
    if (n % 50 === 0) to.w.hero.ammo = Math.max(to.w.hero.ammo, 2);
    to.step({ ...emptyInput(), aimX: 4, aimZ: n % 80 < 40 ? 0 : 1, held: held(n % 150 < 110 ? 'ranged' : 'melee'), pressed: n % 130 === 120 ? ['dodge'] : [] });
  };
  const saves: [number, string][] = [], seen: GameEvent[] = [];
  let worst = 0;
  for (let n = 0; n < 420; n++) {
    if (n % 37 === 7) saves.push([n, s.save()]);
    go(s, n);
    worst = Math.max(worst, s.events.length);
    seen.push(...s.events);
  }
  assert.ok(only(seen, 'hit').every((e) => !e.tag.startsWith('legend.') || e.secondary));
  assert.ok(worst < 160, `событий за шаг: ${worst}`);
  assert.ok(s.w.zones.length + s.w.shots.length < 60, `${s.w.zones.length} ${s.w.shots.length}`);
  const end = fingerprint(s);
  for (const [n, text] of saves) {
    const b = loadSim(text, options);
    for (let k = n; k < 420; k++) go(b, k);
    assert.equal(fingerprint(b), end, `из сохранения на шаге ${n}`);
  }
});
