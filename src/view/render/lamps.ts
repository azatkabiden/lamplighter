// Which lamps light the frame. Few slots, many lamps: an evicted one fades, its replacement lights up rather than snapping in one frame. No Three.
import type { Lamp } from './index.ts';

/** Full transition, s. */
export const LAMP_FADE = 0.25;
/** Slots beyond the quality limit: evicted ones die out there, else a hit flash would wait for them to fade. */
export const SPARE = 2;
/** An occupied slot is given up only if the new lamp is at least this many meters closer. */
const HOLD = 0.8;
/** The hero doesn't go farther than this per frame: another place, nothing to transition from. */
const LEAP = 8;

export type LampSlots = {
  /** Occupied slots in a row, first count. k: strength 0…1. */
  lamp: Lamp[]; k: number[]; readonly count: number;
  step: (list: readonly Lamp[], x: number, y: number, z: number, dt: number, limit: number) => void;
};

export function makeLampSlots(): LampSlots {
  const lamp: Lamp[] = [], k: number[] = [], want: Lamp[] = [], far: number[] = [], known: Lamp[] = [];
  let count = 0, wanted = 0, px = Infinity, py = 0, pz = 0;
  const at = (list: readonly Lamp[], n: number, l: Lamp): number => { for (let i = 0; i < n; i++) if (list[i] === l) return i; return -1; };
  const drop = (s: number): void => { count--; lamp[s] = lamp[count]; k[s] = k[count]; };
  function choose(list: readonly Lamp[], x: number, y: number, z: number, limit: number): void {
    wanted = 0;
    for (const l of list) {
      const d = Math.hypot(l.at[0] - x, l.at[1] - y, l.at[2] - z) - l.range - (at(lamp, count, l) < 0 ? 0 : HOLD);
      let i = wanted;
      while (i > 0 && far[i - 1] > d) i--;
      if (i >= limit) continue;
      wanted = Math.min(wanted + 1, limit);
      for (let q = wanted - 1; q > i; q--) { want[q] = want[q - 1]; far[q] = far[q - 1]; }
      want[i] = l;
      far[i] = d;
    }
  }
  return {
    lamp, k,
    get count() { return count; },
    step(list, x, y, z, dt, limit) {
      if (!(Math.hypot(x - px, y - py, z - pz) < LEAP)) count = known.length = 0;
      px = x; py = y; pz = z;
      choose(list, x, y, z, limit);
      const go = dt / LAMP_FADE;
      for (let s = count - 1; s >= 0; s--) {
        const stay = at(want, wanted, lamp[s]) >= 0;
        k[s] = Math.min(1, Math.max(0, k[s] + (stay ? go : -go)));
        // lamp not in list: the source itself went out
        if (!stay && (k[s] === 0 || !list.includes(lamp[s]))) drop(s);
      }
      for (let w = 0; w < wanted && count < limit + SPARE; w++) {
        const l = want[w];
        if (at(lamp, count, l) >= 0) continue;
        lamp[count] = l;
        // a hit flash is visible from the first frame, only one that waited for a slot lights smoothly
        k[count++] = known.includes(l) ? 0 : 1;
      }
      for (let i = 0; i < list.length; i++) known[i] = list[i];
      known.length = list.length;
    },
  };
}
