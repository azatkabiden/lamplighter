import { fingerprint } from '../sim.ts';
import { emptyInput, fightInput, longFight } from './fight.ts';

/** Fingerprint of the whole world every 10 seconds of fight. */
export function fight(steps: number, seed: number): { marks: number[]; kills: number } {
  const s = longFight(seed), i = emptyInput(), marks: number[] = [];
  for (let n = 1; n <= steps; n++) {
    s.step(fightInput(s, i));
    if (n % 600 === 0 || n === steps) marks.push(fingerprint(s));
  }
  return { marks, kills: s.w.run.kills };
}
