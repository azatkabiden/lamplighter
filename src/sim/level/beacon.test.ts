/** Маяк зажжён: уровень пройден, бои кончились. Прогон бота по настоящей карте 1-2. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makePlay } from '../../../tools/bot/play.ts';
import { readPlan } from '../../../tools/bot/scene.ts';

test('после маяка новые волны не выходят и ворота открыты', () => {
  for (const seed of [112, 125]) {
    const p = makePlay(readPlan(['scene=1-2', 'bot=medium', `seed=${seed}`]));
    let lit = 0;
    while (p.step()) {
      const { s, events } = p.game;
      if (lit && s.w.run.kind === 'campaign') {
        assert.ok(!events.some((e) => e.type === 'wave' && e.state === 'start'), `зерно ${seed}: новая волна`);
        assert.ok(!s.w.actors.some((a) => a.team === 'foe' && a.bornAt > lit), `зерно ${seed}: новый враг`);
        assert.ok(s.w.time <= lit + 0.1 || !s.w.walls.some((w) => w.def === 'gate' && !w.dead), `зерно ${seed}: ворота закрыты`);
      }
      if (!lit && events.some((e) => e.type === 'beacon')) lit = s.w.time;
    }
    assert.ok(lit, `зерно ${seed}: до маяка не дошёл`);
  }
});
