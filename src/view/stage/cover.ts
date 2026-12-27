// Whether foes hide the hero from the camera. Computed from each one's height and place: foe kind doesn't matter.

/** Foe as drawn this frame: middle, bottom, body radius, top. */
export interface Bulk { x: number; y: number; z: number; r: number; top: number }
type P3 = { readonly x: number; readonly y: number; readonly z: number };

/** Hero points: heights and shoulder half-width, m. */
const RISE = [0.35, 0.85, 1.35] as const, HALF = 0.24;
/** Shoulders and head are narrower than the barrel, so the top gets margin. Arms, hat and weapon wider than the body, m. */
const CROWN = 0.93, WIDE = 0.15;
/** How many of nine points hidden: to turn the silhouette on and release it. The difference and hold (s) keep it from blinking when a crowd passes. */
const ON = 4, OFF = 2, WAIT = 0.3;
/** Appear and fade, s. */
const IN = 0.14, OUT = 0.3;
/** Whether a body stands between the spot and the camera: it always looks from the south, and the taller the body the farther it reaches. */
export const inFront = (f: Bulk, x: number, y: number, z: number): boolean => Math.abs(f.x - x) < f.r + 1 && f.z > z - f.r && f.z - z < f.r + 1 + (f.top - y) * 1.3;

/** How many of nine hero points are unseen from eye behind foes. */
export function covered(me: P3, eye: P3, foes: readonly Bulk[], count = foes.length): number {
  const ex = eye.x - me.x, ez = eye.z - me.z, far = Math.hypot(ex, ez) || 1, ux = ex / far, uz = ez / far;
  let n = 0;
  for (const h of RISE) {
    const y = me.y + h, rise = (eye.y - y) / far;
    for (let s = -1; s <= 1; s++) for (let i = 0; i < count; i++) {
      const f = foes[i], dx = f.x - me.x, dz = f.z - me.z, along = dx * ux + dz * uz, side = dz * ux - dx * uz - s * HALF, w = (f.r + WIDE) ** 2 - side * side;
      if (w <= 0) continue;
      const half = Math.sqrt(w), to = along + half;
      if (to <= 0) continue;
      // ray enters the body below the top and exits above the feet
      if (y + rise * Math.max(0, along - half) < f.y + (f.top - f.y) * CROWN && y + rise * to > f.y) { n++; break; }
    }
  }
  return n;
}

/** Silhouette strength 0…1 frame to frame. */
export class Cover {
  level = 0;
  #hold = 0;
  step(points: number, dt: number): number {
    if (points >= ON || (this.#hold > 0 && points > OFF)) this.#hold = WAIT; else this.#hold = Math.max(0, this.#hold - dt);
    return (this.level = this.#hold > 0 ? Math.min(1, this.level + dt / IN) : Math.max(0, this.level - dt / OUT));
  }
}
