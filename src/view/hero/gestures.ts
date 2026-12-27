// Gestures: potion, artifacts, flash, object under E. Played over the main motion with the left hand and a torso addition, so legs run and the right hand with weapon does its own thing.
// The hand hands the lantern to the hook itself (lamp.ts), takes the item from the bag next to the hook.
import { skeleton } from '../anim/skeleton.ts';
import { clamp, smooth } from '../anim/vec.ts';
import type { Act } from './body.ts';
import { CALM } from './moves.ts';
import { BONES } from './rig.ts';
import { C, mixState, sample, state, track, type Key, type State, type Track } from './track.ts';

export type Gesture = {
  /** Time to the key moment and total, s. The game waits for none of it: only the picture has these numbers. */
  touch: number; total: number;
  /** free: hand empty or holding an item, lantern on hook. lamp: lantern in palm; for kinds where it's always on the hook only the torso plays. */
  hand: 'free' | 'lamp';
  /** Item in palm visible up to this motion fraction (0 key moment); none: hand empty. */
  item?: number;
  /** Hold: stays at the key moment until the motion is removed. A number above zero is the swing period between keys 0 and 1, s. */
  loop?: number;
  keys: readonly Key[];
};
const up = [0, 1, 0.1] as const, bag = { at: [0.52, 1.02, 0.42], dir: [-0.5, 0.85, 0.1] } as const;
/** Wider stance: standing, the hero steps over; ignored while running. */
const WIDE = { L: [0.2, 0.2, 0.2], R: [-0.24, -0.22, -0.6] } as const;
export const GESTURES: Record<string, Gesture> = {
  // flask at the lips, head tipped back
  potion: { touch: 0.36, total: 1, hand: 'free', item: 0.86, keys: [
    { at: -1, lean: [0.1, 0.16, 0], head: [0.1, 0.2, 0], left: bag },
    { at: -0.55, lean: [0.08, 0.1, 0], head: [0, 0.1, 0], left: { at: [0.36, 1.02, 0.5], dir: [-0.4, 0.8, 0] } },
    { at: 0, hips: [0, 0, 0.03], hipTurn: [-0.05, 0, 0], lean: [-0.14, -0.06, 0], head: [-0.26, -0.04, 0.04], left: { at: [0.025, 1.41, 0.27], dir: [-0.31, 0.14, -0.94] }, stand: WIDE },
    { at: 0.5, lean: [-0.17, -0.08, 0], head: [-0.24, -0.04, 0.04], blink: 1, left: { at: [0.015, 1.44, 0.27], dir: [-0.31, 0.02, -0.95] } },
    { at: 0.78, hips: [0, 0, 0], hipTurn: [0, 0, 0], lean: [0.04, 0.04, 0], head: [0, 0.1, 0], blink: 0, left: { at: [0.4, 1.05, 0.48], dir: [-0.5, 0.8, 0] } },
    { ...CALM, at: 1, left: bag },
  ] },
  // over-shoulder throw: the item flies off at the key moment
  throw: { touch: 0.3, total: 0.66, hand: 'free', item: 0.1, keys: [
    { at: -1, lean: [0.06, 0.2, 0], left: bag },
    { at: -0.3, hips: [0, -0.04, -0.05], hipTurn: [-0.04, 0.15, 0], lean: [-0.14, 0.5, 0], head: [0, -0.4, 0], left: { at: [0.62, 1.3, 0.1], dir: [-0.3, 0.75, -0.5] }, stand: WIDE },
    { at: 0, hips: [0, -0.05, 0.05], hipTurn: [0.05, -0.05, 0], lean: [0.16, -0.12, 0], head: [-0.12, 0.05, 0], left: { at: [0.44, 1.39, 0.55], dir: [-0.7, 0.71, -0.06] } },
    { at: 0.3, hips: [0, -0.07, 0.08], hipTurn: [0.1, -0.2, 0], lean: [0.34, -0.42, 0], head: [-0.24, 0.42, 0], left: { at: [0.27, 1.0, 0.68], dir: [-0.9, 0.43, 0.04] } },
    { at: 0.6, lean: [0.2, -0.2, 0], head: [-0.16, 0.2, 0], left: { at: [0.36, 0.95, 0.58], dir: [-0.9, 0.4, 0] } },
    { ...CALM, at: 1, left: bag },
  ] },
  // set down in front: crouched and planted the item on the ground
  place: { touch: 0.36, total: 0.7, hand: 'free', item: 0.12, keys: [
    { at: -1, lean: [0.1, 0.1, 0], left: bag },
    { at: -0.4, hips: [0, -0.06, 0], hipTurn: [0.1, 0, 0], lean: [0.34, -0.1, 0], head: [-0.05, 0.05, 0], left: { at: [0.31, 0.92, 0.62], dir: [-0.5, 0.85, 0.1] }, stand: WIDE },
    { at: 0, hips: [0, -0.08, 0], hipTurn: [0.3, -0.1, 0], lean: [0.64, -0.24, 0], head: [-0.25, 0.1, 0], left: { at: [0.2, 0.4, 0.72], dir: up } },
    { at: 0.25, left: { at: [0.2, 0.42, 0.7], dir: up } },
    { ...CALM, at: 1, left: bag },
  ] },
  // self-buff: item overhead, chest open
  boost: { touch: 0.26, total: 0.8, hand: 'free', item: 0.75, keys: [
    { at: -1, hips: [0, -0.05, 0], lean: [0.14, 0.1, 0], head: [0.1, 0.1, 0], left: bag },
    { at: -0.45, hips: [0, -0.09, 0], lean: [0.12, 0.06, 0], head: [-0.05, 0, 0], left: { at: [0.42, 1.12, 0.5], dir: [-0.2, 1, 0] }, stand: WIDE },
    { at: 0, hips: [0, 0.02, 0.03], hipTurn: [-0.08, 0.05, 0], lean: [-0.16, 0.14, -0.06], head: [-0.22, 0.14, 0], left: { at: [0.5, 1.56, 0.22], dir: [-0.5, 0.81, -0.31] } },
    { at: 0.45, left: { at: [0.49, 1.59, 0.2], dir: [-0.5, 0.79, -0.36] } },
    { ...CALM, at: 1, left: bag },
  ] },
  // flash: crouched and raised the lantern
  flash: { touch: 0.16, total: 0.55, hand: 'lamp', keys: [
    { at: -1 },
    { at: -0.45, hips: [0, -0.08, 0], lean: [0.16, 0.12, 0], head: [0.05, -0.1, 0], left: { at: [0.54, 1.22, 0.51], dir: [-0.98, 0, 0.18] }, stand: WIDE },
    { at: 0, hips: [0, 0.02, 0.04], hipTurn: [-0.08, -0.08, 0], lean: [-0.16, -0.16, -0.1], head: [-0.24, 0.2, 0], left: { at: [0.55, 1.39, 0.6], dir: [-0.95, 0, 0.32] } },
    { at: 0.45, lean: [-0.12, -0.14, -0.08], left: { at: [0.72, 1.42, 0.5], dir: [-0.99, 0, 0.12] } },
    { ...CALM, at: 1 },
  ] },
  // short E action: chest, lever, pickup
  take: { touch: 0.14, total: 0.45, hand: 'lamp', keys: [
    { at: -1 },
    { at: 0, hips: [0, -0.1, 0.02], hipTurn: [0.16, 0, 0], lean: [0.34, -0.16, 0], head: [0.05, 0.05, 0], left: { at: [0.46, 0.93, 0.68], dir: [-0.95, 0, 0.3] } },
    { ...CALM, at: 1 },
  ] },
  // holding E at beacon and lamps: own lantern held forward
  light: { touch: 0.25, total: 9, hand: 'lamp', loop: 0, keys: [
    { at: -1 },
    { at: 0, hips: [0, -0.03, 0.05], hipTurn: [0.06, -0.1, 0], lean: [0.16, -0.34, 0], head: [-0.2, 0.3, 0], left: { at: [0.36, 1.24, 0.76], dir: [-0.9, 0, 0.4] }, stand: WIDE },
    { ...CALM, at: 1 },
  ] },
  // holding E at the ground: digs by hand
  dig: { touch: 0.42, total: 9, hand: 'free', loop: 0.5, keys: [
    { at: -1, left: bag },
    { at: -0.4, hips: [0, -0.05, 0], hipTurn: [0.1, 0, 0], lean: [0.3, -0.1, 0], left: { at: [0.3, 0.9, 0.62], dir: [-0.7, 0.7, 0.1] } },
    { at: 0, hips: [0, -0.09, 0], hipTurn: [0.3, -0.05, 0], lean: [0.7, -0.2, 0], head: [-0.1, 0.1, 0], left: { at: [0.16, 0.38, 0.74], dir: [-0.9, 0.3, 0.2] }, stand: WIDE },
    { at: 1, lean: [0.62, -0.1, 0], left: { at: [0.24, 0.52, 0.6], dir: [-0.85, 0.5, 0.1] } },
  ] },
  // long idle: raised the lantern and looked around
  look: { touch: 1.1, total: 3.4, hand: 'lamp', keys: [
    { at: -1 },
    { at: -0.4, lean: [0, 0.2, 0], head: [-0.05, 0.42, 0.04], left: { at: [0.66, 1.16, 0.4], dir: [-0.98, 0, 0.18] } },
    { at: 0, lean: [0, 0.26, 0], head: [-0.1, 0.55, 0.06], left: { at: [0.66, 1.2, 0.38], dir: [-0.98, 0, 0.18] } },
    { at: 0.55, lean: [0.02, -0.24, 0], head: [-0.06, -0.5, -0.05], left: { at: [0.42, 1.18, 0.6], dir: [-0.9, 0, 0.4] } },
    { ...CALM, at: 1 },
  ] },
};
/** Which gesture an artifact has. The bell, like the drum, sounds overhead. */
export const ARTIFACT: Readonly<Record<string, 'throw' | 'place' | 'boost'>> = {
  top: 'throw', tar: 'throw', 'glow-jar': 'throw', hook: 'throw', 'thunder-jar': 'throw',
  seed: 'place', burrow: 'place', 'warm-stone': 'place',
  bell: 'boost', fireflies: 'boost', 'owl-feather': 'boost', mirror: 'boost', hourglass: 'boost', drum: 'boost',
};
const RIG = skeleton(BONES), built = new Map<string, Track>();
export const gestureTrack = (id: string): Track => { let t = built.get(id); if (!t) built.set(id, (t = track(RIG, CALM, GESTURES[id].keys.map((k) => ({ ...k, hook: GESTURES[id].hand === 'free' ? 1 : 0 }))))); return t; };
/** Stance the torso addition is measured from. */
const REST = track(RIG, CALM, [CALM]).states[0];

/** Spring without overshoot to target goal: [position, speed]. An interrupted gesture leaves without a jerk. */
function ease2(x: Float64Array, goal: number, w: number, dt: number): void {
  const keep = Math.exp(-w * dt), a = x[0] - goal, b = (x[1] + w * a) * dt;
  x[0] = goal + (a + b) * keep; x[1] = (x[1] - w * b) * keep;
  if (Math.abs(x[0] - goal) < 1e-3 && Math.abs(x[1]) < 0.02) { x[0] = goal; x[1] = 0; }
}
/** How fast a gesture enters and leaves, 1/s; fingers close on the item in, s; gesture-to-gesture transition, s. */
const IN = 26, OUT = 13, GRAB = 0.03, SWAP = 0.2;

/** Place on the track: −1 start, 0 key moment, 1 end. */
function at(g: Gesture, a: Act, t: number): number {
  const past = t - a.touch;
  return past < 0 ? t / Math.max(1e-3, a.touch) - 1 : g.loop === undefined ? Math.min(1, past / Math.max(1e-3, a.total - a.touch)) : g.loop > 0 ? 0.5 - 0.5 * Math.cos((past / g.loop) * Math.PI * 2) : 0;
}

export class Over {
  /** Gesture pose now. */
  readonly state: State = state();
  /** How much the gesture owns left arm and torso: [share, speed]. */
  readonly arm = new Float64Array(2); readonly trunk = new Float64Array(2);
  /** Fingers on item 0…1. Item visible when closed. */
  readonly grab = new Float64Array(1);
  /** Gesture is running and the hand needs the hook for the lantern. */
  free = false;
  readonly #from: State = state(); readonly #to: State = state(); readonly #slow: State = state(); #late = 0; #id = ''; #t = 0; #since = 9;
  get id(): string { return this.#id; }
  get holds(): boolean { return this.grab[0] === 1; }
  reset(): void { this.arm.fill(0); this.trunk.fill(0); this.grab[0] = 0; this.free = false; this.#id = ''; this.#since = 9; this.#late = 0; }
  /** busy: left hand busy with the main motion, gesture yields. home: for this kind the lantern is always on the hook. hung and near: lantern on hook and hand still at it. */
  step(act: Act | null, busy: boolean, striking: boolean, home: boolean, hung: boolean, near: number, dt: number): void {
    const g = act ? GESTURES[act.id] : undefined; this.#since += dt;
    let on = false, u = 0;
    if (act && g) {
      if (act.id !== this.#id || act.t < this.#t - 1e-6) { this.#from.set(this.state); this.#since = this.arm[0] > 0.02 || this.trunk[0] > 0.02 ? 0 : 9; this.#id = act.id; }
      this.#t = act.t;
      u = at(g, act, act.t);
      // while the hand gives the lantern to the hook, its path waits, then catches up twice as fast: from the hook it goes up, not through the lantern
      this.#late = clamp(this.#late + (g.hand === 'free' && !home && (!hung || near > 0.35) ? dt : -dt), 0, Math.min(0.2, act.t));
      // doesn't start near the very end: only the hand would flash by
      on = !busy && (g.loop !== undefined || act.t < act.total - (this.arm[0] > 0.02 ? 0.1 : 0.2));
      const way = gestureTrack(act.id); sample(this.#to, way, u);
      if (this.#late > 0) { sample(this.#slow, way, at(g, act, act.t - this.#late)); for (let c = C.left; c < C.spin; c++) this.#to[c] = this.#slow[c]; }
      if (this.#since < SWAP) mixState(this.state, this.#from, this.#to, smooth(0, SWAP, this.#since)); else this.state.set(this.#to);
    } else { this.#id = ''; this.#late = 0; }
    this.free = on && g!.hand === 'free';
    // with a lantern the gesture waits until it returns to the palm: an empty hand doesn't go up
    const arm = on && (g!.hand === 'free' || (!home && !hung)) ? 1 : 0;
    ease2(this.arm, arm, arm ? IN : OUT, dt); ease2(this.trunk, on ? (striking ? 0.35 : 1) : 0, on ? IN : OUT, dt);
    const take = this.free && g!.item !== undefined && u < g!.item && hung && near < 0.7;
    this.grab[0] = clamp(this.grab[0] + (take ? dt : -dt) / GRAB);
  }
  /** Add the gesture to torso and head. still: how much the hero is standing; running, legs drive the hips. */
  dress(o: State, still: number): void {
    const s = this.state, w = this.trunk[0]; if (w === 0) return;
    for (let c = 0; c < C.right; c++) o[c] += (s[c] - REST[c]) * w * (c < C.lean ? still : 0.7 + 0.3 * still);
    o[C.blink] = Math.max(o[C.blink], s[C.blink] * w);
  }
  /** Where the gesture wants the feet: addition to the standing spots. */
  stand(home: Float32Array, still: number): void { const w = this.trunk[0] * still; if (w > 0) for (let c = 0; c < 6; c++) home[c] += (this.state[C.stand + c] - home[c]) * w; }
}

/** Hit on the hero: a jolt the torso plays over any motion. */
export class Sting {
  /** Sideways and forward tilt, their speeds and strength not yet given. */
  readonly #n = new Float64Array(6);
  reset(): void { this.#n.fill(0); }
  /** x, z: where it pushed, hero axes; power 0…1. */
  add(x: number, z: number, power: number, soft = 1): void {
    const n = this.#n, l = Math.sqrt(x * x + z * z) || 1, k = soft * (0.42 + 0.58 * clamp(power)) * KICK * Math.max(0.35, 1 - Math.sqrt(n[0] * n[0] + n[1] * n[1]) / 0.9); // consecutive hits don't stack without limit
    n[4] += (x / l) * k; n[5] += (z / l) * k;
  }
  step(dt: number): void {
    const n = this.#n, subs = Math.ceil(dt / 0.004), h = dt / subs;
    for (let i = 0; i < subs; i++) for (let c = 0; c < 2; c++) { const f = n[4 + c] * PUSH * h; n[4 + c] -= f; n[2 + c] += f - (n[c] * SPRING * SPRING + n[2 + c] * 2 * 0.62 * SPRING) * h; n[c] += n[2 + c] * h; }
  }
  /** Current strength 0…1: it makes the hero squint and throw up hands. */
  get power(): number { const n = this.#n; return Math.min(1, Math.sqrt(n[0] * n[0] + n[1] * n[1]) / 0.45); }
  dress(o: State, still: number): void {
    const n = this.#n, cap = 1 / Math.sqrt(1 + (n[0] * n[0] + n[1] * n[1]) / 0.3), x = n[0] * cap, z = n[1] * cap, p = this.power; if (p < 1e-3) return;
    o[C.lean] += z; o[C.lean + 1] += x * 0.5; o[C.lean + 2] -= x * 0.8;
    // head lags: chin to chest from a front hit, nape back from a hit in the back
    o[C.head] -= z * 0.75; o[C.head + 2] += x * 0.4; o[C.head + 1] += x * 0.4;
    const k = 0.06 + 0.16 * still; // running, legs hold the hips
    o[C.hips] += x * k; o[C.hips + 1] -= p * (0.03 + 0.07 * still); o[C.hips + 2] += z * k;
    o[C.blink] = Math.max(o[C.blink], smooth(0.2, 0.6, p));
  }
}
const KICK = 36, PUSH = 24, SPRING = 13;
