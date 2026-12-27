// Mine rock: layered slate, pillars to the ceiling, scree, ore, crystals, pale mushrooms and lichen. Silhouette: flat offset slabs, sharp clusters.
import { at, cone, define, empty, fell, finish, hex, M, mix, poly, rng, TAU, tm, U, V, type Frame, type Mesh, type Part, type Rng, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, beam, Bunch, lathe, linear, ribbon, shade } from '../common/lib.ts';

const UP: V3 = [0, 1, 0];
export const SLATE = ['#6d6880', '#5a566e', '#7b7288', '#4f4c66', '#68607a', '#857a86'];
/** Tarred timbering: warm against the violet rock. */
export const TIMBER = ['#8a5c36', '#74492b', '#9a6a40', '#694226', '#80542f'];
export const RUST = ['#7d4a34', '#6a4038', '#8f5a3c'];
/** Cluster colors: amethyst, azure, rose, amber. */
export const GEM = ['#9a6cff', '#4fc4ff', '#ff72c4', '#ffb648'];

/** Slate slab: an uneven polygon, top nearly flat. */
export const flag = (rx: number, h: number, rz: number, R: Rng, n = 8): Sdf => { const P: number[][] = [[R.r(-0.06, 0.06), 1, R.r(-0.06, 0.06), h], [R.r(-0.05, 0.05), -1, R.r(-0.05, 0.05), h]]; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.r(-0.22, 0.22), c = Math.cos(a), s = Math.sin(a), y = R.r(-0.35, 0.2); P.push([c, y, s, Math.hypot(c * rx, s * rz) * R.r(0.82, 1)]); } return poly(P as unknown as V3[], 0.028, Math.hypot(rx, h, rz) * 1.2); };
/** Same slab as an exact mesh: flat faces, a ledge under the top, chipped edge. Does not crumple at far ranks. */
function plate(X: Frame, rx: number, h: number, rz: number, R: Rng, lod: number): Mesh {
  const m = empty(), n = [9, 7, 6][lod], o = R.r(0, 40), step = R.r(-0.3, 0.25), dir = Array.from({ length: n }, (_, i): number[] => { const a = (i / n) * TAU + R.r(-0.2, 0.2), k = R.r(0.84, 1.06); return [Math.cos(a) * rx * k, Math.sin(a) * rz * k, R.r(-0.12, 0.12)]; });
  const ring = (lod > 1 ? [[-1, 0.9, 0], [0.62, 1, 0.5], [1, 0.84, 0.8]] : [[-1, 0.88, 0], [step, 1.0, 0.6], [step + 0.14, 0.92, 0.1], [0.72, 0.96, 0.5], [1, 0.83, 0.8]]), at3 = (r: number, i: number): V3 => { const d = dir[i % n]; return [d[0] * ring[r][1], (ring[r][0] + (r && r < ring.length - 1 ? d[2] : 0)) * h, d[1] * ring[r][1]]; };
  const face = (P: V3[], e: number[], ao: number[]): void => { const c = V.cross(V.sub(P[2], P[0]), V.sub(P[1], P[0])), N = V.norm(c) as unknown as V3, q = m.ao.length; P.forEach((v, i) => { m.pos.push(...M.pt(X, v)); m.nor.push(...M.dir(X, N)); m.paint.push(v[0] + o, v[1], v[2]); m.ao.push(ao[i]); m.edge.push(e[i]); m.gap.push(0); }); for (let i = 2; i < P.length; i++) m.idx.push(q, q + i, q + i - 1); };
  for (let r = 1; r < ring.length; r++) for (let i = 0; i < n; i++) { const a = r === 1 ? 0.5 : 0.95, e0 = ring[r - 1][2], e1 = ring[r][2]; face([at3(r - 1, i), at3(r - 1, i + 1), at3(r, i + 1), at3(r, i)], [e0, e0, e1, e1], [a, a, 1, 1]); }
  face(Array.from({ length: n }, (_, i) => at3(ring.length - 1, i)), Array(n).fill(0.6), Array(n).fill(1));
  face(Array.from({ length: n }, (_, i) => at3(0, n - 1 - i)), Array(n).fill(0), Array(n).fill(0.3));
  return m;
}
/** Stack of slabs: layers offset and slightly turned, narrower upward. */
function layers(R: Rng, H: number, rx: number, rz: number, n: number, x: number, z: number, o: { lod: number; taper?: number; lean?: number }): Part[] {
  const p: Part[] = [], tilt = R.r(-0.07, 0.07), hs = Array.from({ length: n }, () => R.r(0.7, 1.3)), sum = hs.reduce((a, b) => a + b, 0);
  let y = -0.08;
  hs.forEach((q, i) => { const h = (q / sum) * (H + 0.08), t = i / Math.max(1, n - 1), k = mix(1.05, o.taper ?? 0.74, t) * R.r(0.9, 1.1), c = linear(SLATE[(i * 2 + Math.floor(x * 7 + 70)) % 6]); p.push({ name: 'shale', mesh: plate(M.euler([x + R.r(-0.09, 0.09) + (o.lean ?? 0) * t, y + h / 2, z + R.r(-0.08, 0.08)], [tilt + R.r(-0.03, 0.03), R.r(-0.3, 0.3), tilt * 0.7 + R.r(-0.03, 0.03)]), rx * k, h * 0.56, rz * k, R, Math.min(2, o.lod)), mat: 'stone', moss: 0, col: shade(c, R.r(0.85, 1.15)) as unknown as V3, wear: 0.05, loose: true }); y += h; });
  return p;
}
/** Faceted crystal: a column with a sharp tip, each face flat. */
export function shard(m: Mesh, X: Frame, r: number, h: number, n = 6): Mesh {
  const at2 = (i: number, q: number, y: number): V3 => { const a = (i / n) * TAU; return [Math.cos(a) * r * q, y, Math.sin(a) * r * q]; }, put = (p: V3, N: V3, ao: number, e: number): number => { m.pos.push(...M.pt(X, p)); m.nor.push(...M.dir(X, N)); m.paint.push(p[0], p[1], p[2]); m.ao.push(ao); m.edge.push(e); m.gap.push(0); return m.ao.length - 1; };
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * TAU, N: V3 = [Math.cos(a), 0.12, Math.sin(a)], y1 = h * (0.68 + 0.09 * Math.sin(i * 2.6)), y2 = h * (0.68 + 0.09 * Math.sin(((i + 1) % n) * 2.6));
    const q = [put(at2(i, 0.8, 0), N, 0.45, 0), put(at2(i + 1, 0.8, 0), N, 0.45, 0), put(at2(i + 1, 1, y2), N, 1, 0.7), put(at2(i, 1, y1), N, 1, 0.7)]; m.idx.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    const T = V.norm([Math.cos(a), 0.75, Math.sin(a)]) as unknown as V3, t = [put(at2(i, 1, y1), T, 1, 0.7), put(at2(i + 1, 1, y2), T, 1, 0.7), put([0, h, 0], T, 1, 0.9)]; m.idx.push(t[0], t[2], t[1]);
  }
  return m;
}
/** More saturated: glow washes out color. */
const rich = (c: V3): V3 => { const m = Math.min(...c) * 0.8; return c.map((v) => (v - m) * 1.15) as unknown as V3; };
/** Burning crystal light: faces of different strength, tip lighter, otherwise you see a single blot. */
const facet = (b: V3, c = rich(b)) => (_x: number, _y: number, _z: number, _up: number, i: number): V3 => { const k = [0.42, 0.85, 0.55, 1, 0.65, 0.75][Math.floor(i / 7) % 6], v = i % 7; return (v === 6 ? V.mix(c, [1, 1, 1], 0.55) : v > 3 ? V.mul(V.mix(c, [1, 1, 1], 0.12), k * 1.2) : V.mul(c, k * (v > 1 ? 1 : 0.55))) as unknown as V3; };
/** Cluster: one large, smaller ones around, all facing outward. lit: self-lit. */
export function druse(x: number, y: number, z: number, s: number, n: number, seed: number, col: string, o: { lit?: boolean; sides?: number; name?: string; spread?: number; X?: Frame } = {}): Part[] {
  const R = rng(seed), dark = empty(), light = empty();
  for (let i = 0; i < n; i++) { const a = i * 2.4 + R.r(-0.4, 0.4), t = i ? R.r(0.3, 0.75) * (o.spread ?? 1) : 0.08, r = i ? s * R.r(0.08, 0.2) : 0, h = s * (i ? R.r(0.42, 0.78) : 1.05); shard(i % 3 === 1 ? light : dark, M.mul(o.X ?? M.id(), M.euler([x + Math.cos(a) * r, y - 0.03, z + Math.sin(a) * r], [Math.sin(a) * t, 0, -Math.cos(a) * t])), s * (i ? R.r(0.085, 0.13) : 0.17), h, o.sides ?? 6); }
  const c = linear(col), one = (mesh: Mesh, k: number): Part => (o.lit ? { name: o.name ?? 'crystal', mesh, glow: 'eye', col: facet(V.mix(c, [1, 1, 1], k * 0.5) as unknown as V3), noAO: true, loose: true } : { name: o.name ?? 'crystal', mesh, mat: 'gem', shine: 0.1 + k * 0.4, col: V.mix(c, [1, 1, 1], k) as unknown as V3, loose: true });
  return [one(dark, 0.02), ...(light.pos.length ? [one(light, 0.16)] : [])];
}
/** Wall: two or three slab pillars, k 2 propped by a support. Along X. */
export const wall = (k: number): Defined => define({
  kind: 'prop', size: [[2.6, 2.3, 2], [2.5, 2.9, 2], [2.6, 2.3, 2.2]][k] as V3, slack: 0.7, tris: 2100, lods: 3, options: { ground: 0, ao: 1.5 },
  parts(lod) {
    const R = rng(k + 900), n = [6, 5, 3][lod], p: Part[] = [...layers(R, [2.0, 2.6, 2.05][k], 0.82, 0.78, n, -0.5, 0, { lod }), ...layers(R, [1.55, 1.9, 1.75][k], 0.78, 0.72, n - 1, 0.62, 0.08, { lod })];
    if (lod < 2) p.push(...layers(R, [0.75, 0.6, 0.5][k], 0.5, 0.42, 2, k === 1 ? 0.95 : -0.1, 0.72, { lod }));
    if (k === 1 && lod < 2) p.push(...druse(0.5, 1.72, 0.35, 0.42, lod ? 3 : 6, 5, GEM[0]));
    if (k === 2) { for (const x of [-0.98, 0.98]) p.push(lod ? batten([x, -0.1, 0.98], [x * 0.97, 2.12, 0.84], 0.11, 0.11, { name: 'rack', col: TIMBER[1] }) : beam([x, -0.1, 0.98], [x * 0.97, 2.12, 0.84], 0.115, 0.115, R, { name: 'rack', col: TIMBER[1], tris: 110, loose: true })); p.push(batten([-1.24, 2.16, 0.84], [1.24, 2.16, 0.84], 0.12, 0.11, { name: 'fire steel', col: TIMBER[0], b: 0.024 })); if (lod < 2) for (let i = 0; i < 5; i++) p.push(batten([-1.12 + R.r(-0.05, 0.05), 0.3 + i * 0.38, 0.83 - i * 0.016], [1.12 + R.r(-0.05, 0.05), 0.3 + i * 0.38 + R.r(-0.03, 0.03), 0.83 - i * 0.016], 0.13, 0.025, { name: 'lagging', col: R.pick(TIMBER), R, skew: 0.012, b: 0.012 })); }
    return p;
  },
});
/** Wall of toppled strata: slabs lie slanted, like fallen books. */
export const strata = define({
  kind: 'prop', size: [2.7, 2.3, 2.2], slack: 0.9, tris: 1500, lods: 3, options: { ground: -0.3, ao: 1.5 },
  parts(lod) {
    const R = rng(1361), n = [7, 5, 4][lod], p: Part[] = layers(R, 0.75, 1.15, 0.85, lod > 1 ? 1 : 2, 0, 0, { lod, taper: 0.95 });
    for (let i = 0; i < n; i++) { const t = i / (n - 1); p.push({ name: 'seam', mesh: plate(M.euler([mix(-0.95, 0.75, t), mix(0.62, 1.05, Math.sin(t * 2.6)) + R.r(-0.06, 0.06), R.r(-0.08, 0.08)], [R.r(-0.1, 0.1), R.r(-0.3, 0.3), -1.02 + t * 0.34]), mix(1.0, 0.78, t) * R.r(0.9, 1.1), 0.11 + R.r(0, 0.05), 0.82 * R.r(0.88, 1.05), R, lod), mat: 'stone', moss: 0, col: linear(SLATE[(i * 2 + 1) % 6]), loose: true }); }
    return p;
  },
});
/** Wall with a rich vein: a crest of crystals pushes out of the rock. */
export const vein = (k: number): Defined => define({
  kind: 'prop', size: [2.7, 2.5, 2.1], slack: 0.9, tris: 1700, lods: 3, options: { ground: -0.3, ao: 1.5 },
  parts(lod) {
    const R = rng(k + 1371), n = [4, 3, 2][lod], p = [...layers(R, 1.15, 0.85, 0.8, n, -0.62, -0.05, { lod, taper: 0.9 }), ...layers(R, 0.85, 0.8, 0.76, n, 0.6, 0.05, { lod, taper: 0.9 })];
    for (const [i, x, y, z, s] of [[0, -0.05, 0.72, 0.12, 1.5], [1, -0.85, 1.0, 0.15, 0.7], [2, 0.8, 0.75, 0.2, 0.85]] as const) if (!i || lod < 2) p.push(...druse(x, y, z, s, [8, 5, 3][lod] - (i ? 2 : 0), k * 7 + i + 3, GEM[k], { spread: 0.9 }));
    return p;
  },
});
/** Floor slabs flush with the ground: 0 and 1 light, worn by feet, they pave the path; 2 large dark ones, in patches. */
export const flags = (k: number): Defined => define({ kind: 'prop', size: [k > 1 ? 2.6 : 1.5, 0.16, k > 1 ? 2.2 : 1.3], slack: 0.9, tris: 420, lods: 2, options: { ground: -0.3 }, parts(lod) {
  const R = rng(k + 1381), big = k > 1 ? 1.75 : 1, c = [['#a79c9e', '#b5a8a2', '#978d98'], ['#b0a3a0', '#a0949c', '#bbaea6'], ['#6f6985', '#7d7690', '#625d7a']][k];
  return Array.from({ length: k > 1 ? 5 : 4 }, (_, i): Part => { const q = i * 2.2 + k, r = i ? 0.52 * big : 0.05, s = R.r(0.29, 0.4) * big; return { name: 'slab', mesh: plate(M.euler([Math.cos(q) * r, 0, Math.sin(q) * r * 0.85], [R.r(-0.02, 0.02), R.r(0, 3), R.r(-0.02, 0.02)]), s, R.r(0.04, 0.06), s * R.r(0.75, 0.95), R, lod + 1), mat: 'stone', moss: 0, col: linear(c[i % 3]), loose: true }; });
} });
/** Cliff edge: pale chipped slabs overhang the void, they show the edge in the dark. 0 and 1 a handful of slabs, 2 a big cracked one, 3 crumbs. */
export const brink = (k: number): Defined => define({ kind: 'prop', size: [[1.3, 0.3, 1.1], [1.3, 0.3, 1.1], [2.2, 0.5, 1.4], [0.9, 0.2, 0.8]][k] as V3, slack: 0.9, tris: 620, lods: 2, options: { ground: -0.6 }, parts(lod) {
  const R = rng(k + 1391), c = ['#8b8092', '#7a7088', '#988c96'], put = (i: number, x: number, y: number, z: number, r: V3, w: number, h: number, d: number): Part => ({ name: 'lining', mesh: plate(M.euler([x, y, z], r), w, h, d, R, lod + 1), mat: 'stone', moss: 0, col: linear(c[i % 3]), loose: true });
  if (k === 2) return [put(0, -0.42, 0.08, 0, [0.05, 0.4, -0.04], 0.72, 0.15, 0.56), put(2, 0.62, 0.02, 0.1, [-0.12, 1.3, 0.14], 0.48, 0.13, 0.44), put(1, -0.5, 0.24, -0.16, [0.03, 1.9, 0.08], 0.42, 0.09, 0.34), put(1, 0.98, -0.02, -0.4, [0.3, 0.6, -0.2], 0.2, 0.09, 0.16)];
  if (k === 3) return Array.from({ length: lod ? 4 : 6 }, (_, i) => { const q = i * 2.4, r = 0.4 * Math.sqrt(R()), w = R.r(0.06, 0.17); return put(i, Math.cos(q) * r, w * 0.2, Math.sin(q) * r, [R.r(-0.4, 0.4), R.r(0, 3), R.r(-0.4, 0.4)], w, w * 0.45, w * 0.8); });
  return Array.from({ length: 4 }, (_, i) => { const q = i * 1.7 + k, r = i ? 0.4 : 0, w = R.r(0.22, 0.46); return put(i, Math.cos(q) * r, R.r(0, 0.07), Math.sin(q) * r * 0.8, [R.r(-0.12, 0.12), R.r(0, 3), R.r(-0.12, 0.12)], w, R.r(0.07, 0.14), w * R.r(0.65, 0.9)); });
} });
/** Pillar to the ceiling: stands past the map edge instead of trees. */
export const spire = (k: number): Defined => define({
  kind: 'tree', size: [[2.2, 5.6, 2.2], [2.6, 4.3, 2.4], [1.8, 6.6, 1.8]][k] as V3, slack: 1, tris: 1700, lods: 3, options: { ground: 0, ao: 1.6 },
  parts(lod) { const R = rng(k + 930), H = [5.2, 3.9, 6.2][k], p = layers(R, H, [0.95, 1.15, 0.75][k], [0.9, 1, 0.72][k], [9, 6, 3][lod], 0, 0, { lod, taper: [0.42, 0.5, 0.62][k], lean: R.r(-0.35, 0.35) }); if (lod < 2) p.push(...layers(R, H * 0.4, 0.55, 0.5, lod ? 2 : 4, 0.8, 0.35, { lod, taper: 0.5 })); if (k !== 1) p.push(...druse(-0.35, H * 0.36, 0.72, 0.75, [6, 4, 3][lod], k + 3, GEM[k ? 1 : 0], { spread: 1.1 })); return p; },
});
/** Round support: a pillar of rock in iron hoops and timber. */
export const pillar = (k: number): Defined => define({
  kind: 'prop', size: [2.3, 2.7, 2.3], slack: 0.8, tris: 2400, lods: 3, options: { ground: 0, ao: 1.4 },
  parts(lod) { const R = rng(k + 950), p = layers(R, k ? 1.9 : 2.35, 0.92, 0.88, [7, 5, 3][lod], 0, 0, { lod, taper: 0.88 }); if (lod < 2) for (let i = 0; i < (lod ? 4 : 6); i++) { const a = i * (lod ? 1.571 : 1.047) + 0.3; p.push(batten([Math.cos(a) * 1.05, -0.08, Math.sin(a) * 1.05], [Math.cos(a) * 0.96, k ? 1.7 : 2.1, Math.sin(a) * 0.96], 0.1, 0.09, { name: 'rack', col: R.pick(TIMBER), z: [Math.cos(a), 0, Math.sin(a)], R, skew: 0.012, b: 0.02 })); } for (const y of k ? [0.5, 1.35] : [0.55, 1.65]) p.push({ name: 'hoop', mesh: lathe([[1.13, y - 0.07, 0.8, 0.7], [1.16, y, 1, 0.5], [1.13, y + 0.07, 1, 0.8], [1.06, y + 0.07, 0.6], [1.06, y - 0.07, 0.4], [1.13, y - 0.07, 0.7]], [12, 8, 6][lod]), mat: 'metal', col: RUST[k], loose: true }); return p; },
});
/** Slate boulder. */
export const block = (k: number): Defined => define({ kind: 'prop', size: [[1.9, 1.1, 1.7], [1.7, 0.7, 1.6]][k] as V3, slack: 0.6, tris: 330, lods: 3, options: { ground: -0.1, ao: 1.3 }, parts(lod) { const R = rng(k + 970); return layers(R, k ? 0.6 : 1, 0.85, 0.75, [3, 2, 1][lod], 0, 0, { lod, taper: 0.7 }); } });
/** Stalagmite cluster. */
export const stalagmite = (k: number): Defined => define({ kind: 'prop', size: [[1.3, 1.7, 1.1], [1, 1, 0.9]][k] as V3, slack: 0.6, tris: 620, lods: 3, options: { ground: 0 }, parts(lod) { const R = rng(k + 980), n = [5, 4, 3][lod]; return Array.from({ length: n }, (_, i): Part => { const a = i * 2.4, r = i ? 0.34 + 0.03 * i : 0, h = (k ? 0.9 : 1.55) * (i ? R.r(0.3, 0.62) : 1), w = 0.12 + h * 0.13, q = lod ? 5 : 7; return { name: 'stalagmite', mesh: lathe([[w * 1.25, -0.06, 0.5], [w, h * 0.12, 0.7], [w * 0.8, h * 0.3, 0.85, 0.4], [w * 0.72, h * 0.34, 0.7], [w * 0.5, h * 0.62, 0.95, 0.4], [w * 0.42, h * 0.66, 0.8], [0.001, h, 1, 0.5]], q, M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [R.r(-0.08, 0.08), i, R.r(-0.08, 0.08)])), mat: 'stone', moss: 0, col: ['#8a7f98', '#756c88', '#9a8d9c'][i % 3], loose: true }; }); } });
/** Rubble and slate flakes underfoot. */
export const chips = (k: number): Defined => define({ kind: 'prop', size: [0.9, 0.12, 0.9], slack: 0.35, tris: 260, lods: 2, options: { ground: -0.05 }, parts(lod) { const R = rng(k + 990), b = new Bunch(); for (let i = 0; i < (lod ? 6 : 13); i++) { const a = i * 2.4, r = 0.4 * Math.sqrt((i + 0.4) / 13), s = R.r(0.055, 0.13) * (i % 4 ? 1 : 1.35), c = linear(R.pick(SLATE)); b.add(lathe([[s, -0.01, 0.5], [s * 0.94, s * 0.32, 1, 0.8], [0.001, s * 0.38, 1]], 5, M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [R.r(-0.25, 0.25), R.r(0, 6), R.r(-0.25, 0.25)])), shade(c, 0.8), shade(c, 1.15)); } return [b.part({ name: 'rubble', mat: 'stone', moss: 0, group: 'solid', sway: undefined })]; } });
/** Cluster for scatter: k picks color and height. */
export const crystal = (k: number): Defined => define({ kind: 'prop', size: [[1, 1.05, 1], [0.85, 0.85, 0.85], [0.7, 0.6, 0.7]][k] as V3, slack: 0.5, tris: 320, lods: 3, options: { ground: -0.1 }, parts: (lod) => druse(0, 0, 0, [1, 0.8, 0.55][k], [9, 6, 4][lod], k * 7 + 3, GEM[k], { sides: lod ? 5 : 6 }) });
/** Large cluster you walk up to: 0 dark, 1 lit by a hit. Bigger than a lantern, visible from the screen edge. */
export const bigCrystal = (lit: boolean): Defined => define({ kind: 'prop', size: [1.7, 1.8, 1.6], slack: 0.6, tris: 1100, options: { ground: 0 }, parts() { const R = rng(1001), p = druse(0, 0.1, 0, 1.6, 11, 77, lit ? '#8a7cff' : '#6a55b8', { lit, spread: 1.05 }); for (let i = 0; i < 6; i++) { const a = i * 1.05; p.push({ name: 'bedrock', n: tm(flag(0.32, 0.16, 0.28, R, 7), M.euler([Math.cos(a) * 0.45, 0.06, Math.sin(a) * 0.42], [Math.sin(a) * 0.3, R.r(0, 3), -Math.cos(a) * 0.3])), mat: 'stone', moss: 0, col: SLATE[i % 6], h: 0.035, tris: 60, loose: true }); } return p; } });
/** Singing crystal: one tall face on a stone nest, each note has its height and color. lit: sounding. */
export const singer = (k: number, lit: boolean): Defined => define({ kind: 'prop', size: [1.3, [2.7, 2.3, 1.95, 1.6][k], 1.2], slack: 0.6, tris: 1000, options: { ground: 0 }, parts() {
  const R = rng(k + 1010), h = [2.35, 2, 1.65, 1.3][k], c = linear(GEM[k]), body = shard(empty(), M.euler([0, 0.22, 0], [0.03, k, 0.05]), 0.3 - k * 0.015, h, 6), side = empty(), p: Part[] = [];
  for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.5; shard(side, M.euler([Math.cos(a) * 0.3, 0.2, Math.sin(a) * 0.3], [Math.sin(a) * 0.42, 0, -Math.cos(a) * 0.42]), 0.1, h * R.r(0.25, 0.4), 5); }
  const skin = (mesh: Mesh, w: number): Part => (lit ? { name: 'note', mesh, glow: 'eye', col: facet(V.mix(c, [1, 1, 1], w * 0.5) as unknown as V3), noAO: true, loose: true } : { name: 'note', mesh, mat: 'gem', shine: 0.05, col: V.mix(c, [0.05, 0.04, 0.1], 0.72 - w) as unknown as V3, loose: true });
  p.push(skin(body, 0.06), skin(side, 0.2));
  for (let i = 0; i < 7; i++) { const a = i * 0.9; p.push({ name: 'nest', n: tm(flag(0.26, 0.17, 0.2, R, 7), M.euler([Math.cos(a) * 0.43, 0.09, Math.sin(a) * 0.43], [Math.sin(a) * 0.35, R.r(0, 3), -Math.cos(a) * 0.35])), mat: 'stone', moss: 0, col: SLATE[i % 6], h: 0.032, tris: 54, loose: true }); }
  // notches on the nest: as many strokes as the note's number
  for (let i = 0; i <= k; i++) p.push({ name: 'notch', mesh: lathe([[0.034, -0.01, 1], [0.03, 0.02, 1], [0.001, 0.024, 1]], 6, M.euler([(i - k / 2) * 0.1, 0.17, 0.66], [1.1, 0, 0])), glow: 'eye', col: V.mul(rich(c), 0.6) as unknown as V3, noAO: true, loose: true });
  return p;
} });
/** Vein in the floor: a crack with small crystals shining out. A path under the arena floor. */
export const seam = define({ kind: 'prop', size: [3.2, 0.35, 0.9], slack: 0.5, tris: 700, options: { ground: -0.5 }, parts() { const R = rng(1031), g = empty(), b = new Bunch(), P: V3[] = Array.from({ length: 9 }, (_, i): V3 => [-1.5 + i * 0.375, 0.02, 0.16 * Math.sin(i * 1.9)]); b.add(ribbon(P, 0.12, UP, { prof: (t) => 0.25 + 0.9 * Math.sin(t * Math.PI), nor: UP, nk: 1, ao: 1 }), hex('#0e0a18')); for (let i = 0; i < 13; i++) { const q = P[1 + (i % 7)], s = R.pick([-1, 1]); shard(g, M.euler([q[0] + R.r(-0.18, 0.18), -0.02, q[2] + s * R.r(0.02, 0.1)], [s * R.r(0.2, 0.7), 0, R.r(-0.3, 0.3)]), R.r(0.035, 0.07), R.r(0.14, 0.4), 5); } return [b.part({ name: 'crack', mat: 'plain', group: 'solid', sway: undefined }), { name: 'vein', mesh: g, glow: 'eye', col: '#4326b8', noAO: true, loose: true }]; } });
/** Pale cave mushrooms on thin stems, cone caps glow lilac. */
export const palecap = (k: number): Defined => define({ kind: 'prop', size: [0.6, [0.5, 0.36][k], 0.6], slack: 0.35, tris: 420, lods: 2, options: { ground: -0.05 }, parts(lod) { const R = rng(k + 1041), leg = new Bunch(), cap = new Bunch(), rim = new Bunch(), c = hex(['#b9a4e8', '#9fc8e0'][k]); for (let i = 0; i < (lod ? 4 : 8); i++) { const a = i * 2.4, r = 0.05 + 0.024 * i, h = (k ? 0.24 : 0.36) * R.r(0.55, 1.15), w = R.r(0.035, 0.065), X = M.euler([Math.cos(a) * r, -0.01, Math.sin(a) * r], [Math.sin(a) * 0.22, 0, -Math.cos(a) * 0.22]), q = lod ? 5 : 7; leg.add(lathe([[0.011, 0, 0.4], [0.008, h, 0.8]], 4, X), hex('#8f86a4'), hex('#d8cfe4')); cap.add(lathe([[w, h - 0.02, 0.9, 0.6], [w * 0.85, h + w * 0.7, 1], [w * 0.4, h + w * 1.5, 1], [0.001, h + w * 1.75, 1]], q, X), shade(c, 0.55), c); rim.add(lathe([[0.001, h - 0.006, 1], [w * 0.9, h - 0.016, 1]].reverse() as V3[], q, X), shade(c, 0.9)); } return [leg.part({ name: 'stalks', mat: 'plain', group: 'solid', sway: undefined }), cap.part({ name: 'caps', mat: 'plain', group: 'solid', sway: undefined, shine: 0.05 }), rim.part({ name: 'light', glow: 'eye', group: 'solid', sway: undefined })]; } });
/** Brush of cave moss: instead of grass, sparse patches. */
export const lichen = (k: number): Defined => define({ kind: 'prop', size: [0.95, 0.3, 0.95], slack: 0.4, tris: 200, lods: 3, options: { ground: -0.3 }, parts(lod) { const R = rng(k + 1051), b = new Bunch(), n = [30, 14, 7][lod], lo = hex(['#3f5a7a', '#6a4880'][k]), hi = hex(['#7fd0d8', '#d49ae0'][k]); for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.4 * Math.sqrt((i + 0.4) / n), h = R.r(0.12, 0.29), c = Math.cos(a), s = Math.sin(a); b.add(ribbon([[c * r, -0.01, s * r], [c * (r + 0.07), h, s * (r + 0.07)]], [0.034, 0.055, 0.09][lod], [c, 0.4, s], { nor: UP, nk: 0.8, ao: 0.6 }), lo, shade(hi, R.r(0.8, 1.2))); } return [b.part({ name: 'moss', sway: undefined })]; } });
/** Mine cover bush: tall cone caps and a sunless fern. Radius 1 m. */
export const thicket = define({ kind: 'prop', size: [2.1, 1.45, 2.1], slack: 0.6, tris: 1700, lods: 2, options: { ground: -0.3 }, parts(lod) { const R = rng(1061), b = new Bunch(), cap = new Bunch(), rim = new Bunch(), leg = new Bunch(), c = hex('#a98fe6'); for (let i = 0; i < (lod ? 26 : 60); i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / (lod ? 26 : 60)), h = mix(1.0, 0.55, q) * R.r(0.85, 1.15), l = mix(0.12, 0.92, q), x = Math.cos(a), z = Math.sin(a); b.add(ribbon([[x * 0.1, 0, z * 0.1], [x * l * 0.5, h, z * l * 0.5], [x * l * 0.85, h * 0.9, z * l * 0.85], [x * l * 1.05, h * 0.45, z * l * 1.05]], lod ? 0.12 : 0.075, V.norm([x, 0.8, z]) as unknown as V3, { prof: (t) => [0.3, 1, 0.8, 0.05][Math.round(t * 3)], nor: UP, nk: 0.4, ao: 0.35 }), hex('#2f3558'), shade(hex('#7a86b8'), R.r(0.75, 1.2))); } for (let i = 0; i < (lod ? 5 : 9); i++) { const a = i * 2.4 + 1, r = 0.22 + 0.07 * i, h = R.r(0.75, 1.3), w = R.r(0.09, 0.15), X = M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12]); leg.add(lathe([[0.03, 0, 0.4], [0.02, h, 0.8]], 5, X), hex('#6a6286'), hex('#cfc4de')); cap.add(lathe([[w, h - 0.03, 0.9, 0.6], [w * 0.85, h + w * 0.7, 1], [w * 0.4, h + w * 1.4, 1], [0.001, h + w * 1.6, 1]], lod ? 6 : 9, X), shade(c, 0.5), c); rim.add(lathe([[0.001, h - 0.01, 1], [w * 0.9, h - 0.026, 1]].reverse() as V3[], lod ? 6 : 9, X), shade(c, 0.9)); } return [b.part({ name: 'fern' }), leg.part({ name: 'stalks', mat: 'plain' }), cap.part({ name: 'caps', mat: 'plain' }), rim.part({ name: 'light', glow: 'eye' })]; } });
void at; void cone; void fell; void finish; void U;
