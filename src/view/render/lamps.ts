// Какие лампы светят в кадре. Мест мало, ламп много: вытесненная гаснет, занявшая её место разгорается, а не щёлкает за кадр. Без Three.
import type { Lamp } from './index.ts';

/** Полный переход, с. */
export const LAMP_FADE = 0.25;
/** Места сверх предела качества: в них догорают вытесненные, иначе вспышка удара ждала бы, пока они погаснут. */
export const SPARE = 2;
/** Занятое место уступают, только если новая лампа ближе хотя бы на столько метров. */
const HOLD = 0.8;
/** Дальше этого за кадр герой не проходит: другое место, переходить не от чего. */
const LEAP = 8;

export type LampSlots = {
  /** Занятые места подряд, первые count. k: сила 0…1. */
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
        // лампы нет в списке: погас сам источник
        if (!stay && (k[s] === 0 || !list.includes(lamp[s]))) drop(s);
      }
      for (let w = 0; w < wanted && count < limit + SPARE; w++) {
        const l = want[w];
        if (at(lamp, count, l) >= 0) continue;
        lamp[count] = l;
        // вспышку удара видно с первого кадра, плавно загорается только та, что ждала места
        k[count++] = known.includes(l) ? 0 : 1;
      }
      for (let i = 0; i < list.length; i++) known[i] = list[i];
      known.length = list.length;
    },
  };
}
