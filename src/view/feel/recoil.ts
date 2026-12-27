// What a hit does to the foe's body on screen: flash, shudder during freeze, knock-away and return, final flight. sim doesn't change the world position.
import type { Weight } from '../../core/types.ts';

/** Knock-away from a normal hit and the final flight, m; flight height, m. */
const PUSH = { small: 0.26, normal: 0.17, heavy: 0.06 }, THROW = { small: 1.35, normal: 0.85, heavy: 0.3 }, HOP = { small: 0.42, normal: 0.24, heavy: 0 };
/** Body tilt and squash: multiplier for Mob.flinch. */
const BEND = { small: 1.25, normal: 1, heavy: 0.6 };
export const FLASH = 0.06, FLY = 0.36;
const OUT = 0.045, HOME = 0.22, SHIVER = 0.035;

export interface Comfort { calm: boolean; lessFlashes: boolean }
export class Recoil {
  /** Body offset, m, and flash strength 0…1 this frame. */
  x = 0; y = 0; z = 0; flash = 0;
  /** Just landed after the final flight: time to raise dust. */
  landed = false;
  readonly weight: Weight;
  #dx = 0; #dz = 0; #force = 0; #t = 9; #lit = 9; #bright = 1; #dead = false; #clock = 0;
  constructor(weight: Weight) { this.weight = weight; }

  /** Returns tilt strength for Mob.flinch. */
  hit(dx: number, dz: number, o: { heavy: boolean; crit: boolean; secondary: boolean }): number {
    const l = Math.hypot(dx, dz) || 1, k = o.secondary ? 0.35 : o.heavy ? 1.7 : o.crit ? 1.35 : 1;
    // a weak follow-up doesn't cut off a strong one
    if (this.#dead || (this.#t < OUT && k < this.#force)) return 0;
    this.#dx = dx / l; this.#dz = dz / l; this.#force = k; this.#t = 0; this.#lit = 0; this.#bright = o.secondary ? 0.45 : 1;
    return BEND[this.weight] * Math.min(1.35, k);
  }
  /** Finisher: flies where the last hit pushed. */
  kill(): void { this.#dead = true; this.#t = 0; if (!this.#force) this.#force = 0.5; }

  /** dt: picture time (0 during freeze), real: actual. */
  step(dt: number, real: number, o: Comfort): void {
    this.#t += dt; this.#lit += real; this.#clock += real; this.landed = false;
    this.flash = this.#bright * (o.lessFlashes ? 0.3 : 1) * Math.min(1, Math.max(0, 2 * (1 - this.#lit / FLASH)));
    const w = this.weight, t = this.#t;
    let far = 0;
    this.y = 0;
    if (this.#dead) {
      const u = Math.min(1, t / FLY);
      far = THROW[w] * Math.min(1.4, this.#force) * (1 - (1 - u) ** 2) * (o.calm ? 0.5 : 1);
      this.y = HOP[w] * 4 * u * (1 - u) * (o.calm ? 0.5 : 1);
      this.landed = u >= 1 && t - dt < FLY && w !== 'heavy';
    } else if (t < OUT + HOME) far = PUSH[w] * this.#force * (t < OUT ? Math.sin((t / OUT) * Math.PI / 2) : (1 - (t - OUT) / HOME) ** 2);
    // the picture is frozen, but the hit still rings in the body
    if (dt < real * 0.5 && t < 0.02 && !o.calm) far += SHIVER * this.#force * Math.sin(this.#clock * 190);
    this.x = this.#dx * far; this.z = this.#dz * far;
  }
}
