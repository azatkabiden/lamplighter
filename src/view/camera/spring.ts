/** Exact solutions instead of stepwise: path is the same at any frame rate. */
export interface Spring { x: number; v: number }
export const spring = (x: number): Spring => ({ x, v: 0 });

/** Spring without overshoot. Covers 60% of the way in time time. */
export function pull(s: Spring, to: number, time: number, dt: number): number {
  const w = 2 / time, d = s.x - to, k = (s.v + w * d) * dt, e = Math.exp(-w * dt);
  s.x = to + (d + k) * e;
  s.v = (s.v - w * k) * e;
  return s.x;
}

/** Chases a target that moved evenly from from to to in the frame. Returns the new position. */
export function chase(x: number, from: number, to: number, lag: number, dt: number): number {
  const behind = ((to - from) / dt) * lag;
  return to - behind + (x - from + behind) * Math.exp(-dt / lag);
}
