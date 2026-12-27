// Censer chain: a pendulum on the handle's end. At rest the bowl hangs and sways with the step, in a hit it follows a keyed path: contact lands exactly at the damage moment, then weight carries it.
import type { BoneSink } from '../anim/skeleton.ts';
import { clamp, cross, dot, len, mad, mix, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import type { Model } from '../render/model.ts';
import { LAMP_BODY } from './arms.ts';
import type { Hero, HeroInput } from './body.ts';

/** Chain sizes in the model: attach point, link length, link count. The model is built from them too (models/melee/thurible.ts). */
export const CHAIN = { top: 0.245, step: 0.09, links: 5 } as const;
/** Bowl path key in hero axes: yaw left from gaze, up above horizon (−1.57 plumb), rad. pull: 1 the path leads the bowl, 0 weight only. */
export type Swing = { at: number; yaw: number; up: number; pull: number };
/** Bowl paths by motion, censer.ts puts them here. */
export const SWINGS: Record<string, readonly Swing[]> = {};
/** Model with chain. */
export const chained = (m: Model): boolean => !!m.bones?.some((b) => b.name === 'bowl');

const { top: TOP, step: STEP, links: LINKS } = CHAIN, BOWL = 0.15, LONG = STEP * LINKS + BOWL;
/** Radius of bowl with clearance, of chain and fist, m. */
const FAT = 0.18, THIN = 0.03, FIST = 0.115;
/** Bowl gravity slightly above earth's: you see it's heavy. Damping per second, haste after the path. */
const G = 17, DAMP = 2.2, HASTE = 55, FAST = 31;
const A = vec(), P = vec(), D = vec(), N = vec(), B = vec(), S = vec(), X = vec(), Z = vec(), Q = vec(), T = vec(), M4 = new Float32Array(16); M4[15] = 1;
/** Bone that isn't visible. */
const NONE = new Float32Array(16);
const spin = (o: Vec, q: ArrayLike<number>, v: Vec): Vec => { const x = v[0], y = v[1], z = v[2], a = 2 * (q[1] * z - q[2] * y), b = 2 * (q[2] * x - q[0] * z), c = 2 * (q[0] * y - q[1] * x), w = q[3]; return put(o, x + w * a + q[1] * c - q[2] * b, y + w * b + q[2] * a - q[0] * c, z + w * c + q[0] * b - q[1] * a); };
const back = (o: Vec, q: ArrayLike<number>, v: Vec): Vec => { const x = v[0], y = v[1], z = v[2], i = -q[0], j = -q[1], k = -q[2], a = 2 * (j * z - k * y), b = 2 * (k * x - i * z), c = 2 * (i * y - j * x), w = q[3]; return put(o, x + w * a + j * c - k * b, y + w * b + k * a - i * c, z + w * c + i * b - j * a); };

export class Flail {
  /** Chain joints in world: start of each link, bowl attach and its middle. */
  readonly nodes: readonly Vec[] = Array.from({ length: LINKS + 2 }, () => vec());
  /** Where each bone's side looks: carried frame to frame, so links don't spin. */
  readonly #side = vec(1); readonly #at = vec(); readonly #speed = vec(); readonly #lag = vec();
  #fresh = true; #act = ''; #since = 9;
  reset(): void { this.#fresh = true; }
  /** After hero.update with the same input. */
  update(h: Hero, i: HeroInput, dt: number): void {
    const w = h.weapon, at = this.#at, v = this.#speed;
    put(D, 0, 1, 0); spin(D, w.turn, D); put(Q, w.at[0], w.at[1], w.at[2]); mad(A, Q, D, TOP);
    if (this.#fresh) { this.#fresh = false; put(at, A[0], A[1] - LONG, A[2]); put(v, 0, 0, 0); put(this.#side, 1, 0, 0); put(this.#lag, 0, 0, 0); }
    if (!(dt > 0)) return;
    const id = i.act?.id ?? '', keys = SWINGS[id]; if (id !== this.#act) { this.#act = id; this.#since = 0; } this.#since += dt;
    const n = Math.max(1, Math.ceil(dt / 0.009)), q = dt / n, sin = h.root[3], cos = h.root[4];
    for (let k = 1; k <= n; k++) {
      put(P, at[0], at[1], at[2]);
      mad(at, at, v, q); at[1] -= G * q * q;
      if (keys && i.act) {
        // the path is taken ahead by the haste delay, so at contact the bowl is in place
        const a = i.act, t = a.t - dt + q * k + 1 / HASTE, u = t < a.touch ? t / Math.max(1e-3, a.touch) - 1 : (t - a.touch) / Math.max(1e-3, a.total - a.touch), pull = swing(keys, u) * smooth(0, 0.07, this.#since);
        const e = Math.cos(S[1]), lx = Math.sin(S[0]) * e, lz = Math.cos(S[0]) * e, g = 1 - Math.exp(-HASTE * q * pull);
        put(T, A[0] + (lx * cos + lz * sin) * LONG, A[1] + Math.sin(S[1]) * LONG, A[2] + (lz * cos - lx * sin) * LONG);
        for (let c = 0; c < 3; c++) at[c] += (T[c] - at[c]) * g;
      }
      this.#hold(h);
      // getting out of a body may take more than a frame: the bowl doesn't jump
      sub(N, at, P); { const far = len(N) / q; if (far > FAST) { mad(at, P, N, FAST / far); sub(D, at, A); norm(D); mad(at, A, D, LONG); } }
      const fade = Math.exp(-DAMP * q); for (let c = 0; c < 3; c++) v[c] = clamp(((at[c] - P[c]) / q) * fade, -30, 30);
    }
    // chain middle lags the bowl: an arc shows on a fast swing
    sub(D, at, A); norm(D); mad(N, v, D, -dot(v, D)); const l = this.#lag; for (let c = 0; c < 3; c++) l[c] += (clamp(-N[c] * 0.035, -0.42, 0.42) - l[c]) * (1 - Math.exp(-30 * dt));
    const o = this.nodes; put(o[0], A[0], A[1], A[2]);
    for (let k = 0; k < LINKS; k++) { mad(N, D, l, 1 - (2 * k + 1) / LINKS); norm(N); mad(o[k + 1], o[k], N, STEP); }
    mad(N, D, l, -1.1); norm(N); mad(o[LINKS + 1], o[LINKS], N, BOWL);
  }
  /** Chain length, body, lantern and ground. */
  #hold(h: Hero): void {
    const at = this.#at, [rx, ry, rz, sin, cos] = h.root, list = h.body.list, lamp = h.lantern;
    for (let k = 0; k < 8; k++) {
      sub(D, at, A); norm(D); mad(at, A, D, LONG);
      let bad = false;
      const out = (r: number, u: number): void => { const d = len(N); if (d >= r) return; if (d < 1e-6) put(N, 0, 0, 1); mad(at, at, N, (r - d) / Math.max(d, 1e-6) / u); bad = true; };
      if (floor(at, ry)) bad = true;
      // bowl and two chain points against body capsules, in world
      for (let e = 0; e < 3; e++) {
        const u = e === 0 ? 1 : e === 1 ? 0.72 : 0.42, fat = e ? THIN : FAT;
        for (let c = 0; c < list.length; c++) {
          mad(B, A, D, 0); for (let g = 0; g < 3; g++) B[g] = A[g] + (at[g] - A[g]) * u;
          const a = h.body.at[c], b = h.body.to[c], ax = a[0] * cos + a[2] * sin + rx, ay = a[1] + ry, az = a[2] * cos - a[0] * sin + rz, dx = b[0] * cos + b[2] * sin + rx - ax, dy = b[1] + ry - ay, dz = b[2] * cos - b[0] * sin + rz - az, f = clamp(((B[0] - ax) * dx + (B[1] - ay) * dy + (B[2] - az) * dz) / (dx * dx + dy * dy + dz * dz || 1));
          put(N, B[0] - ax - dx * f, B[1] - ay - dy * f, B[2] - az - dz * f); out(list[c].r + fat, u);
        }
        for (let g = 0; g < 3; g++) B[g] = A[g] + (at[g] - A[g]) * u;
        sub(N, B, h.weapon.at); out(FIST + fat, u);
        put(X, 0, -1, 0); spin(X, lamp.turn, X); sub(N, B, lamp.at); { const f = clamp(dot(N, X), LAMP_BODY[0], LAMP_BODY[1]); mad(N, N, X, -f); } out(LAMP_BODY[2] + fat, u);
      }
      if (!bad) break;
    }
    sub(D, at, A); norm(D); mad(at, A, D, LONG); floor(at, ry);
  }
  /** Model bones: root is the handle, then links and bowl, in weapon axes. */
  write(h: Hero, sink: BoneSink, row: number): void {
    const o = this.nodes, w = h.weapon, side = this.#side;
    for (let k = 0; k <= LINKS; k++) {
      sub(D, o[k + 1], o[k]); norm(D); perp(side, side, D);
      back(N, w.turn, D); back(X, w.turn, side); cross(Z, X, N); sub(B, o[k], w.at); back(B, w.turn, B);
      const y = TOP + STEP * k; for (let c = 0; c < 3; c++) { M4[c] = X[c]; M4[4 + c] = N[c]; M4[8 + c] = Z[c]; M4[12 + c] = B[c] - N[c] * y; }
      sink.set(row, k + 1, M4);
    }
    // the bomb lies in the bowl until thrown
    sink.set(row, LINKS + 2, h.loaded ? M4 : NONE);
  }
}
/** Bowl no lower than the ground at the same chain length: lands farther from the hand. */
function floor(at: Vec, ry: number): boolean {
  if (at[1] >= ry + FAT) return false;
  const x = at[0] - A[0], z = at[2] - A[2], h = clamp(ry + FAT - A[1], -LONG, LONG), l = Math.sqrt(x * x + z * z) || 1e-6, k = Math.sqrt(LONG * LONG - h * h) / l;
  at[0] = A[0] + x * k; at[1] = A[1] + h; at[2] = A[2] + z * k; return true;
}
/** Place on the path: angles into S, returns pull. */
function swing(k: readonly Swing[], u: number): number {
  let i = 0; while (i < k.length - 2 && u > k[i + 1].at) i++;
  const a = k[i], b = k[Math.min(i + 1, k.length - 1)], t = clamp((u - a.at) / (b.at - a.at || 1));
  S[0] = mix(a.yaw, b.yaw, t); S[1] = mix(a.up, b.up, t);
  return mix(a.pull, b.pull, t);
}
