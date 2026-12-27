import type { Sim } from '../../core/api.ts';
import type { Actor } from '../../core/types.ts';

/**
 * Where a foe is surely visible to the player, in meters from the hero: no attack starts beyond this.
 * Computed from camera F2-0: tilt 34.6°, FOV 36.5°, 21.2 m to the hero at frame center, 16:10 screen.
 * Visible 8.3 m toward the player, 11.2 m sideways at the hero line, less sideways at the bottom edge, over 20 m up.
 * Minus the 1.5 m shift toward the cursor and half a meter for the body. If the camera changes (T22): edit only here.
 */
export const VIEW = { up: 14, down: 6, side: 9, /** Sideways narrowing per meter toward the player. */ narrow: 0.43 };

const sideAt = (dz: number): number => VIEW.side - VIEW.narrow * Math.max(0, dz);

export function inView(s: Sim, x: number, z: number): boolean {
  const h = s.hero.actor(), dz = z - h.z;
  return dz >= -VIEW.up && dz <= VIEW.down && Math.abs(x - h.x) <= sideAt(dz);
}

/** Conversely, where a foe may be in frame: the same margin outward and a 16:9 screen. Here they hide and appear only behind a wall. */
const EDGE = { up: 24, down: 10.5, side: 14.5, /** Wider in the distance, per meter. */ widen: 0.5 };
export function mayShow(s: Sim, x: number, z: number): boolean {
  const h = s.hero.actor(), dz = z - h.z;
  return dz >= -EDGE.up && dz <= EDGE.down && Math.abs(x - h.x) <= EDGE.side + EDGE.widen * Math.max(0, -dz);
}

/** Camera eye above the floor and behind the hero (toward the player). Numbers from src/view/camera, a test checks they match. */
export const EYE = { up: 12.954, back: 17.475 };
/** Top of a solid wall and a foe's waist: covered below the waist means hidden. */
const WALL = 1.7, BELT = 0.6;
/** Whether the player sees the spot: it's in frame and the ray from waist to camera doesn't hit a wall before rising above it. */
export function watched(s: Sim, x: number, z: number): boolean {
  if (!mayShow(s, x, z)) return false;
  const h = s.hero.actor(), k = (WALL - BELT) / (EYE.up - BELT);
  return s.nav.ray(x, z, x + (h.x - x) * k, z + (h.z + EYE.back - z) * k, false) === 1;
}

/** Nearest visible spot for me. */
export function intoView(s: Sim, me: Actor): { x: number; z: number } {
  const h = s.hero.actor(), dz = Math.max(0.5 - VIEW.up, Math.min(VIEW.down - 0.5, me.z - h.z)), side = sideAt(dz) - 0.5;
  return { x: h.x + Math.max(-side, Math.min(side, me.x - h.x)), z: h.z + dz };
}
