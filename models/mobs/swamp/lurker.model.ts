// Pool Lurker: an old boatman catfish. An overturned boat as a shell on the back, four stretchy arms, a maw across the whole head and whiskers.
import { at, bez, cone, define, ell, fell, hex, limb, M, join, mirror, rope, ss, sub, tm, tube, U, V, type Mesh, type Part, type V3 } from '../../kit/index.ts';
import { far, FUR, MAW, skeletonOf, TONGUE } from '../common/beast.ts';
import { bigLeg } from '../forest/brute.ts';
import { cord, lily, reachArm, shell, weeds, wet } from './weeds.ts';

const SH: V3 = [0.72, 1.72, 0.18], EL: V3 = [1.34, 1.42, 0.3], HA: V3 = [1.22, 0.86, 0.86], SB: V3 = [0.68, 1.12, 0.0], EB: V3 = [1.26, 0.86, -0.36], HB: V3 = [1.3, 0.5, -0.1], HIP: V3 = [0.42, 0.78, -0.2], FOOT: V3 = [0.5, 0.24, -0.14], HEAD: V3 = [0, 1.62, 0.5];
/** Boat: Y axis along the keel, bow above the head, keel facing back and up. */
const X = M.euler([0, 1.62, -0.42], [0.42, 0, 0.1]);
export const BONES = skeletonOf([['body', '', [0, 0.9, -0.1]], ['chest', 'body', [0, 1.3, -0.05]], ['head', 'chest', HEAD], ['jaw', 'head', [0, 1.36, 0.62]], ['boat', 'chest', [0, 1.62, -0.42]], ['whisk.L', 'head', [0.42, 1.48, 1.02]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', HA], ['armb.L', 'body', SB], ['foreb.L', 'armb.L', EB], ['handb.L', 'foreb.L', HB], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);

function parts(): Part[] {
  const BODY = U(0.14, at(fell(0.8, 0.66, 0.62, 26, 0.08, 3, 0.2, true), [0, 1.55, 0.06], [0.3, 0, 0]), at(fell(0.66, 0.6, 0.58, 24, 0.08, 5, 0.2, true), [0, 0.95, -0.02]));
  const skull = U(0.09, at(fell(0.6, 0.4, 0.52, 26, 0.07, 6, 0.2, true), [0, 1.7, 0.72]), at(fell(0.54, 0.22, 0.32, 18, 0.05, 4, 0.2, true), [0, 1.56, 1.02]), mirror(at(fell(0.2, 0.18, 0.18, 14, 0.04, 9), [0.32, 1.98, 0.82])));
  // boat hull: nine overlapping planks on a spindle, two stove in
  const wide = (y: number): number => Math.sqrt(Math.max(0.02, 1 - Math.min(1, Math.abs(y + 0.05) / 1.53) ** 2.4)), tone: V3[] = [];
  const strake = (k: number, y0: number, y1: number): Mesh => {
    const P = Array.from({ length: 9 }, (_, i): V3 => { const y = y0 + ((y1 - y0) * i) / 8, a = (k / 4) * 1.5; return M.pt(X, [Math.sin(a) * 0.82 * wide(y), y, -Math.cos(a) * 0.64 * wide(y)]); }), shade = 0.75 + 0.3 * Math.abs(Math.sin(k * 5.1 + y0));
    for (let i = 0; i < 9 * 7; i++) tone.push(V.mul(V.mix(hex('#8d6a4c'), hex('#3f6a54'), ss(0.45, 0, Math.floor(i / 7) / 8) * (y0 < -1 ? 0.8 : 0.2)), shade));
    return rope(P, 6, (t, q) => { const c = Math.cos(q), n = Math.sin(q), w = 0.155 * wide(y0 + (y1 - y0) * t) + 0.02; return [Math.sign(c) * Math.min(1, Math.abs(c) * 2) * w, n * 0.045 + 0.05 * (c * Math.sign(k || 1) < 0 ? 1 : 0) + (Math.abs(k) % 2) * 0.02, 0.9]; }, { up: (_t, p) => { const q = M.inv(X, p[0], p[1], p[2]); return M.dir(X, V.norm([q[0] / 0.6, 0, q[2] / 0.4])); }, curv: 1 });
  };
  const boat = join(...[-4, -3, -2, -1, 0, 3, 4].map((k) => strake(k, -1.38, 1.42)), strake(1, -1.38, -0.1), strake(1, 0.62, 1.42), strake(2, -1.38, 0.08), strake(2, 0.42, 1.42));
  const tooth = (x: number, y: number, z: number, l: number) => cone([x, y, z], [x * 0.96, y - l, z + 0.05], 0.055, 0.007), front = (x: number): number => 1.32 - x * x * 0.95;
  return [
    { name: 'body', n: BODY, asym: true, mat: 'skin', h: 0.036, facets: 230, bev: 0.026, cull: 0.1, skin: (_x, y) => ['chest', 'body', ss(1.0, 1.4, y)], col: (_x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.6, 2, y)), hex('#8f8fc4'), ss(0.3, 0.6, z) * ss(1.5, 1.1, y) * 0.8) },
    { name: 'head', n: sub(0.03, skull, at(ell(0.54, 0.16, 0.5), [0, 1.4, 0.98]), mirror(at(ell(0.13, 0.13, 0.1), [0.34, 2.02, 0.98], [-0.2, 0.25, 0]))), asym: true, mat: 'skin', bone: 'head', h: 0.032, facets: 230, bev: 0.022, cull: 0.08, col: wet(1.4, 2.1, '#4a4285', '#7a72b4') },
    { name: 'jaw', n: at(fell(0.56, 0.2, 0.52, 22, 0.05, 8, 0.2, true), [0, 1.22, 0.84], [0.1, 0, 0]), asym: true, mat: 'skin', bone: 'jaw', col: '#9a93cc', h: 0.03, facets: 90, bev: 0.02, cull: 0.07 },
    { name: 'maw', n: at(ell(0.5, 0.17, 0.44), [0, 1.39, 0.82]), mat: 'plain', col: MAW, h: 0.036, tris: 90, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.24, 0.06, 0.34, 12, 0.03, 3, 0.25, true), [0, 1.36, 1.02], [0.15, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.026, tris: 90, bone: 'jaw' },
    { name: 'teeth', n: U(0, [0.08, 0.2, 0.32, 0.43].map((x, i) => tooth(x, 1.53, front(x) - 0.06, [0.12, 0.17, 0.13, 0.15][i]))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0185, tris: 170, wear: 0.02, cull: 0.03, bone: 'head' },
    { name: 'fangs', n: U(0, [0.14, 0.28, 0.42].map((x, i) => tooth(x, 1.33, front(x) - 0.04, [-0.14, -0.2, -0.3][i]))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0185, tris: 170, wear: 0.02, cull: 0.03, bone: 'jaw' },
    { name: 'eyes', n: at(ell(0.12, 0.12, 0.07), [0.34, 2.02, 0.965], [-0.2, 0.25, 0]), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, h: 0.021, tris: 110, bone: 'head', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - 0.345, y - 2.03) / 0.12)) },
    { name: 'whiskers', n: tube(bez([[0.4, 1.5, 1.02], [0.78, 1.56, 1.3], [0.86, 1.2, 1.36], [0.72, 0.86, 1.28]], 9), [0.06, 0.055, 0.05, 0.045, 0.04, 0.035, 0.03, 0.026, 0.022, 0.014], 0.01), mirror: true, mat: 'skin', bone: 'whisk.L', col: '#b07ac0', h: 0.0175, tris: 190, wear: 0.02 },
    { name: 'boat', mesh: boat, asym: true, loose: true, mat: 'wood', bone: 'boat', col: (_x, _y, _z, _up, i) => tone[i] },
    { name: 'keel', loose: true, n: tm(U(0.01, tube([-1.42, -1.1, -0.6, 0, 0.6, 1.1, 1.42, 1.62].map((y): V3 => [0, y, -0.67 * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - (y / 1.5) ** 2))) * Math.sqrt(Math.max(0.02, 1 - Math.min(1, Math.abs(y) / 1.52) ** 2.4)) - 0.02]), 0.055, 0.01)), X), asym: true, mat: 'wood', bone: 'boat', col: '#5a3f33', h: 0.0215, tris: 300, wear: 0.03 },
    // gunwale: a light side outlines the boat
    { name: 'hem', loose: true, n: tm(U(0.01, [1, -1].map((k) => tube([-1.36, -1.1, -0.7, -0.2, 0.3, 0.8, 1.15, 1.42].map((y): V3 => [k * 0.83 * Math.sqrt(Math.max(0.01, 1 - (Math.abs(y + 0.05) / 1.5) ** 2.4)), y, 0.03]), 0.06, 0.01))), X), asym: true, mat: 'wood', bone: 'boat', col: '#b08a5c', h: 0.0235, tris: 520, wear: 0.03 },
    cord([[M.euler([0, 1.5, -0.16], [0.4, 0, 0.62]), 1.0, 0.86], [M.euler([0, 1.5, -0.16], [0.4, 0, -0.55]), 0.98, 0.86]], 0.042, { bone: 'chest' }),
    ...reachArm(SH, EL, HA, [0.24, 0.17, 0.14], 1.75, { root: 'chest', palm: [0, 0.4, 1] }),
    ...reachArm(SB, EB, HB, [0.21, 0.15, 0.125], 1.55, { side: 'b', palm: [0.6, 0.3, 0.6] }),
    ...bigLeg(HIP, FOOT, 1.06),
    weeds([[0.72, 1.95, 0.2, 0.7], [0.82, 1.9, 0, 0.8], [-0.74, 1.95, 0.2, 0.74], [-0.84, 1.88, -0.02, 0.8], [0.5, 1.2, 0.46, 0.5], [-0.5, 1.2, 0.46, 0.55], [0.7, 1.05, 0.2, 0.6], [-0.7, 1.05, 0.18, 0.56], [0.2, 1.0, 0.6, 0.42], [-0.2, 1.0, 0.6, 0.48], [0.62, 1.0, -0.3, 0.6], [-0.62, 1.0, -0.3, 0.6]], [0, 1.4, 0], 0.13, 8, { bone: 'body', curl: 0.1 }),
    weeds([[0.3, 1.0, -0.3, 0.5], [0.66, 0.3, -0.35, 0.6], [-0.7, 0.2, -0.3, 0.66], [-0.4, -0.5, -0.5, 0.5], [0.5, -0.5, -0.45, 0.56], [0, -0.9, -0.5, 0.4], [-0.45, 0.7, -0.42, 0.5]].map((q) => [...M.pt(X, q), q[3]]), [0, 1.6, -0.1], 0.12, 12, { bone: 'boat', loose: true, curl: 0.09 }),
    { name: 'slime', n: U(0.05, ([[-0.34, 0.5, -0.56, 0.32], [0.12, -0.35, -0.68, 0.36], [0.3, 0.95, -0.4, 0.24], [-0.5, -0.4, -0.42, 0.26]] as const).map(([x, y, z, r], i) => tm(fell(r, r * 0.4, r, 14, 0.04, i + 3), M.frame(M.pt(X, [x, y, z]), M.dir(X, [x, 0.1, z]))))), asym: true, loose: true, mat: 'moss', bone: 'boat', col: '#4f8a48', h: 0.03, facets: 110, bev: 0.02 },
    { name: 'seashells', n: U(0, ([[-0.62, 0.1, -0.44, 0.26], [-0.42, -0.12, -0.6, 0.18], [0.46, -0.6, -0.5, 0.28], [0.2, -0.84, -0.55, 0.18], [-0.2, 1.05, -0.45, 0.2]] as const).map(([x, y, z, s]) => tm(shell([0, 0, 0], [0, 0, 0], s), M.frame(M.pt(X, [x, y, z]), M.dir(X, [x, 0, z]))))), asym: true, loose: true, mat: 'horn', bone: 'boat', col: '#d9b89a', h: 0.0165, tris: 260, wear: 0.02, cull: 0.02 },
    ...lily(M.pt(X, [-0.3, 0.55, -0.64]), [-0.62, 0.9, 0.5], 0.42, { bone: 'boat', loose: true, h: 0.0105 }),
    ...lily([0.62, 2.06, 0.1], [0.1, 1.4, -0.35], 0.36, { bone: 'chest' }),
  ];
}
export default define({ kind: 'boss', size: [3.5, 3.4, 2.95], slack: 0.35, tris: 20800, bones: BONES, reach: 2.6, points: { mouth: [0, 1.4, 1.3], chest: [0, 1.3, 0.6] }, options: { ground: 0, symmetric: true, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.42, ['leg claws', 'flower']) : parts()) });
