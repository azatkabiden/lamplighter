// An item in hand goes around body and ground: the motion sets the path, and here it is nudged if the item would hit head, chest, leg or floor.
// Everything is computed in chest axes: the arms are solved in them too.
import { UNIT, type Group, type Model } from '../render/model.ts';
import type { Body } from '../anim/chain.ts';
import { quat, vec, type Vec } from '../anim/vec.ts';
import type { World } from '../anim/skeleton.ts';

/** Item's extreme points in its axes, x, y, z in sequence, in clusters: cluster sphere [x, y, z, radius] and where it ends. A distant cluster is skipped whole. */
export type Guard = { readonly points: Float32Array; readonly balls: Float64Array; readonly ends: Uint16Array };
/** Split points into clusters around the most spread-out of them. */
function clusters(p: Float32Array, k: number): Guard {
  const n = p.length / 3, own = new Uint16Array(n), far = new Float64Array(n).fill(Infinity), points = new Float32Array(p.length), balls = new Float64Array(k * 4), ends = new Uint16Array(k); let seed = 0, at = 0;
  for (let c = 0; c < k; c++) { let top = 0; for (let i = 0; i < n; i++) { const d = (p[i * 3] - p[seed * 3]) ** 2 + (p[i * 3 + 1] - p[seed * 3 + 1]) ** 2 + (p[i * 3 + 2] - p[seed * 3 + 2]) ** 2; if (d < far[i]) { far[i] = d; own[i] = c; } } for (let i = 1; i < n; i++) if (far[i] > far[top]) top = i; seed = top; }
  for (let c = 0; c < k; c++) {
    const mine = [...own.keys()].filter((i) => own[i] === c), mid = [0, 1, 2].map((e) => (Math.min(...mine.map((i) => p[i * 3 + e])) + Math.max(...mine.map((i) => p[i * 3 + e]))) / 2);
    for (const i of mine) points.set(p.subarray(i * 3, i * 3 + 3), at++ * 3);
    balls.set([...mid, Math.max(0, ...mine.map((i) => Math.hypot(...mid.map((v, e) => v - p[i * 3 + e]))))], c * 4); ends[c] = at;
  }
  return { points, balls, ends };
}
/** Bones that live on their own: the chain goes around the body (flail.ts), string and arrow follow the fingers (bow.ts). */
const FREE = /^(chain|bowl|string|ammo)/;
/** Solid part of the item: the handle for the censer, the limbs without string for the bow. */
export function rigid(m: Model): Record<string, Pick<Group, 'position' | 'index'>> {
  if (!m.bones?.some((b) => FREE.test(b.name))) return m.lods[0] as Record<string, Group>;
  const loose = m.bones.map((b) => FREE.test(b.name));
  return Object.fromEntries(Object.entries(m.lods[0]).map(([name, g]) => {
    const to = new Int32Array(g.position.length / 4).fill(-1), position: number[] = [];
    for (let i = 0; i < to.length; i++) if (!loose[g.skin?.[i * 4] ?? 0]) { to[i] = position.length / 4; position.push(...g.position.subarray(i * 4, i * 4 + 4)); }
    return [name, { position: Int16Array.from(position), index: Uint16Array.from([...g.index].reduce<number[]>((o, _, i, all) => (i % 3 === 0 && to[all[i]] >= 0 ? (o.push(to[all[i]], to[all[i + 1]], to[all[i + 2]]), o) : o), [])) }];
  }));
}
/** Pick the n most spread-out points of the model surface. */
export function guard(m: Model, n = 340): Guard {
  const all: number[][] = [], far: number[] = [], out = new Float32Array(n * 3);
  for (const g of Object.values(rigid(m))) {
    const from = all.length;
    for (let i = 0; i < g.position.length; i += 4) all.push([g.position[i] * UNIT, g.position[i + 1] * UNIT, g.position[i + 2] * UNIT]);
    // face midpoints: a wide face hits the head with its middle, not its corners
    for (let i = 0; i < g.index.length; i += 3) { const [a, b, c] = [0, 1, 2].map((k) => all[from + g.index[i + k]]); all.push([(a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3, (a[2] + b[2] + c[2]) / 3]); }
  }
  // first corners (farthest along 26 directions), then evenly over the surface
  const mid = [0, 1, 2].map((c) => (Math.min(...all.map((p) => p[c])) + Math.max(...all.map((p) => p[c]))) / 2), ways: number[][] = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const c of [-1, 0, 1]) if (a || b || c) ways.push([a, b, c]);
  const top = (d: number[]): number => { let i = 0, v = -Infinity; all.forEach((p, j) => { const e = (p[0] - mid[0]) * d[0] + (p[1] - mid[1]) * d[1] + (p[2] - mid[2]) * d[2]; if (e > v) { v = e; i = j; } }); return i; };
  // thin places need denser points: the step is proportional to item thickness at that height
  const thick = new Map<number, number>(), row = (p: number[]): number => Math.round(p[1] / 0.06);
  for (const p of all) thick.set(row(p), Math.max(thick.get(row(p)) ?? 0, Math.hypot(p[0], p[2])));
  const fine = all.map((p) => 1 / (0.05 + thick.get(row(p))!) ** 0.7);
  for (let i = 0; i < all.length; i++) far.push(Infinity);
  let next = 0;
  for (let k = 0; k < n; k++) {
    if (k < ways.length) next = top(ways[k]);
    const q = all[next];
    out.set(q, k * 3); next = 0;
    for (let i = 0; i < all.length; i++) { far[i] = Math.min(far[i], ((all[i][0] - q[0]) ** 2 + (all[i][1] - q[1]) ** 2 + (all[i][2] - q[2]) ** 2) * fine[i]); if (far[i] > far[next]) next = i; }
  }
  return clusters(out, 14);
}

/** Obstacles in chest axes: capsules in sequence [start, end, radius] and the floor plane. */
export class Room {
  readonly caps: Float64Array; readonly count: number;
  /** Floor normal and height of the origin above it. */
  readonly up = new Float64Array(4);
  constructor(count: number) { this.count = count; this.caps = new Float64Array(count * 7); }
  /** Move body capsules (in hero axes) into chest bone axes. floor: floor height in hero axes. */
  load(body: Body, w: World, chest: number, rest: Float32Array, floor: number, /** index to start putting from */ first = 0): void {
    const t = chest * 12, r = chest * 3, c = this.caps;
    for (let i = 0; i < body.list.length; i++) for (let e = 0; e < 2; e++) {
      const o = (first + i) * 7;
      const p = e ? body.to[i] : body.at[i], x = p[0] - w[t + 3], y = p[1] - w[t + 7], z = p[2] - w[t + 11];
      for (let k = 0; k < 3; k++) c[o + e * 3 + k] = w[t + k] * x + w[t + 4 + k] * y + w[t + 8 + k] * z + rest[r + k];
      c[o + 6] = body.list[i].r;
    }
    const u = this.up;
    for (let k = 0; k < 3; k++) u[k] = w[t + 4 + k];
    u[3] = w[t + 7] - floor - u[0] * rest[r] - u[1] * rest[r + 1] - u[2] * rest[r + 2];
  }
  set(i: number, a: Vec, b: Vec, r: number): void { const c = this.caps, o = i * 7; for (let k = 0; k < 3; k++) { c[o + k] = a[k]; c[o + 3 + k] = b[k]; } c[o + 6] = r; }
}
/** Deepest spot: deep[0] how deep, n push-out direction, at item point, on capsule index (−1 floor), to point on its axis. */
export type Dent = { readonly deep: Float64Array; on: number; readonly n: Vec; readonly at: Vec; readonly to: Vec };
export const dent = (): Dent => ({ deep: new Float64Array(1), on: -1, n: vec(), at: vec(), to: vec() });
const FIST = 0.17 ** 2;
const POINT: Guard = { points: new Float32Array(3), balls: new Float64Array(4), ends: Uint16Array.of(1) }, STILL = quat();
/** Item g at place at with rotation q. own: capsules of the holding arm, only points beyond the fist avoid them. grip: height on the grip of the second fist (own2 its arm), below −9 none. Whether there is penetration deeper than 1 mm. All in one function: fractions passed between functions go on the heap. */
export function dentOf(o: Dent, g: Guard, at: Vec, q: Vec, room: Room, mask: number, own: number, gap: number, grip = -10, own2 = 0): boolean {
  const x = q[0], y = q[1], z = q[2], w = q[3], a0 = at[0], a1 = at[1], a2 = at[2], u = room.up, u0 = u[0], u1 = u[1], u2 = u[2], u3 = u[3], c = room.caps, count = room.count, n = o.n, A = o.at, T = o.to;
  const P = g.points, balls = g.balls, ends = g.ends, all = mask | own | own2;
  let deep = 0, on = -1, i = 0;
  for (let e = 0; e < ends.length; e++) {
    const end = ends[e] * 3; let live = 0, floor = false;
    {
      const X = balls[e * 4], Y = balls[e * 4 + 1], Z = balls[e * 4 + 2], R = balls[e * 4 + 3], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), d = 2 * (x * Y - y * X), px = a0 + X + w * a + y * d - z * b, py = a1 + Y + w * b + z * a - x * d, pz = a2 + Z + w * d + x * b - y * a;
      floor = gap + R - (u0 * px + u1 * py + u2 * pz + u3) > deep;
      for (let k = 0; k < count; k++) {
        if (!((all >> k) & 1)) continue;
        const j = k * 7, c0 = c[j], c1 = c[j + 1], c2 = c[j + 2], sx = px - c0, sy = py - c1, sz = pz - c2, dx = c[j + 3] - c0, dy = c[j + 4] - c1, dz = c[j + 5] - c2, m = c[j + 6] + gap + R - deep, f = (sx * dx + sy * dy + sz * dz) / (dx * dx + dy * dy + dz * dz || 1), t = f < 0 ? 0 : f > 1 ? 1 : f, ex = sx - dx * t, ey = sy - dy * t, ez = sz - dz * t;
        if (m > 0 && ex * ex + ey * ey + ez * ez < m * m) live |= 1 << k;
      }
    }
    if (!live && !floor) { i = end; continue; }
    for (; i < end; i += 3) {
      const X = P[i], Y = P[i + 1], Z = P[i + 2], a = 2 * (y * Z - z * Y), b = 2 * (z * X - x * Z), d = 2 * (x * Y - y * X), h = Y - grip;
      const px = a0 + X + w * a + y * d - z * b, py = a1 + Y + w * b + z * a - x * d, pz = a2 + Z + w * d + x * b - y * a;
      const bits = live & (mask | (X * X + Y * Y + Z * Z > FIST ? own : 0) | (h * h > FIST ? own2 : 0)), low = gap - (u0 * px + u1 * py + u2 * pz + u3);
      if (low > deep) { deep = low; on = -1; n[0] = u0; n[1] = u1; n[2] = u2; A[0] = px; A[1] = py; A[2] = pz; }
      for (let k = 0; bits >> k; k++) {
        if (!((bits >> k) & 1)) continue;
        const j = k * 7, c0 = c[j], c1 = c[j + 1], c2 = c[j + 2], sx = px - c0, sy = py - c1, sz = pz - c2, dx = c[j + 3] - c0, dy = c[j + 4] - c1, dz = c[j + 5] - c2, r = c[j + 6] + gap, m = r - deep;
        const f = (sx * dx + sy * dy + sz * dz) / (dx * dx + dy * dy + dz * dz || 1), t = f < 0 ? 0 : f > 1 ? 1 : f, ex = sx - dx * t, ey = sy - dy * t, ez = sz - dz * t, l2 = ex * ex + ey * ey + ez * ez;
        if (m <= 0 || l2 >= m * m) continue;
        const l = Math.sqrt(l2) || 1e-6;
        deep = r - l; on = k; n[0] = ex / l; n[1] = ey / l; n[2] = ez / l; A[0] = px; A[1] = py; A[2] = pz; T[0] = c0 + dx * t; T[1] = c1 + dy * t; T[2] = c2 + dz * t;
      }
    }
  }
  o.deep[0] = deep; o.on = on;
  return deep > 1e-3;
}
/** Sphere of radius r against capsules and floor. */
export const dentBall = (o: Dent, at: Vec, r: number, room: Room, mask: number): boolean => dentOf(o, POINT, at, STILL, room, mask, 0, r);
/** q = small rotation r (rad per axis) multiplied into q. */
export function spin(q: Vec, x: number, y: number, z: number): void {
  const a = q[0], b = q[1], c = q[2], d = q[3], X = x / 2, Y = y / 2, Z = z / 2, nx = a + X * d + Y * c - Z * b, ny = b - X * c + Y * d + Z * a, nz = c + X * b - Y * a + Z * d, nw = d - X * a - Y * b - Z * c, l = Math.sqrt(nx * nx + ny * ny + nz * nz + nw * nw);
  q[0] = nx / l; q[1] = ny / l; q[2] = nz / l; q[3] = nw / l;
}
