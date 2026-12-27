import { DT } from '../core/types.ts';

/** How many ticks to catch up per frame: after a long pause the game does not fast-forward. */
const MAX_STEPS = 5;

export interface Loop { paused: boolean; /** 0.8…1: the "combat slowdown" setting. */ speed: number; frame(now: number): void; /** Frame skipped: time passes, the world does not. */ idle(now: number): void }

/** Even ticks of 1/60 s. draw gets the tick fraction 0…1 to smooth motion between previous and current. */
export function makeLoop(step: () => void, draw: (alpha: number, dt: number) => void): Loop {
  let last = -1, rest = 0;
  const loop: Loop = {
    paused: false, speed: 1,
    idle(now) { last = now; },
    frame(now) {
      const dt = last < 0 ? 0 : Math.max(0, (now - last) / 1000);
      last = now;
      if (!loop.paused) {
        rest = Math.min(rest + dt * loop.speed, MAX_STEPS * DT);
        // Tiny slack: 60 frames of 1/60 give exactly 60 ticks.
        while (rest >= DT - 1e-9) { rest = Math.max(0, rest - DT); step(); }
      }
      draw(rest / DT, dt);
    },
  };
  return loop;
}
