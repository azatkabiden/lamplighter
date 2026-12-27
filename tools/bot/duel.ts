// Bot fight with a boss on its arena. For tests: duel(). By hand: node tools/bot/duel.ts 2-3 night seeds=10 bots=weak,strong
import { pathToFileURL } from 'node:url';
import type { GameEvent } from '../../src/core/events.ts';
import type { Difficulty } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { emptyInput } from '../../src/sim/examples/fight.ts';
import { createSim } from '../../src/sim/sim.ts';
import { makeBot } from './bot.ts';
import { equipped, fillWorlds, options } from './scene.ts';

export const LIMIT = 400;
/** time: seconds to victory, 0 hero fell, LIMIT fight didn't end. left: boss health at end. lost: hero damage by tags. */
export interface Duel { time: number; left: number; lost: Record<string, number>; phases: number[] }

/** The level fight from arena entry to end. A world without own chunks takes test ones. */
export function duel(level: string, diff: Difficulty, kind: string, seed: number, watch?: (s: ReturnType<typeof createSim>, from: number) => void): Duel {
  fillWorlds();
  const row = data.levels[level], power = row.power[diff];
  const s = createSim({ kind: 'campaign', level, difficulty: diff, power, seed, conditions: [] }, equipped(power, row.number, diff, seed), options());
  const spot = s.map.spots.find((p) => p.kind === 'boss')!, at = s.nav.nearest(spot.x - 6, spot.z + 3, 0.5), bot = makeBot(kind, seed, { diff, until: 15 });
  s.place(s.hero.actor(), at.x, at.z);
  for (let i = 0; i < 90 && !s.boss.active(); i++) s.step(emptyInput());
  if (!s.boss.active()) throw new Error(`${level}: the fight did not start`);
  const from = s.w.time, hero = s.w.hero.id, lost: Record<string, number> = {}, phases: number[] = [];
  const end = (time: number): Duel => { const b = s.boss.active(); return { time, left: b ? b.hp / b.maxHp : 0, lost, phases }; };
  let events: GameEvent[] = [];
  while (s.w.time - from < LIMIT) {
    const { ops, input } = bot.turn(s, events);
    for (const o of ops) if (o.op === 'command') s.command(o.c);
    s.step(input ?? emptyInput());
    watch?.(s, from);
    events = [...s.events];
    for (const e of events) {
      if (e.type === 'hit' && e.target === hero) lost[e.tag] = (lost[e.tag] ?? 0) + e.amount;
      if (e.type === 'phase') phases.push(s.w.time - from);
    }
    if (events.some((e) => e.type === 'bossEnd')) return end(s.w.time - from);
    if (events.some((e) => e.type === 'heroDown')) return end(0);
  }
  return end(LIMIT);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [level, diff, ...rest] = process.argv.slice(2), word = (name: string, none: string): string => rest.find((w) => w.startsWith(`${name}=`))?.slice(name.length + 1) ?? none;
  const seeds = Number(word('seeds', '10')), first = Number(word('from', '1'));
  for (const kind of word('bots', 'weak,medium,strong').split(',')) {
    const all = Array.from({ length: seeds }, (_, i) => duel(level, diff as Difficulty, kind, first + i)), won = all.filter((d) => d.time > 0 && d.time < LIMIT).map((d) => d.time).sort((a, b) => a - b), lost: Record<string, number> = {};
    for (const d of all) for (const [tag, v] of Object.entries(d.lost)) lost[tag] = (lost[tag] ?? 0) + v;
    const sum = Object.values(lost).reduce((a, b) => a + b, 0) || 1;
    console.log(`${level} ${diff} ${kind}: wins ${won.length} of ${seeds}${all.some((d) => d.time === LIMIT) ? ', THERE IS AN ENDLESS FIGHT' : ''}, time ${won.map((t) => t.toFixed(0)).join(' ')}; the fallen had left ${all.filter((d) => !d.time).map((d) => `${(d.left * 100).toFixed(0)}%`).join(' ') || '-'}`);
    console.log(`  damage: ${Object.entries(lost).sort((a, b) => b[1] - a[1]).map(([t, v]) => `${t} ${((v / sum) * 100).toFixed(0)}%`).join(', ')}`);
  }
}
