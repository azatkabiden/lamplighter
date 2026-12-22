/** Настройка «замедление боя»: 1 обычная скорость, 0,8 самая медленная. */
export const paceSetting = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0.8, v)) : 1);

/** Скорость для loop.speed. Замедляется только бой, переход за 0,3 с, чтобы не было рывка. dt — настоящее время кадра. */
export function makePace() {
  let speed = 1;
  return (setting: number, inCombat: boolean, dt: number): number => {
    const to = inCombat ? paceSetting(setting) : 1, step = (0.2 / 0.3) * dt;
    speed = speed < to ? Math.min(to, speed + step) : Math.max(to, speed - step);
    return speed;
  };
}
