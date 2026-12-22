// Ткань, шарф, хвост капюшона, фонарь на дужке: цепочка костей на пружине. Не проходит сквозь тело (капсулы) и землю.
import { clamp, copy, cross, dot, len, mad, norm, point, put, sub, vec, type Vec } from './vec.ts';
import { multiply, solve, STEP, type Pose, type Skeleton, type World } from './skeleton.ts';

/** Капсула на костях: от точки a до b (места в покое), радиус r. */
export type Capsule = { a: number; from: Vec; b: number; to: Vec; r: number };
/** Капсулы тела в мире на этот кадр. */
export class Body {
  readonly list: readonly Capsule[];
  readonly at: Vec[]; readonly to: Vec[];
  constructor(list: readonly Capsule[]) { this.list = list; this.at = list.map(() => vec()); this.to = list.map(() => vec()); }
  update(s: Skeleton, w: World): void { this.list.forEach((c, i) => { rest(this.at[i], s, w, c.a, c.from); rest(this.to[i], s, w, c.b, c.to); }); }
}
/** Точка покоя p, которую ведёт кость i. */
export const rest = (o: Vec, s: Skeleton, w: World, i: number, p: ArrayLike<number>): Vec => { const l = i * 3; return point(o, w, i, put(o, p[0] - s.rest[l], p[1] - s.rest[l + 1], p[2] - s.rest[l + 2])); };

export type ChainOptions = {
  /** Кости от корня к концу и где кончается последняя (точка покоя). */
  bones: readonly string[]; tip: Vec;
  /** Жёсткость к позе покоя, затухание в секунду, тяжесть, парусность. */
  stiff?: number; damp?: number; weight?: number; sail?: number;
  /** Толщина и какие капсулы её держат (номера в Body). */
  r?: number; against?: readonly number[];
  /** Широкое полотнище: капсулы толкают его назад и вперёд, а не вбок. */
  wide?: boolean;
  /** Углы нижнего края последнего звена (точки покоя): край не уходит под землю, звено выпрямляется. */
  hem?: readonly Vec[];
  /** Насколько ткань сразу идёт за телом, 0…1: 0 только пружина, 1 приклеена. */
  follow?: number;
  /** Предел отклонения звена от покоя, рад. */
  limit?: number;
};
const A = vec(), P = vec(), Q = vec(), G = vec(), H = vec(), K = vec(), q = [0, 0, 0, 1], parentQ = [0, 0, 0, 1];

export class Chain {
  readonly o: Required<ChainOptions>; readonly ids: number[];
  readonly #s: Skeleton; readonly #pos: Vec[]; readonly #vel: Vec[]; readonly #dir: Vec[]; readonly #len: number[]; readonly #goal: Vec[];
  /** Прибавка к пределу отклонения, рад: на коленях и лёжа ткани нужно больше свободы. */
  loose = 0;
  #fresh = true;
  constructor(s: Skeleton, o: ChainOptions) {
    this.#s = s;
    this.o = { stiff: 60, damp: 6, weight: 6, sail: 1, r: 0.03, against: [], limit: 1.2, follow: 0.4, wide: false, hem: [], ...o };
    this.ids = o.bones.map((b) => s.index[b]);
    const at = (i: number): Vec => (i < this.ids.length ? [...s.rest.subarray(this.ids[i] * 3, this.ids[i] * 3 + 3)] : [...o.tip]);
    this.#dir = this.ids.map((_, i) => sub(vec(), at(i + 1), at(i)));
    this.#len = this.#dir.map((d) => { const l = len(d); norm(d); return l; });
    this.#pos = this.ids.map(() => vec()); this.#vel = this.ids.map(() => vec()); this.#goal = this.ids.map(() => vec());
  }
  /** После телепорта: встать в покой без рывка. */
  reset(): void { this.#fresh = true; }

  /** Поза p дополняется поворотами звеньев, world пересчитывается. toWorld: положение и разворот модели [x, y, z, sin, cos], wind в мире, м/с². */
  step(p: Pose, world: World, body: Body, root: readonly number[], wind: Vec, dt: number, ground = 0.03): void {
    const { stiff, damp, weight, sail, r, against, limit: far, follow, wide, hem } = this.o, S = this.#s, n = this.ids.length, sub_ = Math.max(1, Math.ceil(dt / 0.0125)), h = dt / sub_, keep = Math.exp(-damp * h), [rx, ry, rz, sin, cos] = root;
    // узлы живут в мире, поэтому ткань отстаёт от бега и поворота сама
    const toModel = (o: Vec, a: Vec): Vec => { const x = a[0] - rx, z = a[2] - rz; return put(o, x * cos - z * sin, a[1] - ry, x * sin + z * cos); };
    const toWorld = (o: Vec, a: Vec): Vec => put(o, a[0] * cos + a[2] * sin + rx, a[1] + ry, -a[0] * sin + a[2] * cos + rz);
    for (let i = 0; i < n; i++) {
      const id = this.ids[i], t = id * 12, par = S.parent[id], pos = this.#pos[i], v = this.#vel[i], L = this.#len[i];
      solve(S, p, world, id, id + 1);
      put(A, world[t + 3], world[t + 7], world[t + 11]);
      put(G, 0, 0, 0);
      dirOf(G, world, t, this.#dir[i]); // куда звено смотрело бы без пружины
      mad(P, A, G, L); toWorld(Q, P);
      const goal = this.#goal[i];
      if (this.#fresh) { copy(pos, Q); put(v, 0, 0, 0); } else mad(pos, pos, sub(P, Q, goal), follow);
      copy(goal, Q);
      toModel(P, pos);
      put(H, v[0] * cos - v[2] * sin, v[1], v[0] * sin + v[2] * cos);
      // тяжесть уже учтена в покое, поэтому добавляется только то, на что наклонился родитель
      const u = par < 0 ? -1 : par * 12, ux = u < 0 ? 0 : world[u + 1], uy = u < 0 ? 1 : world[u + 5], uz = u < 0 ? 0 : world[u + 9];
      put(K, (wind[0] * cos - wind[2] * sin) * sail + ux * weight, wind[1] * sail + (uy - 1) * weight, (wind[0] * sin + wind[2] * cos) * sail + uz * weight);
      const limit = far + this.loose + (wide ? clamp((0.3 - A[1]) / 0.2) : 0); // у самой земли ткань ложится
      for (let k = 0; k < sub_; k++) {
        copy(Q, P);
        for (let c = 0; c < 3; c++) { H[c] = (H[c] + ((A[c] + G[c] * L - P[c]) * stiff + K[c]) * h) * keep; P[c] += H[c] * h; }
        fix(P, A, G, L, limit);
        for (const b of against) push(P, body.at[b], body.to[b], body.list[b].r + r, wide);
        if (P[1] < ground) P[1] = ground;
        fix(P, A, G, L, limit);
        if (wide) { const m = A[0] + G[0] * L, e = L * 0.16, far_ = L * 0.34; P[0] = clamp(clamp(P[0], m - e, m + e), A[0] - far_, A[0] + far_); fix(P, A, G, L, limit); }
        for (let c = 0; c < 3; c++) H[c] = (P[c] - Q[c]) / h;
      }
      toWorld(pos, P);
      put(v, H[0] * cos + H[2] * sin, H[1], -H[0] * sin + H[2] * cos);
      // поворот звена: из направления покоя в новое, в осях родителя
      sub(Q, P, A); norm(Q);
      between(q, G, Q);
      if (par >= 0) { quat(parentQ, world, par * 12); const c = [-parentQ[0], -parentQ[1], -parentQ[2], parentQ[3]]; multiply(q, 0, q, 0, parentQ, 0); multiply(q, 0, c, 0, q, 0); }
      multiply(p, id * STEP, q, 0, p, id * STEP);
      solve(S, p, world, id, id + 1);
      if (i === n - 1 && hem.length) this.#upright(p, world, id, ground);
    }
    this.#fresh = false;
  }
  /** Поворот последнего звена убирается ровно настолько, чтобы край остался над землёй. */
  #upright(p: Pose, world: World, id: number, ground: number): void {
    const S = this.#s, t = id * 12, o = id * STEP, r = id * 3;
    let low = Infinity, flat = Infinity;
    for (const c of this.o.hem) { const x = c[0] - S.rest[r], y = c[1] - S.rest[r + 1], z = c[2] - S.rest[r + 2]; low = Math.min(low, world[t + 4] * x + world[t + 5] * y + world[t + 6] * z + world[t + 7]); flat = Math.min(flat, y + world[t + 7]); }
    if (low >= ground || flat <= low) return;
    // поворот, при котором звено стоит прямо, в осях родителя
    quat(parentQ, world, S.parent[id] * 12);
    const k = clamp((ground - low) / (flat - low)), sg = -parentQ[0] * p[o] - parentQ[1] * p[o + 1] - parentQ[2] * p[o + 2] + parentQ[3] * p[o + 3] < 0 ? -1 : 1;
    let l = 0;
    for (let c = 0; c < 4; c++) { p[o + c] = p[o + c] * (1 - k) + (c < 3 ? -parentQ[c] : parentQ[c]) * sg * k; l += p[o + c] ** 2; }
    l = Math.sqrt(l); for (let c = 0; c < 4; c++) p[o + c] /= l;
    solve(S, p, world, id, id + 1);
  }
}
function dirOf(o: Vec, w: World, t: number, d: Vec): void { put(o, w[t] * d[0] + w[t + 1] * d[1] + w[t + 2] * d[2], w[t + 4] * d[0] + w[t + 5] * d[1] + w[t + 6] * d[2], w[t + 8] * d[0] + w[t + 9] * d[1] + w[t + 10] * d[2]); }
/** Длина звена постоянна, угол от покоя не больше предела. */
function fix(p: Vec, a: Vec, g: Vec, l: number, limit: number): void {
  sub(F, p, a); norm(F);
  const c = dot(F, g), lim = Math.cos(limit);
  if (c < lim) { mad(F, F, g, -c); norm(F); const s = Math.sin(limit); put(F, F[0] * s + g[0] * lim, F[1] * s + g[1] * lim, F[2] * s + g[2] * lim); }
  mad(p, a, F, l);
}
const F = vec(), E = vec(), C = vec();
function push(p: Vec, a: Vec, b: Vec, r: number, wide: boolean): void {
  sub(E, b, a);
  const x = p[0];
  if (wide) { E[0] = 0; p[0] = a[0]; }
  const t = clamp(((p[0] - a[0]) * E[0] + (p[1] - a[1]) * E[1] + (p[2] - a[2]) * E[2]) / (dot(E, E) || 1));
  mad(C, a, E, t); sub(E, p, C);
  const d = len(E);
  if (d < r) mad(p, C, d > 1e-5 ? E : put(E, 0, 0, -1), r / (d > 1e-5 ? d : 1));
  if (wide) p[0] = x;
}
function between(o: number[], a: Vec, b: Vec): void { cross(E, a, b); const w = 1 + dot(a, b), l = 1 / (Math.hypot(E[0], E[1], E[2], w) || 1); o[0] = E[0] * l; o[1] = E[1] * l; o[2] = E[2] * l; o[3] = w * l; }
function quat(o: number[], w: World, t: number): void {
  const a = w[t], b = w[t + 1], c = w[t + 2], d = w[t + 4], e = w[t + 5], f = w[t + 6], g = w[t + 8], h = w[t + 9], i = w[t + 10], s = a + e + i;
  if (s > 0) { const k = Math.sqrt(s + 1) * 2; o[3] = k / 4; o[0] = (h - f) / k; o[1] = (c - g) / k; o[2] = (d - b) / k; }
  else if (a > e && a > i) { const k = Math.sqrt(1 + a - e - i) * 2; o[3] = (h - f) / k; o[0] = k / 4; o[1] = (b + d) / k; o[2] = (c + g) / k; }
  else if (e > i) { const k = Math.sqrt(1 + e - a - i) * 2; o[3] = (c - g) / k; o[0] = (b + d) / k; o[1] = k / 4; o[2] = (f + h) / k; }
  else { const k = Math.sqrt(1 + i - a - e) * 2; o[3] = (d - b) / k; o[0] = (c + g) / k; o[1] = (f + h) / k; o[2] = k / 4; }
}
