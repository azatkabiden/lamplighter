import { data } from '../../data/index.ts';

/** Table row on top of what it doesn't have yet: once it appears there, it's taken from there. */
const row = (id: string, own: Record<string, number> = {}): Record<string, number> => ({ ...own, ...data.artifacts[id].numbers });

export const N = {
  /** Flight time of a thrown item, s. */
  flight: 0.35,
  top: row('top', { every: 0.25, r: 0.35 }),
  bell: row('bell'),
  // orbit: circle around the hero, touch: distance it burns from.
  fireflies: row('fireflies', { every: 0.5, speed: 11, orbit: 1.3, touch: 0.6 }),
  // width: side miss from the body edge, gap: space left between bodies, least: won't pull closer.
  hook: row('hook', { width: 0.6, gap: 0.3, least: 0.5 }),
  jar: row('thunder-jar'),
  tar: row('tar', { every: 0.5 }),
  feather: row('owl-feather'),
  mirror: row('mirror'),
  seed: row('seed'),
  sand: row('hourglass'),
  stone: row('warm-stone', { every: 0.5 }),
  drum: row('drum'),
  // r: size, near: first burrow from the hero, least: second no closer, aside: how far the exit may shift.
  burrow: row('burrow', { r: 0.6, near: 1.3, least: 3, aside: 3 }),
  glow: row('glow-jar', { every: 0.5 }),
};
