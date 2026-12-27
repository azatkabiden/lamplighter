// Where the lantern is: left palm or hook at the belt's side. No third option: it never moves a frame on its own. To move it, the hand comes to the hook,
// fingers close on the bail, and only then the lantern changes owner: palm and hook are at the same spot at that moment.
// One exception: a shot or hit swapped the weapon. The hand is needed at once, so the lantern flies from palm to hook itself in FLY s. The hand takes it back as usual, only faster.
import { clamp, vec } from '../anim/vec.ts';

/** Hook on a bracket from the belt: bail point and its handle axis at rest, driven by hips. Height from lantern length: 0.73 m from bail to bottom, otherwise in a crouch it rests on the ground and sticks out askew.
 * Sideways just enough to hang beside the leg. Found by brute force: near the rest palm, so the hand moves the lantern barely moving. */
export const HOOK = vec(0.63, 1.03, 0.2), HOOK_DIR = vec(-0.3090, 0, 0.9511);
/** Hand acceleration to and from the hook, path fractions per s²: 0.19 s there, 0.2 s back. Fingers close in CLOSE s. */
const PUSH = 112, BACK = 95, CLOSE = 0.05, STEP = 0.004;
/** Lantern flight on weapon swap by shot or hit, s. */
export const FLY = 0.09;
/** Farther than this from the hook the palm hasn't reached it, m. */
const NEAR = 0.004;
/** If the palm's path to the hook is longer than this, m, the hand takes longer rather than going faster: when strafing the hips carry the hook behind the back. */
const PATH = 0.5;
/** Same for a hurried swap: acceleration is stronger there, and a long path brakes it harder. */
const HASTE = 0.655;

export class Lamp {
  /** On the hook. */
  hung = false;
  /** Hand at the hook 0…1, its speed, fingers closed on bail 0…1. */
  readonly n = new Float64Array(3);
  /** Flight remaining, 1…0. */
  readonly fly = new Float64Array(1);
  /** Release mid-flight to the hook: hand free. */
  toss(): void { this.reset(true); this.fly[0] = 1; }
  reset(hung: boolean): void { this.fly[0] = 0; this.hung = hung; this.n[0] = this.n[1] = 0; this.n[2] = hung ? 0 : 1; }
  /** want: lantern should be on the hook. stay: hands have no time for it: whatever is already at the hook stays. off: how far last frame's palm fell short of the hook, [m]. */
  step(want: boolean, stay: boolean, off: Float64Array, path: Float64Array, dt: number, /** hand hurries for an item: this many times stronger acceleration */ quick = 1): void {
    this.fly[0] = Math.max(0, this.fly[0] - dt / FLY);
    const n = this.n, subs = Math.max(1, Math.ceil(dt / STEP)), h = dt / subs;
    for (let k = 0; k < subs; k++) {
      const move = want !== this.hung, let_ = !move && this.hung && n[0] > 0.98 && n[2] > 0.35, goal = move || let_ || (stay && this.hung && n[0] > 0.8) ? 1 : 0, far = goal - n[0], push = (goal ? PUSH * quick : BACK * (quick > 1 ? 3 : 1)) / Math.max(1, quick > 1 && quick < 4 ? (path[0] / HASTE) ** 3 : path[0] / PATH);
      // accelerate and brake without a jerk, even if the hand changes its mind halfway
      const want_ = Math.sign(far) * Math.sqrt(2 * push * Math.abs(far)); n[1] += clamp(want_ - n[1], -push * h, push * h); n[0] += n[1] * h;
      if ((goal - n[0]) * far <= 0 || (Math.abs(goal - n[0]) < 2e-3 && Math.abs(n[1]) < 2)) { n[0] = goal; n[1] = 0; }
      n[2] = clamp(n[2] + ((this.hung ? move && n[0] === 1 : true) ? h : -h) / (quick > 1 ? CLOSE / 2 : CLOSE));
      if (move && n[0] === 1 && n[2] === 1 && off[0] < NEAR) this.hung = want;
    }
  }
}
