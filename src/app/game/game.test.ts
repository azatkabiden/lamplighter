import assert from 'node:assert/strict';
import { test } from 'node:test';
import { data } from '../../data/index.ts';
import { fingerprint } from '../../sim/sim.ts';
import { emptyInput, fightInput, longFight } from '../../sim/examples/fight.ts';
import { makeFeel } from '../../view/feel/index.ts';
import { makeLoop } from '../loop.ts';
import { lines } from './meter.ts';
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

test('счётчик F3: среднее, худшее, вызовы, треугольники', () => {
  assert.equal(lines([10, 10, 40], [1, 2, 3], { calls: 120, triangles: 456_700 }), 'кадр 20,0 мс, худший 40,0, 50 к/с\nскрипт 2,0 мс, худший 3,0\nвызовы 120\nтреугольники 457 тыс.');
});

test('остановка кадра не меняет мир: бой с картинкой и без неё совпадает', () => {
  const run = (seen: boolean) => {
    const s = longFight(7), i = emptyInput(), marks: number[] = [];
    let late = 0, heard = 0, sent = 0;
    const feel = makeFeel(s.w, { shake: () => {}, moves: () => true, play: () => { heard++; } });
    for (let n = 1; n <= 7200; n++) {
      s.step(fightInput(s, i));
      if (seen) { for (const e of s.events) { sent++; feel.on(e); } feel.step(); feel.frame(1 / 60, 1); late = Math.max(late, feel.behind); }
      if (n % 600 === 0) marks.push(fingerprint(s));
    }
    // хвост: картинка догоняет, ни одно событие не пропало
    if (seen) for (let n = 0; n < 60; n++) feel.frame(1 / 60, 1);
    return { marks, late, lost: sent - heard, kills: s.w.run.kills };
  };
  const plain = run(false), seen = run(true);
  assert.deepEqual(seen.marks, plain.marks);
  assert.ok(seen.kills > 0 && seen.late > 0.02, `${seen.kills} убито, картинка отставала на ${seen.late}`);
  assert.equal(seen.lost, 0);
});
