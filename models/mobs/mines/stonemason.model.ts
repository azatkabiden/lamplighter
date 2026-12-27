// Stonemason: a quarry troll. Sledgehammer in both hands, a helmet with a candle stub, a beard of stalactites, boulders on the shoulders.
import type { Defined } from '../../kit/define.ts';
import { at, box, cut, define, disp, ell, fell, hex, limb, M, mirror, node, offset, rng, ss, sub, tm, torus, U, V, type Part, type V3 } from '../../kit/index.ts';
import { eyes, far, FUR, MAW, runes, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { bigLeg } from '../forest/brute.ts';
import { GEM, gem, haftArm, icicles, slab, STONE, tipped } from './rocks.ts';

const HIP: V3 = [0.38, 0.72, -0.08], FOOT: V3 = [0.5, 0.24, -0.04], HEAD: V3 = [0, 1.62, 0.34];
/** Shaft: hammer head by the right leg, end over the left shoulder. */
const HEADM: V3 = [-1.02, 0.34, 0.92], END: V3 = [0.62, 1.36, 0.78], AXIS = V.norm(V.sub(HEADM, END)), HR = V.mix(HEADM, END, 0.42), HL = V.mix(HEADM, END, 0.82), PIVOT = V.mix(HR, HL, 0.5);
const ARM = { L: [[0.78, 1.52, 0.02], [1.05, 1.09, 0.24], HL], R: [[-0.78, 1.52, 0.02], [-1.05, 1.09, 0.24], HR] } as const;
const base = skeletonOf([['body', '', [0, 0.82, -0.05]], ['chest', 'body', [0, 1.15, 0]], ['head', 'chest', HEAD], ['jaw', 'head', [0, 1.52, 0.5]], ['maul', 'chest', PIVOT], ['arm.L', 'chest', ARM.L[0]], ['fore.L', 'arm.L', ARM.L[1]], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
export const BONES = [...base, ...(['L', 'R'] as const).map((s) => ({ name: `grip${s}`, parent: base.findIndex((b) => b.name === 'maul'), at: [...ARM[s][2]] as [number, number, number] }))];
const BODY = U(0.14, at(fell(0.82, 0.56, 0.58, 24, 0.08, 3, 0.25, true), [0, 1.42, -0.04], [0.15, 0, 0]), at(fell(0.7, 0.58, 0.58, 22, 0.08, 5, 0.25, true), [0, 0.96, 0.02]));

function parts(): Part[] {
  const skull = U(0.06, at(fell(0.37, 0.33, 0.35, 20, 0.05, 6, 0.2, true), [0, 1.8, 0.44]), at(fell(0.3, 0.16, 0.2, 14, 0.035, 4, 0.2, true), [0, 1.66, 0.64]), mirror(limb([0.06, 1.9, 0.74], [0.32, 1.96, 0.6], 0.07, 0.06, 6, 0.02)));
  const HX = M.euler([0, 1.94, 0.4], [-0.16, 0, 0.06]), hat = sub(0.01, cut(0.02, U(0.02, ell(0.42, 0.34, 0.42), at(torus(0.42, 0.075, 0.035), [0, 0.04, 0.03])), [[0, -1, 0, 0]]), ell(0.36, 0.26, 0.36));
  const apron = node((x, y, z) => Math.max(BODY.f(x, y, z) - 0.05, 0.12 - z, Math.abs(x) - 0.46 + 0.1 * ss(1.0, 1.5, y), y - 1.42, 0.5 + 0.05 * Math.sin(x * 14) - y), [0, 0.95, 0.4], 0.75, 1.3);
  const MX = M.frame(HEADM, AXIS, [0.2, 0.3, 1]), R = rng(4);
  return [
    { name: 'body', n: BODY, asym: true, mat: 'skin', h: 0.034, facets: 220, bev: 0.025, cull: 0.1, skin: (_x, y) => ['chest', 'body', ss(0.9, 1.3, y)], col: (_x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.6, 1.8, y)), hex('#8f86bc'), ss(0.35, 0.6, z) * 0.6) },
    { name: 'apron', n: apron, asym: true, tuck: true, mat: 'leather', h: 0.026, tris: 420, wear: 0.03, cull: 0.05, skin: (_x, y) => ['chest', 'body', ss(0.9, 1.3, y)], col: (_x, y) => V.mix(hex('#5a3a2a'), hex('#94633c'), ss(0.5, 1.4, y)) },
    { name: 'braces', n: U(0.02, mirror(limb([0.36, 1.36, 0.52], [0.44, 1.9, 0.06], 0.06, 0.06, 6, 0.02)), at(box(0.13, 0.13, 0.04, 0.02), [0.18, 0.92, 0.63], [-0.12, 0.2, 0])), asym: true, mat: 'leather', bone: 'chest', col: '#4a3024', h: 0.0175, tris: 300, wear: 0.02 },
    { name: 'head', n: sub(0.025, skull, mirror(at(ell(0.11, 0.07, 0.09), [0.17, 1.83, 0.77], [0, 0.3, 0.24])), at(ell(0.28, 0.075, 0.24), [0, 1.575, 0.68])), asym: true, mat: 'skin', bone: 'head', h: 0.0245, facets: 180, bev: 0.017, cull: 0.06, col: (_x, y) => V.mix(hex('#5a4f96'), hex('#8478bc'), ss(1.5, 2, y)) },
    { name: 'nose', n: at(fell(0.12, 0.11, 0.13, 13, 0.03, 5, 0.2, true), [0, 1.73, 0.86]), mat: 'skin', bone: 'head', col: '#a06a9c', h: 0.0195, tris: 110, wear: 0.03 },
    { name: 'jaw', n: at(fell(0.32, 0.13, 0.28, 18, 0.04, 8, 0.2, true), [0, 1.46, 0.6], [0.1, 0, 0]), asym: true, mat: 'skin', bone: 'jaw', col: '#7a6fb0', h: 0.0235, facets: 70, bev: 0.016, cull: 0.05 },
    { name: 'maw', n: at(ell(0.27, 0.09, 0.23), [0, 1.57, 0.58]), mat: 'plain', col: MAW, h: 0.028, tris: 80, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.12, 0.04, 0.17, 12, 0.025, 3, 0.25, true), [0, 1.55, 0.7], [0.12, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0185, tris: 70, bone: 'jaw' },
    { ...teeth([], {}), n: icicles([[0.07, 1.63, 0.84, 0.07], [0.17, 1.63, 0.8, 0.09]], 0.036), mirror: true, bone: 'head', h: 0.0135, tris: 80 },
    { name: 'fangs', n: U(0, [[0.13, 0.1], [0.24, 0.2]].map(([x, l]) => limb([x, 1.53, 0.84 - x * x], [x * 1.12, 1.53 + l, 0.9 - x * x], 0.045, 0.008, 6, 0.006))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0145, tris: 120, wear: 0.016, cull: 0.02, bone: 'jaw' },
    // stone beard grows from the chin
    { name: 'beard', n: icicles([[0, 1.42, 0.78, 0.46], [0.11, 1.42, 0.76, 0.38], [-0.12, 1.42, 0.76, 0.4], [0.22, 1.44, 0.7, 0.3], [-0.23, 1.44, 0.7, 0.28], [0.3, 1.48, 0.6, 0.22], [-0.3, 1.48, 0.6, 0.24]], 0.085), asym: true, mat: 'stone', moss: 0, bone: 'jaw', col: (_x, y) => V.mix(hex('#e4dcf4'), hex('#8f8ba0'), ss(1.0, 1.42, y)), h: 0.0165, tris: 860, wear: 0.03, cull: 0.04 },
    { ...eyes([0.17, 1.83, 0.735], [0.1, 0.06, 0.044], [0, 0.3, 0.24], { h: 0.0145 }), loose: true, bone: 'head' },
    { name: 'hardhat', n: tm(hat, HX), X: HX, asym: true, mat: 'metal', bone: 'head', col: '#a8823f', h: 0.0215, tris: 620, wear: 0.04, cull: 0.04 },
    { name: 'hardhat stripe', n: tm(U(0.008, at(torus(0.38, 0.03, 0.045, 0.01), [0, 0.1, 0]), at(box(0.09, 0.07, 0.03, 0.01), [0, 0.16, 0.37], [-0.35, 0, 0])), HX), X: HX, asym: true, mat: 'metal', bone: 'head', col: '#5d5a6b', h: 0.0145, tris: 420, wear: 0.02 },
    // the stub is not lit: black wick, wax run over the helmet
    { name: 'candle stub', n: tm(U(0.02, limb([0, 0.3, 0.1], [0, 0.56, 0.1], 0.075, 0.066, 9, 0.02), at(fell(0.13, 0.05, 0.12, 12, 0.03, 3), [0, 0.33, 0.11]), limb([0.07, 0.42, 0.13], [0.1, 0.24, 0.2], 0.026, 0.034, 6, 0.01)), HX), asym: true, mat: 'plain', bone: 'head', col: '#e9dcc0', h: 0.0145, tris: 220, wear: 0.02 },
    { name: 'wick', n: tm(limb([0, 0.54, 0.1], [0.02, 0.66, 0.1], 0.014, 0.01, 5, 0.004), HX), asym: true, loose: true, mat: 'plain', bone: 'head', col: '#2a2030', h: 0.0075, tris: 30, cull: false },
    ...haftArm('R', ...ARM.R, AXIS, [0.27, 0.21, 0.17], 1.35), ...haftArm('L', ...ARM.L, AXIS, [0.27, 0.21, 0.17], 1.35),
    { name: 'pike', n: limb(END, V.add(HEADM, V.mul(AXIS, 0.2)), 0.066, 0.076, 8, 0.012), X: M.frame(END, AXIS), asym: true, mat: 'wood', bone: 'maul', col: '#7a5236', h: 0.0205, tris: 170, wear: 0.03 },
    { name: 'striker', n: tm(disp(at(box(0.34, 0.27, 0.27, 0.045), [0, 0, 0]), (x, y, z) => 0.02 * Math.sin(x * 9 + y * 5) * Math.sin(z * 8 + 1), 0.02), MX), X: MX, asym: true, mat: 'stone', moss: 0, bone: 'maul', col: STONE, h: 0.0255, facets: 60, bev: 0.028, cull: 0.05 },
    { name: 'hoops', n: tm(U(0.006, at(box(0.36, 0.05, 0.295, 0.012), [0, 0.13, 0]), at(box(0.36, 0.05, 0.295, 0.012), [0, -0.13, 0])), MX), X: MX, asym: true, mat: 'metal', bone: 'maul', col: '#5d5a6b', h: 0.0195, tris: 230, wear: 0.03 },
    { name: 'crystal in the striker', n: U(0, [[0.28, 0.12, 0.1, 0.26], [0.3, -0.08, -0.12, 0.2], [-0.3, 0.02, 0.14, 0.22]].map(([x, y, z, l]) => tm(gem([x, y, z], [Math.sign(x), 0.2, z * 2], l, 0.06), MX))), asym: true, mat: 'gem', shine: 0.25, bone: 'maul', col: GEM, h: 0.0155, tris: 170, wear: 0.012, cull: 0.03 },
    ...bigLeg(HIP, FOOT, 1.04),
    // boulders on shoulders and back
    ...([[0.74, 1.76, -0.06, 0.42, 12], [-0.76, 1.74, -0.04, 0.42, 5], [0.98, 1.56, -0.08, 0.26, 9], [-1.0, 1.52, -0.1, 0.26, 2], [0.06, 1.84, -0.36, 0.42, 7], [0.36, 1.46, -0.56, 0.32, 4], [-0.36, 1.4, -0.56, 0.34, 6]] as const).map(([x, y, z, r, s]): Part => ({ name: 'chunks', n: slab([x, y, z], [r, r * 0.66, r * 0.9], [0.2 * R.r(-1, 1), s, -x * 0.4], s), asym: true, mat: 'stone', moss: 0.35, bone: 'chest', col: V.mul(hex(STONE), R.r(0.8, 1.15)), h: 0.0285, facets: 44, bev: 0.03, cull: 0.05 })),
    ...([[[0.62, 1.96, -0.2], [0.5, 1, -0.4], 0.46], [[0.8, 1.9, -0.12], [0.9, 0.8, -0.2], 0.34], [[-0.66, 1.94, -0.16], [-0.5, 1, -0.35], 0.42], [[-0.2, 2.0, -0.44], [-0.2, 1, -0.7], 0.38]] as const).map(([p, d, l]): Part => ({ name: 'crystals', n: gem([...p], [...d], l, l * 0.17), asym: true, mat: 'gem', shine: 0.22, bone: 'chest', col: tipped([...p], [...d], l), h: 0.0185, tris: 70, wear: 0.014, cull: 0.03 })),
  ];
}
export const stonemason = (elite = false): Defined => define({ kind: 'heavy', size: [2.75, 2.62, 1.95], slack: 0.3, tris: 18000, bones: BONES, reach: 1.8, points: { mouth: [0, 1.57, 0.8], chest: [0, 1.2, 0.5] }, options: { ground: 0, ao: 1.3 }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.4 : 0.44, ['leg claws', 'wick']) : parts()), ...(elite ? [runes(BODY, [0, 1.2, 0], { bone: 'chest', w: 0.045, lod, tris: lod ? 200 : 320 })] : [])] });
export default stonemason();
