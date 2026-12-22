// Живой герой: из места, скорости и движения получается поза скелета. Ни рендера, ни игры не знает, поэтому проверяется без браузера.
import { Body, Chain, rest, type Capsule } from '../anim/chain.ts';
import { aim, basis, joint, toLocal, type Basis } from '../anim/ik.ts';
import { euler, fromMatrix, pose, reset, skeleton, solve, turn, world, type Pose, type World } from '../anim/skeleton.ts';
import { clamp, copy, cross, direction, dot, ease, inverse, lerp, mad, mix, norm, perp, put, smooth, sub, vec, wrap, type Vec } from '../anim/vec.ts';
import { arm, hold, type Arm } from './arm.ts';
import { avoid, clear, type Guard } from './avoid.ts';
import { ankle, feet, step, type Feet, type Foot } from './feet.ts';
import { SHAPES, type Shape } from './hands.ts';
import { moveOf, type Move } from './moves.ts';
import { ANKLE, B, BONES, HIP, KNEE, REST, TOE } from './rig.ts';
import { C, gripOf, mixState, sample, state, torso, type State } from './track.ts';

export const RIG = skeleton(BONES);
/** Что герой делает сейчас. t секунд с начала, touch когда касание, total всё движение. */
export type Act = { id: string; t: number; touch: number; total: number };
export type HeroInput = { x: number; y?: number; z: number; /** Куда смотрит: 0 по +Z, к +X растёт. */ face: number; vx: number; vz: number; act: Act | null; /** Куда катится, если не вперёд. */ dash?: number; wind?: readonly number[] };
/** Вещь в мире: место и поворот (кватернион). */
export type Held = { readonly at: Vec; readonly turn: number[] };

const c3 = (a: readonly number[], b: readonly number[]): Vec => cross(vec(), [...a], [...b]), s3 = (a: readonly number[], b: readonly number[]): Vec => sub(vec(), [...a], [...b]), sideOf = (v: readonly number[], s: number): Vec => [v[0] * s, v[1], v[2]];
const LEN = { thigh: Math.hypot(...s3(KNEE, HIP)), shin: Math.hypot(...s3(ANKLE, KNEE)) };
type Limb = { up: Basis; low: Basis; palm: Vec[] };
const armRest = (s: 1 | -1): Limb => { const u = sideOf(REST.u, s), f = sideOf(REST.f, s), n = c3(u, f); return { up: basis(u, n), low: basis(f, n), palm: [sideOf(REST.X, s), sideOf(REST.Y, s), sideOf(REST.Z, s)] }; };
const legRest = (s: 1 | -1): Limb => { const u = s3(sideOf(KNEE, s), sideOf(HIP, s)), f = s3(sideOf(ANKLE, s), sideOf(KNEE, s)), n = c3(u, f); return { up: basis(u, n), low: basis(f, n), palm: [] }; };

const bone = (n: string): number => B[n], cap = (a: string, from: readonly number[], b: string, to: readonly number[], r: number): Capsule => ({ a: bone(a), from: [...from], b: bone(b), to: [...to], r });
const both = (f: (n: (b: string) => string, m: (p: readonly number[]) => number[]) => Capsule[]): Capsule[] => (['L', 'R'] as const).flatMap((s) => f((b) => `${b}.${s}`, (p) => sideOf(p, s === 'L' ? 1 : -1)));
/** Тело для ткани и для проверки вещей. Порядок важен: ткань ссылается на номера. */
export const CAPSULES: readonly Capsule[] = [
  cap('chest', [-0.1, 1.03, 0], 'chest', [0.1, 1.03, 0], 0.165), cap('spine', [0, 0.95, 0], 'hips', [0, 0.74, 0], 0.185), cap('hips', [-0.05, 0.6, 0], 'hips', [0.05, 0.6, 0], 0.235), cap('head', [0, 1.45, -0.02], 'head', [0, 1.5, -0.06], 0.29),
  ...both((n, m) => [cap(n('thigh'), m(HIP), n('thigh'), m(KNEE), 0.105), cap(n('shin'), m(KNEE), n('shin'), m(ANKLE), 0.1), cap(n('foot'), m(ANKLE), n('foot'), m([ANKLE[0] + 0.03, 0.08, 0.14]), 0.09), cap(n('arm'), m(REST.shoulder), n('arm'), m(REST.elbow), 0.105), cap(n('fore'), m(REST.elbow), n('fore'), m(REST.wrist), 0.095)]),
];
const LEGS = [4, 5, 6, 9, 10, 11], TRUNK = [0, 1, 2, 3], HARD = [...TRUNK, ...LEGS];

export class Hero {
  readonly pose: Pose = pose(RIG); readonly world: World = world(RIG); readonly body = new Body(CAPSULES);
  readonly state: State = state();
  readonly feet: Feet = feet();
  readonly left: Arm = arm(1); readonly right: Arm = arm(-1);
  /** Оружие в правой руке, фонарь, крюк виден. */
  readonly weapon: Held = { at: vec(), turn: [0, 0, 0, 1] }; readonly lantern: Held = { at: vec(), turn: [0, 0, 0, 1] };
  /** Вещь в левой руке, когда фонарь на крюке: второй кинжал, лук. Y вдоль рукояти, X к пальцам. */
  readonly offhand: Held = { at: vec(), turn: [0, 0, 0, 1] };
  readonly rack: Held = { at: vec(), turn: [0, 0, 0, 1] };
  hook = 0;
  /** Вторая точка хвата на рукояти, м от первой. */
  second = 0.3;
  /** Крайние точки оружия и фонаря: по ним вещи обходят тело и землю. */
  weaponGuard: Guard | null = null; lanternGuard: Guard | null = null;
  leftShape: Shape = SHAPES.bail; rightShape: Shape = SHAPES.grip;
  /** Стойка между ударами. */
  idle: string;
  /** Место и поворот модели: [x, y, z, sin, cos]. */
  readonly root = [0, 0, 0, 0, 1];
  face = 0;
  readonly #from: State = state(); readonly #to: State = state(); readonly #home = new Float32Array(6);
  #act = ''; #move: Move; #since = 9; #fade = 0.01; #time = 0; #still = 0; #px = 0; #pz = 0; #fresh = true; #drop = 0; #sway = [0, 0, 0, 0]; #blink = 2;
  readonly #rest = { L: { arm: armRest(1), leg: legRest(1) }, R: { arm: armRest(-1), leg: legRest(-1) } };
  readonly #soft: readonly Chain[];

  constructor(idle = 'hammer.idle') {
    this.idle = idle;
    this.#move = moveOf(idle);
    const trunk = [0, 1, 2];
    this.#soft = [
      new Chain(RIG, { bones: ['hood1', 'hood2'], tip: [0.05, 1.415, -0.465], stiff: 150, damp: 7, weight: 5, sail: 0.7, r: 0.05, against: [0], limit: 0.7 }),
      new Chain(RIG, { bones: ['scarf1', 'scarf2'], tip: [0.2, 0.765, 0.32], stiff: 90, damp: 5, weight: 9, sail: 1.1, r: 0.03, against: [...trunk, 4, 9, 7, 12], limit: 0.8, follow: 0.5 }),
      new Chain(RIG, { bones: ['scarfB'], tip: [0.076, 0.86, 0.295], stiff: 90, damp: 6, weight: 9, sail: 0.9, r: 0.03, against: trunk, limit: 0.7, follow: 0.5 }),
      new Chain(RIG, { bones: ['bag'], tip: [0.29, 0.5, 0.05], stiff: 170, damp: 8, weight: 4, sail: 0, r: 0.05, against: [4], limit: 0.4 }),
      new Chain(RIG, { bones: ['cloak1', 'cloak2', 'cloak3', 'cloak4'], tip: [0, 0.2, -0.45], stiff: 70, damp: 7.5, weight: 11, sail: 0.9, r: 0.06, against: [...trunk, ...LEGS, 7, 12], limit: 0.55, follow: 0.6, wide: true, hem: [[-0.56, 0.18, -0.14], [0.56, 0.18, -0.12], [-0.22, 0.18, -0.46], [0.22, 0.18, -0.46]] }),
    ];
  }
  /** Перенос на новое место: ткань и стопы встают заново. */
  teleport(): void { this.#fresh = true; }

  update(i: HeroInput, dt: number): void {
    const s = this.state, w = this.world, p = this.pose;
    this.#time += dt; this.#since += dt;
    if (this.#fresh) { this.feet.fresh = true; this.#px = i.x; this.#pz = i.z; this.left.fresh = this.right.fresh = true; for (const c of this.#soft) c.reset(); }
    // ───── движение: от застывшей позы плавно к дорожке
    const id = i.act?.id ?? this.idle, begun = i.act ? i.act.t : 0;
    if (id !== this.#act || (i.act && begun < this.#still - 1e-6)) {
      this.#from.set(s); this.#from[C.roll] = wrap(s[C.roll]); this.#act = id; // полный оборот назад не раскручиваем
      this.#move = moveOf(id, this.idle.slice(0, this.idle.indexOf('.'))); this.#since = i.act ? Math.min(begun, dt) : 0;
      this.#fade = this.#fresh ? 0.001 : i.act ? Math.min(this.#move.fade ?? 0.14, Math.max(0.05, i.act.touch * 0.55)) : 0.26;
    }
    this.#still = begun;
    const a = i.act, u = a ? (a.t < a.touch ? a.t / Math.max(1e-3, a.touch) - 1 : (a.t - a.touch) / Math.max(1e-3, a.total - a.touch)) : 0;
    sample(this.#to, this.#move.track, clamp(u, -1, 1));
    const k = smooth(0, 1, this.#since / this.#fade);
    if (k < 1 && !this.#fresh) mixState(s, this.#from, this.#to, k); else s.set(this.#to);
    // ───── место
    const dashing = s[C.roll] !== 0 && i.dash !== undefined ? smooth(0, 0.08, this.#since) : 0, face = i.face + (dashing ? wrap(i.dash! - i.face) * dashing : 0);
    this.face = face;
    this.root[0] = i.x; this.root[1] = i.y ?? 0; this.root[2] = i.z; this.root[3] = Math.sin(face); this.root[4] = Math.cos(face);
    const h = this.#home, st = C.stand; for (let c = 0; c < 6; c++) h[c] = s[st + c];
    step(this.feet, i.x, i.z, face, i.vx, i.vz, h, 0, dt);
    // ───── тело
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
    this.#px = i.x; this.#pz = i.z; this.#fresh = false;
  }

  /** Поверх дорожки: дыхание, шаг, наклон в бег. Ответ в #to. */
  #dress(s: State): void {
    const o = this.#to, f = this.feet, calm = (1 - f.walk) * (1 - s[C.free]), go = f.walk * (1 - s[C.free]), t = this.#time, beat = f.phase * Math.PI * 4, sway = Math.sin(f.phase * Math.PI * 2), run = f.run, way = f.back ? -1 : 1, act = 1 - 0.6 * s[C.hit];
    o.set(s);
    const breath = Math.sin(t * 1.9);
    o[C.hips + 1] += calm * (breath * 0.005 - 0.004) + go * (mix(-0.012, -0.05, run) - Math.cos(beat - 0.7) * mix(0.012, 0.032, run));
    o[C.hips] += calm * Math.sin(t * 0.8) * 0.006 + go * sway * 0.018;
    o[C.hipTurn + 1] += f.hipYaw + go * sway * 0.1 * way;
    o[C.hipTurn + 2] += go * sway * 0.045;
    o[C.hipTurn] += go * way * mix(0.03, 0.13, run) * Math.cos(f.hipYaw);
    o[C.lean + 1] += -f.hipYaw * 0.92 - go * sway * 0.2 * way * act;
    o[C.lean] += calm * breath * 0.012 + go * way * mix(0.02, 0.1, run) + go * Math.cos(beat) * 0.02;
    o[C.lean + 2] += -go * sway * 0.05;
    o[C.head] += -go * way * mix(0.02, 0.16, run) - calm * breath * 0.008;
    o[C.head + 1] += go * sway * 0.07 * way + calm * Math.sin(t * 0.53) * 0.05;
    // руки пружинят в такт шагу
    o[C.right + 1] += go * Math.cos(beat - 1.3) * 0.05 * act; o[C.left + 1] += go * (0.1 + Math.abs(f.hipYaw) * 0.12 + Math.cos(beat - 1.6) * 0.06); o[C.left + 2] += go * sway * 0.07 * way;
  }
  /** Кувырок: всё тело вокруг середины. */
  #tumble(s: State): void {
    const a = s[C.roll];
    if (!a) return;
    const o = RIG.index.hips * 8, p = this.pose, pivot = 0.5, lift = 0.13 * Math.sin(a / 2) ** 2, y = RIG.rest[1] + p[o + 5] - pivot, z = p[o + 6], c = Math.cos(a), q = Math.sin(a);
    turn(p, o, a, 0, 0);
    p[o + 5] = pivot + lift + y * c - z * q - RIG.rest[1]; p[o + 6] = y * q + z * c;
  }

  /** Лёжа и в кувырке тело не уходит под землю: таз поднимается на недостающее. */
  #ground(s: State): void {
    if (s[C.free] < 0.02 && !s[C.roll]) return;
    this.body.update(RIG, this.world);
    let low = 0;
    for (const k of TRUNK) low = Math.min(low, this.body.at[k][1] - CAPSULES[k].r, this.body.to[k][1] - CAPSULES[k].r);
    rest(Q, RIG, this.world, RIG.index.head, put(Q, 0.02, 1.63, -0.36)); low = Math.min(low, Q[1] - 0.1); // хвост капюшона
    if (low < 0) { this.pose[RIG.index.hips * 8 + 5] -= low; solve(RIG, this.pose, this.world, 0, RIG.index.head + 1); }
  }
  #legs(s: State, dt: number): void {
    const w = this.world, p = this.pose, free = s[C.free], hips = RIG.index.hips, [rx, ry, rz, sin, cos] = this.root;
    const goal = (f: Foot, out: Vec): Vec => {
      ankle(A, f);
      const x = A[0] - rx, z = A[2] - rz;
      put(out, x * cos - z * sin, A[1] - ry, x * sin + z * cos);
      if (free > 0) { const o = C.tuck + (f.side > 0 ? 0 : 4); rest(Q, RIG, w, hips, put(Q, s[o], s[o + 1], s[o + 2])); lerp(out, out, Q, free); out[1] = Math.max(out[1], 0.125); }
      return out;
    };
    // таз опускается, если нога иначе не достаёт до опоры
    let need = 0;
    for (const f of [this.feet.L, this.feet.R]) {
      goal(f, G);
      rest(H, RIG, w, hips, sideOf(HIP, f.side));
      const flat = Math.hypot(G[0] - H[0], G[2] - H[2]), reach = (LEN.thigh + LEN.shin) * 0.995;
      if (!f.up) need = Math.max(need, H[1] - G[1] - Math.sqrt(Math.max(0, reach * reach - flat * flat)));
    }
    need = clamp(need * (1 - free), 0, 0.22);
    this.#drop = need > this.#drop ? need : this.#drop + (need - this.#drop) * ease(14, dt);
    if (this.#drop > 1e-5) { p[hips * 8 + 5] -= this.#drop; solve(RIG, p, w, 0, RIG.index.head + 1); }
    for (const f of [this.feet.L, this.feet.R]) {
      const n = f.side > 0 ? 'L' : 'R', r = this.#rest[n].leg, th = bone(`thigh.${n}`), sh = bone(`shin.${n}`), ft = bone(`foot.${n}`), yaw = wrap(f.yaw - this.face), tuck = s[C.tuck + (f.side > 0 ? 3 : 7)];
      goal(f, G);
      rest(H, RIG, w, hips, sideOf(HIP, f.side));
      // колено смотрит туда же, куда носок, и чуть наружу
      put(P, Math.sin(yaw) + f.side * 0.12, 0.12, Math.cos(yaw));
      if (free > 0) { direction(Q, w, hips, put(Q, f.side * 0.18, 0.25, 1)); lerp(P, P, Q, free); }
      norm(P);
      joint(K, H, G, LEN.thigh, LEN.shin, P);
      for (let e = 0; e < 4 && K[1] < 0.115; e++) { P[1] += (0.115 - K[1]) * 9; norm(P); joint(K, H, G, LEN.thigh, LEN.shin, P); } // колено на земле, а не под ней
      sub(U, K, H); sub(F, G, K); cross(N, U, F);
      if (dot(N, N) < 1e-8) cross(N, P, U);
      aim(M, r.up, U, N); toLocal(p, th * 8, M, w, hips); solve(RIG, p, w, th, th + 1);
      // нога короче цели: стопа остаётся на конце ноги
      aim(M, r.low, F, N); toLocal(p, sh * 8, M, w, th); solve(RIG, p, w, sh, sh + 1);
      const flatYaw = yaw - f.side * TOE, cy = Math.cos(flatYaw), sy = Math.sin(flatYaw), pitch = f.pitch * (1 - free);
      // наклон носка вокруг поперечной оси стопы
      const ty = Math.cos(yaw), tx = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), ax = ty, az = -tx;
      const R = [cp + ax * ax * (1 - cp), -az * sp, ax * az * (1 - cp), az * sp, cp, -ax * sp, ax * az * (1 - cp), ax * sp, cp + az * az * (1 - cp)];
      const Y = [cy, 0, sy, 0, 1, 0, -sy, 0, cy];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = R[i * 3] * Y[j] + R[i * 3 + 1] * Y[3 + j] + R[i * 3 + 2] * Y[6 + j];
      toLocal(p, ft * 8, M, w, sh);
      // у земли стопа ложится плашмя
      if (free > 0) { const o = ft * 8, free = s[C.free] * smooth(0.22, 0.44, G[1]); euler(TMP, 0, tuck, 0, 0); let sg = 0; for (let c = 0; c < 4; c++) sg += p[o + c] * TMP[c]; let l = 0; for (let c = 0; c < 4; c++) { p[o + c] = p[o + c] * (1 - free) + TMP[c] * free * (sg < 0 ? -1 : 1); l += p[o + c] ** 2; } l = Math.sqrt(l); for (let c = 0; c < 4; c++) p[o + c] /= l; }
    }
  }

  #faceAndFingers(s: State, dt: number): void {
    const p = this.pose;
    this.#blink -= dt;
    if (this.#blink < -0.14) this.#blink = 2.2 + ((this.#time * 7.31) % 1) * 3;
    const shut = Math.max(s[C.blink], this.#blink < 0 ? Math.sin((-this.#blink / 0.14) * Math.PI) : 0);
    // открытое веко сжато и спрятано за глаз
    p[bone('lids') * 8 + 7] = mix(0.02, 1, shut); p[bone('lids') * 8 + 6] = -0.07 * (1 - smooth(0, 0.2, shut));
    const curl = (n: 'L' | 'R', h: Shape): void => { const q = n === 'L' ? 1 : -1, y = this.#rest[n].arm.palm[1], set = (b: string, a: number): void => { const o = bone(`${b}.${n}`) * 8, k = Math.sin((-a * q) / 2); p[o] = y[0] * k; p[o + 1] = y[1] * k; p[o + 2] = y[2] * k; p[o + 3] = Math.cos(a / 2); }; set('fingers', h.fingers); set('tips', h.tips); set('thumb', -h.thumb); };
    curl('L', s[C.second] > 0.5 ? SHAPES.grip : this.leftShape); curl('R', this.rightShape);
  }

  #arms(s: State, dt: number): void {
    const w = this.world, chest = RIG.index.chest, hit = s[C.hit] > 0.02, q = C.rightQ, to = this.#to;
    // оружие: в осях груди, обход препятствий в осях героя
    gripOf(G, to, true);
    if (this.weaponGuard) {
      this.body.update(RIG, w);
      toModel(A, w, chest, G); chestTurn(TMP, w, chest); const c = TMP.slice(); mulQ(TMP, TMP, to[q], to[q + 1], to[q + 2], to[q + 3]);
      avoid(A, TMP, this.weaponGuard, this.body, HARD, 0.85, 0);
      fromModel(G, w, chest, A); mulQ(TMP, [-c[0], -c[1], -c[2], c[3]], TMP[0], TMP[1], TMP[2], TMP[3]);
      for (let e = 0; e < 4; e++) to[q + e] = TMP[e];
    }
    const x = to[q], y = to[q + 1], z = to[q + 2], k = to[q + 3];
    put(D, 2 * (x * y - k * z), 1 - 2 * (x * x + z * z), 2 * (y * z + k * x));
    this.right.thin = this.rightShape.thin;
    this.#hand(this.right, 'R', G, D, hit, dt);
    toModel(A, w, chest, G);
    this.#lift(this.weapon.at, A);
    chestTurn(TMP, w, chest); mulQ(TMP, TMP, x, y, z, k); this.#spin(this.weapon.turn, TMP);
    // левая: фонарь или вторая точка рукояти
    gripOf(H, to, false); put(P, to[C.leftD], to[C.leftD + 1], to[C.leftD + 2]);
    const second = to[C.second], hook = to[C.hook], down = to[C.fling];
    // ручка фонаря всегда лежит ровно по горизонту
    direction(Q, w, chest, P); const flat = (1 - down) * (1 - hook); put(Q, Q[0], Q[1] * (1 - flat), Q[2]); norm(Q);
    inverse(P, w, chest, Q);
    if (this.lanternGuard && second < 0.5 && hook < 0.5) {
      toModel(A, w, chest, H); this.#upright(TMP, Q, down, chest);
      avoid(A, TMP, this.lanternGuard, this.body, HARD, 0, 0);
      fromModel(H, w, chest, A);
    }
    if (second > 0) { mad(F, G, D, this.second); lerp(H, H, F, second); lerp(P, P, D, second); norm(P); }
    this.left.thin = mix(this.leftShape.thin, 0, second);
    // дужка свободна вокруг отвеса: рука сама выбирает удобный поворот
    inverse(V, w, chest, put(V, 0, 1, 0));
    this.#hand(this.left, 'L', H, P, hit && second > 0.5, dt, second < 0.02 && down < 0.02 && hook < 0.02 ? V : null);
    copy(P, this.left.y);
    toModel(A, w, chest, H);
    direction(Q, w, chest, P);
    this.#lift(this.offhand.at, A);
    { const l = this.left; direction(U, w, chest, l.x); direction(E, w, chest, l.y); cross(F, U, E); fromMatrix(TMP, 0, [U[0], E[0], F[0], U[1], E[1], F[1], U[2], E[2], F[2]]); this.#spin(this.offhand.turn, TMP); }
    this.#hang(A, Q, hook, second, down, dt);
  }
  /** Кости руки по решению в осях груди. */
  #hand(a: Arm, n: 'L' | 'R', grip: Vec, d: Vec, hit: boolean, dt: number, axis: Vec | null = null): void {
    const p = this.pose, w = this.world, chest = RIG.index.chest, r = this.#rest[n].arm, cl = bone(`clav.${n}`), up = bone(`arm.${n}`), fo = bone(`fore.${n}`), tw = bone(`twist.${n}`), ha = bone(`hand.${n}`);
    hold(a, grip, d, hit, dt, axis);
    // ключица
    const o = cl * 3; put(U, RIG.rest[o], RIG.rest[o + 1], RIG.rest[o + 2]); sub(F, a.shoulder, U); put(Q, a.side * REST.shoulder[0] - U[0], REST.shoulder[1] - U[1], REST.shoulder[2] - U[2]);
    norm(F); norm(Q); cross(N, Q, F); const wq = 1 + dot(Q, F), l = 1 / Math.hypot(N[0], N[1], N[2], wq), c = cl * 8; p[c] = N[0] * l; p[c + 1] = N[1] * l; p[c + 2] = N[2] * l; p[c + 3] = wq * l;
    solve(RIG, p, w, cl, cl + 1);
    sub(U, a.elbow, a.shoulder); sub(F, a.wrist, a.elbow); cross(N, U, F);
    if (dot(N, N) < 1e-8) cross(N, a.y, F);
    dirOut(U, w, chest); dirOut(F, w, chest); dirOut(N, w, chest);
    aim(M, r.up, U, N); toLocal(p, up * 8, M, w, cl); solve(RIG, p, w, up, up + 1);
    // предплечье само доворачивается на часть поворота кисти, остальное берёт манжета
    direction(X, w, chest, a.x); direction(Y, w, chest, a.y); direction(Z, w, chest, a.z);
    aim(M, r.low, F, N);
    norm(F);
    turnTo(T, M, r.palm[1]); perp(T, T, F); perp(E, Y, F);
    cross(K, T, E); const ang = Math.atan2(dot(K, F), dot(T, E));
    spinAbout(M, F, ang * 0.35); toLocal(p, fo * 8, M, w, up); solve(RIG, p, w, fo, fo + 1);
    spinAbout(M, F, ang * 0.65); toLocal(p, tw * 8, M, w, fo); solve(RIG, p, w, tw, tw + 1);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) M[i * 3 + j] = X[i] * r.palm[0][j] + Y[i] * r.palm[1][j] + Z[i] * r.palm[2][j];
    toLocal(p, ha * 8, M, w, tw); solve(RIG, p, w, ha, ha + 1);
  }
  /** Поворот фонаря с качанием прошлого кадра: d ручка, down насколько корпус отнесён вбок. */
  #upright(out: number[], d: Vec, down: number, chest: number): void {
    put(D, 0, -1, 0);
    if (down > 0) { direction(U, this.world, chest, put(U, 1, 0, 0)); lerp(D, D, U, down); norm(D); }
    perp(F, d, D); cross(E, F, D);
    const c = Math.cos(this.#sway[2]), n = Math.sin(this.#sway[2]);
    put(D, D[0] * c + E[0] * n, D[1] * c + E[1] * n, D[2] * c + E[2] * n); cross(E, D, F); put(E, -E[0], -E[1], -E[2]);
    fromMatrix(out, 0, [F[0], -D[0], -E[0], F[1], -D[1], -E[1], F[2], -D[2], -E[2]]);
  }
  /** Фонарь висит под ручкой и качается от движения руки вокруг неё; на крюке висит за спиной. */
  #hang(hand: Vec, d: Vec, hook: number, second: number, fling: number, dt: number): void {
    const w = this.world, chest = RIG.index.chest, z = this.#sway;
    this.hook = hook;
    copy(A, hand);
    if (hook > 0) {
      rest(Q, RIG, w, chest, HOOK);
      lerp(A, hand, Q, hook);
      // мимо левого бока, а не сквозь плечо
      const arc = Math.sin(Math.PI * hook); direction(U, w, chest, put(U, 0.42 * arc, 0.05 * arc, -0.05 * arc)); mad(A, A, U, 1);
      direction(U, w, chest, put(U, -1, 0, 0)); put(U, U[0], 0, U[2]); norm(U); lerp(F, d, U, second > 0.5 && hook > 0.98 ? 1 : hook); norm(F);
    } else copy(F, d);
    // маятник: ускорение ладони в мире наклоняет корпус
    const [rx, , rz, sin, cos] = this.root, gx = A[0] * cos + A[2] * sin + rx, gz = -A[0] * sin + A[2] * cos + rz;
    if (this.#fresh) { z[0] = gx; z[1] = gz; z[2] = 0; z[3] = 0; }
    const n = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / Math.max(n, 1);
    const fx = F[2] * cos + -F[0] * sin, fz = -F[2] * sin - F[0] * cos; // поперёк ручки, в мире
    const drive = dt > 0 ? ((gx - z[0]) * fx + (gz - z[1]) * fz) / dt : 0; z[0] = gx; z[1] = gz;
    for (let q = 0; q < n; q++) { const acc = -z[2] * 34 - z[3] * 3.4 - (drive - this.#lastDrive) * (1 / Math.max(dt, 1e-3)) * 0.9; z[3] = clamp(z[3] + acc * h, -7, 7); z[2] = clamp(z[2] + z[3] * h, -0.42, 0.42); }
    this.#lastDrive = drive;
    // низ фонаря: отвес, повёрнутый вокруг ручки; в кувырке корпус относит вбок
    put(D, 0, -1, 0);
    if (fling > 0) { direction(U, w, chest, put(U, 1, 0, 0)); lerp(D, D, U, fling); norm(D); }
    perp(F, F, D);
    cross(E, F, D);
    const swing = z[2] * (1 - hook * 0.7), out = E[2] < 0 ? 1 : -1;
    const set = (a: number): void => {
      const cs = Math.cos(a), sn = Math.sin(a);
      put(U, D[0] * cs + E[0] * sn, D[1] * cs + E[1] * sn, D[2] * cs + E[2] * sn);
      cross(V, U, F); // столбцы: X ручка, Y вверх, Z
      fromMatrix(TMP, 0, [F[0], -U[0], V[0], F[1], -U[1], V[1], F[2], -U[2], V[2]]);
    };
    // за спиной фонарь лежит на теле: при наклоне отклоняется назад ровно настолько, чтобы не войти в него
    if (this.lanternGuard && hook > 0.98) {
      const free = (a: number): boolean => { set(swing + a * out); return clear(A, TMP, this.lanternGuard!, this.body, HARD, 0); };
      let n = 0;
      if (free(this.#lean)) while (this.#lean > 0 && n++ < 6 && free(Math.max(0, this.#lean - 0.03))) this.#lean = Math.max(0, this.#lean - 0.03);
      else while (this.#lean < 1.9 && n++ < 40 && !free(this.#lean)) this.#lean += 0.04;
      set(swing + this.#lean * out);
    } else { this.#lean = 0; set(swing); }
    this.#spin(this.lantern.turn, TMP);
    this.#lift(this.lantern.at, A);
    rest(Q, RIG, w, chest, HOOK); this.#lift(this.rack.at, Q);
    chestTurn(TMP, w, chest); this.#spin(this.rack.turn, TMP);
  }
  #lastDrive = 0;
  /** На сколько фонарь отклонён телом назад, рад. */
  #lean = 0;

  #cloth(i: HeroInput, dt: number): void {
    const v = Math.hypot(i.vx, i.vz), t = this.#time, gust = Math.sin(t * 1.3) * 0.6 + Math.sin(t * 2.9 + 1) * 0.4, wd = i.wind ?? [0.5, 0, -0.3], k = 1 + gust * 0.6;
    // встречный поток поднимает плащ, порыв шевелит
    put(W, wd[0] * k - i.vx * 2.3 + Math.sin(t * 9) * v * 0.35, wd[1] + v * 0.35 + Math.sin(t * 11) * v * 0.3, wd[2] * k - i.vz * 2.3 + Math.cos(t * 8) * v * 0.35);
    this.#soft[4].loose = 0.9 * this.state[C.free];
    for (const c of this.#soft) c.step(this.pose, this.world, this.body, this.root, W, dt);
  }
  /** Точка и поворот из осей героя в мир. */
  #lift(out: Vec, p: Vec): void { const [x, y, z, s, c] = this.root; put(out, p[0] * c + p[2] * s + x, p[1] + y, -p[0] * s + p[2] * c + z); }
  #spin(out: number[], q: ArrayLike<number>): void { const s = Math.sin(this.face / 2), c = Math.cos(this.face / 2), [x, y, z, w] = [q[0], q[1], q[2], q[3]]; out[0] = c * x + s * z; out[1] = c * y + s * w; out[2] = c * z - s * x; out[3] = c * w - s * y; }
}
/** Где фонарь висит за спиной: точка покоя, ведёт грудь. */
export const HOOK: readonly [number, number, number] = [0, 1.13, -0.6];

const A = vec(), D = vec(), E = vec(), F = vec(), G = vec(), H = vec(), K = vec(), N = vec(), P = vec(), Q = vec(), T = vec(), U = vec(), V = vec(), W = vec(), X = vec(), Y = vec(), Z = vec(), M = new Array<number>(9).fill(0), TMP = [0, 0, 0, 1];
const toModel = (o: Vec, w: World, chest: number, p: Vec): Vec => rest(o, RIG, w, chest, put(o, p[0], p[1], p[2]));
const fromModel = (o: Vec, w: World, chest: number, p: Vec): Vec => { const t = chest * 12, r = chest * 3, a = p[0] - w[t + 3], b = p[1] - w[t + 7], c = p[2] - w[t + 11]; return put(o, w[t] * a + w[t + 4] * b + w[t + 8] * c + RIG.rest[r], w[t + 1] * a + w[t + 5] * b + w[t + 9] * c + RIG.rest[r + 1], w[t + 2] * a + w[t + 6] * b + w[t + 10] * c + RIG.rest[r + 2]); };
const dirOut = (v: Vec, w: World, i: number): Vec => direction(v, w, i, v);
const turnTo = (o: Vec, m: number[], v: Vec): Vec => put(o, m[0] * v[0] + m[1] * v[1] + m[2] * v[2], m[3] * v[0] + m[4] * v[1] + m[5] * v[2], m[6] * v[0] + m[7] * v[1] + m[8] * v[2]);
/** m = поворот вокруг оси k на угол a, умноженный на m. */
function spinAbout(m: number[], k: Vec, a: number): void {
  const s = Math.sin(a), c = Math.cos(a), t = 1 - c, [x, y, z] = k, R = [c + x * x * t, x * y * t - z * s, x * z * t + y * s, y * x * t + z * s, c + y * y * t, y * z * t - x * s, z * x * t - y * s, z * y * t + x * s, c + z * z * t], o = m.slice();
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) m[i * 3 + j] = R[i * 3] * o[j] + R[i * 3 + 1] * o[3 + j] + R[i * 3 + 2] * o[6 + j];
}
function chestTurn(out: number[], w: World, i: number): void { const t = i * 12; fromMatrix(out, 0, [w[t], w[t + 1], w[t + 2], w[t + 4], w[t + 5], w[t + 6], w[t + 8], w[t + 9], w[t + 10]]); }
function mulQ(out: number[], a: number[], x: number, y: number, z: number, w: number): void { const [p, q, r, s] = a; out[0] = s * x + p * w + q * z - r * y; out[1] = s * y - p * z + q * w + r * x; out[2] = s * z + p * y - q * x + r * w; out[3] = s * w - p * x - q * y - r * z; }
