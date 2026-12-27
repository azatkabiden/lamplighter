// Antlerback: F2 brute. Arms to the ground, snag antlers, moss and stones on the nape, a violet cluster in the chest.
import type { Defined } from '../../kit/define.ts';
import { at, blade, cone, define, disp, ell, fell, hex, M, mirror, poly, ss, sub, tm, U, V, type Part, type V3 } from '../../kit/index.ts';
import { far, lock, skeletonOf, runes } from '../common/beast.ts';
import { bigArm, bigLeg, branch, face, mane } from './brute.ts';
import { shrooms } from './leaves.ts';

const SH: V3 = [0.7, 1.6, 0], EL: V3 = [1.02, 1.14, 0.06], WR: V3 = [0.98, 0.62, 0.34], HIP: V3 = [0.34, 0.82, -0.05], FOOT: V3 = [0.4, 0.24, -0.06], HEAD: V3 = [0, 1.62, 0.4], HX = M.euler([0, 1.62, 0.52], [0.12, 0, 0]);
export const BONES = skeletonOf([['body', '', [0, 0.95, 0]], ['head', 'body', HEAD], ['jaw', 'head', [0, 1.44, 0.5]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);

const BODY = U(0.12, at(fell(0.74, 0.6, 0.52, 24, 0.07, 3, 0.25, true), [0, 1.42, -0.1], [0.25, 0, 0]), at(fell(0.6, 0.5, 0.48, 22, 0.07, 5, 0.25, true), [0, 0.92, 0.02]), mirror(at(fell(0.32, 0.3, 0.32, 16, 0.05, 4), [0.66, 1.62, -0.02])), at(fell(0.4, 0.34, 0.34, 16, 0.06, 7), [0, 1.6, 0.22]));
function parts(): Part[] {
  const skull = U(0.05, at(fell(0.33, 0.28, 0.3, 22, 0.05, 6, 0.2, true), [0, 0.04, 0]), mirror(cone([0.05, 0.1, 0.27], [0.28, 0.17, 0.14], 0.078, 0.07)), at(fell(0.13, 0.1, 0.11, 12, 0.03, 4, 0.2, true), [0, -0.01, 0.29]), mirror(at(fell(0.12, 0.1, 0.1, 12, 0.03, 9), [0.19, -0.05, 0.19])));
  const antler = U(0.03, branch([[0.2, 1.84, 0.44], [0.42, 1.98, 0.38], [0.5, 2.26, 0.32], [0.78, 2.48, 0.36]], 0.09, 0.045), branch([[0.76, 2.46, 0.36], [0.88, 2.58, 0.38], [0.86, 2.74, 0.32], [0.96, 2.9, 0.3]], 0.048, 0.01), branch([[0.5, 2.22, 0.33], [0.42, 2.41, 0.36], [0.46, 2.58, 0.32], [0.38, 2.74, 0.32]], 0.055, 0.01), branch([[0.63, 2.37, 0.34], [0.8, 2.36, 0.44], [0.92, 2.38, 0.5], [1.04, 2.48, 0.54]], 0.045, 0.009), branch([[0.38, 2.0, 0.38], [0.5, 2.01, 0.5], [0.56, 2.06, 0.58], [0.58, 2.18, 0.68]], 0.05, 0.009));
  const inH = (n: Parameters<typeof tm>[0]) => tm(n, HX);
  return [
    { name: 'body', n: sub(0.03, U(0.05, BODY, mirror(at(fell(0.26, 0.2, 0.1, 14, 0.04, 6), [0.2, 1.1, 0.44]))), at(ell(0.17, 0.2, 0.2), [0, 1.0, 0.52]), at(ell(0.05, 0.3, 0.09), [0.1, 0.97, 0.5], [0, 0, -0.55]), at(ell(0.045, 0.28, 0.09), [-0.09, 0.99, 0.5], [0, 0, 0.6])), asym: true, mat: 'fur', bone: 'body', h: 0.03, facets: 230, bev: 0.022, cull: 0.07, col: (x, y, z) => V.mix(V.mix(hex('#3a3158'), hex('#5b5080'), ss(0.6, 1.9, y) * 0.7 + ss(0.2, 0.5, z) * 0.35), hex('#8a4dff'), ss(0.3, 0.12, Math.hypot(x, (y - 1) * 0.85)) * ss(0.25, 0.4, z) * 0.75) },
    ...face(HX, skull),
    { name: 'antlers', n: disp(antler, (x, y, z) => 0.007 * Math.sin(y * 16 + x * 9), 0.01), mirror: true, mat: 'wood', bone: 'head', col: '#a2835f', h: 0.0165, tris: 760, wear: 0.024 },
    ...bigArm(SH, EL, WR, 1, { rope: true }),
    ...bigLeg(HIP, FOOT, 1),
    ...mane(BODY, 1.5, 11, 1, { r: [0.82, 0.44], y: 1.56, z: -0.05, n: 20 }, 250),
    { name: 'bangs', n: inH(U(0.015, at(fell(0.27, 0.1, 0.25, 16, 0.03, 4), [0, 0.27, -0.06]), [-0.24, -0.12, 0, 0.12, 0.24].map((x, i) => blade([[x, 0.27, 0.05], [x * 1.1, 0.27, 0.23], [x * 1.05, 0.17 - 0.03 * (i % 2), 0.29]], 0.065, 0.032, [0, 0, 0], 5, lock)))), X: HX, asym: true, mat: 'moss', bone: 'head', col: '#6f9636', h: 0.018, facets: 66, bev: 0.012 },
    { name: 'beard', n: inH(U(0.015, [-0.2, -0.12, -0.04, 0.05, 0.13, 0.21].map((x, i) => blade([[x, -0.33, 0.22 - x * x * 2], [x * 1.05, -0.45, 0.27 - x * x * 2], [x * 0.8, -0.5 - (i % 3) * 0.04, 0.22]], 0.06, 0.032, [0, -0.3, -0.2], 5, lock)))), X: HX, asym: true, mat: 'moss', bone: 'jaw', col: '#5d8a34', h: 0.016, facets: 70, bev: 0.01 },
    ...([[0.52, 1.95, -0.2, 0.18, 3], [-0.6, 1.93, -0.12, 0.21, 5], [-0.3, 2.02, -0.32, 0.16, 8], [0.12, 2.01, -0.4, 0.17, 2]] as const).map(([x, y, z, r, s]): Part => { const X = M.euler([x, y, z], [0.4, s, 0.3]); return { name: 'stones', n: tm(fell(r, r * 0.7, r * 0.9, 11, 0.026, s, 0.5), X), X, asym: true, mat: 'stone', bone: 'body', col: '#7d8296', h: 0.0185, tris: 120, wear: 0.03, cull: 0.04 }; }),
    ...shrooms([{ p: [0.82, 1.9, 0], s: 0.16, tilt: [0, 0, -0.25] }, { p: [-0.84, 1.88, 0.08], s: 0.14, tilt: [0.2, 0, 0.3] }, { p: [-0.05, 2.02, -0.16], s: 0.12 }], { bone: 'body' }),
    { name: 'druse', n: U(0, ([[0, 0.87, 0.4, 0, 0.5, 0.11], [0.085, 0.89, 0.39, -0.45, 0.45, 0.08], [-0.085, 0.88, 0.39, 0.48, 0.45, 0.084], [0.055, 0.83, 0.4, -1.3, 0.5, 0.064], [-0.06, 0.83, 0.4, 1.35, 0.5, 0.062]] as const).map(([x, y, z, a, b, r]) => at(poly([[1, 0.3, 0, r * 0.62], [-1, 0.3, 0, r * 0.62], [0, 0.3, 1, r * 0.62], [0, 0.3, -1, r * 0.62], [0.7, 0.32, 0.7, r * 0.64], [-0.7, 0.32, 0.7, r * 0.64], [0, -1, 0, r]], 0.02, r * 2.6, [0, r * 0.6, 0]), [x, y, z], [b, 0, a]))), asym: true, mat: 'gem', shine: 0.3, bone: 'body', col: '#9a6bff', h: 0.0105, tris: 280, wear: 0.012, noAO: true, cull: false },
  ];
}
export const antlerback = (elite = false): Defined => define({ kind: 'heavy', size: [2.55, 2.9, 1.72], slack: 0.22, tris: 18000, bones: BONES, reach: 1, points: { mouth: [0, 1.45, 0.85], chest: [0, 1.0, 0.5] }, options: { ground: 0, symmetric: true, ao: 1.2 }, lods: 2, parts: (lod) => [...(lod ? far(parts(), 0.4, ['leg claws', 'rope', 'specks']) : parts()), ...(elite ? [runes(BODY, [0, 1.35, -0.05], { bone: 'body', w: 0.05, lod })] : [])] });
export default antlerback();
