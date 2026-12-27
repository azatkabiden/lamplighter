/** "Combat slowdown" setting: 1 normal speed, 0.8 slowest. */
export const paceSetting = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0.8, v)) : 1);

/** Speed for loop.speed. Only combat slows, ramping over 0.3 s to avoid a jerk. dt is real frame time. */
export function makePace() {
  let speed = 1;
  return (setting: number, inCombat: boolean, dt: number): number => {
    const to = inCombat ? paceSetting(setting) : 1, step = (0.2 / 0.3) * dt;
    speed = speed < to ? Math.min(to, speed + step) : Math.max(to, speed - step);
    return speed;
  };
}
