// Bow in frame: the string follows the right hand's fingers, limbs bend, the arrow rests on the string. A released string quivers. Model bones are here too, sizes shared with models/ranged/bow.
import type { BoneSink } from '../anim/skeleton.ts';
import { clamp, vec, type Vec } from '../anim/vec.ts';
import type { Model } from '../render/model.ts';
import type { Hero, HeroInput } from './body.ts';

/** turn: how much the bow is rotated in the fist so the string passes the forearm. In its axes the arrow flies along +X. rest: arrow height above the palm; brace: string at rest; tip: limb end; root: where the limb bends. */
export const BOW = { turn: 0.62, rest: 0.118, brace: 0.15, tip: [-0.1, 0.56], root: 0.15, long: 0.8 } as const;
/** Bone order after root. */
export const BOW_BONES = ['limb.T', 'limb.B', 'string.T', 'string.B', 'ammo'] as const;
export const strung = (m: Model): boolean => !!m.bones?.some((b) => b.name === 'string.T');

const { sin: S, cos: O } = { sin: Math.sin(BOW.turn), cos: Math.cos(BOW.turn) }, M = new Float32Array(16), NONE = new Float32Array(16), P = vec();
M[15] = NONE[15] = 1;
/** Limb bend rad per meter of draw; string quiver: frequency and damping. */
const BEND = 0.62, RING = 95, DAMP = 16;

export class Bow {
  /** Arrow nock in bow axes: [along arrow, up, sideways]. */
  readonly nock = vec(-BOW.brace, BOW.rest, 0);
  /** Fingers on the string 0…1 and whether an arrow is laid. */
  on = 0; loaded = false;
  #since = 9; #shake = 0; #was = '';
  /** After hero.update with the same input. */
  update(h: Hero, i: HeroInput, dt: number): void {
    const a = i.act, id = a?.id ?? '', pull = id === 'bow.0' && a!.t > a!.touch * TAKE, n = this.nock;
    this.#since += dt;
    // released: the string snapped forward and quivers
    if (this.on > 0.5 && !pull) { this.#shake = clamp(-n[0] - BOW.brace, 0.05, 0.3) * 0.22; this.#since = 0; this.on = 0; this.loaded = false; }
    else if (id === 'shoot' && this.#was !== 'shoot') { this.#shake = 0.05; this.#since = 0; }
    this.#was = id;
    if (pull) {
      this.on = Math.min(1, this.on + dt / 0.07); this.loaded = true;
      fingers(P, h); const k = this.on * this.on * (3 - 2 * this.on);
      n[0] = -BOW.brace + (Math.min(-BOW.brace, P[0]) + BOW.brace) * k; n[1] = BOW.rest + (clamp(P[1], BOW.rest - 0.12, BOW.rest + 0.12) - BOW.rest) * k; n[2] = clamp(P[2], -0.12, 0.12) * k;
    } else { this.on = 0; this.loaded = false; n[0] = -BOW.brace + this.#shake * Math.cos(this.#since * RING) * Math.exp(-this.#since * DAMP); n[1] = BOW.rest; n[2] = 0; }
  }
  write(sink: BoneSink, row: number): void {
    const n = this.nock, bend = Math.max(-0.05, -n[0] - BOW.brace) * BEND, [tx, ty] = BOW.tip;
    for (let k = 0; k < 2; k++) {
      const up = k ? -1 : 1, a = bend * up, c = Math.cos(a), s = Math.sin(a), ry = BOW.root * up, dx = tx, dy = ty * up - ry;
      // limb around the root, toward the shooter
      set(c, s, -s, c, s * ry, ry - c * ry, 0, 0); sink.set(row, 1 + k, M);
      // half of the string: from the straight line from limb end to middle into the line to the fingers
      const ex = tx * c - dy * s, ey = ry + dx * s + dy * c, sx = n[0] - ex, sy = n[1] - ey, sz = n[2], ox = -BOW.brace - tx, oy = BOW.rest - ty * up;
      cord(ox, oy, sx, sy, sz, tx, ty * up, ex, ey); sink.set(row, 3 + k, M);
    }
    // arrow from the fingers to the shelf above the fist
    if (!this.loaded) { sink.set(row, 5, NONE); return; }
    const lx = -n[0] + 0.02, ly = BOW.rest - n[1], lz = -n[2], l = Math.hypot(lx, ly, lz), x = lx / l, y = ly / l, z = lz / l, q = Math.hypot(x, y) || 1;
    axes(x, y, z, -y / q, x / q, 0, n[0], n[1], n[2], -BOW.brace, BOW.rest, 0, 1); sink.set(row, 5, M);
  }
}
/** Draw fraction from which fingers are already on the string. */
const TAKE = 0.3;
/** Right hand fingers in bow axes. */
export function fingers(o: Vec, h: Hero): void {
  const q = h.offhand.turn, a = h.offhand.at, b = h.weapon.at, x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], i = -q[0], j = -q[1], k = -q[2], w = q[3], u = 2 * (j * z - k * y), v = 2 * (k * x - i * z), t = 2 * (i * y - j * x);
  const X = x + w * u + j * t - k * v, Y = y + w * v + k * u - i * t, Z = z + w * t + i * v - j * u;
  o[0] = X * O - Z * S; o[1] = Y; o[2] = X * S + Z * O;
}
/** Matrix from bow axes to model axes: M = R · A · Rᵀ, where A acts in bow axes. Here A is planar: rotation and shift in the XY plane. */
function set(a: number, b: number, c: number, d: number, tx: number, ty: number, sx: number, sz: number): void { put(a, b, 0, c, d, 0, sx, sz, 1, tx, ty, 0); }
/** A by columns in bow axes, then rotation turn on both sides. */
function put(ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, tx: number, ty: number, tz: number): void {
  // columns for model axes: model X = bow O·x + S·z, model Z = −S·x + O·z
  const px = O * ax + S * cx, py = O * ay + S * cy, pz = O * az + S * cz, qx = -S * ax + O * cx, qy = -S * ay + O * cy, qz = -S * az + O * cz;
  M[0] = O * px + S * pz; M[1] = py; M[2] = -S * px + O * pz; M[4] = O * bx + S * bz; M[5] = by; M[6] = -S * bx + O * bz; M[8] = O * qx + S * qz; M[9] = qy; M[10] = -S * qx + O * qz; M[12] = O * tx + S * tz; M[13] = ty; M[14] = -S * tx + O * tz;
}
/** Segment (ox, oy) starting at (px, py) maps to (sx, sy, sz) starting at (ex, ey), same thickness. */
function cord(ox: number, oy: number, sx: number, sy: number, sz: number, px: number, py: number, ex: number, ey: number): void {
  const L = Math.hypot(ox, oy), l = Math.hypot(sx, sy, sz) || 1e-6, u = ox / L, v = oy / L, x = sx / l, y = sy / l, z = sz / l, q = Math.hypot(x, y) || 1, nx = -y / q, ny = x / q, cx = y * 0 - z * ny, cy = z * nx - x * 0, cz = x * ny - y * nx, k = l / L;
  // stretch along [u, v], none across [−v, u] or z
  const ax = x * k * u - nx * v, ay = y * k * u - ny * v, az = z * k * u, bx = x * k * v + nx * u, by = y * k * v + ny * u, bz = z * k * v;
  put(ax, ay, az, bx, by, bz, cx, cy, cz, ex - ax * px - bx * py, ey - ay * px - by * py, -az * px - bz * py);
}
/** Rigid item with axis +X and up +Y, point p becomes point t. */
function axes(x: number, y: number, z: number, ux: number, uy: number, uz: number, tx: number, ty: number, tz: number, px: number, py: number, pz: number, k: number): void {
  const cx = y * uz - z * uy, cy = z * ux - x * uz, cz = x * uy - y * ux;
  put(x * k, y * k, z * k, ux * k, uy * k, uz * k, cx * k, cy * k, cz * k, tx - (x * px + ux * py + cx * pz) * k, ty - (y * px + uy * py + cy * pz) * k, tz - (z * px + uz * py + cz * pz) * k);
}
