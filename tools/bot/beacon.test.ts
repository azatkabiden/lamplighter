/** Beacon lit: level done, fights over. Bot run on the real 1-2 map. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePlay } from './play.ts';
import { readPlan } from './scene.ts';

test('after the beacon new waves do not come and the gate is open', () => {
  for (const seed of [112, 125]) {
    const p = makePlay(readPlan(['scene=1-2', 'bot=medium', `seed=${seed}`]));
    let lit = 0;
    while (p.step()) {
      const { s, events } = p.game;
      if (lit && s.w.run.kind === 'campaign') {
        assert.ok(!events.some((e) => e.type === 'wave' && e.state === 'start'), `seed ${seed}: new wave`);
        assert.ok(!s.w.actors.some((a) => a.team === 'foe' && a.bornAt > lit), `seed ${seed}: new foe`);
        assert.ok(s.w.time <= lit + 0.1 || !s.w.walls.some((w) => w.def === 'gate' && !w.dead), `seed ${seed}: gate closed`);
      }
      if (!lit && events.some((e) => e.type === 'beacon')) lit = s.w.time;
    }
    assert.ok(lit, `seed ${seed}: did not reach the beacon`);
  }
});
