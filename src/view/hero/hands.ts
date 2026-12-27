// Hand shapes: finger rotations around the grip. A grip of standard thickness needs nothing, a thin one is squeezed by fingers.
import { GRIP_R } from './rig.ts';

/** Angles, rad: fingers, tips, thumb (bend and spread). thin: how much closer to the palm the item is, m. */
export type Shape = { fingers: number; tips: number; thumb: number; spread: number; thin: number };
/** Lantern handle radius. */
export const BAIL_R = 0.0285;
export const SHAPES = {
  /** Fist around a grip of radius GRIP_R. */
  grip: { fingers: 0, tips: 0, thumb: 0.1, spread: 0, thin: 0 },
  /** Lantern bail in bent fingers. */
  bail: { fingers: 0.14, tips: 0.23, thumb: 0.32, spread: 0, thin: GRIP_R - BAIL_R },
  /** Empty hand slightly open. */
  open: { fingers: -0.55, tips: -0.7, thumb: -0.35, spread: 0.2, thin: 0 },
  /** Free hand: neither a fist nor a splayed palm. */
  loose: { fingers: -0.32, tips: -0.4, thumb: -0.25, spread: 0.1, thin: 0 },
  /** Three fingers on the string. */
  string: { fingers: 0.5, tips: 0.62, thumb: 0.7, spread: 0.1, thin: 0.03 },
  /** Disc by the edge, potion, coin. */
  pinch: { fingers: 0.14, tips: 0.2, thumb: 0.32, spread: 0, thin: 0.012 },
} as const satisfies Record<string, Shape>;
export type ShapeName = keyof typeof SHAPES;
