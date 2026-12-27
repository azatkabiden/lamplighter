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

test('quick entry opens the camp and every level', () => {
  for (const level of ['camp', ...Object.keys(data.levels)]) assert.equal(open(`level=${level}`).w.run.level, level);
});

test('quick entry: spot, foes, item, objects, warmth', () => {
  const s = open('level=1-1&seed=3&spot=beacon&foes=rustle:6&props=chest:open&gear=hammer&warm=1'), me = s.hero.actor(), b = s.w.props.find((p) => p.def === 'beacon')!;
  assert.ok(Math.hypot(me.x - b.x, me.z - b.z) < 5);
  assert.equal(s.w.actors.filter((a) => a.def === 'rustle' && Math.hypot(a.x - me.x, a.z - me.z) < 12).length >= 6, true);
  assert.equal(s.hero.weapon('melee')?.family, 'hammer');
  assert.ok(s.w.props.filter((p) => p.def === 'chest').every((p) => p.state === 'open'));
  assert.equal(s.w.env.warm, 1);
});

test('quick entry: camp stage and difficulty', () => {
  assert.equal(open('level=camp&stage=3').w.profile.beacons.dusk, 9);
  assert.equal(open('level=2-1&difficulty=night').w.run.power, data.levels['2-1'].power.night);
});

test('without level the menu starts, an unknown word is explained', () => {
  assert.equal(read('bot=medium:1'), null);
  assert.throws(() => read('level=9-9'), /No level/);
  assert.throws(() => read('level=1-1&seed=oops'), /a number is required/);
  assert.throws(() => open('level=1-1&foes=dragon'), /No foe/);
  assert.throws(() => open('level=1-1&spot=throne'), /there are:/);
});

test('refilling worlds changes nothing', () => { const n = Object.keys(data.pieces).length; fillWorlds(); assert.equal(Object.keys(data.pieces).length, n); });

test('loop: missed frames are not caught up', () => {
  let steps = 0;
  const loop = makeLoop(() => steps++, () => {});
  loop.frame(0); loop.idle(5000); loop.frame(5000 + 1000 / 60);
  assert.equal(steps, 1);
});

test('F3 counter: average, worst, calls, triangles', () => {
  assert.equal(lines([10, 10, 40], [1, 2, 3], { calls: 120, triangles: 456_700 }), 'frame 20.0 ms, worst 40.0, 50 fps\nscript 2.0 ms, worst 3.0\ncalls 120\ntriangles 457K');
});

test('frame stop does not change the world: fight with and without picture matches', () => {
  const run = (seen: boolean) => {
    const s = longFight(7), i = emptyInput(), marks: number[] = [];
    let late = 0, heard = 0, sent = 0;
    const feel = makeFeel(s.w, { shake: () => {}, moves: () => true, play: () => { heard++; } });
    for (let n = 1; n <= 7200; n++) {
      s.step(fightInput(s, i));
      if (seen) { for (const e of s.events) { sent++; feel.on(e); } feel.step(); feel.frame(1 / 60, 1); late = Math.max(late, feel.behind); }
      if (n % 600 === 0) marks.push(fingerprint(s));
    }
    // tail: the picture catches up, no event is lost
    if (seen) for (let n = 0; n < 60; n++) feel.frame(1 / 60, 1);
    return { marks, late, lost: sent - heard, kills: s.w.run.kills };
  };
  const plain = run(false), seen = run(true);
  assert.deepEqual(seen.marks, plain.marks);
  assert.ok(seen.kills > 0 && seen.late > 0.02, `${seen.kills} killed, picture lagged by ${seen.late}`);
  assert.equal(seen.lost, 0);
});
