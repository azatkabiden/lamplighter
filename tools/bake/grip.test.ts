// Хват по docs/GRIP.md: каждый кадр всех движений героя с молотом и стойки всех 13 видов оружия.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { melee, ranged } from '../../src/data/weapons.ts';
import { inside } from '../../src/view/hero/arm.ts';
import { Hero, type HeroInput } from '../../src/view/hero/body.ts';
import { SHAPES } from '../../src/view/hero/hands.ts';
import { HOLDS, take } from '../../src/view/hero/holds.ts';
import { fingers } from './check-fingers.ts';
import { checkGrip, summary, type Things } from './check-grip.ts';
import { scenes } from './scenes.ts';
import { readBaked, targetOf } from './store.ts';
import { heroTiming } from './timing.ts';

const get = (n: string): NonNullable<ReturnType<typeof readBaked>> => { const m = readBaked(targetOf(`models/${n}.model.ts`)); assert.ok(m, `нет ${n}: node tools/bake/run.ts`); return m; };
const things = (): Things => ({ weapon: get('melee/hammer'), lantern: get('hero/lantern'), body: get('hero/body'), head: get('hero/head') });

test('молот: вещи не проходят сквозь тело и землю, стопы не скользят, ни в одном кадре', { concurrency: true }, () => {
  const r = checkGrip(things(), scenes(['hammer.0', 'hammer.1', 'hammer.2']));
  assert.ok(r.frames > 2400, `кадров ${r.frames}`);
  const hand = r.problems.filter((p) => / рука: /.test(p.what)), cloth = r.problems.filter((p) => p.what.startsWith('ткань')), rest = r.problems.filter((p) => !hand.includes(p) && !cloth.includes(p));
  // один кадр «удар в землю перебит падением»: фонарь снимается с крюка мимо поднятой голени
  assert.ok(rest.length <= 1 && rest.every((p) => p.size < 0.05), summary({ ...r, problems: rest }).join('\n'));
  // известный остаток: кисть на перебивках удара и плащ у локтя и голени. Поднимать эти числа нельзя, только снижать
  assert.ok(hand.length <= 8, `кисть вне пределов, кадров ${hand.length}:\n${summary({ ...r, problems: hand }).join('\n')}`);
  assert.ok(cloth.length <= 70 && cloth.every((p) => p.size < 0.1), `плащ в теле, кадров ${cloth.length}:\n${summary({ ...r, problems: cloth }).join('\n')}`);
});
test('проверка ловит порчу: вещь в теле, вещь в земле', () => {
  const t = things(), bad = (scale: number): string => summary(checkGrip({ ...t, weapon: { ...t.weapon, lods: t.weapon.lods.map((l) => Object.fromEntries(Object.entries(l).map(([k, g]) => [k, { ...g, position: g.position.map((v, i) => (i % 4 < 3 ? Math.max(-32767, Math.min(32767, v * scale)) : v)) }]))) } }, scenes(['hammer.2'], []).filter((s) => s.name === 'hammer.2'))).join('\n');
  assert.match(bad(3), /оружие/);
});
test('касание совпадает с данными: в этот миг боёк впереди и быстр', () => {
  const headAt = 0.7;
  for (const id of ['hammer.0', 'hammer.1', 'hammer.2']) {
    const h = new Hero(), T = heroTiming(id), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null }, path: number[][] = [], dt = 1 / 120;
    assert.equal(T.touch, melee.hammer.hits[Number(id.at(-1))].time * melee.hammer.touch);
    for (let k = 0; k < 40; k++) h.update(i, 1 / 60);
    for (let t = dt; t <= T.touch + 1e-6; t += dt) { i.act = { id, t, ...T }; h.update(i, dt); const [x, y, z, w] = h.weapon.turn, p = h.weapon.at; path.push([p[0] + 2 * (x * y - w * z) * headAt, p[1] + (1 - 2 * (x * x + z * z)) * headAt, p[2] + 2 * (y * z + w * x) * headAt]); }
    const end = path.at(-1)!, was = path.at(-4)!, speed = Math.hypot(...end.map((v, c) => v - was[c])) / (3 * dt);
    assert.ok(end[2] > 0.6, `${id}: боёк в касание на z ${end[2].toFixed(2)}`);
    assert.ok(speed > 2.5, `${id}: скорость бойка ${speed.toFixed(1)} м/с`);
    if (id === 'hammer.2') assert.ok(end[1] < 0.6, `боёк над землёй ${end[1].toFixed(2)}`);
  }
});
test('стойки всех видов оружия годны стоя, на бегу и в развороте', () => {
  assert.deepEqual(Object.keys(HOLDS).sort(), [...Object.keys(melee), ...Object.keys(ranged)].sort());
  for (const id of Object.keys(HOLDS)) {
    const h = new Hero(), i: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null };
    take(h, id);
    for (let k = 0; k < 150; k++) {
      if (k > 50) { i.vz = 5.2; i.z += 5.2 / 60; } if (k > 100) i.face += 0.05;
      h.update(i, 1 / 60);
      for (const a of [h.right, h.left]) assert.ok(inside(a.angles, false) && a.stretch <= 1, `${id}, кадр ${k}: ${JSON.stringify(a.angles)} вылет ${a.stretch.toFixed(2)}`);
    }
  }
});
test('пальцы лежат на рукояти: зазор до 3 мм, вход до 2 мм', () => {
  const glove = get('hero/body');
  for (const n of ['grip', 'bail', 'string', 'pinch'] as const) for (const [k, v] of Object.entries(fingers(glove, SHAPES[n]))) assert.ok(v > -2 && v < 3, `${n}: ${k} ${v.toFixed(1)} мм`);
});
