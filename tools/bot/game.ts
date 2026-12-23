import type { Sim } from '../../src/core/api.ts';
import type { Command } from '../../src/core/commands.ts';
import type { GameEvent } from '../../src/core/events.ts';
import type { RunSpec } from '../../src/core/types.ts';
import { makeLoop } from '../../src/app/loop.ts';
import { capture, leave, resume } from '../../src/app/save/world.ts';
import type { Body } from '../../src/app/save/world.ts';
import { createSim } from '../../src/sim/sim.ts';
import { sabotage } from './faults.ts';
import { markOf } from './record.ts';
import { begin, options } from './scene.ts';
import type { Plan } from './scene.ts';
import type { Turn } from './words.ts';

/** Одно действие над миром и всё, что он о нём объявил. Сторож сверяет каждое отдельно: так видно, чья это ошибка. */
export interface Deed { what: 'command' | 'step' | 'reload' | 'travel'; c: Command | null; s: Sim; events: readonly GameEvent[] }
export interface Watch { before(what: Deed['what'], s: Sim): void; after(deed: Deed): void }

/** Игра без картинки: то же, что делает app вокруг sim. Одни и те же ходы дают одну и ту же игру. */
export function makeGame(plan: Plan, watch: Watch | null = null) {
  const events: GameEvent[] = [], o = { ...options(), listeners: [(e: GameEvent): void => { events.push(e); }] };
  let sim = begin(plan, o);
  const spoil = sabotage(plan.fault);

  function deed(what: Deed['what'], c: Command | null, run: () => void): void {
    const from = events.length;
    watch?.before(what, sim);
    run();
    watch?.after({ what, c, s: sim, events: events.slice(from) });
  }
  const back = (short: boolean): Sim => {
    const got = resume(JSON.parse(capture(sim, short)) as Body, o);
    if (!got.sim) throw new Error(`Вылазка не продолжилась после выхода: ${got.ended?.why ?? 'лагерь'}`);
    return got.sim;
  };
  /** Ни пауза, ни запись в файл не двигают мир. */
  function still(why: string, run: () => void): void {
    const was = markOf(sim), n = events.length;
    run();
    if (markOf(sim) !== was) throw new Error(`${why}: мир изменился сам`);
    events.length = n;
  }

  const game = {
    get s(): Sim { return sim; },
    /** Сделано шагов с начала прогона, через все места. */
    steps: 0,
    /** Сколько раз мир сменился: новое место или загрузка. */
    worlds: 0,
    /** Сколько мс думал сам sim. */
    ms: 0,
    /** События последнего хода, вместе с командами до шага. */
    get events(): readonly GameEvent[] { return events; },
    play(turn: Turn): void {
      events.length = 0;
      for (const it of turn.ops) {
        if (it.op === 'command') deed('command', it.c, () => sim.command(it.c));
        else if (it.op === 'reload') game.reload();
        else if (it.op === 'pause') game.pause();
        else still('свёрнутое окно', () => { back(true); });
      }
      deed('step', null, () => {
        const from = performance.now();
        sim.step(turn.input);
        game.ms += performance.now() - from;
        spoil(sim, game.steps);
      });
      game.steps++;
      const go = events.find((e) => e.type === 'travel');
      if (go?.type === 'travel') game.travel(go.spec);
    },
    travel(spec: RunSpec): void { deed('travel', null, () => { sim = createSim(spec, leave(sim), o); game.worlds++; }); },
    /** Закрыл игру и открыл снова: настоящий путь app/save. */
    reload(): void { deed('reload', null, () => { sim = back(false); game.worlds++; }); },
    /** Две секунды паузы на настоящем цикле app: ни одного шага, и после неё он не догоняет пропущенное. */
    pause(): void {
      still('пауза', () => {
        let steps = 0;
        const loop = makeLoop(() => { steps++; }, () => {});
        loop.frame(0);
        loop.paused = true;
        for (let t = 100; t <= 2000; t += 100) loop.frame(t);
        if (steps) throw new Error(`пауза: ${steps} шагов`);
        loop.paused = false;
        loop.frame(2017);
        if (steps > 2) throw new Error(`после паузы сразу ${steps} шагов`);
      });
    },
  };
  return game;
}
export type Game = ReturnType<typeof makeGame>;
