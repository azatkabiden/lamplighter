// Косолап: медведь-холм. На горбу растут ёлки, грибы и камни, передние лапы повёрнуты внутрь, вместо рогов обломанные брёвна.
import { at, cone, conifer, cut, define, disp, ell, fell, hex, limb, M, mirror, ss, sub, tm, U, V, blade, type Part, type V3 } from '../../kit/index.ts';
import { far, lock, skeletonOf } from '../common/beast.ts';
import { bigArm, bigLeg, face, mane } from './brute.ts';
import { shrooms } from './leaves.ts';

const K = 1.32, SH: V3 = [0.86, 1.62, 0.42], EL: V3 = [1.3, 1.02, 0.4], WR: V3 = [1.06, 0.46, 0.8], HIP: V3 = [0.58, 1.05, -0.72], FOOT: V3 = [0.72, 0.31, -0.76], HX = M.euler([0, 1.5, 1.16], [0.16, 0, 0], 1.5);
export const BONES = skeletonOf([['body', '', [0, 1.1, -0.6]], ['chest', 'body', [0, 1.4, -0.1]], ['head', 'chest', [0, 1.5, 0.85]], ['jaw', 'head', [0, 1.22, 1.08]], ['trees', 'chest', [0, 2.3, -0.15]], ['tail', 'body', [0, 1.3, -1.3]], ['ear.L', 'head', [0.4, 1.86, 1.0]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);

function parts(lod: number): Part[] {
  const chest = U(0.16, at(fell(1.0, 0.82, 0.8, 26, 0.09, 3, 0.25, true), [0, 1.6, 0.18]), mirror(at(fell(0.42, 0.42, 0.44, 16, 0.07, 4), [0.82, 1.66, 0.36])), at(fell(0.7, 0.5, 0.6, 20, 0.08, 8, 0.2, true), [0, 2.05, -0.12]), at(fell(0.5, 0.46, 0.42, 16, 0.07, 7), [0, 1.46, 0.8]));
  const torso = U(0.16, chest, at(fell(0.86, 0.78, 0.78, 24, 0.09, 5, 0.25, true), [0, 1.24, -0.66]));
  // морда длиннее, чем у Рогача: медведь
  const skull = U(0.05, at(fell(0.36, 0.3, 0.31, 22, 0.05, 6, 0.2, true), [0, 0.04, 0]), mirror(cone([0.05, 0.1, 0.27], [0.28, 0.17, 0.14], 0.075, 0.07)), at(fell(0.17, 0.12, 0.2, 14, 0.035, 4, 0.2, true), [0, -0.03, 0.3]), mirror(at(fell(0.13, 0.11, 0.1, 12, 0.03, 9), [0.21, -0.05, 0.17])));
  const inH = (n: Parameters<typeof tm>[0]) => tm(n, HX), log = (a: V3, b: V3, r: number) => cut(0.012, limb(a, b, r, r * 0.86, 9, 0.02), []);
  const firs: Part[] = ([[0.12, 2.42, -0.1, 0.62, 4], [-0.42, 2.26, 0.02, 0.44, 7], [0.5, 2.2, -0.34, 0.38, 9]] as const).map(([x, y, z, s, seed]) => {
    const f = conifer({ seed, y0: 0.35, y1: 1.5, tiers: lod ? 3 : 5, detail: 2, len: (q) => 0.62 - 0.42 * q, count: (q) => (lod ? 5 : 8 - 3 * q), color: '#2f6a4a' }), X = M.euler([x, y, z], [-0.12, seed, x * -0.25], s), P = f.mesh.pos, N = f.mesh.nor, pos: number[] = [], nor: number[] = [];
    for (let i = 0; i < P.length; i += 3) { pos.push(...M.pt(X, [P[i], P[i + 1], P[i + 2]])); nor.push(...M.dir(X, [N[i], N[i + 1], N[i + 2]])); }
    return { name: 'ёлки', mesh: { ...f.mesh, pos, nor }, asym: true, loose: true, mat: 'leaf', bone: 'trees', col: (_x, _y, _z, _u, i) => f.col[i] };
  });
  return [
    { name: 'тело', n: torso, asym: true, mat: 'fur', h: 0.042, facets: 250, bev: 0.028, cull: 0.1, skin: (_x, _y, z) => ['chest', 'body', ss(-0.5, 0.05, z)], col: (x, y, z) => V.mix(V.mix(hex('#332b52'), hex('#5b5080'), ss(0.6, 2.1, y)), hex('#6f6296'), ss(0.7, 1.1, z) * 0.5 + 0 * x) },
    ...face(HX, skull, 1.5),
    { name: 'нос', n: inH(at(fell(0.075, 0.05, 0.05, 12, 0.02, 3, 0.2, true), [0, 0.055, 0.47])), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'head', col: '#2a1d3a', h: 0.0165, tris: 90 },
    { name: 'уши', n: inH(sub(0.02, at(fell(0.14, 0.14, 0.06, 14, 0.03, 5), [0.31, 0.27, -0.06], [0, 0.3, -0.35]), at(ell(0.085, 0.085, 0.05), [0.325, 0.28, 0.01], [0, 0.3, -0.35]))), mirror: true, mat: 'fur', bone: 'ear.L', col: '#4d3f82', h: 0.0215, facets: 60, bev: 0.014 },
    // обломки брёвен вместо рогов: тёмная кора, светлый слом
    { name: 'брёвна', n: disp(inH(U(0.02, log([0.16, 0.2, 0.05], [0.42, 0.46, 0.1], 0.082), log([0.33, 0.37, 0.08], [0.36, 0.6, 0.2], 0.05))), (x, y) => 0.008 * Math.sin(x * 40 + y * 30), 0.012), mirror: true, mat: 'wood', bone: 'head', col: (x, y) => V.mix(hex('#6b4f3a'), hex('#e0c795'), ss(2.18, 2.26, y + x * 0.25)), h: 0.0185, tris: 300, wear: 0.03 },
    ...bigArm(SH, EL, WR, K, { root: 'chest', toes: [-0.75, 0.35, 1], bark: 6, seed: 5 }),
    ...bigLeg(HIP, FOOT, K),
    { name: 'хвост', n: at(fell(0.18, 0.16, 0.2, 12, 0.05, 3), [0, 1.42, -1.38]), asym: true, mat: 'fur', bone: 'tail', col: '#3a3058', h: 0.028, facets: 40, bev: 0.018 },
    ...mane(torso, 1.86, 7, 1.3, { r: [1.06, 0.86], y: 1.92, z: -0.1, n: 22 }, 430, 'chest'),
    { name: 'борода', n: inH(U(0.015, [-0.21, -0.12, -0.03, 0.06, 0.15, 0.22].map((x, i) => blade([[x, -0.33, 0.2 - x * x * 2], [x * 1.05, -0.45, 0.25 - x * x * 2], [x * 0.8, -0.5 - (i % 3) * 0.05, 0.2]], 0.065, 0.034, [0, -0.3, -0.2], 5, lock)))), X: HX, asym: true, mat: 'moss', bone: 'jaw', col: '#5d8a34', h: 0.022, facets: 70, bev: 0.014 },
    ...([[0.72, 2.08, 0.16, 0.26, 3], [-0.82, 2.0, 0.26, 0.28, 5], [-0.28, 2.42, -0.5, 0.26, 8], [0.3, 2.1, -0.85, 0.24, 2]] as const).map(([x, y, z, r, s]): Part => { const X = M.euler([x, y, z], [0.4, s, 0.3]); return { name: 'камни', n: tm(fell(r, r * 0.7, r * 0.9, 12, 0.035, s, 0.45), X), X, asym: true, mat: 'stone', bone: 'chest', col: '#7d8296', h: 0.026, tris: 130, wear: 0.04, cull: 0.05 }; }),
    ...firs,
    { name: 'стволы', n: U(0, limb([0.12, 2.3, -0.1], [0.14, 2.75, -0.16], 0.06, 0.05, 6, 0.01), limb([-0.42, 2.15, 0.02], [-0.44, 2.5, -0.02], 0.05, 0.04, 6, 0.01), limb([0.5, 2.05, -0.34], [0.52, 2.4, -0.37], 0.045, 0.036, 6, 0.01)), asym: true, mat: 'wood', bone: 'trees', col: '#5b4334', h: 0.0165, tris: 130, wear: 0.02 },
    ...shrooms([{ p: [-0.66, 2.2, -0.24], s: 0.3, tilt: [-0.1, 0, 0.3] }, { p: [-0.84, 2.05, -0.08], s: 0.2, tilt: [0, 0, 0.45] }, { p: [0.92, 1.96, -0.12], s: 0.24, tilt: [0, 0, -0.35] }], { bone: 'chest' }),
  ];
}
export default define({ kind: 'boss', size: [3.05, 3.8, 3.3], slack: 0.3, tris: 24000, bones: BONES, reach: 1.4, points: { mouth: [0, 1.2, 1.75], chest: [0, 1.4, 0.9] }, options: { ground: 0, symmetric: true, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(parts(1), 0.42, ['когти ног', 'пятнышки']) : parts(0)) });
