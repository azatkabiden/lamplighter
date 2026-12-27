// Overseer: the track boss. Belly in a greatcoat, a cap with a crystal, sweeping crystal moustache, a track maul and a whistle on a chain.
import { at, ball, bez, box, cone, cut, define, ell, fell, hex, limb, M, mirror, node, ss, sub, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { far, FUR, MAW, skeletonOf, TONGUE } from '../common/beast.ts';
import { cloth, gem, haftArm, PALE, tipped } from './rocks.ts';

const HIP: V3 = [0.36, 0.62, -0.02], FOOT: V3 = [0.42, 0.2, 0.02], HEAD: V3 = [0, 1.9, 0.16], WHISTLE: V3 = [0.12, 1.42, 0.84];
/** The maul stands by the right leg head down, shaft to the left shoulder. */
const HEADM: V3 = [-1.08, 0.3, 0.98], END: V3 = [0.66, 1.62, 0.86], AXIS = V.norm(V.sub(HEADM, END)), HR = V.mix(HEADM, END, 0.42), HL = V.mix(HEADM, END, 0.8), PIVOT = V.mix(HR, HL, 0.5);
const ARM = { L: [[0.74, 1.6, 0.04], [1.08, 1.2, 0.26], HL], R: [[-0.74, 1.6, 0.04], [-1.08, 1.2, 0.26], HR] } as const;
const base = skeletonOf([['body', '', [0, 0.8, 0]], ['chest', 'body', [0, 1.2, 0]], ['head', 'chest', HEAD], ['jaw', 'head', [0, 1.8, 0.3]], ['cap', 'head', [0, 2.26, 0.12]], ['tash', 'head', [0, 1.93, 0.52]], ['whistle', 'chest', WHISTLE], ['tails', 'body', [0, 0.86, -0.1]], ['maul', 'chest', PIVOT], ['arm.L', 'chest', ARM.L[0]], ['fore.L', 'arm.L', ARM.L[1]], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
export const BONES = [...base, ...(['L', 'R'] as const).map((s) => ({ name: `grip${s}`, parent: base.findIndex((b) => b.name === 'maul'), at: [...ARM[s][2]] as [number, number, number] }))];

function parts(): Part[] {
  // greatcoat: shoulders, belly as a bell, skirts part in front and at the back vent
  const trunk = U(0.16, at(fell(0.72, 0.46, 0.5, 26, 0.09, 3, 0.2, true), [0, 1.52, -0.02]), at(ell(0.74, 0.62, 0.72), [0, 1.08, 0.1]));
  const skirt = node((x, y, z) => { const a = Math.atan2(x, z), r = 0.68 + 0.16 * ss(0.95, 0.4, y) + 0.018 * Math.sin(a * 9); return Math.max((Math.hypot(x, z) - r) * 0.85, y - 1.05, 0.36 + 0.05 * Math.sin(a * 5) - y, 0.09 + (0.95 - y) * 0.3 - Math.abs(x) - (z > 0 ? 0 : 1), z < 0 ? 0.03 + (0.8 - y) * 0.12 - Math.abs(x) : -1); }, [0, 0.7, 0], 0.98, 1.2);
  const coat = (_x: number, y: number, z: number): V3 => V.mix(V.mix(hex('#2b2650'), hex('#4a4486'), ss(0.4, 1.8, y)), hex('#5b55a0'), ss(0.4, 0.8, z) * 0.35);
  const skull = U(0.07, at(fell(0.4, 0.36, 0.36, 22, 0.06, 6, 0.2, true), [0, 2.02, 0.2]), at(fell(0.36, 0.2, 0.22, 16, 0.04, 4, 0.2, true), [0, 1.88, 0.36]), mirror(at(fell(0.17, 0.14, 0.14, 12, 0.04, 9), [0.26, 1.93, 0.38])));
  const CX = M.euler([0, 2.28, 0.14], [-0.14, 0, -0.07]), inC = (n: Parameters<typeof tm>[0]) => tm(n, CX), MX = M.frame(HEADM, AXIS, [0.75, 0.2, 0.62]);
  // moustache: two sweeping crystal horns, ends curled up
  const tash = bez([[0.03, 1.95, 0.6], [0.36, 1.84, 0.7], [0.66, 1.9, 0.56], [0.68, 2.24, 0.5]], 9);
  const gold = { mat: 'metal', col: '#dba23d' } as const;
  return [
    { name: 'greatcoat', n: sub(0.02, trunk, at(ell(0.17, 0.3, 0.2), [0, 1.78, 0.44])), asym: true, ...cloth, h: 0.033, tris: 1500, wear: 0.06, cull: 0.1, skin: (_x, y) => ['chest', 'body', ss(0.95, 1.35, y)], col: coat },
    { name: 'coat skirts', n: skirt, asym: true, tuck: true, ...cloth, h: 0.031, tris: 1300, wear: 0.05, cull: 0.06, skin: (_x, y, z) => ['body', 'tails', z > 0.35 ? 1 : ss(0.55, 0.95, y)], col: coat },
    { name: 'piping', n: U(0.005, tube([[0.02, 1.5, 0.53], [0.03, 1.3, 0.75], [0.03, 1.05, 0.83], [0.05, 0.8, 0.79]], 0.026, 0.005), mirror(tube([[0.16, 1.88, 0.36], [0.4, 1.74, 0.36], [0.24, 1.58, 0.5], [0.02, 1.5, 0.54]], 0.034, 0.008))), asym: true, loose: true, ...cloth, bone: 'chest', col: '#c0492f', h: 0.0155, tris: 330, wear: 0.02 },
    { name: 'buttons', n: U(0, [1.4, 1.18, 0.96].flatMap((y, i) => [1, -1].map((k) => at(fell(0.055, 0.055, 0.04, 10, 0.015, 3), [k * 0.22, y, [0.66, 0.77, 0.79][i]])))), ...gold, asym: true, loose: true, bone: 'chest', h: 0.0135, tris: 260, wear: 0.016, cull: 0.02 },
    { name: 'strap', n: at(node((x, y, z) => Math.max(Math.abs(Math.hypot(x / 0.77, z / 0.76) - 1) * 0.74 - 0.035, Math.abs(y) - 0.07), [0, 0, 0], 0.84), [0, 0.86, 0.07]), asym: true, mat: 'leather', bone: 'body', col: '#5a3626', h: 0.0215, tris: 330, wear: 0.03 },
    { name: 'buckle', n: sub(0.008, at(box(0.13, 0.11, 0.035, 0.015), [0, 0.86, 0.87]), at(box(0.075, 0.06, 0.06, 0.01), [0, 0.86, 0.89])), ...gold, asym: true, bone: 'body', h: 0.0155, tris: 150, wear: 0.02 },
    // fringed epaulettes
    { name: 'epaulets', n: U(0.012, at(fell(0.23, 0.07, 0.21, 14, 0.02, 3), [0.72, 1.86, 0.02], [0, 0, -0.42]), [0, 1, 2, 3, 4].map((i) => { const a = -1.2 + i * 0.6; return limb([0.72 + Math.cos(a) * 0.2, 1.8 - Math.cos(a) * 0.09, 0.02 + Math.sin(a) * 0.19], [0.75 + Math.cos(a) * 0.25, 1.62 - Math.cos(a) * 0.1, 0.02 + Math.sin(a) * 0.23], 0.036, 0.028, 6, 0.008); })), ...gold, mirror: true, bone: 'chest', h: 0.014, tris: 640, wear: 0.02, cull: 0.03 },
    { name: 'head', n: sub(0.025, skull, mirror(at(ell(0.12, 0.085, 0.1), [0.17, 2.08, 0.52], [0, 0.3, 0.16])), at(ell(0.28, 0.08, 0.24), [0, 1.79, 0.44])), asym: true, mat: 'skin', bone: 'head', h: 0.0245, facets: 180, bev: 0.017, cull: 0.07, col: (_x, y) => V.mix(hex('#6a5ca4'), hex('#8a7cc4'), ss(1.75, 2.2, y)) },
    { name: 'nose', n: at(fell(0.11, 0.1, 0.13, 13, 0.03, 5, 0.2, true), [0, 1.99, 0.6]), mat: 'skin', bone: 'head', col: '#b0628f', h: 0.0185, tris: 110, wear: 0.03 },
    { name: 'jaw', n: U(0.03, at(fell(0.33, 0.14, 0.28, 18, 0.04, 8, 0.2, true), [0, 1.67, 0.36], [0.08, 0, 0]), at(fell(0.26, 0.12, 0.2, 14, 0.04, 3, 0.2, true), [0, 1.58, 0.28])), asym: true, mat: 'skin', bone: 'jaw', col: '#8378bc', h: 0.0235, facets: 76, bev: 0.016, cull: 0.05 },
    { name: 'maw', n: at(ell(0.27, 0.09, 0.22), [0, 1.78, 0.34]), mat: 'plain', col: MAW, h: 0.028, tris: 80, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.12, 0.04, 0.17, 12, 0.025, 3, 0.25, true), [0, 1.76, 0.46], [0.12, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0185, tris: 70, bone: 'jaw' },
    { name: 'fangs', n: U(0, [[0.09, 0.09], [0.2, 0.17]].map(([x, l]) => cone([x, 1.75, 0.6 - x * x], [x * 1.1, 1.75 + l, 0.65 - x * x], 0.042, 0.008))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0145, tris: 110, wear: 0.016, cull: 0.02, bone: 'jaw' },
    { name: 'eyes', n: at(ell(0.11, 0.075, 0.048), [0.17, 2.08, 0.485], [0, 0.3, 0.16]), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, loose: true, h: 0.0165, tris: 100, bone: 'head', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - 0.17, y - 2.08) / 0.11)) },
    { name: 'whiskers', n: tube(tash, tash.map((_, i) => 0.1 * Math.sin(0.5 + (i / 9) * 2.5) + 0.012), 0.015), mirror: true, mat: 'gem', shine: 0.06, bone: 'tash', h: 0.0195, tris: 230, wear: 0.02, cull: 0.03, col: (x) => V.mix(hex('#7a5fd0'), hex(PALE), ss(0.05, 0.6, Math.abs(x))) },
    // cap: high crown, red band, visor, a crystal for a cockade
    { name: 'cap crown', n: inC(U(0.03, at(fell(0.5, 0.13, 0.48, 22, 0.05, 3, 0.2, true), [0, 0.2, 0.02], [-0.16, 0, 0]), at(ell(0.38, 0.2, 0.37), [0, 0.06, 0]))), X: CX, asym: true, ...cloth, bone: 'cap', col: '#3d3772', h: 0.0265, tris: 460, wear: 0.05, cull: 0.05 },
    { name: 'cap band', n: inC(at(node((x, y, z) => Math.max(Math.hypot(x, z) - 0.405, Math.abs(y) - 0.075), [0, 0, 0], 0.43), [0, 0.02, 0])), X: CX, asym: true, ...cloth, bone: 'cap', col: '#c0492f', h: 0.0215, tris: 260, wear: 0.03 },
    { name: 'visor', n: inC(cut(0.012, at(fell(0.38, 0.035, 0.34, 18, 0.02, 4, 0.2, true), [0, -0.06, 0.26], [0.32, 0, 0]), [[0, 0, -1, -0.18]])), X: CX, asym: true, mat: 'leather', bone: 'cap', col: '#241c30', h: 0.0175, tris: 170, wear: 0.03, cull: 0.02 },
    { name: 'cockade', n: inC(U(0, gem([0, -0.02, 0.41], [0, 1, 0.12], 0.3, 0.07))), asym: true, mat: 'gem', shine: 0.3, bone: 'cap', col: PALE, h: 0.0135, tris: 70, wear: 0.012, cull: 0.02 },
    { name: 'wreath', n: inC(at(torus(0.1, 0.022, 0.022), [0, 0.05, 0.41], [1.35, 0, 0])), ...gold, asym: true, bone: 'cap', h: 0.0115, tris: 130, wear: 0.012 },
    ...haftArm('R', ...ARM.R, AXIS, [0.27, 0.22, 0.2], 1.35, { ...cloth, col: '#3d3772', fist: '#7a6db4' }), ...haftArm('L', ...ARM.L, AXIS, [0.27, 0.22, 0.2], 1.35, { ...cloth, col: '#3d3772', fist: '#7a6db4' }),
    { name: 'pike', n: limb(END, V.add(HEADM, V.mul(AXIS, 0.16)), 0.06, 0.068, 8, 0.012), X: M.frame(END, AXIS), asym: true, mat: 'wood', bone: 'maul', col: '#8a5d3b', h: 0.0195, tris: 170, wear: 0.03 },
    // track maul: long, one end flat, the other a beak
    { name: 'striker', n: tm(U(0.02, limb([0, 0, -0.1], [0, 0, 0.5], 0.17, 0.13, 8, 0.02), limb([0, 0, 0.44], [0, 0, 0.56], 0.18, 0.18, 8, 0.02), limb([0, 0, -0.05], [0, 0.06, -0.66], 0.15, 0.03, 6, 0.02), at(box(0.13, 0.17, 0.15, 0.03), [0, 0, 0])), MX), X: MX, asym: true, mat: 'metal', bone: 'maul', col: '#6d7384', h: 0.0215, tris: 380, wear: 0.05, cull: 0.04 },
    { name: 'whistle', n: U(0.012, at(node((x, y, z) => Math.max(Math.hypot(y, z) - 0.095, Math.abs(x) - 0.06), [0, 0, 0], 0.12), WHISTLE), at(box(0.05, 0.035, 0.1, 0.012), V.add(WHISTLE, [0, 0.06, -0.11])), at(ball(0.03), V.add(WHISTLE, [0, 0.02, 0.1]))), ...gold, asym: true, loose: true, bone: 'whistle', h: 0.0125, tris: 210, wear: 0.02 },
    { name: 'little chain', n: tube(bez([[-0.16, 1.7, 0.5], [-0.08, 1.52, 0.72], [0.02, 1.5, 0.78], V.add(WHISTLE, [0, 0.08, -0.04])], 7), 0.017, 0.004), ...gold, asym: true, loose: true, h: 0.0095, tris: 150, wear: 0.012, cull: false, skin: (x) => ['whistle', 'chest', ss(-0.14, 0.1, x)] },
    { name: 'pants', n: limb(HIP, [FOOT[0], 0.26, 0], 0.26, 0.19, 8, 0.04), mirror: true, ...cloth, col: '#3a3058', h: 0.0265, facets: 40, bev: 0.02, cull: 0.07, bone: 'leg.L' },
    { name: 'boots', n: U(0.04, limb([FOOT[0], 0.1, 0], [FOOT[0], 0.36, 0], 0.18, 0.2, 9, 0.03), cut(0.02, at(fell(0.2, 0.17, 0.32, 16, 0.05, 6), [FOOT[0] + 0.02, 0.1, 0.16], [0, 0.22, 0]), [[0, -1, 0, 0]])), mirror: true, mat: 'boot', col: '#3b2a34', h: 0.0235, tris: 260, wear: 0.04, cull: 0.05, bone: 'foot.L' },
    // crystal growths on the nape: the vein took them too
    ...([[[0.24, 1.86, -0.36], [0.3, 1, -0.7], 0.5], [[-0.2, 1.84, -0.34], [-0.25, 1, -0.6], 0.66], [[0.02, 1.72, -0.46], [0, 0.6, -1], 0.42], [[-0.42, 1.8, -0.24], [-0.5, 1, -0.6], 0.4]] as const).map(([p, d, l]): Part => ({ name: 'crystals', loose: true, n: gem([...p], [...d], l), asym: true, mat: 'gem', shine: 0.22, bone: 'chest', col: tipped([...p], [...d], l), h: 0.0155, tris: 110, wear: 0.014, cull: 0.03 })),
    { name: 'neck stem', n: at(fell(0.3, 0.22, 0.28, 14, 0.05, 3, 0.2, true), [0, 1.72, 0.12]), asym: true, mat: 'skin', bone: 'chest', col: FUR.high, h: 0.026, tris: 160, wear: 0.03, cull: 0.05 },
  ];
}
export default define({ kind: 'boss', size: [2.75, 2.75, 2.2], slack: 0.35, tris: 20800, bones: BONES, reach: 1.8, points: { mouth: [0, 1.78, 0.55], chest: [0, 1.3, 0.7] }, options: { ground: 0, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.44, ['little chain', 'wreath']) : parts()) });
