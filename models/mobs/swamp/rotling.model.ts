// Rotling: a pot-bellied swamp herbalist. A pitcher plant with slime under a leaf lid on the back, a drooping leaf as a hood on the head.
import type { Defined } from '../../kit/define.ts';
import { at, bez, cut, define, disp, ell, fell, hex, join, limb, M, mirror, node, ss, strip, sub, tm, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { arm, eyes, far, FUR, leg, MAW, runes, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { lily, weeds, wet } from './weeds.ts';

const HIP: V3 = [0.2, 0.32, 0], FOOT: V3 = [0.27, 0.1, 0.02], SH: V3 = [0.3, 0.86, 0.06], EL: V3 = [0.54, 0.66, 0.04], HA: V3 = [0.5, 0.44, 0.28], HEAD: V3 = [0, 0.98, 0.08], JAR: V3 = [0, 0.8, -0.36];
/** The pitcher stands on the back tilted back, Y axis toward the neck. */
const X = M.euler(JAR, [-0.24, 0, 0.12]), TOP = M.pt(X, [0, 0.5, -0.17]);
export const BONES = skeletonOf([['body', '', [0, 0.45, 0]], ['head', 'body', HEAD], ['jaw', 'head', [0, 0.94, 0.2]], ['hood', 'head', [0, 1.34, -0.06]], ['jar', 'body', JAR], ['lid', 'jar', [TOP[0], TOP[1], TOP[2]]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const BODY = U(0.1, at(fell(0.42, 0.38, 0.4, 26, 0.06, 3, 0.2, true), [0, 0.52, 0.03]), at(fell(0.28, 0.24, 0.24, 20, 0.05, 6, 0.2, true), [0, 0.86, 0]));

function parts(): Part[] {
  const skull = U(0.06, at(fell(0.29, 0.24, 0.26, 22, 0.05, 6, 0.2, true), [0, 1.12, 0.12]), at(fell(0.24, 0.13, 0.17, 14, 0.03, 4, 0.2, true), [0, 1.02, 0.29]));
  const wall = node((x, y, z) => { const r = 0.27 - 0.06 * ss(0.12, 0.4, y) + 0.08 * ss(0.4, 0.56, y) - 0.17 * ss(-0.05, -0.36, y); return (Math.hypot(x, z) - r) * 0.8; }, [0, 0.1, 0], 0.55), jar = sub(0.012, cut(0.015, disp(wall, (x, _y, z) => 0.012 * Math.sin(Math.atan2(x, z) * 8), 0.014), [[0, 1, 0, 0.54], [0, -1, 0, 0.36]]), node((x, y, z) => Math.max((wall.f(x, y, z) + 0.05), 0.3 - y), [0, 0.45, 0], 0.4));
  const lid = strip([[0, 0.5, -0.17], [0, 0.72, -0.2], [0, 0.92, -0.06], [0, 0.94, 0.16]].map((p) => M.pt(X, p)), 0.26, M.dir(X, [0, 0.4, 1]), { prof: (t) => [0.35, 1, 0.95, 0.1][Math.round(t * 3)], fold: 0.25, ao: 0.8 });
  // hood: three leaves from the crown, the middle one droops over the forehead
  const leaf = (a: number, l: number, w: number, y = 1.4) => { const d: V3 = [Math.sin(a), 0, Math.cos(a)]; return strip([[0, 0], [0.42, 0.05], [0.8, -0.1], [1, -0.4]].map(([t, h]) => [d[0] * l * t, y + h * l, -0.02 + d[2] * l * t]), w, [d[0] * 0.3, 1, d[2] * 0.3], { prof: (t) => [0.3, 1, 0.85, 0.05][Math.round(t * 3)], fold: 0.28, ao: 0.7 }); };
  return [
    { name: 'body', n: BODY, asym: true, mat: 'skin', bone: 'body', h: 0.0205, facets: 190, bev: 0.015, cull: 0.06, col: (x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.3, 1.0, y)), hex('#9a8fc0'), ss(0.24, 0.42, z) * ss(0.8, 0.6, y) * 0.8 + 0 * x) },
    // warts on the belly glow dimly, like rotwood
    { name: 'blotches', n: U(0, ([[0.16, 0.44, 0.39, 0.05], [-0.2, 0.62, 0.37, 0.042], [0.05, 0.3, 0.38, 0.036], [-0.3, 0.4, 0.29, 0.046], [0.31, 0.62, 0.26, 0.036]] as const).map(([x, y, z, r]) => at(fell(r, r, r * 0.7, 10, 0.02, 3), [x, y, z]))), asym: true, mat: 'plain', glow: 'spot', noAO: true, col: '#a8d84a', h: 0.0125, tris: 170, cull: false, bone: 'body' },
    { name: 'head', n: sub(0.02, skull, mirror(at(ell(0.085, 0.075, 0.07), [0.13, 1.17, 0.35], [0, 0.32, -0.25])), at(ell(0.2, 0.05, 0.17), [0, 0.965, 0.34])), asym: true, mat: 'skin', bone: 'head', h: 0.0175, facets: 170, bev: 0.013, cull: 0.05, col: wet(0.9, 1.35, '#554a90', '#7d74b8') },
    { name: 'nose', n: U(0.02, limb([0, 1.09, 0.4], [0.02, 1.02, 0.62], 0.055, 0.035, 7, 0.015), at(fell(0.045, 0.04, 0.04, 10, 0.015, 4), [0.02, 1.0, 0.63])), asym: true, mat: 'skin', bone: 'head', col: '#8f6aa8', h: 0.0145, tris: 110, wear: 0.02 },
    { name: 'jaw', n: at(fell(0.21, 0.08, 0.19, 16, 0.03, 8, 0.2, true), [0, 0.895, 0.26], [0.1, 0, 0]), asym: true, mat: 'skin', bone: 'jaw', col: '#8a80b4', h: 0.0165, facets: 54, bev: 0.012, cull: 0.04 },
    { name: 'maw', n: at(ell(0.19, 0.06, 0.16), [0, 0.95, 0.24]), mat: 'plain', col: MAW, h: 0.02, tris: 70, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.075, 0.03, 0.12, 12, 0.02, 3, 0.25, true), [0, 0.94, 0.34], [0.15, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0135, tris: 60, bone: 'jaw' },
    { ...teeth([[0.09, 0.99, 0.43, 0.05], [0.17, 0.99, 0.37, 0.06]]), mirror: true, bone: 'head' },
    { ...teeth([[0.12, 0.92, 0.41, -0.09]]), mirror: true, bone: 'jaw' },
    { ...eyes([0.13, 1.17, 0.335], [0.074, 0.062, 0.036], [0, 0.32, -0.25]), loose: true, bone: 'head' },
    { name: 'hood', mesh: join(leaf(0.1, 0.5, 0.2, 1.42), leaf(1.7, 0.52, 0.24), leaf(-1.6, 0.54, 0.24), leaf(2.7, 0.34, 0.2, 1.38), leaf(-2.6, 0.34, 0.2, 1.39)), asym: true, loose: true, mat: 'leaf', bone: 'hood', col: (_x, y) => V.mix(hex('#2c5a34'), hex('#93a83e'), ss(1.1, 1.42, y)) },
    { name: 'haft', n: tube(bez([[0, 1.36, -0.04], [0.02, 1.56, -0.08], [0.16, 1.62, -0.02]], 5), [0.045, 0.04, 0.036, 0.032, 0.028, 0.024], 0.01), asym: true, loose: true, mat: 'wood', bone: 'hood', col: '#6f7a3c', h: 0.0125, tris: 90, wear: 0.014 },
    { name: 'jug', n: tm(jar, X), X, asym: true, mat: 'skin', bone: 'jar', col: (_x, y) => V.mix(hex('#4d6b38'), hex('#a8527e'), ss(0.85, 1.32, y)), h: 0.0175, tris: 1300, wear: 0.03, cull: 0.05 },
    { name: 'sludge', n: tm(at(ell(0.2, 0.035, 0.2), [0, 0.45, 0]), X), asym: true, loose: true, mat: 'plain', glow: 'spot', noAO: true, bone: 'jar', col: '#a5e03c', h: 0.0145, tris: 90, cull: false },
    { name: 'lid', mesh: lid, asym: true, loose: true, mat: 'leaf', bone: 'lid', col: (_x, y) => V.mix(hex('#4f7a34'), hex('#c06a8c'), ss(1.3, 1.65, y)) },
    { name: 'braces', n: U(0.01, [1, -1].map((k) => tube(bez([[k * 0.2, 1.0, -0.2], [k * 0.34, 1.04, 0.02], [k * 0.32, 0.82, 0.27], [k * 0.38, 0.52, 0.2]], 7), 0.03, 0.01))), asym: true, mat: 'leather', bone: 'body', col: '#5d7a3a', h: 0.0135, tris: 190, wear: 0.014, cull: 0.02 },
    ...arm(SH, EL, HA, [0.105, 0.08, 0.07], 1.2),
    ...leg(HIP, FOOT, 0.16, 0.1, 1.25),
    weeds([[0.34, 0.5, 0.18, 0.32], [0.4, 0.5, -0.02, 0.36], [0.36, 0.5, -0.2, 0.34], [-0.36, 0.5, 0.16, 0.34], [-0.41, 0.5, -0.04, 0.3], [-0.35, 0.5, -0.22, 0.36], [0.14, 0.44, -0.36, 0.3], [-0.14, 0.44, -0.36, 0.32]], [0, 0.6, 0], 0.075, 5, { bone: 'body', curl: 0.06, low: '#2c4a2c', high: '#7f9440' }),
    ...lily([0.33, 1.0, -0.1], [0, 0.4, -0.7], 0.17, { bone: 'body' }),
  ];
}
export const rotling = (elite = false): Defined => define({ kind: 'normal', size: [1.4, 1.72, 1.4], slack: 0.2, tris: 9000, bones: BONES, reach: 0.7, points: { mouth: [0, 0.95, 0.45], chest: [0, 0.7, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.33 : 0.4, ['flower', 'leg claws']) : parts()), ...(elite ? [runes(BODY, [0, 0.55, 0], { bone: 'body', lod, tris: lod ? 160 : 260 })] : [])] });
export default rotling();
