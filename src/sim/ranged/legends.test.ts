import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import { data } from '../../data/index.ts';
import { AMMO } from '../../data/rules.ts';
import { dummy, held, hurt, of, range, run, sum, tap } from './stand.test.ts';

const { bow, crossbow, disc } = data.ranged;
const { fan, 'nail-puller': nail, 'moon-pair': moon } = data.legends;
const F = fan.numbers, N = nail.numbers, M = moon.numbers;
const burst = blow({ tag: 'try.nail', kind: 'echo', scale: 'ranged', base: crossbow.damage * N.share, secondary: true });
const spin = blow({ tag: 'try.moon', kind: 'ranged', scale: 'ranged', base: disc.damage, area: true });

/** Наброски трёх вещей на одних крючках: хватает ли их для T80–T82. */
const sketches: Content = {
  perks: {
    // Веер: прицел ближе 8 м, вместо одной стрелы пять слабых; дальше, одна сильнее.
    'try.fan': {
      shotFire(s, me, _perk, shot) {
        if (shot.data.fan) return;
        shot.data.fan = 1;
        if (hypot(s.w.hero.aimX - me.x, s.w.hero.aimZ - me.z) > F.from) { shot.add += F.damage; return; }
        shot.mul *= F.share;
        const { def, owner, team, x, z, maxDist, pierce, swing, mul, grown, add } = shot, speed = hypot(shot.vx, shot.vz);
        for (let i = 0; i < F.arrows; i++) {
          const turn = (i / (F.arrows - 1) - 0.5) * F.spread;
          // Средняя уже летит.
          if (turn) s.ranged.fire({ def, owner, team, x, z, face: me.face + turn, speed, maxDist, pierce, swing, mul, grown, add, blow: shot.blow, data: { fan: 1 } });
        }
      },
    },
    // Гвоздодёр: в perk.data по ключу цели число болтов и срок.
    'try.nail': {
      shotHit(s, _me, perk, _shot, target) {
        const d = perk.data, n = `n${target.id}`, till = `t${target.id}`;
        d[n] = Math.min(N.max, (d[till] > s.w.time ? d[n] : 0) + 1);
        d[till] = s.w.time + N.time;
      },
      dealt(s, me, perk, hit, target) {
        if (hit.blow.kind !== 'melee' || hit.secondary) return;
        const d = perk.data, n = `n${target.id}`, till = `t${target.id}`, count = d[till] > s.w.time ? d[n] : 0;
        delete d[n];
        delete d[till];
        if (count) s.combat.hit(target, burst, { source: me.id, team: me.team, x: me.x, z: me.z, mul: count });
      },
    },
    // Луна и Месяц: диск долетает до прицела, секунду кружит и ранит вокруг, потом возвращается.
    'try.moon': {
      shotFire(s, me, _perk, shot) {
        if (!shot.data.back) return;
        shot.maxDist = Math.min(shot.maxDist, Math.max(0.5, hypot(s.w.hero.aimX - me.x, s.w.hero.aimZ - me.z)));
        shot.data.wait = M.time;
        // Летит к прицелу, а не к соседям.
        shot.bounce = 0;
      },
      shotEnd(s, me, _perk, shot) {
        if (!shot.data.back || shot.returning) return;
        const now = s.w.time;
        s.addZone({ def: 'try.moon', owner: me.id, team: me.team, x: shot.x, z: shot.z, shape: { r: M.radius }, until: now + M.time + 0.01, every: M.every, nextTick: now + M.every, blow: spin, mul: M.share, swing: shot.swing });
      },
    },
  },
};
const bench = (family: string, perk: string) => { const s = range(family, { extra: [sketches] }); s.addPerk(s.hero.actor(), perk); return s; };

test('Веер: вблизи пять стрел по 45%, одной цели не больше 120%, запас тратится один раз', () => {
  const s = bench('bow', 'try.fan'), a = dummy(s, 1.2, 0, { r: 0.6 });
  const seen = [...tap(s, { aimX: 3 }), ...run(s, 30, { aimX: 3 })];
  assert.equal(of(seen, 'shot').length, F.arrows);
  assert.equal(s.w.hero.ammo, 11);
  assert.ok(hurt(seen, a).length >= 3, 'вплотную попали хотя бы три');
  assert.equal(sum(hurt(seen, a)), bow.damage * AMMO.maxShare);
  // Врозь: каждому своя стрела.
  a.dead = true;
  const far = dummy(s, 6);
  assert.deepEqual(hurt([...run(s, 20), ...tap(s, { aimX: 6 }), ...run(s, 40, { aimX: 6 })], far), [bow.damage * F.share]);
});

test('Веер: дальше 8 м одна стрела на 25% сильнее; натянутая тоже делится на пять', () => {
  const s = bench('bow', 'try.fan'), a = dummy(s, 10);
  const seen = [...tap(s, { aimX: 10 }), ...run(s, 60, { aimX: 10 })];
  assert.equal(of(seen, 'shot').length, 1);
  assert.deepEqual(hurt(seen, a), [bow.damage * (1 + F.damage)]);
  a.dead = true;
  const b = dummy(s, 4), c = dummy(s, 6);
  // Последняя в запасе: за ней не потянется вторая.
  s.w.hero.ammo = 1;
  const full = [...run(s, 55, { held: held('ranged'), pressed: ['ranged'], aimX: 4 }), ...run(s, 40, { aimX: 4 })];
  for (const o of [b, c]) assert.deepEqual(hurt(full, o), [bow.drawnDamage * F.share].map((v) => Math.round(v * 1e6) / 1e6));
});

test('Гвоздодёр: ближний удар взрывает застрявшие болты по 60%, не больше шести и не позже 10 с', () => {
  const s = bench('crossbow', 'try.nail'), a = dummy(s, 1.6);
  a.move.speed = 0;
  const shoot = (n: number): void => { for (let i = 0; i < n; i++) { tap(s, { aimX: 1.6 }); run(s, 50, { aimX: 1.6 }); } };
  const blast = (): number[] => {
    s.place(a, 1.6, 0);
    const seen = [...run(s, 1, { held: held('melee'), pressed: ['melee'], aimX: 1.6 }), ...run(s, 60, { aimX: 1.6 })];
    return of(seen, 'hit').filter((e) => e.target === a.id && e.tag === 'try.nail').map((e) => e.amount);
  };
  shoot(1);
  const one = blast();
  assert.equal(one.length, 1, 'взрыв один, сам себя не зовёт');
  shoot(3);
  const many = blast();
  assert.ok(Math.abs(many[0] / one[0] - N.max / crossbow.burst) < 1e-6, `${many[0]} к ${one[0]}`);
  assert.deepEqual(blast(), [], 'болты потрачены');
  shoot(1);
  run(s, N.time * 60);
  assert.deepEqual(blast(), [], 'болты выпали');
});

test('Луна и Месяц: диск секунду кружит у прицела, потом возвращается; одной цели не больше 120% пути туда и обратно', () => {
  const s = bench('disc', 'try.moon'), side = dummy(s, 5, 1.2), on = dummy(s, 3);
  for (const o of [side, on]) o.move.speed = 0;
  let still = 0, id = 0;
  const seen = [...tap(s, { aimX: 5 })];
  id = s.w.shots[0].id;
  seen.push(...run(s, 240, { aimX: 5 }, () => { const o = s.w.shots.find((v) => v.id === id); if (o?.data.hover) { still++; assert.ok(Math.abs(o.x - 5) < 1e-6 && Math.abs(o.z) < 1e-6, `${o.x} ${o.z} ${o.dist} ${o.maxDist}`); } }));
  assert.ok(Math.abs(still - M.time * 60) <= 1, `висел ${still} шагов`);
  assert.deepEqual(hurt(seen, on), [disc.damage, disc.damage], 'туда и обратно');
  assert.deepEqual(hurt(seen, side), [disc.damage * M.share, disc.damage * M.share], 'два тика зоны');
  assert.equal(of(seen, 'shotEnd').at(-1)?.why, 'caught');
  assert.equal(s.w.hero.ammo, s.w.hero.ammoMax);
  // На пути и в круге сразу: 1 + 0,5 + 0,5 + 1 срезается до 2,4.
  side.dead = on.dead = true;
  const both = dummy(s, 4.5);
  both.move.speed = 0;
  const all = [...tap(s, { aimX: 5 }), ...run(s, 240, { aimX: 5 })];
  assert.equal(sum(hurt(all, both)), disc.damage * 2 * AMMO.maxShare);
});
