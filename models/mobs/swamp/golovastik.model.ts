// Головастик: голова-пасть на двух лапках, сзади высокий плавник хвоста. Гладкий и мокрый, глаза на макушке.
import type { Defined } from '../../kit/define.ts';
import { at, bez, cone, cut, define, ell, fell, hex, join, limb, mirror, ss, strip, sub, tube, U, V, type Mesh, type Part, type Skin, type V3 } from '../../kit/index.ts';
import { chain, far, FUR, MAW, runes, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { lily } from './weeds.ts';

const HIP: V3 = [0.17, 0.2, 0.04], FOOT: V3 = [0.25, 0.07, 0.08], T: readonly V3[] = [[0, 0.32, -0.2], [0, 0.3, -0.46], [0, 0.32, -0.72], [0, 0.4, -0.98]];
export const BONES = skeletonOf([['body', '', [0, 0.3, 0]], ['jaw', 'body', [0, 0.27, -0.02]], ['tail', 'body', T[0]], ['tail2', 'tail', T[1]], ['tail3', 'tail2', T[2]], ['stalk.L', 'body', [0.15, 0.5, 0.06]], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const C: V3 = [0, 0.36, 0], BODY = at(fell(0.31, 0.27, 0.31, 26, 0.05, 3, 0.18, true), C);
/** Хвост поделён между тремя костями плавно. */
const tail = (_x: number, _y: number, z: number): Skin => (z > T[1][2] ? ['body', 'tail', 1 - ss(T[0][2] + 0.1, T[0][2] - 0.1, z)] : z > T[2][2] ? ['tail', 'tail2', 1 - ss(T[1][2] + 0.1, T[1][2] - 0.1, z)] : ['tail2', 'tail3', 1 - ss(T[2][2] + 0.1, T[2][2] - 0.1, z)]);
/** Плавник: два листа вдоль хвоста, вверх и вниз. */
const fin = (): Mesh => join(...([[1, 0.27], [-1, 0.15]] as const).map(([k, w]) => strip([[0, 0.36, -0.1], [0, 0.36, -0.34], [0, 0.34, -0.6], [0, 0.4, -0.86], [0, 0.52, -1.16]].map((p, i) => [0, p[1] + k * w * [0.3, 0.75, 0.9, 0.8, 0.3][i] * 0.7, p[2]]), w * 1.1, [1, 0, 0], { prof: (t) => [0.35, 1, 1.1, 0.95, 0.1][Math.round(t * 4)], fold: 0, ao: 0.8 })));

function parts(): Part[] {
  const q = bez([[0, 0.34, -0.14], [0, 0.3, -0.4], [0, 0.29, -0.7], [0, 0.5, -1.06]], 9);
  return [
    { name: 'тело', n: sub(0.02, U(0.05, BODY, mirror(at(fell(0.115, 0.115, 0.11, 14, 0.025, 4), [0.16, 0.57, 0.12]))), at(ell(0.27, 0.085, 0.25), [0, 0.27, 0.19])), asym: true, mat: 'skin', bone: 'body', h: 0.0165, facets: 170, bev: 0.014, cull: 0.05, col: (_x, y, z) => V.mix(V.mix(hex('#3a3270'), hex('#6d5fb0'), ss(0.25, 0.6, y)), hex('#4fb0a8'), ss(0.05, -0.3, z) * 0.45) },
    { name: 'челюсть', n: at(fell(0.265, 0.09, 0.27, 18, 0.03, 8, 0.2, true), [0, 0.195, 0.05]), asym: true, mat: 'skin', bone: 'jaw', col: '#a79fd0', h: 0.0155, facets: 62, bev: 0.012, cull: 0.04 },
    { name: 'пасть', n: at(ell(0.25, 0.1, 0.22), [0, 0.27, 0.06]), mat: 'plain', col: MAW, h: 0.02, tris: 80, cull: false, bone: 'body' },
    { name: 'язык', n: at(fell(0.13, 0.035, 0.17, 12, 0.02, 3, 0.25, true), [0, 0.262, 0.15]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0145, tris: 70, bone: 'jaw' },
    { ...teeth([[0.04, 0.345, 0.305, 0.055], [0.11, 0.345, 0.285, 0.075], [0.175, 0.345, 0.24, 0.06], [0.225, 0.34, 0.17, 0.045]]), mirror: true, bone: 'body' },
    { ...teeth([[0.075, 0.255, 0.3, -0.06], [0.15, 0.255, 0.26, -0.055]]), mirror: true, bone: 'jaw' },
    // глаза круглые, на бугорках: видно сверху
    { name: 'глаза', n: at(ell(0.082, 0.082, 0.05), [0.165, 0.595, 0.2], [-0.35, 0.2, 0]), mirror: true, mat: 'plain', glow: 'eye', h: 0.0145, tris: 90, cull: false, noAO: true, bone: 'body', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.2, 1, Math.hypot(Math.abs(x) - 0.17, y - 0.61) / 0.08)) },
    { name: 'хвост', n: tube(q, q.map((_, i) => 0.13 * (1 - i / 9) ** 0.7 + 0.012), 0.012), asym: true, mat: 'skin', col: (_x, _y, z) => V.mix(hex('#5a4a96'), hex('#3a8f8c'), ss(-0.3, -1, z)), h: 0.0165, tris: 170, wear: 0.02, cull: 0.04, skin: tail },
    { name: 'плавник', mesh: fin(), asym: true, mat: 'leaf', col: (_x, y) => V.mix(hex('#2f6f7a'), hex('#7fe0c8'), ss(0.3, 0.72, y) + ss(0.3, 0.1, y)), skin: tail },
    { name: 'лапки', n: U(0.02, limb(HIP, [0.25, 0.09, 0.06], 0.062, 0.04, 6, 0.012), at(cut(0.012, fell(0.075, 0.035, 0.1, 12, 0.014, 5), [[0, -1, 0, 0.018]]), [0.26, 0.018, 0.11], [0, 0.4, 0])), mirror: true, mat: 'skin', col: FUR.limb, h: 0.0115, facets: 36, bev: 0.008, cull: 0.03, skin: chain('body', ['leg.L', HIP, FOOT, 0.04], ['foot.L', FOOT, [0.25, 0, 0.08], 0.03]) },
    { name: 'жабры', n: U(0.005, [0, 1, 2].map((i) => cone([0.26 - i * 0.015, 0.4 - i * 0.05, -0.08 - i * 0.05], [0.41 - i * 0.03, 0.5 - i * 0.08, -0.2 - i * 0.05], 0.03, 0.006))), mirror: true, mat: 'skin', col: '#d0609a', h: 0.0105, tris: 90, wear: 0.01, bone: 'stalk.L' },
    ...lily([-0.02, 0.63, -0.08], [-0.25, 0.8, 0.15], 0.2, { bone: 'body' }),
  ];
}
export const golovastik = (elite = false): Defined => define({ kind: 'small', size: [0.86, 0.75, 1.55], slack: 0.16, tris: 6500, bones: BONES, reach: 0.4, points: { mouth: [0, 0.27, 0.3], chest: [0, 0.3, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.36 : 0.42, ['цветок']) : parts()), ...(elite ? [runes(BODY, C, { bone: 'body', w: 0.026, lod, tris: lod ? 160 : 260 })] : [])] });
export default golovastik();
