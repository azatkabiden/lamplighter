import assert from 'node:assert/strict';
import test from 'node:test';
import { DISTANCE, PITCH } from '../camera/index.ts';
import { covering } from '../hero/shade.ts';
import { Cover, covered, type Bulk } from './cover.ts';

const me = { x: 0, y: 0, z: 0 }, eye = { x: 0, y: 0.9 + DISTANCE * Math.sin(PITCH), z: DISTANCE * Math.cos(PITCH) };
const foe = (x: number, z: number, top: number, r = 0.5): Bulk => ({ x, y: 0, z, r, top });

test('закрывает рост и место, а не вид врага', () => {
  assert.equal(covered(me, eye, [foe(0, 0.9, 2.3, 0.7)]), 9, 'высокий вплотную перед героем');
  assert.equal(covered(me, eye, [foe(0, -0.9, 2.3, 0.7)]), 0, 'он же за спиной');
  assert.equal(covered(me, eye, [foe(1.6, 0.9, 2.3, 0.7)]), 0, 'он же сбоку');
  assert.equal(covered(me, eye, [foe(0, 4, 2.3, 0.7)]), 0, 'он же вдали: герой виден над ним');
  assert.ok(covered(me, eye, [foe(0, 0.8, 0.6, 0.3)]) < 4, 'мелкий закрывает только ноги');
});
test('толпа закрывает вместе, каждая точка считается один раз', () => {
  const l = foe(-0.4, 0.9, 1.9, 0.35), r = foe(0.4, 0.9, 1.9, 0.35), one = covered(me, eye, [l]), both = covered(me, eye, [l, r]);
  assert.ok(both > one && both <= 9); assert.equal(covered(me, eye, [r, r, r]), covered(me, eye, [r]));
});
test('силуэт плавный и не мигает', () => {
  const c = new Cover(), dt = 1 / 60;
  let last = 0; for (let i = 0; i < 20; i++) { const v = c.step(9, dt); assert.ok(v >= last && v - last < 0.13); last = v; }
  assert.equal(last, 1);
  // враг мелькает через кадр: сила стоит на месте
  for (let i = 0; i < 60; i++) assert.equal(c.step(i % 2 ? 9 : 0, dt), 1);
  for (let i = 0; i < 40; i++) c.step(0, dt);
  assert.equal(c.level, 0);
  for (let i = 0; i < 60; i++) c.step(3, dt);
  assert.equal(c.level, 0, 'частично закрытый герой и так виден');
});

test('в маску силуэта идут только толпы, где кто-то может закрыть героя', () => {
  const crowd = (...at: [x: number, z: number, visible?: boolean][]): Parameters<typeof covering>[0] => ({ radius: 1, actors: at.map(([x, z, visible = true]) => ({ position: { x, y: 0, z }, scale: 1, visible })) }) as unknown as Parameters<typeof covering>[0];
  assert.ok(covering(crowd([9, 9], [0, 1.2]), me), 'один из копий стоит перед героем');
  assert.ok(covering(crowd([0, -0.3]), me), 'вплотную, чуть севернее');
  for (const c of [crowd([0, -2]), crowd([3, 1]), crowd([0, 6]), crowd([0, 1, false]), crowd()]) assert.equal(covering(c, me), false);
});
