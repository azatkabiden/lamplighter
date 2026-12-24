import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../data/index.ts';
import { makeLoop } from '../loop.ts';
import { quickSim, readQuick } from './quick.ts';
import { drafts, fillWorlds } from './worlds.ts';

fillWorlds();
const read = (text: string) => readQuick(new URLSearchParams(text));
const open = (text: string) => quickSim(read(text)!, { extra: drafts() });

test('быстрый вход открывает лагерь и каждый уровень', () => {
  for (const level of ['camp', ...Object.keys(data.levels)]) assert.equal(open(`level=${level}`).w.run.level, level);
});

test('быстрый вход: место, враги, вещь, предметы, тепло', () => {
  const s = open('level=1-1&seed=3&spot=beacon&foes=shoroh:6&props=chest:open&gear=hammer&warm=1'), me = s.hero.actor(), b = s.w.props.find((p) => p.def === 'beacon')!;
  assert.ok(Math.hypot(me.x - b.x, me.z - b.z) < 5);
  assert.equal(s.w.actors.filter((a) => a.def === 'shoroh' && Math.hypot(a.x - me.x, a.z - me.z) < 12).length >= 6, true);
  assert.equal(s.hero.weapon('melee')?.family, 'hammer');
  assert.ok(s.w.props.filter((p) => p.def === 'chest').every((p) => p.state === 'open'));
  assert.equal(s.w.env.warm, 1);
});

test('быстрый вход: этап лагеря и сложность', () => {
  assert.equal(open('level=camp&stage=3').w.profile.beacons.dusk, 9);
  assert.equal(open('level=2-1&difficulty=night').w.run.power, data.levels['2-1'].power.night);
});

test('без level начинается меню, непонятное слово объясняется', () => {
  assert.equal(read('bot=medium:1'), null);
  assert.throws(() => read('level=9-9'), /Нет уровня/);
  assert.throws(() => read('level=1-1&seed=ой'), /нужно число/);
  assert.throws(() => open('level=1-1&foes=дракон'), /Нет врага/);
  assert.throws(() => open('level=1-1&spot=трон'), /есть:/);
});

test('повтор заполнения миров ничего не меняет', () => { const n = Object.keys(data.pieces).length; fillWorlds(); assert.equal(Object.keys(data.pieces).length, n); });

test('цикл: пропущенные кадры не догоняются', () => {
  let steps = 0;
  const loop = makeLoop(() => steps++, () => {});
  loop.frame(0); loop.idle(5000); loop.frame(5000 + 1000 / 60);
  assert.equal(steps, 1);
});
