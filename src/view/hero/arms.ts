// Both arms and the items in them. Motion gives joint angles, here they are nudged until everything fits at once: item clear of body and ground,
// fist clear of the head, second palm on the grip, lantern handle level. Each correction is the smallest joint motion. All in chest axes.
import { clamp, matrix, mix, quat, copy, cross, dot, len, lerp, mad, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { fromMatrix, multiply } from '../anim/skeleton.ts';
import { arm, clampJoints, ON, pose, pull, shift, type Arm } from './arm.ts';
import { ARM } from './rig.ts';
import { dent, dentBall, dentOf, Room, type Guard } from './avoid.ts';
import { SHAPES } from './hands.ts';
import { HOOK, HOOK_DIR, Lamp } from './lamp.ts';
import { HAT } from './hat.ts';
import { plan } from './plan.ts';
import type { Over } from './gestures.ts';
import { C, type State } from './track.ts';

/** Body capsule numbers (CAPSULES in body.ts) as bits. Then lantern and hat. */
export const BIT = { hard: 0b00111001111111, trunk: 0b1111, head: 0b1000, /** Shins and feet. */ shins: 0b110001100000, left: 0b110000000, right: 0b11000000000000, lamp: 1 << 14, hat: 0b1111 << 15 } as const;
const ARM_R = 12, ARM_L = 7, LAMP = 14, GAP = 0.012, FIST = 0.105, /** To the ground: open fingers are longer than a fist. */ OPEN_FIST = 0.125, ROUNDS = 24, UPPER_R = 0.105, FORE_R = 0.095;
/** Lantern body under the palm: segment and radius. */
export const LAMP_BODY = [0.36, 0.7, 0.17] as const;

/** Arm correction: how far it moved from the motion. */
class Fix {
  readonly q = quat(); readonly j = new Float64Array(4); readonly #q = quat(); readonly #j = new Float64Array(4);
  clear(): void { this.q[0] = this.q[1] = this.q[2] = 0; this.q[3] = 1; this.j.fill(0); }
  /** Remember the motion's arm. */
  start(a: Arm): void { for (let k = 0; k < 4; k++) { this.#q[k] = a.turn[k]; this.#j[k] = a.joints[k]; } }
  add(a: Arm, keep: number): void {
    const q = this.q, j = this.j; q[0] *= keep; q[1] *= keep; q[2] *= keep; q[3] = 1 + (q[3] - 1) * keep;
    multiply(a.turn, 0, q, 0, a.turn, 0); let l = 0; for (let k = 0; k < 4; k++) l += a.turn[k] * a.turn[k]; l = Math.sqrt(l); for (let k = 0; k < 4; k++) { a.turn[k] /= l; a.joints[k] += j[k] * keep; }
    clampJoints(a); pose(a);
  }
  /** The motion's arm without correction. */
  back(a: Arm): void { for (let k = 0; k < 4; k++) { a.turn[k] = this.#q[k]; a.joints[k] = this.#j[k]; } pose(a); }
  get from(): ArrayLike<number> { return this.#q; }
  keep(a: Arm): void {
    const b = this.#q, q = this.q; b[0] = -b[0]; b[1] = -b[1]; b[2] = -b[2]; multiply(q, 0, a.turn, 0, b, 0);
    if (q[3] < 0) for (let k = 0; k < 4; k++) q[k] = -q[k];
    for (let k = 0; k < 4; k++) this.j[k] = a.joints[k] - this.#j[k];
  }
}
export class Arms {
  readonly right: Arm = arm(-1); readonly left: Arm = arm(1);
  readonly room = new Room(15 + HAT);
  /** A hat on the head: items go around it too. */
  hat = false;
  /** Weapon rotation: its position is right.palm. */
  readonly turn = quat();
  /** Lantern: bail point and rotation. */
  readonly lampAt = vec(); readonly lampTurn = quat();
  /** Left hand is busy with its own: with this weapon kind the lantern is always on the hook. */
  own = false;
  /** The motion is shared and the left hand in it holds the lantern, but it's on the hook: the place is taken, the hand waits at the chest. */
  foreign = false;
  /** The family has its own roll or fall: the left hand moves its weapon by its keys. */
  led = false;
  /** An attack or shot swapped the item: the hand follows the lantern directly, not through the chest. */
  rush = false;
  /** Falls from a hit. */
  thrown = false;
  /** Lantern in the palm or on the hook. */
  readonly lamp = new Lamp();
  /** Left hand is busy with a gesture: the hanging lantern doesn't dodge it, the hand goes around. */
  shy = false;
  /** Hook in chest axes: point, handle axis and where the bottom of the hips looks. */
  readonly hookAt = vec(); readonly hookDir = vec(); readonly hipsDown = vec();
  /** How much the hanging lantern is pushed aside by body and ground, rad. */
  lean = 0;
  /** How far the palm fell short of the hook, m. */
  readonly off = new Float64Array(1);

  /** Previous arm corrections: upper arm rotation and four angles. The search starts from them and they decay on their own: the item goes around the body on the same side instead of jumping or getting stuck. */
  readonly #fix = { R: new Fix(), L: new Fix() };
  reset(): void { this.#was = false; this.lean = 0; this.off[0] = 9; this.tie[0] = this.bound[0] = this.#tuck[0] = this.#go[0] = 0; this.#tuck[1] = 1; this.#fix.R.clear(); this.#fix.L.clear(); }
  /** Weapon swapped by a shot or attack: the lantern flies to the hook itself, and the hand is busy with its own at once. */
  toss(): void { copy(this.#tossAt, this.lampAt); for (let k = 0; k < 4; k++) this.#tossTurn[k] = this.lampTurn[k]; this.lamp.toss(); this.#tuck[0] = 0; this.shy = true; this.lean = 0; }
  /** Back: the hand follows the lantern directly from where it was. The old grip is gone. */
  fetch(): void { if (!this.#was) return; same(this.#left, this.#last); this.#go[0] = 1; this.tie[0] = 0; }
  readonly #left: Arm = arm(1); readonly #go = new Float64Array(1); #fetching = false;
  readonly #tossAt = vec(); readonly #tossTurn = quat();
  /** The lantern steps first: fingers curl and hands are placed by it. */
  step(want: boolean, stay: boolean, second: number, at: number, dt: number, quick = 1): void {
    // the hand doesn't rush after a lantern tilted far: lets it hang; but it may also rest against a leg, so it doesn't wait long
    const l = this.lamp, w = this.#wait, leans = !want && l.hung && l.n[0] === 0 && Math.abs(this.lean) > 0.45; w[0] = leans ? w[0] + dt : 0;
    l.step(want || (leans && w[0] < WAIT), stay, this.off, this.#path, dt, quick);
    // the hand doesn't reach for a grip still behind the shoulder: waits until the right one brings it forward
    if (second > 0 && this.tie[0] === 0) { const { right: r, left: a } = this; mad(T, r.palm, r.y, at); sub(N, T, a.shoulder); if (T[2] < 0.22 || len(N) > 0.68) second = 0; }
    // and doesn't seek it mid-roll: waits at the chest until the body stands
    if (stay && this.tie[0] === 0) second = 0;
    this.#fetching = l.hung && !want && !stay;
    // the hand leaves the grip smoothly even if the motion is cut off
    this.tie[0] += clamp(second - this.tie[0], (stay ? -2 : -1) * LET * dt, LET * dt); this.bound[0] += clamp(this.tie[0] - this.bound[0], (stay ? -2 : -1) * LET * dt, LET * dt);
  }
  /** How much both hands are busy with the grip: follows the motion no faster than LET. */
  readonly tie = new Float64Array(1);
  /** Same for the hips: the grip can be taken from the hand at once, but the hips turn smoothly. */
  readonly bound = new Float64Array(1);
  /** How much the left hand is on the grip: only while the lantern hangs and the hand isn't at the hook. */
  both(): number { return this.lamp.hung ? Math.min(this.tie[0], 1 - this.lamp.n[0]) : 0; }

  /** sway: how much the step swings the palms, right and left. offhand: item in the left hand. */
  solve(s: State, weapon: Guard | null, lamp: Guard | null, offhand: Guard | null, second: number, thinR: number, thinL: number, over: Over, swayR: Vec, swayL: Vec, dt: number): void {
    const { right: r, left: l, room, turn } = this, both = this.both(), hung = this.lamp.hung, go = this.lamp.n[0], fling = s[C.fling], roll = s[C.spin];
    put(UP, room.up[0], room.up[1], room.up[2]);
    r.thin[0] = thinR; l.thin[0] = mix(thinL, SHAPES.bail.thin, hung ? go : 1) * (1 - both);
    read(r, s, C.right); read(l, s, C.left);
    move(r, swayR); move(l, swayL);
    if (hung && this.tie[0] > 0.01) this.#toGrip(second, smooth(0, 1, this.tie[0])); else this.#gripWarm = false;
    // an empty hand stays at the chest, away from the hanging lantern; own weapon presses to it only in a roll and lying down
    const low = this.own && !this.foreign && (this.led || (fling < 0.05 && s[C.free] < 0.05)) ? 0 : 1, q = this.#tuck; q[0] = low ? Math.min(1, q[0] + (fling > 0 || s[C.free] > 0 ? 16 : 7) * dt) : Math.max(0, q[0] - 6 * dt); if (!this.own) q[0] = !hung ? 1 : this.rush && !(fling > 0 || s[C.free] > 0) ? 0 : Math.min(1, q[0] + 7 * dt); // own item just removed: the hand goes to the chest rather than appearing there
    const tuck = hung ? smooth(0, 1, q[0]) * (1 - both) : 0; q[1] = clamp(q[1] + (both > 0.02 || this.own ? -14 : 6) * dt);
    if (tuck > 0) { same(TUCK, CHEST); blend(TUCK, TUCKED, smooth(0, 1, q[1])); blend(l, TUCK, tuck); }
    this.shy = over.arm[0] > 0.05 || (this.rush && hung) || (this.own && this.led && offhand !== null && (fling > 0 || s[C.free] > 0.05 || s[C.hit] > 0.02)); // the second item's strike and fall also pass the lantern
    // a gesture beats the stance but not the hook: the lantern is handed over first
    if (over.arm[0] > 0) { GESTURE.thin[0] = l.thin[0]; read(GESTURE, over.state, C.left); blend(l, GESTURE, Math.min(1, over.arm[0])); }
    // the hand takes one path to the hook with no other motions on top; a roll interrupted: smoothly returns to its motion
    const from = this.#go; from[0] = !hung ? 0 : this.#fetching ? from[0] : Math.max(0, from[0] - dt / LEAVE);
    if (from[0] > 0) { copy(this.#left.shoulder, l.shoulder); blend(l, this.#left, smooth(0, 1, from[0])); }
    if (go > 0) this.#toHook(go); else { this.#warm = false; this.#path[0] = 0; }
    const fix = this.#fix, keep = Math.exp(-10 * dt); fix.R.start(r); fix.L.start(l);
    // the second palm reaches for the grip, the more so the closer the motion is to two-handed; at the hook the lantern keeps plumb and the hand obeys it
    const tied = smooth(0.8, 1, both), lit = hung ? 0 : 1 - go, held = (1 - fling) * lit, inHand = lamp !== null && lit > 0.02;
    // the shin flickers fast while running: the lantern swings from it, but the hand doesn't jerk
    const around = (BIT.hard | BIT.right) & ~(fling > 0 || s[C.free] > 0 ? 0 : BIT.shins);
    copy(FROM, l.palm); copy(WAS, l.y);
    fix.R.add(r, keep); fix.L.add(l, keep * (1 - go));
    const level = dot(l.y, UP) * (1 - held), hanging = (hung ? BIT.lamp : 0) | (this.hat ? BIT.hat : 0);
    if (hung) lampBody(room, this.hookAt, this.lampTurn);
    // knocked down: the body spins around the lantern arm and the search wanders behind the back. Arm went far: search again from the motion itself and take the nearer
    let was = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < ROUNDS; k++) {
        let bad = tied > 0 && this.#join(second, tied, true);
        this.#capsules(); weaponTurn(turn, r, roll);
        if (weapon) for (let e = 0; e < 2 && dentOf(DENT, weapon, r.palm, turn, room, BIT.hard | BIT.left | hanging, BIT.right, GAP, both > 0.5 ? second : -10, BIT.left); e++) { this.#push(r, ON.hand, 1); weaponTurn(turn, r, roll); this.#capsules(); bad = true; }
        if (offhand) { weaponTurn(LQ, l, 0); if (dentOf(DENT, offhand, l.palm, LQ, room, BIT.hard | BIT.right | hanging, BIT.left, GAP)) { this.#push(l, ON.hand, 1); this.#capsules(); bad = true; } }
        if (this.#fist(r) || this.#fist(l)) bad = true;
        if (this.shy && hung && go < 1 && this.#pastLamp(l, lamp, 2 * GAP - go * 0.09)) bad = true;
        if (inHand) {
          this.hang(LQ, l.y, this.#ease(dt), fling); lampBody(room, l.palm, LQ); // by plumb: the swing then yields to the body on its own, and one taken off tilted straightens gradually without pushing the hand
          if (dentOf(DENT, lamp, l.palm, LQ, room, around, BIT.left, GAP)) { this.#push(l, ON.hand, lit, l.palm); bad = true; }
          if (weapon) { this.#capsules(); lampBody(room, l.palm, LQ); if (dentOf(DENT, weapon, r.palm, turn, room, BIT.lamp, 0, GAP)) { this.#push(r, ON.hand, lit); bad = true; } }
        }
        if (held > 0) { const e = level - dot(l.y, UP); if (Math.abs(e) * held > 2e-3) { pull(PA, l, ON.hand, l.y, UP, 1, true); shift(e * held, l, PA); bad = true; } }
        if (!bad) break;
      }
      if (!this.thrown) break;
      const far = Math.max(turnOf(fix.R.from, r.turn), inHand ? turnOf(fix.L.from, l.turn) : 0);
      if (pass) { if (far > was * NEAR) { same(r, FAR_R); same(l, FAR_L); pose(r); pose(l); } } else if (far > FAR) { was = far; same(FAR_R, r); same(FAR_L, l); fix.R.back(r); fix.L.back(l); } else break;
    }
    // the grip has the last word: palm exactly on the grip or exactly on the hook
    if (both > 0.98) for (let k = 0; k < 10 && this.#join(second, tied, false); k++);
    fix.R.keep(r); fix.L.keep(l);
    // the gesture is fast and body and lantern are in its way: the last jerk is smoothed by the previous frame, not right at the hook
    if (this.shy) { const k = Math.exp(-SOFT * dt) * Math.min(1, over.arm[0]) * (1 - go) * (1 - both); if (k > 0.01) { copy(this.#last.shoulder, l.shoulder); blend(l, this.#last, k); for (let e = 0; e < 3 && held > 0; e++) { const d = level - dot(l.y, UP); pull(PA, l, ON.hand, l.y, UP, 1, true); shift(d * held, l, PA); } } } // the torso turned during the frame: lantern handle plumb again
    // just swapped weapons: the new item has its own obstacles, the hand approaches them rather than jumps; the second hand also lays on the shaft smoothly
    if (this.swap > 0 && this.#was) { const k = Math.exp(-SLOW * dt) * this.swap * (1 - smooth(0, 0.3, both) * (1 - this.swap)); copy(this.#lastR.shoulder, r.shoulder); blend(r, this.#lastR, k); if (hung) { copy(this.#last.shoulder, l.shoulder); blend(l, this.#last, k * (1 - go)); } }
    same(this.#last, l); same(this.#lastR, r); this.#was = true;
    if (go === 1) { reach(l, this.hookAt, this.hookDir, 12); sub(N, l.palm, this.hookAt); this.off[0] = len(N); } else this.off[0] = 9;
    this.#capsules(); weaponTurn(turn, r, roll);
  }
  /** The arm holding the bail on the hook, and fraction of the path to it. */
  #toHook(go: number): void {
    const l = this.left, h = this.#hooked;
    h.thin[0] = l.thin[0];
    // last frame's solution is almost right; the first time start from a ready arm
    if (!this.#warm) { this.#warm = true; same(h, HOOKED); }
    pose(h); reach(h, this.hookAt, this.hookDir, 12);
    sub(N, l.palm, h.palm); this.#path[0] = len(N);
    blend(l, h, go);
  }
  /** Arm at the second grip point: the path from it to the hook goes directly, not through rest. */
  #toGrip(second: number, share: number): void {
    const l = this.left, r = this.right, h = this.#gripped;
    h.thin[0] = 0;
    if (!this.#gripWarm) { this.#gripWarm = true; same(h, l); }
    copy(h.shoulder, l.shoulder); pose(h); mad(T, r.palm, r.y, second); copy(R, T); reach(h, R, r.y, 12);
    blend(l, h, share);
  }
  /** How long the hand waits for a tilted lantern, s. */
  readonly #wait = new Float64Array(1);
  /** How much the arm is pressed to the chest. */
  readonly #tuck = new Float64Array(2);
  /** From the free palm to the hook, m. */
  readonly #path = new Float64Array(1);
  /** How much remains of the weapon swap, 1…0. */
  swap = 0;
  readonly #lastR: Arm = arm(-1); #was = false;
  /** Left arm of the previous frame. */
  readonly #last: Arm = arm(1);
  readonly #hooked: Arm = arm(1); #warm = false; readonly #gripped: Arm = arm(1); #gripWarm = false;
  /** Bring the left palm to the second grip point. together: the weapon gives way too. */
  #join(second: number, tied: number, together: boolean): boolean {
    const { right: r, left: l } = this, give = smooth(0.85, 1, tied), b = together && give > 0 ? r : null; let bad = false; // a departing palm doesn't drag the weapon along
    for (let e = 0; e < 3; e++) {
      mad(T, r.palm, r.y, second); lerp(G, FROM, T, tied);
      sub(N, G, l.palm); const d = len(N);
      if (d > 5e-4) {
        norm(N);
        pull(PA, l, ON.hand, l.palm, N, 1); if (b) pull(PB, r, ON.hand, T, N, -give);
        shift(d, l, PA, b, b && PB); bad = true;
      }
      // fist axis along the grip
      lerp(G, WAS, r.y, tied); norm(G); cross(N, l.y, G); const s = len(N);
      if (s > 2e-3 || dot(l.y, G) < 0) {
        perp(N, G, l.y); pull(PA, l, ON.hand, l.y, N, 1, true); if (b) { perp(T, l.y, r.y); pull(PB, r, ON.hand, r.y, T, give, true); }
        shift(Math.min(0.5, dot(l.y, G) < 0 ? 0.5 : s), l, PA, b, b && PB); bad = true;
      }
    }
    return bad;
  }
  /** Push item a and what it touched apart. at: the point moves with this point (the lantern hangs under the palm). */
  #push(a: Arm, part: number, share: number, at: Vec = DENT.at): void {
    pull(PA, a, part, at, DENT.n, 1);
    const on = DENT.on, other = on === ARM_L || on === ARM_L + 1 || (on === LAMP && !this.lamp.hung) ? this.left : on === ARM_R || on === ARM_R + 1 ? this.right : null;
    if (!other) { shift(DENT.deep[0] * share, a, PA); return; }
    const where = on === LAMP ? ON.hand : on === ARM_L || on === ARM_R ? ON.upper : ON.fore;
    pull(PB, other, where, on === LAMP ? other.palm : DENT.to, DENT.n, -1);
    if (other === a) { for (let k = 0; k < 7; k++) PA[k] += PB[k]; shift(DENT.deep[0] * share, a, PA); } else shift(DENT.deep[0] * share, a, PA, other, PB);
  }
  /** Gesture arm past its own hanging lantern: it took the place first. gap: margin grows gradually from the hook, or the arm would jump back. */
  #pastLamp(a: Arm, lamp: Guard | null, gap: number): boolean {
    let bad = false;
    if (lamp && dentOf(DENT, lamp, this.hookAt, this.lampTurn, this.room, BIT.left, 0, gap) && DENT.on >= 0) { pull(PA, a, DENT.on === ARM_L ? ON.upper : ON.fore, DENT.to, DENT.n, -1); shift(DENT.deep[0], a, PA); this.#capsules(); bad = true; }
    if (dentBall(DENT, a.palm, FIST - 2 * GAP + gap, this.room, BIT.lamp)) { this.#push(a, ON.hand, 1); this.#capsules(); bad = true; }
    return bad;
  }
  /** Fist and forearm clear of head and chest. */
  #fist(a: Arm): boolean {
    let bad = false;
    if (dentBall(DENT, a.palm, FIST, this.room, BIT.trunk)) { this.#push(a, ON.hand, 1); bad = true; }
    if (dentBall(DENT, a.palm, OPEN_FIST, this.room, 0)) { this.#push(a, ON.hand, 1); bad = true; }
    if (dentBall(DENT, a.wrist, 0.07, this.room, BIT.head)) { this.#push(a, ON.fore, 1); bad = true; }
    if (dentBall(DENT, a.elbow, 0.07, this.room, BIT.head)) { this.#push(a, ON.upper, 1); bad = true; }
    return bad;
  }
  #capsules(): void {
    const { right: r, left: l, room } = this;
    room.set(ARM_R, r.shoulder, r.elbow, UPPER_R); room.set(ARM_R + 1, r.elbow, r.wrist, FORE_R); room.set(ARM_L, l.shoulder, l.elbow, UPPER_R); room.set(ARM_L + 1, l.elbow, l.wrist, FORE_R);
  }
  /** Hanging lantern rotation: handle d, swing around it, fling how far the torso is carried by the roll: sideways in hand, along the hips on the hook. */
  hang(out: Vec, d: Vec, swing: number, fling: number): void {
    const h = this.lamp.hung, D = this.hipsDown;
    put(DOWN, -UP[0] * (1 - fling) + (h ? D[0] : 1) * fling, -UP[1] * (1 - fling) + (h ? D[1] : 0) * fling, -UP[2] * (1 - fling) + (h ? D[2] : 0) * fling); copy(F, d); perp(DOWN, DOWN, F); cross(E, F, DOWN); // handle lies in the palm, body hangs across it
    const c = Math.cos(swing), s = Math.sin(swing);
    put(DOWN, DOWN[0] * c + E[0] * s, DOWN[1] * c + E[1] * s, DOWN[2] * c + E[2] * s); cross(E, DOWN, F);
    M[0] = F[0]; M[1] = -DOWN[0]; M[2] = E[0]; M[3] = F[1]; M[4] = -DOWN[1]; M[5] = E[1]; M[6] = F[2]; M[7] = -DOWN[2]; M[8] = E[2];
    fromMatrix(out, 0, M);
  }
  /** Deflection returns to plumb. */
  #ease(dt: number): number { return this.lean > 0 ? Math.max(0, this.lean - BACK * dt) : Math.min(0, this.lean + BACK * dt); }
  /** What the lantern hangs from: palm or hook. Place and handle axis. */
  attach(): void { const h = this.lamp.hung; copy(this.lampAt, h ? this.hookAt : this.left.palm); copy(this.axis, h ? this.hookDir : this.left.y); const f = smooth(0, 1, this.lamp.fly[0]); if (f > 0) { lerp(this.lampAt, this.lampAt, this.#tossAt, f); this.lampAt[0] += 4 * ARC * f * (1 - f); } }
  readonly axis = vec();
  /** Rotate the lantern: hangs plumb, swings and deflects from body and ground just enough not to enter them. */
  setLamp(lamp: Guard | null, fling: number, swing: number, dt: number): void {
    const { lampAt, lampTurn, room, axis } = this, hung = this.lamp.hung;
    if (lamp) {
      const mask = BIT.hard | BIT.right | (hung && !this.shy && (fling > 0 || this.lamp.n[0] < 0.3) ? BIT.left : 0), own = hung && this.lamp.n[0] < 0.3 ? 0 : BIT.left; this.#capsules();
      const into = (a: number): number => { this.hang(LQ, axis, a, fling); return dentOf(DENT, lamp, lampAt, LQ, room, mask, own, GAP) ? DENT.deep[0] : 0; };
      let a = this.#ease(dt), deep = into(swing + a);
      if (hung || this.lamp.n[0] > 0 || fling === 0) {
        // search for the nearest free angle both ways; hanging straight is free, so it returns even after deflecting far
        if (deep > 0 && into(swing) > 0) {
          let up = a, down = a, du = deep, dd = deep, best = deep;
          for (let k = 0; k < 24 && best > 0; k++) {
            let at = 0;
            if (k % 2) at = up += clamp(du * 1.6, 0.06, 0.3); else at = down -= clamp(dd * 1.6, 0.06, 0.3);
            if (at > 1.9 || at < -1.9) continue;
            const d = into(swing + at); if (k % 2) du = d; else dd = d;
            if (d < best) { best = d; a = at; }
          }
        }
      } else if (deep > 0) { let lo = 0, hi = 1; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (into(a + swing * m) > 0) hi = m; else lo = m; } swing *= lo; } // in the hand only the swing yields, the arm moves the rest aside
      this.lean = a;
    } else this.lean = 0;
    this.hang(lampTurn, axis, swing + this.lean, fling);
    const f = smooth(0, 1, this.lamp.fly[0]); if (f > 0) { const p = lampTurn, q = this.#tossTurn, sg = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; let n = 0; for (let c = 0; c < 4; c++) { p[c] += (q[c] * sg - p[c]) * f; n += p[c] * p[c]; } n = Math.sqrt(n); for (let c = 0; c < 4; c++) p[c] /= n; }
    lampBody(room, lampAt, lampTurn);
  }
}
/** Arm on the hook when the hero stands straight. */
export const HOOKED = arm(1); HOOKED.thin[0] = SHAPES.bail.thin; plan(HOOKED, HOOK, HOOK_DIR, vec(0, 1.475, -0.04), null);
function same(o: Arm, a: Arm): void { copy(o.shoulder, a.shoulder); for (let k = 0; k < 4; k++) { o.turn[k] = a.turn[k]; o.joints[k] = a.joints[k]; } }
/** Angle between two rotations, rad. */
const turnOf = (p: ArrayLike<number>, q: ArrayLike<number>): number => 2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])));
/** Lead arm o toward arm a by fraction k by angles. */
function blend(o: Arm, a: Arm, k: number): void {
  const p = o.turn, q = a.turn, sg = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; let n = 0;
  lerp(o.shoulder, o.shoulder, a.shoulder, k);
  for (let c = 0; c < 4; c++) { p[c] += (q[c] * sg - p[c]) * k; n += p[c] * p[c]; o.joints[c] += (a.joints[c] - o.joints[c]) * k; }
  n = Math.sqrt(n); for (let c = 0; c < 4; c++) p[c] /= n;
  clampJoints(o); pose(o);
}
/** Free left arm while the lantern is on the hook: goes from the grip to the chest, then sideways, past the scarf end and cape edge. With kinds where it always hangs, stays at the chest: at the side it would push it. */
const CHEST = arm(1), TUCKED = arm(1), TUCK = arm(1), GESTURE = arm(1); plan(CHEST, vec(-0.05, 0.88, 0.4), vec(-0.3, 0.95, 0.1), vec(0, 1.475, -0.04), null); plan(TUCKED, vec(0.34, 0.78, 0.36), vec(-0.6, 0.6, 0.5), vec(0, 1.475, -0.04), null);
/** Place the palm at point at with the axis along dir. */
function reach(o: Arm, at: Vec, dir: Vec, n: number): void {
  for (let k = 0; k < n; k++) {
    let bad = false;
    sub(N, at, o.palm); const d = len(N); if (d > 2e-4) { norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); bad = true; }
    cross(N, o.y, dir); const s = len(N); if (s > 1e-3) { perp(N, dir, o.y); pull(PA, o, ON.hand, o.y, N, 1, true); shift(Math.min(0.5, s), o, PA); bad = true; }
    if (!bad) return;
  }
  // position matters more than tilt
  for (let k = 0; k < 4; k++) { sub(N, at, o.palm); const d = len(N); if (d < 2e-4) return; norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); }
}
/** Arm angles from state: shoulder, twist, four angles. */
function read(o: Arm, s: State, i: number): void {
  put(o.shoulder, s[i], s[i + 1], s[i + 2]); for (let k = 0; k < 4; k++) { o.turn[k] = s[i + 3 + k]; o.joints[k] = s[i + 7 + k]; }
  clampJoints(o); pose(o);
}
/** How far the palm leaves the shoulder while swinging, m. */
const STRETCH = 1.08 * (ARM.upper + ARM.fore);
/** Move the palm by v. */
function move(o: Arm, v: Vec): void {
  G[0] = o.palm[0] + v[0]; G[1] = o.palm[1] + v[1]; G[2] = o.palm[2] + v[2];
  // doesn't reach past the outstretched arm: the search thrashes there
  sub(N, G, o.shoulder); const far = len(N); sub(E, o.palm, o.shoulder); const top = Math.max(len(E), STRETCH); if (far > top) mad(G, o.shoulder, N, top / far);
  for (let k = 0; k < 4; k++) { sub(N, G, o.palm); const d = len(N); if (d < 1e-4) return; norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); }
}
/** Weapon in the fist: Y axis along the grip, rotated around it by roll. */
function weaponTurn(out: Vec, a: Arm, roll: number): void {
  const X = a.x, Y = a.y; cross(E, X, Y);
  M[0] = X[0]; M[1] = Y[0]; M[2] = E[0]; M[3] = X[1]; M[4] = Y[1]; M[5] = E[1]; M[6] = X[2]; M[7] = Y[2]; M[8] = E[2];
  fromMatrix(out, 0, M); RQ[1] = Math.sin(roll / 2); RQ[3] = Math.cos(roll / 2); multiply(out, 0, out, 0, RQ, 0);
}
function lampBody(room: Room, at: Vec, q: Vec): void {
  const x = q[0], y = q[1], z = q[2], w = q[3]; put(E, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
  mad(A, at, E, -LAMP_BODY[0]); mad(B, at, E, -LAMP_BODY[1]); room.set(LAMP, A, B, LAMP_BODY[2]);
}
/** How fast a deflected lantern returns to plumb, rad/s. */
const BACK = 7, /** and the palm releases the grip, fraction per second. */ LET = 8, /** and how long the hand waits for a tilted lantern, s. */ WAIT = 0.25;
/** The lantern flies to the hook in an outward arc, past the elbow, m. */
const ARC = 0.12;
/** How long the hand takes to drop the path to the hook, s. */
const LEAVE = 0.18;
/** How fast the smoothed arm catches up with a gesture, 1/s. */
const SOFT = 36, SLOW = 18;
/** Past this the arm correction is suspicious, rad. */
const FAR = 0.8, NEAR = 0.7;
const FAR_R = arm(-1), FAR_L = arm(1);
const DENT = dent(), PA = new Float64Array(7), PB = new Float64Array(7), UP = vec(0, 1, 0), FROM = vec(), WAS = vec(), DOWN = vec(), E = vec(), F = vec(), G = vec(), N = vec(), R = vec(), T = vec(), A = vec(), B = vec(), AX = vec(), LQ = quat(), RQ = quat(), M = matrix();
