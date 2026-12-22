import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { RunSpec } from '../../src/core/types.ts';
import { capture, leave, resume } from '../../src/app/save/world.ts';
import type { Body } from '../../src/app/save/world.ts';
import { createSim } from '../../src/sim/sim.ts';
import { sabotage } from './faults.ts';
import { begin, options } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

/** Игра без картинки: то же, что делает app вокруг sim. Одни и те же ходы дают одну и ту же игру. */
export function makeGame(plan: Plan) {
  const events: GameEvent[] = [], o = { ...options(), listeners: [(e: GameEvent): void => { events.push(e); }] };
  let sim = begin(plan, o);
  const spoil = sabotage(plan.fault);
  const game = {
    get s(): Sim { return sim; },
    /** Сделано шагов с начала прогона, через все места. */
    steps: 0,
    /** Сколько раз мир сменился: новое место или загрузка. */
    worlds: 0,
    /** События последнего хода, вместе с командами до шага. */
    get events(): readonly GameEvent[] { return events; },
    play(turn: Turn): void {
      events.length = 0;
      for (const it of turn.ops) if (it.op === 'reload') game.reload(); else sim.command(it.c);
      sim.step(turn.input);
      spoil(sim, game.steps);
      game.steps++;
      const go = events.find((e) => e.type === 'travel');
      if (go?.type === 'travel') game.travel(go.spec);
    },
    travel(spec: RunSpec): void { sim = createSim(spec, leave(sim), o); game.worlds++; },
    /** Закрыл игру и открыл снова: настоящий путь app/save. */
    reload(): void {
      const back = resume(JSON.parse(capture(sim)) as Body, o);
      if (!back.sim) throw new Error(`Вылазка не продолжилась после выхода: ${back.ended?.why ?? 'лагерь'}`);
      sim = back.sim;
      game.worlds++;
    },
  };
  return game;
}
export type Game = ReturnType<typeof makeGame>;
