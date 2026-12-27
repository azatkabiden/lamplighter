// Cloth, scarf, hood tail, lantern on a bail: a bone chain on springs. Doesn't pass through body (capsules) or ground.
import { clamp, copy, cross, dot, from, len, mad, norm, point, put, quat, sub, vec, type Vec } from './vec.ts';
import { multiply, solve, STEP, type Pose, type Skeleton, type World } from './skeleton.ts';

/** Capsule on bones: from point a to b (rest positions), radius r. */
export type Capsule = { a: number; from: ArrayLike<number>; b: number; to: ArrayLike<number>; r: number };
/** Body capsules in the world for this frame. */
export class Body {
  readonly list: readonly Capsule[];
  readonly at: Vec[]; readonly to: Vec[];
  constructor(list: readonly Capsule[]) { this.list = list; this.at = list.map(() => vec()); this.to = list.map(() => vec()); }
  update(s: Skeleton, w: World): void { for (let i = 0; i < this.list.length; i++) { const c = this.list[i]; rest(this.at[i], s, w, c.a, c.from); rest(this.to[i], s, w, c.b, c.to); } }
}
/** Rest point p driven by bone i. */
export const rest = (o: Vec, s: Skeleton, w: World, i: number, p: ArrayLike<number>): Vec => { const l = i * 3; return point(o, w, i, put(o, p[0] - s.rest[l], p[1] - s.rest[l + 1], p[2] - s.rest[l + 2])); };

export type ChainOptions = {
  /** Bones from root to tip and where the last ends (rest point). */
  bones: readonly string[]; tip: ArrayLike<number>;
  /** Stiffness toward rest pose, damping per second, gravity, windage. */
  stiff?: number; damp?: number; weight?: number; sail?: number;
  /** Thickness and which capsules hold it (ids in Body). fat: extra thickness for same-numbered capsules. */
  r?: number; against?: readonly number[]; fat?: readonly number[];
  /** Wide sheet: capsules push it back and forth, not sideways. */
  wide?: boolean;
  /** Capsules push the ribbon only back and forth, not sideways: the scarf end lies on the chest and doesn't slide aside. */
  flat?: boolean;
  /** Corners of the last link's lower edge (rest points): the edge doesn't go underground, the link straightens. */
  hem?: readonly ArrayLike<number>[];
  /** How much cloth follows the body at once, 0…1: 0 spring only, 1 glued. */
  follow?: number;
  /** Link deviation limit from rest, rad. */
  limit?: number;
};
const A = vec(), P = vec(), Q = vec(), G = vec(), H = vec(), K = vec(), D = vec(), T = vec(), q = quat(), parentQ = quat(), backQ = quat();

export class Chain {
  readonly o: Required<ChainOptions>; readonly ids: number[];
  readonly #s: Skeleton; readonly #pos: Vec[]; readonly #vel: Vec[]; readonly #dir: Vec[]; readonly #len: Float64Array; /** Thickness for each capsule in against. */ readonly #fat: Float64Array; readonly #goal: Vec[];
  /** Addition to deviation limit, rad: kneeling and lying, cloth needs more freedom. */
  loose = 0;
  /** Body lying, 0…1: the sheet grows heavier and doesn't stand up above its start. */
  lying = 0;
  #fresh = true;
  constructor(s: Skeleton, o: ChainOptions) {
    this.#s = s;
    this.o = { stiff: 60, damp: 6, weight: 6, sail: 1, r: 0.03, against: [], fat: [], limit: 1.2, follow: 0.4, wide: false, flat: false, hem: [], ...o };
    this.ids = o.bones.map((b) => s.index[b]);
    const at = (i: number): Vec => (i < this.ids.length ? from(s.rest.subarray(this.ids[i] * 3)) : from(o.tip));
    this.#dir = this.ids.map((_, i) => sub(vec(), at(i + 1), at(i)));
    this.#len = Float64Array.from(this.#dir, len); for (const d of this.#dir) norm(d);
    this.#fat = Float64Array.from(this.o.against, (_, e) => this.o.r + (this.o.fat[e] ?? 0));
    this.#pos = this.ids.map(() => vec()); this.#vel = this.ids.map(() => vec()); this.#goal = this.ids.map(() => vec());
  }
  /** After teleport: settle into rest without a jerk. */
  reset(): void { this.#fresh = true; }

  /** Pose p is augmented with link rotations, world is recomputed. root: model position and yaw [x, y, z, sin, cos], wind in world, m/s². At dt = 0 cloth stands as it was. */
  step(p: Pose, world: World, body: Body, root: Vec, wind: Vec, dt: number, ground = 0.03): void {
    const o = this.o, stiff = o.stiff, damp = o.damp, weight = o.weight, sail = o.sail, against = o.against, wide = o.wide, S = this.#s, n = this.ids.length;
    const still = !(dt > 0), subs = still ? 0 : Math.max(1, Math.ceil(dt / 0.0125)), h = still ? 0 : dt / subs, keep = Math.exp(-damp * h), sin = root[3], cos = root[4];
    for (let i = 0; i < n; i++) {
      const id = this.ids[i], t = id * 12, par = S.parent[id], pos = this.#pos[i], v = this.#vel[i], L = this.#len[i], goal = this.#goal[i];
      solve(S, p, world, id, id + 1);
      A[0] = world[t + 3]; A[1] = world[t + 7]; A[2] = world[t + 11]; NUM[0] = L;
      dirOf(G, world, t, this.#dir[i]); // where the link would look without a spring
      ahead(P, A, G); toWorld(Q, P, root);
      // nodes live in the world, so cloth lags running and turning by itself; after a move and broken numbers it starts from rest
      if (this.#fresh || !Number.isFinite(pos[0] + pos[1] + pos[2] + v[0] + v[1] + v[2])) { copy(pos, Q); v[0] = v[1] = v[2] = 0; }
      else if (!still) { const f = o.follow; pos[0] += (Q[0] - goal[0]) * f; pos[1] += (Q[1] - goal[1]) * f; pos[2] += (Q[2] - goal[2]) * f; }
      if (!still || this.#fresh) copy(goal, Q);
      toModel(P, pos, root);
      const sink = (0.3 - A[1]) / 0.2, limit = o.limit + this.loose + (!wide || sink < 0 ? 0 : sink > 1 ? 1 : sink); // near the ground cloth lies down
      NUM[1] = Math.cos(limit); NUM[2] = Math.sin(limit); NUM[4] = ground;
      if (still) fix(P, A, G);
      else {
        H[0] = v[0] * cos - v[2] * sin; H[1] = v[1]; H[2] = v[0] * sin + v[2] * cos;
        // gravity is already in the rest pose, so only what the parent tilted is added
        const u = par * 12, ux = par < 0 ? 0 : world[u + 1], uy = par < 0 ? 1 : world[u + 5], uz = par < 0 ? 0 : world[u + 9];
        K[0] = (wind[0] * cos - wind[2] * sin) * sail + ux * weight; K[1] = wind[1] * sail + (uy - 1) * weight; K[2] = (wind[0] * sin + wind[2] * cos) * sail + uz * weight;
        const lying = this.lying; if (lying > 0) { K[0] *= 1 - lying; K[1] = K[1] * (1 - lying) - 12 * lying; K[2] *= 1 - lying; }
        if (wide && K[2] > 0) K[2] *= 0.3; // wind presses the sheet to the legs weakly: the legs themselves hold it
        for (let k = 0; k < subs; k++) {
          copy(Q, P);
          for (let c = 0; c < 3; c++) { H[c] = (H[c] + ((A[c] + G[c] * L - P[c]) * stiff + K[c]) * h) * keep; P[c] += H[c] * h; }
          fix(P, A, G);
          for (let e = 0; e < against.length; e++) {
            const b = against[e], fat = this.#fat[e], leg = wide && fat > o.r, at = body.at[b], to = body.to[b];
            NUM[3] = body.list[b].r + fat; push(P, at, to, wide || o.flat, leg);
            if (!leg) continue;
            // the link middle doesn't pass either: else a knee between nodes pierces the sheet
            for (let c = 0; c < 3; c++) D[c] = (A[c] + P[c]) / 2;
            copy(T, D); push(T, at, to, true, true);
            for (let c = 0; c < 3; c++) P[c] += 2 * (T[c] - D[c]);
          }
          fix(P, A, G);
          if (wide) { const m = A[0] + G[0] * L, e = L * 0.16, far = L * 0.34, lo = Math.max(m - e, A[0] - far), hi = Math.min(m + e, A[0] + far); P[0] = Math.min(hi, Math.max(lo, P[0])); fix(P, A, G); }
          if (P[1] < ground) lay(P, A, wide);
          else if (lying > 0 && P[1] > A[1] + L * (1 - 1.15 * lying)) { NUM[4] = Math.max(ground, A[1] + L * (1 - 1.15 * lying)); lay(P, A, wide); NUM[4] = ground; }
          for (let c = 0; c < 3; c++) H[c] = (P[c] - Q[c]) / h;
        }
        toWorld(pos, P, root);
        v[0] = H[0] * cos + H[2] * sin; v[1] = H[1]; v[2] = -H[0] * sin + H[2] * cos;
      }
      // link rotation: from rest direction to new, in parent axes
      sub(Q, P, A); norm(Q);
      between(q, G, Q);
      if (par >= 0) { turnOf(parentQ, world, par * 12); for (let c = 0; c < 3; c++) backQ[c] = -parentQ[c]; backQ[3] = parentQ[3]; multiply(q, 0, q, 0, parentQ, 0); multiply(q, 0, backQ, 0, q, 0); }
      multiply(p, id * STEP, q, 0, p, id * STEP);
      solve(S, p, world, id, id + 1);
      if (i === n - 1 && o.hem.length) this.#upright(p, world, id, ground);
    }
    this.#fresh = false;
  }
  /** The last link's rotation is removed just enough for the edge to stay above ground. */
  #upright(p: Pose, world: World, id: number, ground: number): void {
    const S = this.#s, t = id * 12, o = id * STEP, r = id * 3;
    let low = Infinity, flat = Infinity;
    for (let e = 0; e < this.o.hem.length; e++) { const c = this.o.hem[e], x = c[0] - S.rest[r], y = c[1] - S.rest[r + 1], z = c[2] - S.rest[r + 2]; low = Math.min(low, world[t + 4] * x + world[t + 5] * y + world[t + 6] * z + world[t + 7]); flat = Math.min(flat, y + world[t + 7]); }
    if (low >= ground || flat <= low) return;
    // rotation at which the link stands straight, in parent axes
    turnOf(parentQ, world, S.parent[id] * 12);
    const k = clamp((ground - low) / (flat - low)), sg = -parentQ[0] * p[o] - parentQ[1] * p[o + 1] - parentQ[2] * p[o + 2] + parentQ[3] * p[o + 3] < 0 ? -1 : 1;
    let l = 0;
    for (let c = 0; c < 4; c++) { p[o + c] = p[o + c] * (1 - k) + (c < 3 ? -parentQ[c] : parentQ[c]) * sg * k; l += p[o + c] ** 2; }
    l = Math.sqrt(l); for (let c = 0; c < 4; c++) p[o + c] /= l;
    solve(S, p, world, id, id + 1);
  }
}
/** From world into hero axes and back. */
function toModel(o: Vec, a: Vec, r: Vec): void { const x = a[0] - r[0], z = a[2] - r[2]; put(o, x * r[4] - z * r[3], a[1] - r[1], x * r[3] + z * r[4]); }
function toWorld(o: Vec, a: Vec, r: Vec): void { put(o, a[0] * r[4] + a[2] * r[3] + r[0], a[1] + r[1], -a[0] * r[3] + a[2] * r[4] + r[2]); }
function dirOf(o: Vec, w: World, t: number, d: Vec): void { put(o, w[t] * d[0] + w[t + 1] * d[1] + w[t + 2] * d[2], w[t + 4] * d[0] + w[t + 5] * d[1] + w[t + 6] * d[2], w[t + 8] * d[0] + w[t + 9] * d[1] + w[t + 10] * d[2]); }
/** Floats for functions below: link length, limit cosine and sine, radius, ground. Passed through a call they'd go on the heap. */
const NUM = new Float64Array(5);
/** Link end if it looks along g. */
function ahead(o: Vec, a: Vec, g: Vec): void { const l = NUM[0]; o[0] = a[0] + g[0] * l; o[1] = a[1] + g[1] * l; o[2] = a[2] + g[2] * l; }
/** Link length is constant, angle from rest at most the limit. */
function fix(p: Vec, a: Vec, g: Vec): void {
  let x = p[0] - a[0], y = p[1] - a[1], z = p[2] - a[2], d = Math.sqrt(x * x + y * y + z * z) || 1; x /= d; y /= d; z /= d;
  const l = NUM[0], c = x * g[0] + y * g[1] + z * g[2], cos = NUM[1];
  if (c < cos) { x -= g[0] * c; y -= g[1] * c; z -= g[2] * c; d = Math.sqrt(x * x + y * y + z * z) || 1; const s = NUM[2] / d; x = x * s + g[0] * cos; y = y * s + g[1] * cos; z = z * s + g[2] * cos; }
  p[0] = a[0] + x * l; p[1] = a[1] + y * l; p[2] = a[2] + z * l;
}
/** Link lies on ground: same length, end at ground level. The sheet always lies back, not under the feet. */
function lay(p: Vec, a: Vec, wide: boolean): void {
  const l = NUM[0], down = clamp((NUM[4] - a[1]) / l, -1, 1), far = l * Math.sqrt(1 - down * down); let x = p[0] - a[0], z = p[2] - a[2];
  if (wide) { x = clamp(x, -0.3 * far, 0.3 * far); z = -Math.sqrt(Math.max(0, far * far - x * x)); }
  else { const d = Math.sqrt(x * x + z * z); if (d > 1e-5) { x *= far / d; z *= far / d; } else z = -far; }
  p[0] = a[0] + x; p[1] = a[1] + down * l; p[2] = a[2] + z;
}
const E = vec();
/** Push a point out of capsule ab. flat: only forward and back. */
function push(p: Vec, a: Vec, b: Vec, flat: boolean, wide: boolean): void {
  const wx = b[0] - a[0], ex = flat ? 0 : wx, ey = b[1] - a[1], ez = b[2] - a[2], px = flat ? 0 : p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2], q = (px * ex + py * ey + pz * ez) / (ex * ex + ey * ey + ez * ez || 1), t = q < 0 ? 0 : q > 1 ? 1 : q;
  let r = NUM[3];
  // sheet sides are bent forward: a leg at the side meets it earlier than the middle
  if (wide) { const s = (a[0] + wx * t) / 0.5; r += 0.4 * (1 - Math.sqrt(1 - Math.min(0.8, s * s))); }
  const x = px - ex * t, y = py - ey * t, z = pz - ez * t, d = Math.sqrt(x * x + y * y + z * z);
  if (d >= r) return;
  const k = d > 1e-5 ? r / d : 0;
  if (!flat) p[0] = a[0] + ex * t + x * k;
  p[1] = a[1] + ey * t + y * k; p[2] = a[2] + ez * t + (k ? z * k : -r);
}
function between(o: Vec, a: Vec, b: Vec): void { cross(E, a, b); const w = 1 + dot(a, b), l = 1 / (Math.sqrt(dot(E, E) + w * w) || 1); o[0] = E[0] * l; o[1] = E[1] * l; o[2] = E[2] * l; o[3] = w * l; }
function turnOf(o: Vec, w: World, t: number): void {
  const a = w[t], b = w[t + 1], c = w[t + 2], d = w[t + 4], e = w[t + 5], f = w[t + 6], g = w[t + 8], h = w[t + 9], i = w[t + 10], s = a + e + i;
  if (s > 0) { const k = Math.sqrt(s + 1) * 2; o[3] = k / 4; o[0] = (h - f) / k; o[1] = (c - g) / k; o[2] = (d - b) / k; }
  else if (a > e && a > i) { const k = Math.sqrt(1 + a - e - i) * 2; o[3] = (h - f) / k; o[0] = k / 4; o[1] = (b + d) / k; o[2] = (c + g) / k; }
  else if (e > i) { const k = Math.sqrt(1 + e - a - i) * 2; o[3] = (c - g) / k; o[0] = (b + d) / k; o[1] = k / 4; o[2] = (f + h) / k; }
  else { const k = Math.sqrt(1 + i - a - e) * 2; o[3] = (d - b) / k; o[0] = (c + g) / k; o[1] = (f + h) / k; o[2] = k / 4; }
}
