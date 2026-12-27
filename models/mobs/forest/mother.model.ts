// Spore Mother: three times a Sporeling. Stands on roots, six glowing sacs under the cap rim (six are in the spore ring too), a brood on the cap.
import { at, bez, cone, cut, define, disp, ell, fell, hex, join, M, mirror, node, ss, strip, sub, tm, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { arm, eyes, far, furTone, MAW, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { shrooms } from './leaves.ts';

const SH: V3 = [0.78, 1.38, 0.2], EL: V3 = [1.36, 1.26, 0.42], HA: V3 = [1.34, 0.72, 0.86], CAP: V3 = [0, 2.12, -0.2], DOME: V3 = [1.5, 1.02, 1.42], TILT = M.euler(CAP, [-0.3, 0, 0]);
const SACS = [0.86, 1.72, 2.68].map((a): V3 => [Math.sin(a) * 1.2, 1.78 + 0.42 * Math.cos(a) + 0.08, Math.cos(a) * 1.12 - 0.12]);
const ROOTS = [[[0.5, 0.62, 0.36], [1.0, 0.62, 0.66], [1.22, 0.04, 0.86]], [[0.56, 0.6, -0.34], [1.05, 0.62, -0.62], [1.2, 0.04, -0.9]]] as const;
export const BONES = skeletonOf([['body', '', [0, 0.8, 0]], ['belly', 'body', [0, 0.85, 0]], ['cap', 'body', CAP], ['jaw', 'body', [0, 1.2, 0.5]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', ROOTS[0][0]], ['hind.L', 'body', ROOTS[1][0]], ...SACS.map((p, i): [string, string, V3] => [`sac${i}.L`, 'cap', [p[0], p[1] + 0.2, p[2]]])]);
const SPOTS = [[0.3, 0.55, 0.23], [2.3, 0.5, 0.2], [4.3, 0.55, 0.22], [1.25, 0.95, 0.2], [3.2, 1.0, 0.22], [5.2, 1.0, 0.2], [0.05, 1.12, 0.13], [0.8, 1.2, 0.14], [5.75, 1.22, 0.14], [2.3, 1.2, 0.16], [4.1, 1.2, 0.15]] as const;

function parts(): Part[] {
  const bulb = U(0.14, at(fell(0.98, 0.86, 0.92, 26, 0.1, 3, 0.25, true), [0, 0.92, 0]), at(fell(0.72, 0.66, 0.68, 22, 0.08, 6, 0.2, true), [0, 1.6, 0.04]));
  const dome = cut(0.12, disp(ell(DOME[0], DOME[1], DOME[2]), (x, _y, z) => 0.035 * Math.sin(Math.atan2(x, z) * 9) * ss(0.2, 0.9, Math.hypot(x, z)), 0.04), [[0, -1, 0, 0.16]]);
  const gills = node((x, y, z) => { const r = Math.hypot(x, z); return Math.max(r - 1.26, Math.abs(y + 0.09 + r * 0.02) - 0.1 - 0.014 * Math.cos(Math.atan2(x, z) * 20)); }, [0, -0.09, 0], 1.3);
  const veil = join(...Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * 6.283 + 0.2, d: V3 = [Math.sin(a), 0, Math.cos(a)], l = i % 2 ? 0.42 : 0.62, front = Math.max(0, Math.cos(a)), y = 1.8 + front * 0.36; return strip([0, 0.4, 0.75, 1].map((t) => [d[0] * (0.86 + 0.12 * Math.sin(t * 3)), y - l * t * (1 - front * 0.45), d[2] * (0.84 + 0.12 * Math.sin(t * 3))]), 0.17, d, { prof: (t) => 1 - 0.75 * t, fold: 0.25, ao: 0.6 }); }));
  return [
    { name: 'body', n: sub(0.04, bulb, mirror(at(ell(0.21, 0.16, 0.16), [0.29, 1.62, 0.65], [0, 0.4, 0.3])), at(ell(0.46, 0.15, 0.36), [0, 1.17, 0.76])), asym: true, mat: 'fur', h: 0.041, facets: 260, bev: 0.028, cull: 0.1, skin: (_x, y) => ['belly', 'body', ss(1.34, 0.9, y)], col: (x, y, z) => V.mix(furTone(0.3, 1.8)(x, y), hex('#a07fb8'), ss(0.4, 0.85, z) * ss(1.1, 0.7, y) * 0.8) },
    // veins on the belly
    { name: 'veins', n: U(0.02, [0.35, 0.95, 1.6].map((a) => tube([0, 0.25, 0.5, 0.75, 1].map((t) => { const e = -0.75 + t * 1.15, w = a + 0.16 * Math.sin(t * 7 + a * 3); return [Math.sin(w) * Math.cos(e) * 0.95, 0.92 + Math.sin(e) * 0.84, Math.cos(w) * Math.cos(e) * 0.9]; }), [0.034, 0.05, 0.055, 0.046, 0.03]))), mirror: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'belly', col: '#84508f', h: 0.0135, tris: 620, cull: 0.02 },
    { name: 'maw', n: at(ell(0.42, 0.14, 0.3), [0, 1.18, 0.5]), mat: 'plain', col: MAW, h: 0.035, tris: 80, cull: false, bone: 'body' },
    { name: 'tongue', n: at(fell(0.2, 0.06, 0.26, 12, 0.03, 3, 0.25, true), [0, 1.08, 0.74], [0.3, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.026, tris: 80, bone: 'jaw' },
    { name: 'teeth', n: U(0, [0.09, 0.25, 0.38].map((x, i) => cone([x, 1.3 + x * x * 0.2, 0.81 - x * x * 0.75], [x * 0.96, 1.3 - [0.13, 0.19, 0.12][i], 0.87 - x * x * 0.75], 0.055, 0.008))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0185, tris: 120, wear: 0.02, cull: 0.03, bone: 'body' },
    { ...teeth([], {}), n: U(0, [0.16, 0.33].map((x, i) => cone([x, 1.05, 0.86 - x * x * 0.8], [x, 1.05 + [0.15, 0.22][i], 0.89 - x * x * 0.8], 0.055, 0.008))), mirror: true, bone: 'jaw', h: 0.0185, tris: 90, cull: 0.03 },
    { ...eyes([0.29, 1.62, 0.605], [0.185, 0.13, 0.09], [0, 0.4, 0.3], { h: 0.024, tris: 110 }), bone: 'body' },
    { ...eyes([0.13, 1.84, 0.62], [0.062, 0.05, 0.05], [0, 0.2, 0.3], { h: 0.0125, tris: 60 }), bone: 'body' },
    { name: 'cap', n: tm(dome, TILT), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'cap', h: 0.045, tris: 1100, wear: 0.08, cull: 0.12, col: (x, y, z) => V.mix(hex('#43235c'), hex('#a8468c'), ss(1.95, 3.1, y) + 0 * (x + z)) },
    { name: 'platelets', n: tm(gills, TILT), asym: true, mat: 'horn', bone: 'cap', h: 0.034, tris: 640, col: '#cdb8dc', wear: 0.02, cull: 0.1 },
    { name: 'veil', mesh: veil, asym: true, loose: true, mat: 'leaf', bone: 'cap', col: '#9a7fc4' },
    { name: 'blotches', n: U(0, SPOTS.map(([a, e, r]) => { const d: V3 = [Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)]; return tm(fell(r, 0.085, r, 11, 0.05, 4), M.mul(TILT, M.frame([d[0] * DOME[0] * 0.98, d[1] * DOME[1] * 0.98, d[2] * DOME[2] * 0.98], [d[0] / DOME[0], d[1] / DOME[1], d[2] / DOME[2]]))); })), asym: true, mat: 'plain', glow: 'spot', noAO: true, bone: 'cap', col: '#43d9e6', h: 0.024, tris: 620, cull: 0.03 },
    { name: 'antlers', n: disp(tube(bez([[0.62, 2.84, 0.5], [1.0, 3.04, 0.56], [1.12, 3.4, 0.62], [0.86, 3.68, 0.78]], 8), [0.17, 0.155, 0.14, 0.12, 0.1, 0.08, 0.06, 0.04, 0.016], 0.02), (x, y) => 0.012 * Math.sin((x + y) * 34), 0.016), mirror: true, mat: 'horn', bone: 'cap', col: (_x, y) => V.mix(hex('#7b6c8c'), hex('#e4d6b8'), ss(2.9, 3.5, y)), h: 0.026, tris: 300, wear: 0.04 },
    ...SACS.map((p, i): Part => ({ name: 'sacks', n: U(0.05, at(fell(0.23, 0.27, 0.23, 16, 0.05, i + 3, 0.2), p), cone([p[0], p[1] + 0.18, p[2]], [p[0] * 0.96, p[1] + 0.42, p[2] * 0.96], 0.08, 0.05)), mirror: true, loose: true, mat: 'plain', glow: 'spot', bone: `sac${i}.L`, col: (_x, y) => V.mix(hex('#5fe9f2'), hex('#6a3f9a'), ss(p[1] - 0.05, p[1] + 0.26, y)), h: 0.028, tris: 130, cull: 0.04 })),
    ...ROOTS.flatMap((r, i): Part[] => [{ name: 'roots', n: disp(U(0.05, tube(bez(r, 7), [0.27, 0.25, 0.22, 0.19, 0.16, 0.13, 0.1, 0.06], 0.05), tube(bez([[r[1][0] * 0.98, 0.42, r[1][2]], [r[2][0] * 1.05, 0.22, r[2][2] * 0.62], [r[2][0] * 1.12, 0.03, r[2][2] * 0.42]], 5), [0.12, 0.11, 0.095, 0.08, 0.06, 0.03], 0.03)), (x, y, z) => 0.012 * Math.sin(y * 26 + (x + z) * 12), 0.016), mirror: true, mat: 'wood', bone: i ? 'hind.L' : 'leg.L', col: '#5a4470', h: 0.032, tris: 330, wear: 0.05, cull: 0.08 }]),
    ...arm(SH, EL, HA, [0.2, 0.155, 0.13], 2.2),
    ...shrooms([{ p: [-0.5, 3.0, -0.35], s: 0.42, tilt: [-0.2, 0, 0.35] }, { p: [-0.86, 2.84, -0.05], s: 0.28, tilt: [0, 0, 0.6] }, { p: [0.42, 2.92, -0.75], s: 0.34, tilt: [-0.45, 0, -0.25] }, { p: [0.1, 3.12, -0.35], s: 0.24 }], { bone: 'cap' }),
  ];
}
export default define({ kind: 'boss', size: [3.2, 3.72, 2.9], slack: 0.35, tris: 20000, bones: BONES, reach: 1.4, points: { mouth: [0, 1.2, 0.85], chest: [0, 1, 0.6] }, options: { ground: 0, symmetric: true, ao: 1.5 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.42, ['specks']) : parts()) });
