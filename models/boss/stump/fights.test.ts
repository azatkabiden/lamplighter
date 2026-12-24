/** Бои ботов на настоящей поляне, по 20 зёрен: правила фаз проверяет stump.test.ts, здесь исход и длительность. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { GameEvent } from '../../../src/core/events.ts';
import { data } from '../../../src/data/index.ts';
import { makeBot } from '../../../tools/bot/bot.ts';
import { equipped, options } from '../../../tools/bot/scene.ts';
import { emptyInput } from '../../../src/sim/examples/fight.ts';
import { createSim } from '../../../src/sim/sim.ts';

const LEVEL = data.levels['1-3'], POWER = LEVEL.power.dusk, SEEDS = 20;
/** Секунд до победы; 0 герой пал, 400 бой не кончился. */
function fight(kind: string, seed: number): number {
  const s = createSim({ kind: 'campaign', level: '1-3', difficulty: 'dusk', power: POWER, seed, conditions: [] }, equipped(POWER, LEVEL.number, 'dusk', seed), options());
  const spot = s.map.spots.find((p) => p.kind === 'boss')!, at = s.nav.nearest(spot.x - 6, spot.z + 3, 0.5), bot = makeBot(kind, seed, { diff: 'dusk', until: 15 });
  s.place(s.hero.actor(), at.x, at.z);
  for (let i = 0; i < 90 && !s.boss.active(); i++) s.step(emptyInput());
  assert.ok(s.boss.active(), 'бой не начался');
  const from = s.w.time;
  let events: GameEvent[] = [];
  while (s.w.time - from < 400) {
    const { ops, input } = bot.turn(s, events);
    for (const o of ops) if (o.op === 'command') s.command(o.c);
    s.step(input ?? emptyInput());
    events = [...s.events];
    if (events.some((e) => e.type === 'bossEnd')) return s.w.time - from;
    if (events.some((e) => e.type === 'heroDown')) return 0;
  }
  return 400;
}
for (const [kind, wins] of [['medium', SEEDS], ['strong', SEEDS], ['weak', SEEDS / 2]] as const) test(`${kind}: побед не меньше ${wins} из ${SEEDS}, бой около 90–150 с`, () => {
  const all = Array.from({ length: SEEDS }, (_, i) => fight(kind, i + 1)), won = all.filter((t) => t > 0 && t < 400).sort((a, b) => a - b), text = all.map((t) => t.toFixed(0)).join(' ');
  assert.ok(!all.includes(400), `вечный бой: ${text}`);
  assert.ok(won.length >= wins, `${won.length}: ${text}`);
  const middle = won[won.length >> 1];
  assert.ok(middle >= 90 && middle <= 150, `середина ${middle}`);
  // Оружие и чары у каждого зерна свои: разброс вокруг середины их, а не деда.
  assert.ok(won[0] > 70 && won[won.length - 1] <= 150, text);
});
