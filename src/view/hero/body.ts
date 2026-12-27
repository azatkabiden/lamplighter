// Living hero: place, speed and motion give the skeleton pose. Knows neither rendering nor the game, so it is tested without a browser.
import { Body, Chain, rest, type Capsule } from '../anim/chain.ts';
import { aim, basis, joint, toLocal, type Basis } from '../anim/ik.ts';
import { euler, fromMatrix, multiply, pose, reset, skeleton, solve, turn, world, type Pose, type World } from '../anim/skeleton.ts';
import { clamp, cross, direction, dot, ease, from, lerp, matrix, mix, norm, perp, put, quat, smooth, span, sub, vec, wrap, type Vec } from '../anim/vec.ts';
import type { Arm } from './arm.ts';
import { Arms } from './arms.ts';
import type { Guard } from './avoid.ts';
import { GESTURES, Over, Sting } from './gestures.ts';
import { HOOK, HOOK_DIR } from './lamp.ts';
import { ankle, feet, renew, step, type Feet, type Foot } from './feet.ts';
import { SHAPES, type Shape } from './hands.ts';
import { common, moveOf, OPEN, type Move } from './moves.ts';
import { ANKLE, B, BONES, HIP, KNEE, REST, TOE } from './rig.ts';
import { apart, follow, blank, C, mixState, sample, state, torso, type State } from './track.ts';

export const RIG = skeleton(BONES);
/** What the hero is doing now. t seconds since start, touch when contact, total whole motion. */
export type Act = { id: string; t: number; touch: number; total: number };
export type HeroInput = { x: number; y?: number; z: number; /** Facing: 0 along +Z, grows toward +X. */ face: number; vx: number; vz: number; act: Act | null; /** Gesture over the motion (gestures.ts): potion, artifact, flash, object under E. */ over?: Act | null; /** Where the hero rolls or falls, if not forward. */ dash?: number; wind?: ArrayLike<number> };
/** Item in the world: position and rotation (quaternion). */
export type Held = { readonly at: Vec; readonly turn: Vec };

const c3 = (a: ArrayLike<number>, b: ArrayLike<number>): Vec => cross(vec(), from(a), from(b)), s3 = (a: ArrayLike<number>, b: ArrayLike<number>): Vec => sub(vec(), from(a), from(b)), sideOf = (v: ArrayLike<number>, s: number): Vec => vec(v[0] * s, v[1], v[2]);
const LEN = { thigh: Math.hypot(...s3(KNEE, HIP)), shin: Math.hypot(...s3(ANKLE, KNEE)) };
type Limb = { up: Basis; low: Basis; palm: Vec[] };
const armRest = (s: 1 | -1): Limb => { const u = sideOf(REST.u, s), f = sideOf(REST.f, s), n = c3(u, f); return { up: basis(u, n), low: basis(f, n), palm: [sideOf(REST.X, s), sideOf(REST.Y, s), sideOf(REST.Z, s)] }; };
const legRest = (s: 1 | -1): Limb => { const u = s3(sideOf(KNEE, s), sideOf(HIP, s)), f = s3(sideOf(ANKLE, s), sideOf(KNEE, s)), n = c3(u, f); return { up: basis(u, n), low: basis(f, n), palm: [] }; };

const bone = (n: string): number => B[n], cap = (a: string, at: ArrayLike<number>, b: string, to: ArrayLike<number>, r: number): Capsule => ({ a: bone(a), from: from(at), b: bone(b), to: from(to), r });
const both = (f: (n: (b: string) => string, m: (p: readonly number[]) => Vec) => Capsule[]): Capsule[] => (['L', 'R'] as const).flatMap((s) => f((b) => `${b}.${s}`, (p) => sideOf(p, s === 'L' ? 1 : -1)));
/** Body for cloth and item checks. Order matters: cloth refers to indices. */
export const CAPSULES: readonly Capsule[] = [
  cap('chest', [-0.1, 1.03, 0], 'chest', [0.1, 1.03, 0], 0.165), cap('spine', [0, 0.95, 0], 'hips', [0, 0.74, 0], 0.185), cap('hips', [-0.05, 0.6, 0], 'hips', [0.05, 0.6, 0], 0.235), cap('head', [0, 1.45, -0.02], 'head', [0, 1.5, -0.06], 0.29),
  ...both((n, m) => [cap(n('thigh'), m(HIP), n('thigh'), m(KNEE), 0.105), cap(n('shin'), m(KNEE), n('shin'), m(ANKLE), 0.1), cap(n('foot'), m(ANKLE), n('foot'), m([ANKLE[0] + 0.03, 0.08, 0.14]), 0.09), cap(n('arm'), m(REST.shoulder), n('arm'), m(REST.elbow), 0.105), cap(n('fore'), m(REST.elbow), n('fore'), m(REST.wrist), 0.095)]),
];
/** The cloak is also obstructed by the belt bag. */
const UNDER: readonly Capsule[] = [...CAPSULES, cap('bag', [0.27, 0.6, 0.06], 'bag', [0.23, 0.6, 0.18], 0.09)];
const LEGS = [4, 5, 6, 9, 10, 11], TRUNK = [0, 1, 2, 3], HOOD_TAIL = vec(0.02, 1.63, -0.36);
const SIDES = ['L', 'R'] as const, HIPS = { L: sideOf(HIP, 1), R: sideOf(HIP, -1) };
const FLESH = { L: { leg: [bone('thigh.L'), bone('shin.L'), bone('foot.L')], fist: [bone('fingers.L'), bone('tips.L'), bone('thumb.L')], arm: [bone('clav.L'), bone('arm.L'), bone('fore.L'), bone('twist.L'), bone('hand.L')] }, R: { leg: [bone('thigh.R'), bone('shin.R'), bone('foot.R')], fist: [bone('fingers.R'), bone('tips.R'), bone('thumb.R')], arm: [bone('clav.R'), bone('arm.R'), bone('fore.R'), bone('twist.R'), bone('hand.R')] } } as const;

const CALM_WIND = vec(0.5, 0, -0.3);
/** How far apart the torsos of two poses are: the largest difference of hips and angles. */
const bend = (a: State, b: State): number => { let d = Math.abs(a[C.free] - b[C.free]); for (let c = 0; c < C.right; c++) d = Math.max(d, Math.abs(a[c] - b[c])); return d; };
/** Seconds of torso transition per unit of difference. */
const SLACK = 0.3;
/** Arms don't transition between motions faster than this, s. */
const ARMS_FADE = 0.24, EASE = 0.14;
/** How long the speed of a cut-off motion takes to die, s. */
const COAST = 0.03;
/** Hips don't sit ahead of time faster than this, m/s. */
const SIT = 1.6;
/** Roll right after a hurried swap: arms gather to the body within this, s. Found by brute force: slower and the ground catches them, faster and they cut through the head. */
const GATHER = 0.08;
/** Arms don't move from item to item faster than this, s. */
export const SWAP = 0.18;
export class Hero {
  readonly pose: Pose = pose(RIG); readonly world: World = world(RIG); readonly body = new Body(CAPSULES); readonly #under = new Body(UNDER);
  readonly state: State = state();
  readonly feet: Feet = feet();
  /** Armor hat, if any: hat.ts. */
  hat: Body | null = null;
  readonly arms = new Arms(); readonly left: Arm = this.arms.left; readonly right: Arm = this.arms.right;
  /** Weapon in the right hand, lantern in the left or on the hook. */
  readonly weapon: Held = { at: vec(), turn: quat() }; readonly lantern: Held = { at: vec(), turn: quat() };
  /** Item in the left hand when the lantern is on the hook: second dagger, bow. Y along the grip, X toward the fingers. */
  readonly offhand: Held = { at: vec(), turn: quat() };
  /** Belt hook. */
  readonly rack: Held = { at: vec(), turn: quat() };
  /** Lantern on the hook. */
  get hung(): boolean { return this.arms.lamp.hung; }
  /** Left hand is free of the lantern and holds its own weapon. */
  get armed(): boolean { return this.arms.lamp.hung && this.arms.lamp.n[0] < 0.02 && this.over.arm[0] < 0.05; }
  /** Gesture item in the left hand: flask, artifact. Same position, offhand. */
  get holding(): boolean { return this.over.holds; }
  /** Gesture over the motion and jolt from a hit. */
  readonly over = new Over(); readonly sting = new Sting();
  /** Second grip point on the handle, m from the first. */
  second = 0.3; #hold = 0.3;
  /** Where the palm is on the grip now: it slides to the new item's point. */
  get hold(): number { return this.#hold; }
  /** Time since weapon swap, s: the new item grows in the fist, and arms move to its grip without a jerk. */
  since = 9;
  /** A shot or hit swapped the item: the hand takes it this same frame, the lantern flies over on its own. Set by makeWearer after take. */
  rush = false; #hasty = false; #gather = false;
  /** Extreme points of weapon and lantern: items go around body and ground by them. */
  weaponGuard: Guard | null = null; lanternGuard: Guard | null = null; offhandGuard: Guard | null = null; itemGuard: Guard | null = null;
  leftShape: Shape = SHAPES.bail; rightShape: Shape = SHAPES.grip;
  /** Stance between hits. */
  idle: string;
  /** Model position and rotation: [x, y, z, sin, cos]. */
  readonly root = Float64Array.of(0, 0, 0, 0, 1);
  face = 0;
  readonly #from: State = state(); readonly #to: State = state(); /** Start of a new motion: how far the previous pose is from it. */ readonly #start: State = state(); #near = 0; readonly #home = new Float32Array(6);
  /** Speed of the previous pose: a cut-off hit doesn't freeze solid but burns out in a few hundredths of a second. */
  #quick = false; readonly #speed: State = state(); readonly #rate: State = state(); readonly #past: State = state();
  #again = false;
  #act = ''; #move: Move; #ache = 9; #calm = 0; readonly #gaze = new Float64Array(5); readonly #look: Act = { id: 'look', t: 0, touch: GESTURES.look.touch, total: GESTURES.look.total }; #since = 9; #fade = 0.01; #time = 0; #still = 0; #fresh = true; #drop = 0; /** Distance from a lying body to the ground: legs don't pull it lower. */ #clear = 9; #blink = 2;
  /** Lantern pendulum: palm in world, angle, speed, previous palm speed. */
  readonly #sway = new Float64Array(5);
  /** Previous frame's input: it replaces corrupted numbers. */
  readonly #seen: HeroInput = { x: 0, y: 0, z: 0, face: 0, vx: 0, vz: 0, act: null, over: null, dash: undefined, wind: CALM_WIND };
  readonly #wind = vec();
  readonly #rest = { L: { arm: armRest(1), leg: legRest(1) }, R: { arm: armRest(-1), leg: legRest(-1) } };
  readonly #soft: readonly Chain[];

  /** Projectile with the weapon: bomb in the sling, disc in the palm. Changed by Drive. */
  loaded = true;
  /** The whole item is thrown: while it flies the palm is empty and nothing needs to avoid the body. */
  whole = false;
  constructor(idle = 'hammer.idle') {
    this.idle = idle;
    this.#move = moveOf(idle);
    const trunk = [0, 1, 2];
    this.#soft = [
      new Chain(RIG, { bones: ['hood1', 'hood2'], tip: [0.05, 1.415, -0.465], stiff: 150, damp: 7, weight: 5, sail: 0.7, r: 0.05, against: [0, 3], limit: 0.7 }),
      new Chain(RIG, { bones: ['scarf1', 'scarf2'], tip: [0.2, 0.765, 0.35], stiff: 90, damp: 5, weight: 9, sail: 1.1, r: 0.14, flat: true, against: [...trunk, 4, 9], limit: 0.8, follow: 0.5 }),
      new Chain(RIG, { bones: ['scarfB'], tip: [0.076, 0.86, 0.33], stiff: 90, damp: 6, weight: 9, sail: 0.9, r: 0.14, flat: true, against: trunk, limit: 0.7, follow: 0.5 }),
      new Chain(RIG, { bones: ['bag'], tip: [0.29, 0.5, 0.05], stiff: 170, damp: 8, weight: 4, sail: 0, r: 0.05, against: [4], limit: 0.4 }),
      new Chain(RIG, { bones: ['cloak2', 'cloak3', 'cloak4'], tip: [0, 0.2, -0.45], stiff: 70, damp: 7.5, weight: 11, sail: 0.9, r: 0.06, against: [...trunk, ...LEGS, 14, 7, 12], fat: [0, 0, 0, ...LEGS.map((_, i) => (i % 3 ? 0.09 : 0.14)), 0.09], limit: 1.0, follow: 0.6, wide: true, hem: [[-0.56, 0.18, -0.14], [0.56, 0.18, -0.12], [-0.22, 0.18, -0.46], [0.22, 0.18, -0.46]] }),
    ];
  }
  /** Teleport to a new place: everything remembered between frames starts over. Cures any state. */
  teleport(): void {
    this.#fresh = true; this.#act = ''; this.#since = 9; this.#still = 0; this.#drop = 0; this.#blink = 2;
    if (!Number.isFinite(this.#time)) this.#time = 0;
    this.#sway.fill(0); this.arms.reset(); this.over.reset(); this.sting.reset(); this.#ache = 9; this.#calm = 0; this.#gaze.fill(0); blank(this.state);
    renew(this.feet);
    for (let k = 0; k < this.#soft.length; k++) this.#soft[k].reset();
  }
  /** Remember the input, skipping corrupted numbers. */
  #read(i: HeroInput): HeroInput {
    const o = this.#seen, a = i.act;
    if (Number.isFinite(i.x)) o.x = i.x; if (Number.isFinite(i.z)) o.z = i.z; if (Number.isFinite(i.face)) o.face = i.face;
    o.y = Number.isFinite(i.y) ? i.y : 0; o.vx = Number.isFinite(i.vx) ? i.vx : 0; o.vz = Number.isFinite(i.vz) ? i.vz : 0;
    o.dash = Number.isFinite(i.dash) ? i.dash : undefined;
    const b = i.over; o.act = a && Number.isFinite(a.t + a.touch + a.total) ? a : null; o.over = b && Number.isFinite(b.t + b.touch + b.total) ? b : null;
    // a gesture fed as a motion plays over the stance
    if (o.act && GESTURES[o.act.id]) { o.over = o.act; o.act = null; }
    if (o.act?.id === 'hurt') { if (o.act.t < this.#ache) this.hurt(-Math.sin(o.face), -Math.cos(o.face), 0.3); this.#ache = o.act.t; o.act = null; } else this.#ache = 9;
    const w = i.wind; o.wind = w && Number.isFinite(w[0] + w[1] + w[2]) ? w : CALM_WIND;
    return o;
  }

  /** Hit on the hero: where it pushed in the world and strength 0…1. The torso plays it over any motion, controls don't wait. */
  hurt(dirX: number, dirZ: number, power: number): void { // own hit or fall already move the torso: weaker jolt
    if (!Number.isFinite(dirX + dirZ + power)) return;
    const s = Math.sin(this.face), c = Math.cos(this.face); this.sting.add(dirX * c - dirZ * s, dirX * s + dirZ * c, power, this.#seen.act ? 0.55 : 1); this.#calm = 0;
  }
  /** dt = 0 is pause: the pose doesn't change. */
  update(input: HeroInput, dt: number): void {
    if (!(dt > 0 && dt < Infinity)) { if (!this.#fresh) return; dt = 1 / 60; }
    if (this.#fresh) this.teleport();
    dt = Math.min(dt, 0.1);
    this.#frame(this.#read(input), dt);
    // shouldn't happen, but one corruption doesn't stay forever
    let sum = 0; const w = this.world; for (let k = 0; k < w.length; k++) sum += w[k];
    if (!Number.isFinite(sum + this.weapon.at[0] + this.lantern.turn[0])) { this.teleport(); this.#frame(this.#seen, dt); }
  }
  #frame(i: HeroInput, dt: number): void {
    const s = this.state, w = this.world, p = this.pose, x = this.arms;
    this.#time += dt; this.#since += dt; this.since += dt;
    // ───── motion: from the frozen pose smoothly to the track
    const toward = i.act?.id === 'down' && i.dash !== undefined && Math.abs(wrap(i.dash - i.face)) < Math.PI / 2, id = toward ? 'fall' : i.act ? i.act.id : this.idle, begun = i.act ? i.act.t : 0;
    const turned = id !== this.#act || (i.act !== null && begun < this.#still - 1e-6);
    if (turned) {
      this.#again = id === this.#act; // same hit again: arms are already in front, a detour through the open pose is needless
      this.#from.set(s); const keep = this.#quick && !id.endsWith('dodge') ? 1 : 0; for (let c = 0; c < C.size; c++) this.#speed[c] = this.#rate[c] * keep; this.#from[C.roll] = s[C.roll] > 2 ? s[C.roll] - Math.PI * 2 : s[C.roll]; this.#act = id; // more than a third of a turn: finish turning forward instead of unwinding back
      this.#move = moveOf(id, this.idle.slice(0, this.idle.indexOf('.'))); if (i.act) this.#quick = !!this.#move.quick; this.#since = i.act ? Math.min(begun, dt) : 0;
      this.#fade = this.#fresh ? 0.001 : i.act ? Math.min(this.#move.fade ?? 0.14, Math.max(0.05, i.act.touch * 0.55)) : i.over ? 0.18 : 0.26; // a gesture hurries leaving the hit
    }
    // item just changed: their stances differ, even a hurried shot lets the arms arrive
    if (this.rush) this.#hasty = true;
    // roll right after a swap: ground is near, arms gather to the body at its pace
    if (turned) this.#gather = false; if (turned && this.#hasty && id.endsWith('dodge')) { this.#gather = true; this.#hasty = false; this.since = SWAP * 2; }
    if (turned && this.#hasty) this.#fade = Math.max(this.#fade, SWAP);
    else if (turned && !this.#fresh && this.since < SWAP) this.#fade = Math.max(this.#fade, i.act && i.act.id !== 'shoot' && !i.act.id.endsWith('.shoot') ? Math.min(SWAP, i.act.touch * 0.8) : SWAP);
    this.#still = begun;
    const a = i.act, u = a ? (a.t < a.touch ? a.t / Math.max(1e-3, a.touch) - 1 : (a.t - a.touch) / Math.max(1e-3, a.total - a.touch)) : 0;
    sample(this.#to, this.#move.track, clamp(u, -1, 1));
    if (this.#move.solo) lefty(this.#to, moveOf(this.idle).track.states[0]);
    if (turned && this.#move.solo) this.#fade = Math.max(this.#fade, Math.min(0.2, SLACK * bend(this.#from, this.#to)));
    else if (turned && i.act) this.#fade = Math.max(this.#fade, Math.min(0.24, 0.1 * Math.abs(this.#from[C.roll])));
    if (turned) { this.#start.set(this.#to); this.#near = this.#to[C.fling] > 0 ? 0 : 1 - smooth(0.15, 0.6, apart(this.#from, this.#to)); }
    // from a pose near the start the arms move with the new motion, otherwise a fast hit outruns the transition and the arm catches up with a jerk
    if (this.#near > 0) follow(this.#from, this.#to, this.#start, this.#near);
    if (this.#since < 0.3 && !this.#fresh) { const g = Math.exp(-this.#since / COAST) * dt; for (let c = 0; c < C.spin + 1; c++) this.#from[c] += this.#speed[c] * g; }
    const k = smooth(0, 1, this.#since / this.#fade), arms = this.#fade < 0.01 ? k : smooth(0, 1, this.#since / (this.#hasty ? SWAP : this.#gather ? GATHER : Math.max(this.#fade, this.#move.arms ?? ARMS_FADE)));
    if (arms < 1 && !this.#fresh) mixState(s, this.#from, this.#to, k, arms, this.#again ? null : OPEN); else s.set(this.#to);
    { const v = this.#rate, p = this.#past; for (let c = 0; c <= C.spin; c++) { const d = s[c] - p[c]; v[c] = this.#fresh || Math.abs(d) > 0.6 ? 0 : d / dt; p[c] = s[c]; } }
    // ───── lantern: for two-handed kinds it is always on the hook, and in roll and fall stays where it was
    const home = moveOf(this.idle).track.states[0][C.hook] > 0.5, lamp = x.lamp;
    if (this.#fresh) lamp.reset(home); x.own = home; if (turned) { const other = common(id, this.idle.slice(0, this.idle.indexOf('.'))); x.foreign = home && !this.#move.solo && other; x.led = home && !other; }
    if (this.since > SWAP * 2) this.#hasty = false;
    if (this.rush) { this.rush = false; const hook = home || this.#to[C.hook] > 0.5; if (!this.#fresh) { if (home) this.over.reset(); if (hook && !lamp.hung) x.toss(); else if (!hook && lamp.hung) x.fetch(); } }
    // ───── gesture: left hand is free unless a hit occupies it
    const v = this.over; this.#idle(i, dt);
    const g = i.over ?? (this.#look.t > 0 ? this.#look : null);
    v.step(g, i.act !== null && (home ? !this.#move.solo : !!this.#move.busy), i.act !== null, home, lamp.hung, lamp.n[0], dt); this.sting.step(dt);
    // a new item has its own second point: a hand not yet off the grip slides to it
    this.#hold = x.tie[0] === 0 || this.#fresh ? this.second : this.#hold + clamp(this.second - this.#hold, -1.5 * dt, 1.5 * dt);
    x.step(this.#move.keep || (this.#move.solo && !v.free && !this.#hasty) ? lamp.hung : home || v.free || this.#to[C.hook] > 0.5, !!this.#move.keep && this.#to[C.fling] > 0, v.arm[0] > 0.02 ? 0 : this.#to[C.second], this.#hold, dt, v.free ? 4 : this.#hasty ? 2.5 : 1);
    // ───── place
    const thrown = id === 'fall' || id === 'down', dashing = i.dash === undefined ? 0 : thrown ? smooth(0, 0.12, this.#since) * (1 - smooth(0.2, 0.9, u)) : s[C.roll] !== 0 ? smooth(0, 0.08, this.#since) : 0, face = i.face + (dashing ? wrap(i.dash! - i.face + (id === 'down' ? Math.PI : 0)) * dashing : 0);
    this.face = face; x.thrown = thrown; x.rush = this.#hasty; x.swap = this.#hasty ? 0 : 1 - smooth(0.8, 2, this.since / SWAP);
    this.root[0] = i.x; this.root[1] = i.y ?? 0; this.root[2] = i.z; this.root[3] = Math.sin(face); this.root[4] = Math.cos(face);
    const h = this.#home, st = C.stand; for (let c = 0; c < 6; c++) h[c] = s[st + c]; v.stand(h, 1 - this.feet.walk);
    step(this.feet, i.x, i.z, face, i.vx, i.vz, h, 0, dt);
    // ───── body
    this.#dress(s);
    reset(p); torso(this.#to, p, RIG);
    this.#tumble(s);
    solve(RIG, p, w, 0, RIG.index.head + 1);
    this.#ground(s);
    this.#legs(s, dt);
    this.#faceAndFingers(s, dt);
    solve(RIG, p, w);
    this.#arms(s, dt);
    solve(RIG, p, w);
    this.body.update(RIG, w);
    this.#cloth(i, dt);
    solve(RIG, p, w);
    this.#fresh = false;
  }

  /** Over the track: breathing, step, lean into running. Result in #to. */
  #dress(s: State): void {
    const o = this.#to, f = this.feet, calm = (1 - f.walk) * (1 - s[C.free]), go = f.walk * (1 - s[C.free]), t = this.#time, beat = f.phase * Math.PI * 4, sway = Math.sin(f.phase * Math.PI * 2), run = f.run, way = f.way, act = 1 - 0.6 * s[C.hit], yaw = f.hipYaw * (1 - Math.max(TW * this.arms.bound[0], s[C.fling])); // when both hands are on the grip, hips follow the torso: otherwise they'd carry the lantern under the arms
    o.set(s);
    const breath = Math.sin(t * 1.9);
    o[C.hips + 1] += calm * (breath * 0.005 - 0.004) + go * (mix(-0.012, -0.05, run) - Math.cos(beat - 0.7) * mix(0.012, 0.032, run));
    o[C.hips] += calm * Math.sin(t * 0.8) * 0.006 + go * sway * 0.018;
    o[C.hipTurn + 1] += yaw + go * sway * 0.1 * way;
    o[C.hipTurn + 2] += go * sway * 0.045;
    const bow = go * way * (1 - 0.8 * this.over.trunk[0]); // runs straighter with a gesture: otherwise the flask doesn't reach the mouth
    o[C.hipTurn] += bow * mix(0.03, 0.13, run) * Math.cos(yaw);
    o[C.lean + 1] += -yaw * 0.92 - go * sway * 0.2 * way * act;
    o[C.lean] += calm * breath * 0.012 + bow * mix(0.02, 0.1, run) + go * Math.cos(beat) * 0.02;
    o[C.lean + 2] += -go * sway * 0.05;
    o[C.head] += -bow * mix(0.02, 0.16, run) - calm * breath * 0.008;
    o[C.head + 1] += go * sway * 0.07 * way + calm * this.#gaze[0]; o[C.head] += calm * this.#gaze[1]; o[C.lean + 1] += calm * this.#gaze[0] * 0.22;
    const still = 1 - f.walk; this.over.dress(o, still); this.sting.dress(o, still);
    // arms spring in time with the step
    const jolt = this.sting.power * 0.08; put(SWAY_R, -jolt, go * Math.cos(beat - 1.3) * 0.02 * act + jolt, 0); const one = this.hung ? 0 : go; // only the lantern arm swings
    { const turn = Math.abs(f.hipYaw), near = Math.max(0, -f.hipYaw); put(SWAY_L, one * (turn * 0.04 + near * 0.12) + (this.hung ? 0 : jolt), one * (0.04 + turn * 0.12 + (1 - way) * 0.02 + Math.cos(beat - 1.6) * 0.025), one * (turn * 0.17 + sway * 0.03 * way)); } // when strafing the lantern is ahead of the legs
  }
  /** Idle: the gaze moves around on its own, and in a long idle the hero raises the lantern and looks around. */
  #idle(i: HeroInput, dt: number): void {
    const g = this.#gaze, l = this.#look, quiet = !i.act && !i.over && span(i.vx, i.vz) < 0.1 && this.sting.power < 0.01; // g: turn, tilt, their targets, time until change
    this.#calm = quiet ? this.#calm + dt : 0;
    if (!quiet || this.#calm < 1.2) { g[2] = g[3] = 0; g[4] = 0.6; } else if ((g[4] -= dt) < 0) { const n = (this.#time * 5.17) % 1, m = (this.#time * 3.31) % 1; g[4] = 1.4 + n * 2.6; g[2] = m < 0.35 ? 0 : (n < 0.5 ? -1 : 1) * (0.18 + m * 0.3); g[3] = (m - 0.5) * 0.14; }
    const k = ease(quiet ? 4 : 9, dt); g[0] += (g[2] - g[0]) * k; g[1] += (g[3] - g[1]) * k;
    if (!quiet) l.t = 0; else if (l.t > 0) { l.t += dt; if (l.t > l.total) { l.t = 0; this.#calm = 1.2; } } else if (this.#calm > LONG) l.t = dt;
  }
  /** Roll: the whole body around its middle. */
  #tumble(s: State): void {
    const a = s[C.roll];
    if (!a) return;
    const o = RIG.index.hips * 8, p = this.pose, pivot = 0.5, lift = 0.13 * Math.sin(a / 2) ** 2, y = RIG.rest[1] + p[o + 5] - pivot, z = p[o + 6], c = Math.cos(a), q = Math.sin(a);
    turn(p, o, a, 0, 0);
    p[o + 5] = pivot + lift + y * c - z * q - RIG.rest[1]; p[o + 6] = y * q + z * c;
  }

  /** Lying and rolling the body doesn't sink into the ground: hips rise by the shortfall. */
  #ground(s: State): void {
    this.#clear = 9; if (s[C.free] < 0.02 && !s[C.roll]) return;
    this.body.update(RIG, this.world);
    let low = 9;
    for (let k = 0; k < TRUNK.length; k++) low = Math.min(low, Math.min(this.body.at[k][1], this.body.to[k][1]) - CAPSULES[k].r - (k === 3 ? 0.07 : k === 2 ? 0.055 * clamp(-1.2 * s[C.hipTurn]) : 0)); // lying on the back, hips with coat flaps are thicker than their capsule
    rest(Q, RIG, this.world, RIG.index.head, HOOD_TAIL); low = Math.min(low, Q[1] - 0.1); // hood tail; head with hood is thicker than its capsule
    if (low < 0) { this.pose[RIG.index.hips * 8 + 5] -= low; solve(RIG, this.pose, this.world, 0, RIG.index.head + 1); }
    if (!s[C.roll]) this.#clear = Math.max(0, low);
  }
  /** Where the ankle goes, in hero axes. */
  #goal(f: Foot, out: Vec, s: State): void {
    const root = this.root, free = s[C.free], sin = root[3], cos = root[4];
    ankle(A, f);
    const x = A[0] - root[0], z = A[2] - root[2];
    put(out, x * cos - z * sin, A[1] - root[1], x * sin + z * cos);
    if (free > 0) { const o = C.tuck + (f.side > 0 ? 0 : 4); put(Q, s[o], s[o + 1], s[o + 2]); rest(Q, RIG, this.world, RIG.index.hips, Q); lerp(out, out, Q, free); out[1] = Math.max(out[1], 0.125); }
  }
  #legs(s: State, dt: number): void {
    const w = this.world, p = this.pose, free = s[C.free], hips = RIG.index.hips;
    // hips lower if the leg otherwise can't reach support
    let need = 0, soon = 0;
    for (let e = 0; e < 2; e++) {
      const n = SIDES[e], f = this.feet[n];
      this.#goal(f, G, s);
      rest(H, RIG, w, hips, HIPS[n]);
      const dx = G[0] - H[0], dz = G[2] - H[2], reach = (LEN.thigh + LEN.shin) * 0.995;
      // soft start: hips sit slightly early, not with a jerk when the leg runs out
      // a foot in the air asks the hips to sit as it nears the ground: in a wide stance they don't drop at the moment of contact
      const q = (this.feet.phase + (f.side > 0 ? 0 : 0.5)) % 1, near = !f.up ? 1 : smooth(0.3, 0.95, this.feet.moving ? (q - f.q0) / Math.max(0.05, 1 - f.q0) : f.t / f.time);
      if (near > 0) { const lack = H[1] - G[1] - Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz)); const sit = near * (lack > EASE ? lack : lack > -EASE ? (lack + EASE) ** 2 / (4 * EASE) : 0); if (f.up) soon = Math.max(soon, sit); else need = Math.max(need, sit); }
    }
    need = clamp(need * (1 - free), 0, Math.min(0.22, this.#clear)); soon = !this.#quick || this.#act.endsWith('dodge') ? need : clamp(Math.max(need, soon * (1 - free)), 0, Math.min(0.22, this.#clear)); // no step in a roll, no need to sit early
    this.#drop = Math.max(need, this.#drop + (soon > this.#drop ? Math.min((soon - this.#drop) * ease(45, dt), SIT * dt) : (soon - this.#drop) * ease(14, dt)));
    this.#drop = Math.min(this.#drop, this.#clear); if (this.#drop > 1e-5) { p[hips * 8 + 5] -= this.#drop; solve(RIG, p, w, 0, RIG.index.head + 1); }
    for (let e = 0; e < 2; e++) {
      const n = SIDES[e], f = this.feet[n], r = this.#rest[n].leg, id = FLESH[n].leg, th = id[0], sh = id[1], ft = id[2], yaw = wrap(f.yaw - this.face), tuck = s[C.tuck + (f.side > 0 ? 3 : 7)];
      this.#goal(f, G, s);
      rest(H, RIG, w, hips, HIPS[n]);
      // knee points where the toe does, slightly out
      put(P, Math.sin(yaw) + f.side * 0.12, 0.12, Math.cos(yaw));
      if (free > 0) { put(Q, f.side * 0.18, 0.25, 1); direction(Q, w, hips, Q); lerp(P, P, Q, free); }
      norm(P);
      joint(K, H, G, LEN.thigh, LEN.shin, P);
      for (let k = 0; k < 4 && K[1] < 0.115; k++) { P[1] += (0.115 - K[1]) * 9; norm(P); joint(K, H, G, LEN.thigh, LEN.shin, P); } // knee on the ground, not under it
      sub(U, K, H); sub(F, G, K); cross(N, U, F);
      if (dot(N, N) < 1e-8) cross(N, P, U);
      aim(M, r.up, U, N); toLocal(p, th * 8, M, w, hips); solve(RIG, p, w, th, th + 1);
      // leg shorter than target: foot stays at the leg's end
      aim(M, r.low, F, N); toLocal(p, sh * 8, M, w, th); solve(RIG, p, w, sh, sh + 1);
      // foot: yaw, then toe tilt around its cross axis
      const flat = yaw - f.side * TOE, cy = Math.cos(flat), sy = Math.sin(flat);
      M[0] = cy; M[1] = 0; M[2] = sy; M[3] = 0; M[4] = 1; M[5] = 0; M[6] = -sy; M[7] = 0; M[8] = cy;
      put(Q, Math.cos(yaw), 0, -Math.sin(yaw)); spinAbout(M, Q, free > 0 ? Math.min(f.pitch * (1 - free), clamp((G[1] - 0.115) / 0.225)) : f.pitch); // toe doesn't dig the ground in a roll
      toLocal(p, ft * 8, M, w, sh);
      // near the ground the foot lies flat
      if (free > 0) {
        const o = ft * 8, m = free * smooth(0.22, 0.44, G[1]); euler(TMP, 0, tuck, 0, 0);
        const sg = p[o] * TMP[0] + p[o + 1] * TMP[1] + p[o + 2] * TMP[2] + p[o + 3] * TMP[3] < 0 ? -m : m;
        let l = 0; for (let c = 0; c < 4; c++) { p[o + c] = p[o + c] * (1 - m) + TMP[c] * sg; l += p[o + c] * p[o + c]; }
        l = Math.sqrt(l); for (let c = 0; c < 4; c++) p[o + c] /= l;
      }
    }
  }

  #faceAndFingers(s: State, dt: number): void {
    const p = this.pose;
    this.#blink -= dt;
    if (this.#blink < -0.14) this.#blink = 2.2 + ((this.#time * 7.31) % 1) * 3;
    const shut = Math.max(this.#to[C.blink], this.#blink < 0 ? Math.sin((-this.#blink / 0.14) * Math.PI) : 0);
    // open eyelid is squeezed and hidden behind the eye
    p[bone('lids') * 8 + 7] = mix(0.02, 1, shut); p[bone('lids') * 8 + 6] = -0.07 * (1 - smooth(0, 0.2, shut));
    // left hand: closed on the bail, grip or own weapon, open in between; in a roll an empty one is clenched so fingers don't scrape the ground
    const x = this.arms, l = this.leftShape, own = l === SHAPES.bail || !this.hung ? 0 : (1 - smooth(0.02, 0.3, x.lamp.n[0])) * (1 - this.over.arm[0]), bail = x.lamp.n[2], both = Math.max(smooth(0.8, 0.98, x.both()), this.over.grab[0]), free = SHAPES.loose, soft = 1 - clamp(s[C.fling] * 1.5), b = SHAPES.bail, g = SHAPES.grip;
    this.#curl('L', mix(mix(mix(free.fingers * soft, l.fingers, own), b.fingers, bail), g.fingers, both), mix(mix(mix(free.tips * soft, l.tips, own), b.tips, bail), g.tips, both), mix(mix(mix(free.thumb * soft, l.thumb, own), b.thumb, bail), g.thumb, both));
    const q = this.rightShape; this.#curl('R', q.fingers, q.tips, q.thumb);
  }
  #curl(n: 'L' | 'R', fingers: number, tips: number, thumb: number): void {
    const y = this.#rest[n].arm.palm[1], id = FLESH[n].fist, q = n === 'L' ? -0.5 : 0.5, p = this.pose;
    for (let e = 0; e < 3; e++) { const a = e === 0 ? fingers : e === 1 ? tips : -thumb, o = id[e] * 8, k = Math.sin(a * q); p[o] = y[0] * k; p[o + 1] = y[1] * k; p[o + 2] = y[2] * k; p[o + 3] = Math.cos(a / 2); }
  }

  #arms(s: State, dt: number): void {
    const w = this.world, chest = RIG.index.chest, to = this.#to, x = this.arms, fling = to[C.fling];
    this.body.update(RIG, w);
    x.room.load(this.body, w, chest, RIG.rest, 0);
    x.hat = this.hat !== null;
    if (this.hat) { this.hat.update(RIG, w); x.room.load(this.hat, w, chest, RIG.rest, 0, 15); }
    // hips drive the hook, and arms are solved in chest axes
    rest(this.rack.at, RIG, w, HIPS_BONE, HOOK); this.#inChest(x.hookAt, this.rack.at, true);
    direction(F, w, HIPS_BONE, HOOK_DIR); F[1] *= fling; norm(F); this.#inChest(x.hookDir, F, false); direction(F, w, HIPS_BONE, DOWN); this.#inChest(x.hipsDown, F, false);
    // a hanging lantern doesn't depend on arms: it is placed first, and weapon arms go around it once set
    if (this.hung) this.#lamp(fling, dt);
    x.solve(to, this.whole && !this.loaded ? null : this.weaponGuard, this.lanternGuard, this.holding ? this.itemGuard : this.armed ? this.offhandGuard : null, this.#hold, this.rightShape.thin, this.leftShape.thin * (1 - this.over.grab[0]), this.over, SWAY_R, SWAY_L, dt);
    this.#hand(x.right, 'R'); this.#hand(x.left, 'L');
    chestTurn(CQ, w, chest);
    this.#lift(this.weapon.at, x.right.palm); this.#spin(this.weapon.turn, x.turn);
    this.#lift(this.offhand.at, x.left.palm);
    const l = x.left, X = l.x, Y = l.y; cross(F, X, Y);
    M[0] = X[0]; M[1] = Y[0]; M[2] = F[0]; M[3] = X[1]; M[4] = Y[1]; M[5] = F[1]; M[6] = X[2]; M[7] = Y[2]; M[8] = F[2]; fromMatrix(TMP, 0, M); this.#spin(this.offhand.turn, TMP);
    if (!this.hung) this.#lamp(fling, dt);
    const sin = this.root[3], cos = this.root[4]; rest(L, RIG, w, HIPS_BONE, HOOK); put(this.rack.at, L[0] * cos + L[2] * sin + this.root[0], L[1] + this.root[1], -L[0] * sin + L[2] * cos + this.root[2]); chestTurn(CQ, w, HIPS_BONE); this.#spin(this.rack.turn, ONE);
  }
  /** Lantern: place, swing and rotation. */
  #lamp(fling: number, dt: number): void {
    const w = this.world, chest = RIG.index.chest, x = this.arms, z = this.#sway;
    chestTurn(CQ, w, chest);
    // ───── pendulum: world acceleration of palm or hook across the handle tilts the body
    x.attach(); this.#lift(A, x.lampAt);
    direction(F, w, chest, x.axis); const sin = this.root[3], cos = this.root[4], fx = F[2] * cos - F[0] * sin, fz = -F[2] * sin - F[0] * cos;
    if (this.#fresh || x.lamp.fly[0] > 0) { z[0] = A[0]; z[1] = A[2]; z[2] = z[3] = z[4] = 0; }
    const n = Math.ceil(dt / 0.0125), h = dt / n, top = this.hung ? 0.3 : 0.42, drive = ((A[0] - z[0]) * fx + (A[2] - z[1]) * fz) / dt, kick = ((drive - z[4]) / dt) * 0.9;
    z[0] = A[0]; z[1] = A[2]; z[4] = drive;
    for (let k = 0; k < n; k++) { z[3] = clamp(z[3] + (-z[2] * 34 - z[3] * (this.hung ? 7 : 3.4) - kick * (this.hung ? 0.6 : 1)) * h, -7, 7); z[2] = clamp(z[2] + z[3] * h, -top, top); }
    x.setLamp(this.lanternGuard, fling, z[2], dt);
    this.#lift(this.lantern.at, x.lampAt); this.#spin(this.lantern.turn, x.lampTurn);
  }
  /** From hero axes to chest axes: point or direction. */
  #inChest(o: Vec, p: Vec, point: boolean): void {
    const w = this.world, t = RIG.index.chest * 12, r = RIG.index.chest * 3, x = p[0] - (point ? w[t + 3] : 0), y = p[1] - (point ? w[t + 7] : 0), z = p[2] - (point ? w[t + 11] : 0);
    for (let k = 0; k < 3; k++) o[k] = w[t + k] * x + w[t + 4 + k] * y + w[t + 8 + k] * z + (point ? RIG.rest[r + k] : 0);
  }
  /** Arm bones from the solution in chest axes. */
  #hand(a: Arm, n: 'L' | 'R'): void {
    const p = this.pose, w = this.world, chest = RIG.index.chest, r = this.#rest[n].arm, id = FLESH[n].arm, cl = id[0], up = id[1], fo = id[2], tw = id[3], ha = id[4];
    // clavicle
    const o = cl * 3; put(U, RIG.rest[o], RIG.rest[o + 1], RIG.rest[o + 2]); sub(F, a.shoulder, U); put(Q, a.side * REST.shoulder[0] - U[0], REST.shoulder[1] - U[1], REST.shoulder[2] - U[2]);
    norm(F); norm(Q); cross(N, Q, F); const wq = 1 + dot(Q, F), l = 1 / Math.sqrt(dot(N, N) + wq * wq), c = cl * 8; p[c] = N[0] * l; p[c + 1] = N[1] * l; p[c + 2] = N[2] * l; p[c + 3] = wq * l;
    solve(RIG, p, w, cl, cl + 1);
    sub(U, a.elbow, a.shoulder); sub(F, a.wrist, a.elbow); cross(N, U, F);
    if (dot(N, N) < 1e-8) cross(N, a.y, F);
    dirOut(U, w, chest); dirOut(F, w, chest); dirOut(N, w, chest);
    aim(M, r.up, U, N); toLocal(p, up * 8, M, w, cl); solve(RIG, p, w, up, up + 1);
    // forearm itself takes part of the wrist twist, the cuff takes the rest
    direction(X, w, chest, a.x); direction(Y, w, chest, a.y); direction(Z, w, chest, a.z);
    aim(M, r.low, F, N);
    norm(F);
    turnTo(T, M, r.palm[1]); perp(T, T, F); perp(E, Y, F);
    cross(K, T, E); const ang = Math.atan2(dot(K, F), dot(T, E));
    spinAbout(M, F, ang * 0.35); toLocal(p, fo * 8, M, w, up); solve(RIG, p, w, fo, fo + 1);
    spinAbout(M, F, ang * 0.65); toLocal(p, tw * 8, M, w, fo); solve(RIG, p, w, tw, tw + 1);
    const m = r.palm; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = X[i] * m[0][j] + Y[i] * m[1][j] + Z[i] * m[2][j];
    toLocal(p, ha * 8, M, w, tw); solve(RIG, p, w, ha, ha + 1);
  }

  #cloth(i: HeroInput, dt: number): void {
    const v = span(i.vx, i.vz), t = this.#time, gust = Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4, wd = i.wind!, W = this.#wind, k = 1 + gust * 0.6;
    // oncoming air lifts the cloak, gusts stir it
    put(W, wd[0] * k - i.vx * 2.3 + Math.sin(t * 9) * v * 0.35, wd[1] + v * 0.35 + Math.sin(t * 11) * v * 0.3, wd[2] * k - i.vz * 2.3 + Math.cos(t * 8) * v * 0.35);
    this.#soft[4].loose = 0.9 * this.state[C.free];
    this.#soft[4].lying = this.state[C.roll] ? 0 : this.state[C.free];
    const n = this.#soft.length - 1;
    for (let c = 0; c < n; c++) this.#soft[c].step(this.pose, this.world, this.body, this.root, W, dt, 0.03 + 0.09 * this.state[C.free]); // lying, the scarf end and hood tail are thicker than their bone
    this.#under.update(RIG, this.world);
    this.#soft[n].step(this.pose, this.world, this.#under, this.root, W, dt, 0.03 + (0.14 + 0.12 * clamp(-this.state[C.hipTurn])) * this.state[C.free]); // on the back the cloth is pinned under the body and thicker
  }
  /** Point and rotation from chest axes to world. */
  #lift(out: Vec, p: ArrayLike<number>): void { const r = this.root, s = r[3], c = r[4]; rest(L, RIG, this.world, RIG.index.chest, p); put(out, L[0] * c + L[2] * s + r[0], L[1] + r[1], -L[0] * s + L[2] * c + r[2]); }
  #spin(out: Vec, q: Vec): void { const s = Math.sin(this.face / 2), c = Math.cos(this.face / 2); multiply(SQ, 0, CQ, 0, q, 0); const x = SQ[0], y = SQ[1], z = SQ[2], w = SQ[3]; out[0] = c * x + s * z; out[1] = c * y + s * w; out[2] = c * z - s * x; out[3] = c * w - s * y; }
}
/** Where the bottom of the hanging lantern is carried in a roll, hip axes: down and slightly out, past the thigh. */
const TW = 0.75;
/** How long to stand before long idle, s. */
const LONG = 9;
/** Left arm and all its stuff stays from the stance. */
function lefty(o: State, idle: State): void { for (let c = C.left; c < C.spin; c++) o[c] = idle[c]; o[C.second] = idle[C.second]; o[C.hook] = idle[C.hook]; }
const HIPS_BONE = RIG.index.hips, DOWN = vec(0.6, -1, 0.6);

const SWAY_R = vec(), SWAY_L = vec(), A = vec(), E = vec(), F = vec(), G = vec(), H = vec(), K = vec(), L = vec(), N = vec(), P = vec(), Q = vec(), T = vec(), U = vec(), X = vec(), Y = vec(), Z = vec(), M = matrix(), O = matrix(), TMP = quat(), CQ = quat(), SQ = quat(), ONE = quat();
const dirOut = (v: Vec, w: World, i: number): Vec => direction(v, w, i, v);
const turnTo = (o: Vec, m: Vec, v: Vec): Vec => put(o, m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]);
/** m = rotation around axis k by angle a, multiplied by m: each column rotates around k. */
function spinAbout(m: Vec, k: Vec, a: number): void {
  const s = Math.sin(a), c = Math.cos(a), t = 1 - c, x = k[0], y = k[1], z = k[2];
  for (let j = 0; j < 9; j++) O[j] = m[j];
  for (let j = 0; j < 3; j++) { const p = O[j], q = O[3 + j], r = O[6 + j], d = (p * x + q * y + r * z) * t; m[j] = p * c + (y * r - z * q) * s + x * d; m[3 + j] = q * c + (z * p - x * r) * s + y * d; m[6 + j] = r * c + (x * q - y * p) * s + z * d; }
}
function chestTurn(out: Vec, w: World, i: number): void { const t = i * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) O[r * 3 + c] = w[t + r * 4 + c]; fromMatrix(out, 0, O); }
