// What pass dwellers are made of: drifts, ice, a face under snow.
import { at, cone, ell, fell, hex, limb, M, mirror, node, poly, ss, sub, tm, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { FUR, MAW, TONGUE } from '../common/beast.ts';

export const SNOW = '#a9bbd8', SHADE = '#5f78b0', ICE = '#7fb9dc', CARROT = '#e8813a';
/** Snow: light on top, blue in folds and below. Do not paint pure white: under the moon it blows out. */
export const snowTone = (y0: number, y1: number) => (_x: number, y: number): V3 => V.mix(hex(SHADE), hex(SNOW), ss(y0, y1, y));
/** Drift of soft lumps [x, y, z, rx, ry, rz]. */
export const drift = (list: readonly (readonly [number, number, number, number, number, number])[], k = 0.07): Sdf => U(k, list.map(([x, y, z, a, b, c], i) => at(fell(a, b, c, 20, 0.07, i + 3, 0.15, true), [x, y, z])));
/** Ice spike: root, growth direction, length, thickness. Slanted tip. */
export const shard = (p: V3, dir: V3, len: number, w = len * 0.16): Sdf => tm(poly([...[0, 1, 2, 3, 4].map((k): V3 => [Math.cos(k * 1.2566), 0.14, Math.sin(k * 1.2566), w]), [0, -1, 0, len * 0.1], [0.8, 1, 0.3, len * 0.74], [-0.5, 1, -0.4, len * 0.8]], 0.012, len * 0.75, [0, len * 0.35, 0]), M.frame(p, dir, [0, 0.1, 1]));
/** Ice paint along the spike: dark blue root, nearly white tip. */
export const iced = (p: V3, dir: V3, len: number, low = '#2f6aa6', high = '#b4d9ee') => { const d = V.norm(dir); return (x: number, y: number, z: number): V3 => V.mix(hex(low), hex(high), ss(0.05, 0.95, V.dot(V.sub([x, y, z], p), d) / len)); };
export const ice = { mat: 'gem', shine: 0.04 } as const satisfies Partial<Part>;
/** Teal eyes: white middle, radius r. */
export const gaze = (p: V3, r: V3, tilt: V3, o: Partial<Part> = {}): Part => ({ name: 'eyes', n: at(ell(r[0], r[1], r[2]), p, tilt), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, loose: true, h: r[1] * 0.23, tris: 96, bone: 'head', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - p[0], y - p[1]) / r[0])), ...o });

/** Face with a maw in meters around P: k size, wide width, eye [x, y, z, tilt]. Bones head and jaw. */
export function mug(P: V3, k: number, o: { wide?: number; tall?: number; eye?: readonly [number, number, number, number]; low?: string; high?: string; fangs?: readonly (readonly [number, number])[]; teeth?: readonly (readonly [number, number])[]; mat?: Part['mat'] } = {}): Part[] {
  const { wide = 1, tall = 1, eye = [0.13, 0.06, 0.25, 0.3], low = FUR.low, high = '#7a6cb4', fangs = [[0.1, 0.09]], teeth = [[0.04, 0.05], [0.13, 0.06]], mat = 'fur' } = o, p = (x: number, y: number, z: number): V3 => [P[0] + x * k * wide, P[1] + y * k * tall, P[2] + z * k], e = (a: number, b: number, c: number): [number, number, number] => [a * k * wide, b * k * tall, c * k];
  const skull = U(0.05 * k, at(fell(...e(0.29, 0.25, 0.26), 22, 0.05 * k, 6, 0.2, true), p(0, 0.02, 0)), at(fell(...e(0.23, 0.13, 0.17), 14, 0.03 * k, 4, 0.2, true), p(0, -0.09, 0.16))), front = (x: number): number => 0.31 - x * x * 2.2;
  return [
    { name: 'head', n: sub(0.018 * k, skull, mirror(at(ell(...e(0.085, 0.065, 0.07)), p(eye[0], eye[1], eye[2]), [0, 0.32, eye[3]])), at(ell(...e(0.2, 0.05, 0.17)), p(0, -0.15, 0.2))), asym: true, mat, bone: 'head', h: 0.0175 * k, facets: 160, bev: 0.013 * k, cull: 0.05, col: (_x, y) => V.mix(hex(low), hex(high), ss(P[1] - 0.2 * k, P[1] + 0.2 * k, y)) },
    { name: 'jaw', n: at(fell(...e(0.21, 0.08, 0.19), 16, 0.03 * k, 8, 0.2, true), p(0, -0.22, 0.13), [0.1, 0, 0]), asym: true, mat, bone: 'jaw', col: '#7d72b0', h: 0.0165 * k, facets: 54, bev: 0.012 * k, cull: 0.04 },
    { name: 'maw', n: at(ell(...e(0.19, 0.06, 0.16)), p(0, -0.16, 0.12)), asym: true, mat: 'plain', col: MAW, h: 0.02 * k, tris: 70, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(...e(0.075, 0.03, 0.12), 12, 0.02 * k, 3, 0.25, true), p(0, -0.175, 0.21), [0.15, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0135 * k, tris: 60, bone: 'jaw' },
    { name: 'teeth', n: U(0, teeth.map(([x, l]) => cone(p(x, -0.115, front(x)), p(x * 0.97, -0.115 - l, front(x) + 0.02), 0.026 * k, 0.004 * k))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0105 * k, tris: teeth.length * 30, wear: 0.01, cull: 0.01, bone: 'head' },
    { name: 'fangs', n: U(0, fangs.map(([x, l]) => cone(p(x, -0.2, front(x) - 0.02), p(x * 1.06, -0.2 + l, front(x) + 0.02), 0.03 * k, 0.005 * k))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0115 * k, tris: fangs.length * 44, wear: 0.012, cull: 0.01, bone: 'jaw' },
    gaze(p(eye[0], eye[1], eye[2] - 0.015), e(0.074, 0.054, 0.036), [0, 0.32, eye[3]]),
  ];
}
/** Mitten: a big lump of snow on the hand with a thumb. */
export const mitt = (ha: V3, d: V3, r: number): Sdf => { const X = M.frame(ha, d, [0, 0.4, 1]); return tm(U(r * 0.3, fell(r, r * 1.1, r * 0.95, 18, r * 0.25, 5, 0.15, true), at(ell(r * 0.36, r * 0.55, r * 0.36), [-r * 0.85, r * 0.1, r * 0.35], [0, 0, 0.5]), at(ell(r * 0.7, r * 0.5, r * 0.6), [0, r * 0.75, r * 0.15])), X); };
/** Hem or greatcoat: a bell of revolution with a wave of folds. y0 bottom, y1 top, r0 and r1 radii, k squash along z. */
export const bell = (y0: number, y1: number, r0: number, r1: number, o: { folds?: number; wave?: number; k?: number; z?: number; bow?: number } = {}): Sdf => { const { folds = 9, wave = 0.025, k = 1, z: dz = 0, bow = 1 } = o; return node((x, y, z) => { const t = Math.max(0, Math.min(1, (y - y0) / (y1 - y0))), a = Math.atan2(x, (z - dz) / k), r = r0 + (r1 - r0) * t ** bow + wave * (1 - t) * Math.sin(a * folds), q = Math.hypot(x, (z - dz) / k); return Math.max((q - r) * 0.8 * Math.min(1, k), y0 + wave * Math.sin(a * folds * 0.5) - y, y - y1); }, [0, (y0 + y1) / 2, dz], Math.hypot((y1 - y0) / 2, Math.max(r0, r1) + wave)); };
export { limb };
