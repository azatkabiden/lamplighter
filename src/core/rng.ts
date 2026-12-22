/** Поток случайности: четыре целых, лежит прямо в мире и сохраняется вместе с ним. */
export type RngState = [number, number, number, number];

/** Следующее число 0…1 (sfc32). */
export function next(s: RngState): number {
  const t = (((s[0] + s[1]) | 0) + s[3]) | 0;
  s[3] = (s[3] + 1) | 0;
  s[0] = s[1] ^ (s[1] >>> 9);
  s[1] = (s[2] + (s[2] << 3)) | 0;
  s[2] = (((s[2] << 21) | (s[2] >>> 11)) + t) | 0;
  return (t >>> 0) / 4294967296;
}

export function hashText(text: string, seed = 2166136261): number {
  let h = seed | 0;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function makeRng(seed: number, stream: string): RngState {
  const s: RngState = [seed | 0, Math.floor(seed / 4294967296) | 0, hashText(stream) | 0, 1];
  for (let i = 0; i < 16; i++) next(s);
  return s;
}

export const range = (s: RngState, lo: number, hi: number): number => lo + (hi - lo) * next(s);
export const int = (s: RngState, lo: number, hi: number): number => lo + Math.floor(next(s) * (hi - lo + 1));
export const chance = (s: RngState, p: number): boolean => next(s) < p;
export const pick = <T>(s: RngState, list: readonly T[]): T => list[Math.floor(next(s) * list.length)];

/** Номер выбранного веса. Сумма весов должна быть больше нуля. */
export function weighted(s: RngState, weights: readonly number[]): number {
  let sum = 0;
  for (const w of weights) sum += w;
  let at = next(s) * sum;
  for (let i = 0; i < weights.length; i++) {
    at -= weights[i];
    if (at < 0) return i;
  }
  return weights.length - 1;
}
