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

/** One action on the world and everything it announced. The watchdog checks each separately: shows whose error. */
export interface Deed { what: 'command' | 'step' | 'reload' | 'travel'; c: Command | null; s: Sim; events: readonly GameEvent[] }
export interface Watch { before(what: Deed['what'], s: Sim): void; after(deed: Deed): void }

/** Game without picture: what app does around sim. Same moves give the same game. */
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
    if (!got.sim) throw new Error(`The run did not resume after quitting: ${got.ended?.why ?? 'camp'}`);
    return got.sim;
  };
  /** Neither pause nor file write moves the world. */
  function still(why: string, run: () => void): void {
    const was = markOf(sim), n = events.length;
    run();
    if (markOf(sim) !== was) throw new Error(`${why}: the world changed on its own`);
    events.length = n;
  }

  const game = {
    get s(): Sim { return sim; },
    /** Ticks done since run start, across all places. */
    steps: 0,
    /** How many times the world changed: new place or load. */
    worlds: 0,
    /** How many ms sim itself thought. */
    ms: 0,
    /** Events of the last move, with commands before the tick. */
    get events(): readonly GameEvent[] { return events; },
    play(turn: Turn): void {
      events.length = 0;
      for (const it of turn.ops) {
        if (it.op === 'command') deed('command', it.c, () => sim.command(it.c));
        else if (it.op === 'reload') game.reload();
        else if (it.op === 'pause') game.pause();
        else still('minimized window', () => { back(true); });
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
    /** Closed and reopened the game: the real app/save path. */
    reload(): void { deed('reload', null, () => { sim = back(false); game.worlds++; }); },
    /** Two seconds of pause on the real app loop: no tick, and after it no catching up. */
    pause(): void {
      still('pause', () => {
        let steps = 0;
        const loop = makeLoop(() => { steps++; }, () => {});
        loop.frame(0);
        loop.paused = true;
        for (let t = 100; t <= 2000; t += 100) loop.frame(t);
        if (steps) throw new Error(`pause: ${steps} steps`);
        loop.paused = false;
        loop.frame(2017);
        if (steps > 2) throw new Error(`right after the pause ${steps} steps`);
      });
    },
  };
  return game;
}
export type Game = ReturnType<typeof makeGame>;
