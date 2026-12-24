// Деревья леса: ели разного роста, дуб, берёза, ольха, сухостой, упавшая ель, кусты. Четыре ступени: рядом, середина кадра, вдали, у края тумана.
import { bez, conifer, define, disp, empty, hex, limb, M, mix, noise3, rng, tube, U, V, type Mesh, type Part, type Sdf, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, lathe, ribbon, shade } from '../common/lib.ts';
import { crown } from './plants.ts';

const smooth01 = (v: number): number => Math.max(0, Math.min(1, v));
const bark = (x: number, y: number, z: number): V3 => [Math.atan2(x, z) * 0.2, y, 0.2];
const rough = (n: Sdf, amp = 0.013): Sdf => disp(n, (x, y, z) => amp * Math.min(1, Math.hypot(x, z) / 0.2) * Math.sin(Math.atan2(x, z) * 5 + noise3(x * 3, y * 2, z * 3) * 3), amp * 1.3);
const roots = (n: number, R: ReturnType<typeof rng>, k: number, y = 0.42): Sdf[] => Array.from({ length: n }, (_, i) => { const a = i * (6.283 / n) + R.r(-0.2, 0.2), l = R.r(0.42, 0.66) * k, c = Math.cos(a), s = Math.sin(a); return tube(bez([[c * 0.08 * k, y, s * 0.08 * k], [c * 0.24 * k, 0.12, s * 0.24 * k], [c * l, -0.14, s * l]], 5), [0.09, 0.095, 0.09, 0.075, 0.055, 0.03].map((r) => Math.max(0.034, r * k)), 0.02); });
const swayWood = (_x: number, y: number): number => Math.max(0, y * 0.003), swayLeaf = (x: number, y: number, z: number): number => Math.max(0, Math.hypot(x, z) * 0.012 + y * 0.003);

/** Дальняя хвоя: ярусы складчатых юбок с зубцами. Силуэт тот же, что у лап, а треугольников втрое меньше. */
function skirts(o: { seed: number; y0: number; y1: number; tiers: number; teeth: number; color: string; len: (q: number) => number }): { mesh: Mesh; col: number[][] } {
  const R = rng(o.seed), m = empty(), col: number[][] = [], base = hex(o.color);
  const put = (p: V3, n: V3, ao: number, edge: number, v: number): number => { m.pos.push(...p); m.nor.push(...V.norm(n)); m.ao.push(ao); m.edge.push(edge); m.gap.push(0); m.paint.push(p[0], p[1], 0); col.push(base.map((c) => c * v)); return m.ao.length - 1; };
  for (let t = 0; t < o.tiers; t++) {
    const q = t / (o.tiers - 1), y = mix(o.y0, o.y1, q ** 0.96), L = o.len(q), n = Math.round(mix(o.teeth, o.teeth * 0.6, q)), ph = R.r(0, 6), lit = mix(0.74, 1.3, q);
    for (let i = 0; i < n; i++) {
      const w = (Math.PI / n) * 1.12, a = ph + ((i + R.r(-0.16, 0.16)) / n) * 6.28318, l = L * R.r(0.88, 1.14), k = lit * R.r(0.85, 1.15);
      const on = (r: number, h: number, b: number): V3 => [Math.sin(a + b) * r * l, y + h * l, Math.cos(a + b) * r * l], side = (b: number): V3 => [Math.sin(a + b * 3), 0.75, Math.cos(a + b * 3)];
      const root = put(on(0.06, 0.16, 0), side(0), 0.25, 0, k), mid = put(on(0.56, 0, 0), side(0), 0.8, 0.5, k * 1.1), tip = put(on(1, -0.42, 0), side(0), 1, 0.8, k * 1.2), left = put(on(0.62, -0.27, -w), side(-w), 0.42, 0.1, k * 0.8), right = put(on(0.62, -0.27, w), side(w), 0.42, 0.1, k * 0.8);
      m.idx.push(root, left, mid, root, mid, right, left, tip, mid, mid, tip, right);
    }
  }
  const top = put([0, o.y1 + 0.75, 0], [0, 1, 0], 1, 0.6, 1.35), ring = [0, 1, 2, 3].map((i) => put([Math.sin(i * 1.571) * 0.13, o.y1 + 0.05, Math.cos(i * 1.571) * 0.13], [Math.sin(i * 1.571), 0.4, Math.cos(i * 1.571)], 0.7, 0, 1.2));
  ring.forEach((r, i) => m.idx.push(r, ring[(i + 1) % 4], top));
  return { mesh: m, col };
}

/** Ель: рост H, ширина w. */
export const fir = (seed: number, color: string, H: number, w: number): Defined => define({
  kind: 'tree', size: [2.7 * w, H + 0.45, 2.6 * w], slack: 0.5, options: { ground: 0 }, lods: 4,
  parts(lod) {
    const R = rng(seed * 7 + 1), k = H / 4.3, tiers = Math.round([10, 8, 10, 7][lod] * Math.min(1.1, k)), len = (q: number): number => w * mix(1.38, 0.46, q ** 0.95);
    const f = lod > 1 ? skirts({ seed: seed + 9, y0: 0.86, y1: H - 0.62, tiers, teeth: lod > 2 ? 8 : 11, color, len: (q) => len(q) * 1.04 }) : conifer({ seed: seed + 9, y0: 0.86, y1: H - 0.62, tiers: Math.min(10, tiers), detail: lod as 0 | 1, color, len, count: (q) => mix(lod ? 8 : 10, 5, q) });
    const stem: Part = lod > 1 ? { mesh: lathe([[0.24, -0.1, 0.5], [0.13, 1.2, 0.7]], 4) } : { n: rough(U(0.06, limb([0, -0.3, 0], [0.03, H - 0.9, 0.02], 0.2, 0.05, 8, 0.02), lod ? [] : roots(6, R, 1))), h: lod ? 0.045 : 0.022, tris: lod ? 60 : 680 };
    return [{ name: 'ствол', mat: 'wood', col: '#6a4835', wear: 0.035, paint: bark, group: 'leaf', sway: swayWood, loose: true, ...stem }, { name: 'хвоя', mesh: f.mesh, col: (_x, _y, _z, _u, i) => f.col[i], mat: 'leaf', group: 'leaf', sway: swayLeaf, noAO: true, loose: true }];
  },
});
type Leafy = { seed: number; color: string; size: V3; trunk: string; branches: readonly (readonly [V3, V3, number, number])[]; balls: readonly V3[]; leaves: number; leaf?: number; roots?: number; tris?: number; marks?: boolean };
/** Лиственное: ветки, на них шары листвы. */
const leafy = (o: Leafy): Defined => define({
  kind: 'tree', size: o.size, slack: 0.6, options: { ground: 0 }, lods: 4, tris: o.tris ?? 9500,
  parts(lod) {
    const R = rng(o.seed), stick = o.branches.map(([a, b, r0, r1]) => limb(a, b, r0, r1, 7, 0.02)), col = hex(o.trunk), dark = hex('#2b2723');
    const stem: Part = lod > 1
      ? { mesh: lathe([[o.branches[0][2] * 1.2, -0.1, 0.5], [o.branches[0][3], o.branches[0][1][1], 0.6]], 4), col: col as never }
      : { n: rough(U(0.05, stick, lod ? [] : roots(6, R, o.roots ?? 1, 0.36)), 0.01), h: lod ? 0.02 : 0.016, tris: lod ? 340 : 900, col: o.marks ? (x, y, z) => (noise3(x * 5, y * 13, z * 5) > 0.62 || y < 0.25 ? dark : col) as V3 : (col as never) };
    return [{ name: 'ствол', mat: 'wood', wear: 0.03, paint: bark, group: 'leaf', sway: swayWood, loose: true, ...stem }, ...crown(o.balls, { seed: o.seed + 1, lod, color: o.color, leaves: o.leaves, leaf: o.leaf })];
  },
});
export const birch = (seed: number, color: string): Defined => leafy({
  seed, color, trunk: '#d8d2c8', marks: true, size: [2.2, 4.8, 2.2], leaves: 470, leaf: 0.21, roots: 0.7,
  branches: [[[0, -0.2, 0], [0.12, 3.9, 0.05], 0.13, 0.05], [[0.05, 1.8, 0], [0.62, 2.6, 0.2], 0.055, 0.04], [[0.07, 2.2, 0], [-0.52, 3.05, -0.2], 0.055, 0.04]],
  balls: [[0.12, 4.05, 0.05, 0.62], [-0.45, 3.15, -0.15, 0.62], [0.6, 2.85, 0.2, 0.62], [0.1, 3.25, 0.5, 0.58], [0.15, 2.55, -0.45, 0.55], [-0.2, 2.35, 0.35, 0.5]],
});
export const alder = (seed: number, color: string): Defined => leafy({
  seed, color, trunk: '#6b4c3a', size: [3, 3.9, 2.9], leaves: 330, leaf: 0.25,
  branches: [[[0, -0.2, 0], [0.05, 1.9, 0], 0.2, 0.12], [[0.03, 1.4, 0], [0.85, 2.4, 0.2], 0.1, 0.04], [[0.03, 1.5, 0], [-0.75, 2.5, -0.25], 0.1, 0.04], [[0, 1.6, 0], [0.05, 2.6, 0.7], 0.08, 0.04]],
  balls: [[0, 2.95, 0, 0.88], [0.8, 2.4, 0.25, 0.75], [-0.75, 2.5, -0.25, 0.78], [0.1, 2.25, 0.8, 0.72], [0.05, 2.35, -0.75, 0.72]],
});
/** Старый дуб распутья: ствол шире человека, корни валами. Радиус у земли 2,6 м под препятствие карты. */
export const oak = define({
  kind: 'house', size: [6.8, 6.3, 6], slack: 1.2, tris: 21000, options: { ground: 0, ao: 1.4 }, lods: 1,
  parts() {
    const R = rng(401), n = U(0.22, limb([0, -0.3, 0], [0.1, 3.2, 0], 1.25, 0.8, 9, 0.06), limb([0, 2.6, 0], [1.7, 4.3, 0.6], 0.55, 0.22, 7, 0.04), limb([0, 2.7, 0], [-1.6, 4.4, -0.3], 0.55, 0.22, 7, 0.04), limb([0, 2.8, 0], [0.1, 4.6, -1.4], 0.45, 0.2, 7, 0.04), limb([0, 2.4, 0.2], [-0.2, 3.8, 1.7], 0.42, 0.18, 7, 0.04),
      ...Array.from({ length: 9 }, (_, i) => { const a = i * 0.698 + R.r(-0.15, 0.15), l = R.r(2.1, 2.75), c = Math.cos(a), s = Math.sin(a); return tube(bez([[c * 0.8, 1.2, s * 0.8], [c * 1.45, 0.42, s * 1.45], [c * l, -0.1, s * l]], 6), [0.36, 0.36, 0.33, 0.28, 0.22, 0.17, 0.13], 0.04); }));
    const hole = (x: number, y: number, z: number): number => Math.hypot((x - 0.15) * 1.5, y - 1.55, (z - 1.15) * 0.8) - 0.42, F = n.f, body: Sdf = { ...n, f: (x, y, z) => Math.max(F(x, y, z), -hole(x, y, z)) };
    const balls: V3[] = [[1.7, 4.5, 0.6, 1.25], [-1.65, 4.6, -0.3, 1.3], [0.1, 4.8, -1.5, 1.2], [-0.25, 4.05, 1.75, 1.05], [0.1, 5.2, 0.1, 1.2], [1.4, 4.2, -1.2, 0.95], [-1.5, 4.0, 1.1, 0.95]];
    return [{ name: 'ствол', n: disp(body, (x, y, z) => 0.04 * smooth01(1.9 - Math.hypot(x, z)) * Math.sin(Math.atan2(x, z) * 11 + noise3(x * 1.4, y, z * 1.4) * 4), 0.06), mat: 'wood', col: (x, y, z, up) => (hole(x, y, z) < 0.06 ? [0.03, 0.016, 0.012] : up > 0.75 && y < 1.4 ? [0.12, 0.17, 0.045] : [0.135, 0.075, 0.05]), h: 0.06, tris: 6000, wear: 0.09, paint: bark, loose: true, group: 'leaf' }, ...crown(balls, { seed: 402, lod: 0, color: '#4c8a38', leaves: 420, leaf: 0.32 })];
  },
});
/** Сухостой: голые сучья. */
export const dead = (seed: number): Defined => define({
  kind: 'tree', size: [2.2, 4.1, 2.2], slack: 0.9, tris: 1700, options: { ground: 0 }, lods: 3,
  parts(lod) {
    const R = rng(seed + 500), n: Sdf[] = [limb([0, -0.3, 0], [0.12, 2.6, 0.08], 0.22, 0.1, 7, 0.02), limb([0.12, 2.55, 0.08], [-0.05, 3.9, -0.1], 0.1, 0.035, 6, 0.01)];
    for (let i = 0; i < (lod ? 4 : 7); i++) { const a = i * 2.4 + R.r(-0.4, 0.4), y = 1.1 + i * 0.36, l = R.r(0.6, 1.05) * (1 - i * 0.06), c = Math.cos(a), s = Math.sin(a), e: V3 = [c * l + 0.05, y + l * 0.55, s * l]; n.push(tube([[0.05, y, 0.03], [c * l * 0.55, y + l * 0.16, s * l * 0.55], e], [0.07, 0.055, 0.026], 0.012)); if (!lod) n.push(tube([[c * l * 0.55, y + l * 0.16, s * l * 0.55], [c * l * 0.8 - s * 0.22, y + l * 0.2, s * l * 0.8 + c * 0.22]], [0.04, 0.024], 0.01)); }
    return [{ name: 'сухой ствол', n: rough(U(0.03, n, lod ? [] : roots(5, R, 1, 0.36)), 0.012), mat: 'wood', col: '#6d5f5c', h: [0.014, 0.018, 0.026][lod], tris: [1400, 520, 230][lod], wear: 0.035, paint: bark, group: 'leaf', sway: swayWood, loose: true }];
  },
});
/** Сломанная ель: пень со щепой и верхушка рядом. */
export const fallen = define({
  kind: 'tree', size: [4.6, 1.75, 2.4], slack: 1, options: { ground: 0 }, lods: 3, tris: 9000,
  parts(lod) {
    const d = lod as 0 | 1 | 2, f = conifer({ seed: 71, y0: 0.9, y1: 3.2, tiers: [8, 6, 5][lod], detail: d, color: '#3f6a4c', len: (q) => mix(1.05, 0.4, q), count: (q) => mix([9, 7, 6][lod], 4, q) });
    // ось дерева ложится вдоль X
    const lay = (x: number, y: number, z: number): V3 => [y - 1.6, Math.max(0.03, 0.42 - x * 0.62), z] as const;
    const m = { ...f.mesh, pos: [] as number[], nor: [] as number[] };
    for (let i = 0; i < f.mesh.pos.length; i += 3) { m.pos.push(...lay(f.mesh.pos[i], f.mesh.pos[i + 1], f.mesh.pos[i + 2])); m.nor.push(...V.norm([f.mesh.nor[i + 1] * 0.5, Math.abs(f.mesh.nor[i]) + 0.55, f.mesh.nor[i + 2]])); }
    const trunk = U(0.02, limb([-2.1, 0.36, 0], [1.5, 0.4, 0], 0.19, 0.07, 8, 0.02), limb([-2.45, -0.2, 0.15], [-2.4, 0.75, 0.1], 0.24, 0.17, 8, 0.02), ...[0, 1, 2, 3].map((i) => tube([[-2.4 + Math.cos(i * 1.6) * 0.1, 0.6, 0.1 + Math.sin(i * 1.6) * 0.1], [-2.38 + Math.cos(i * 1.6) * 0.13, 0.95 + (i % 2) * 0.22, 0.1 + Math.sin(i * 1.6) * 0.13]], [0.07, 0.008], 0.008)));
    return [{ name: 'ствол', n: trunk, mat: 'wood', col: (_x, y) => (y > 0.76 ? [0.5, 0.31, 0.15] : [0.145, 0.075, 0.045]), h: [0.028, 0.045, 0.055][lod], tris: [520, 160, 70][lod], wear: 0.035, group: 'leaf', loose: true }, { name: 'хвоя', mesh: m, col: (_x, _y, _z, _u, i) => f.col[i], mat: 'leaf', group: 'leaf', sway: (_x, y) => y * 0.01, noAO: true, loose: true }];
  },
});
/** Куст из шаров листвы с ягодами или цветами. Радиус 1. */
export const bush = (seed: number, color: string, dots?: string): Defined => define({
  kind: 'prop', size: [2.05, 1.25, 2.05], slack: 0.35, tris: 4200, options: { ground: 0 }, lods: 3,
  parts(lod) {
    const R = rng(seed + 600), balls: V3[] = [[0, 0.62, 0, 0.62]], out: Part[] = [];
    for (let i = 0; i < 6; i++) { const a = i * 1.047 + R.r(-0.2, 0.2), r = R.r(0.4, 0.5); balls.push([Math.cos(a) * 0.5, r * 0.75 + (i % 2) * 0.12, Math.sin(a) * 0.5, r]); }
    out.push(...crown(balls, { seed: seed + 601, lod, color, leaves: 580, leaf: 0.22, name: 'листва', squash: 0.9 }));
    if (dots && lod < 2) { const b = new Bunch(), c = hex(dots); for (let i = 0; i < (lod ? 14 : 30); i++) { const [x, y, z, r] = R.pick(balls), a = R.r(0, 6.283), e = R.r(0.1, 1.3), q = r * 1.02, p: V3 = [x + Math.cos(a) * Math.cos(e) * q, y + Math.sin(e) * q * 0.9, z + Math.sin(a) * Math.cos(e) * q]; b.add(lathe([[0.001, -0.032, 0.6], [0.034, 0, 0.9], [0.001, 0.036, 1, 0.4]], 5, M.euler(p)), shade(c, 0.5), c); } out.push(b.part({ name: 'ягоды', mat: 'plain' })); }
    return out;
  },
});
/** Плотная заросль: дверь-кусты и край карты. Вдоль X 2 м. */
export const hedge = (seed: number, color: string): Defined => define({
  kind: 'prop', size: [2.5, 1.9, 1.5], slack: 0.5, tris: 6000, options: { ground: 0 }, lods: 3,
  parts(lod) {
    const R = rng(seed + 700), balls: V3[] = [];
    for (let i = 0; i < 9; i++) balls.push([-0.9 + (i % 5) * 0.45, i < 5 ? R.r(0.35, 0.5) : R.r(1.0, 1.35), R.r(-0.25, 0.25), R.r(0.46, 0.58)]);
    const vines = new Bunch();
    for (let i = 0; i < 10; i++) { const x = R.r(-1.1, 1.1), z = R.r(0.35, 0.6) * R.pick([-1, 1]); vines.add(ribbon(bez([[x, 0, z], [x + R.r(-0.4, 0.4), R.r(0.9, 1.7), z * 1.2], [x + R.r(-0.7, 0.7), R.r(0.2, 0.7), z * 1.5]], 4), 0.03, [0, 0, 1], { prof: (t) => 1 - t * 0.7 }), hex('#4a3427'), hex('#6d5a34')); }
    return [...crown(balls, { seed: seed + 701, lod, color, leaves: 520, leaf: 0.24 }), ...(lod ? [] : [vines.part({ name: 'плети', mat: 'plain' })])];
  },
});
