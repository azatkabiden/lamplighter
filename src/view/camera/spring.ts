/** Точные решения вместо пошаговых: путь одинаков при любой частоте кадров. */
export interface Spring { x: number; v: number }
export const spring = (x: number): Spring => ({ x, v: 0 });

/** Пружина без перелёта. За время time проходит 60% пути. */
export function pull(s: Spring, to: number, time: number, dt: number): number {
  const w = 2 / time, d = s.x - to, k = (s.v + w * d) * dt, e = Math.exp(-w * dt);
  s.x = to + (d + k) * e;
  s.v = (s.v - w * k) * e;
  return s.x;
}

/** Догоняет цель, которая за кадр ровно прошла из from в to. Возвращает новое место. */
export function chase(x: number, from: number, to: number, lag: number, dt: number): number {
  const behind = ((to - from) / dt) * lag;
  return to - behind + (x - from + behind) * Math.exp(-dt / lag);
}
