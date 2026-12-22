import { data } from '../../data/index.ts';

/** Строка таблицы поверх того, чего в ней пока нет: появится там, возьмётся оттуда. */
const row = (id: string, own: Record<string, number> = {}): Record<string, number> => ({ ...own, ...data.artifacts[id].numbers });

export const N = {
  /** Сколько летит брошенное, с. */
  flight: 0.35,
  top: row('top', { reach: 6, every: 0.25, r: 0.35 }),
  bell: row('bell'),
  // orbit: круг у героя, touch: с какого расстояния жжёт.
  fireflies: row('fireflies', { every: 0.5, speed: 11, orbit: 1.3, touch: 0.6 }),
  // width: промах вбок от края тела, gap: сколько остаётся между телами, least: ближе не тянет.
  hook: row('hook', { width: 0.6, gap: 0.3, least: 0.5 }),
  jar: row('thunder-jar', { reach: 9 }),
  tar: row('tar', { reach: 8, every: 0.5 }),
  feather: row('owl-feather'),
  mirror: row('mirror'),
  seed: row('seed', { ahead: 2, thick: 0.8 }),
  sand: row('hourglass'),
  stone: row('warm-stone', { every: 0.5 }),
  drum: row('drum'),
  // r: размер, near: первая нора от героя, least: вторая не ближе, aside: насколько выход может сдвинуться.
  burrow: row('burrow', { r: 0.6, near: 1.3, least: 3, aside: 3 }),
  glow: row('glow-jar', { every: 0.5 }),
};
