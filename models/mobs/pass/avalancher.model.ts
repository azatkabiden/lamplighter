// Old Avalancher: a mountain on legs. A slope with firs grew on the hump, beard to the ground, small head under a snow visor, a shovel in hand.
import { at, box, cone, define, fell, hex, join, limb, M, node, ss, strip, tm, U, V, type Mesh, type Part, type V3 } from '../../kit/index.ts';
import { far, FUR, skeletonOf } from '../common/beast.ts';
import { bigLeg } from '../forest/brute.ts';
import { cloth, haftArm } from '../mines/rocks.ts';
import { drift, ice, iced, mug, shard, SNOW, snowTone } from './snow.ts';

const HIP: V3 = [0.44, 0.66, -0.1], FOOT: V3 = [0.54, 0.22, -0.04], HEAD: V3 = [0, 1.16, 0.74];
/** The shovel stands by the right leg, blade down. */
const BLADE: V3 = [-1.0, 0.3, 1.12], END: V3 = [0.66, 1.42, 0.98], AXIS = V.norm(V.sub(BLADE, END)), HR = V.mix(BLADE, END, 0.44), HL = V.mix(BLADE, END, 0.86), PIVOT = V.mix(HR, HL, 0.5);
const ARM = { L: [[0.82, 1.4, 0.18], [1.18, 1.02, 0.4], HL], R: [[-0.82, 1.4, 0.18], [-1.18, 1.02, 0.4], HR] } as const;
const base = skeletonOf([['body', '', [0, 0.85, 0]], ['chest', 'body', [0, 1.1, 0.05]], ['head', 'chest', [0, 1.2, 0.5]], ['jaw', 'head', [0, 1.02, 0.84]], ['beard', 'jaw', [0, 0.94, 0.9]], ['brim', 'head', [0, 1.44, 0.7]], ['hump', 'chest', [0, 1.3, -0.2]], ['peak', 'hump', [0, 2.2, -0.3]], ['maul', 'chest', PIVOT], ['arm.L', 'chest', ARM.L[0]], ['fore.L', 'arm.L', ARM.L[1]], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
export const BONES = [...base, ...(['L', 'R'] as const).map((s) => ({ name: `grip${s}`, parent: base.findIndex((b) => b.name === 'maul'), at: [...ARM[s][2]] as [number, number, number] }))];

const BELT = node((x, y, z) => Math.max(Math.abs(Math.hypot(x / 0.8, (z - 0.04) / 0.66) - 1) * 0.7 - 0.07, Math.abs(y - 0.74) - 0.1), [0, 0.74, 0.04], 0.95);

function parts(): Part[] {
  const trunk = U(0.16, at(fell(0.86, 0.52, 0.62, 28, 0.09, 3, 0.2, true), [0, 1.24, 0.0]), at(fell(0.74, 0.5, 0.6, 24, 0.08, 6, 0.2, true), [0, 0.84, 0.04]));
  const hump = drift([[0, 1.66, -0.24, 0.92, 0.46, 0.62], [0.08, 2.02, -0.34, 0.66, 0.38, 0.5], [0.02, 2.36, -0.4, 0.42, 0.3, 0.36], [-0.52, 1.86, -0.18, 0.42, 0.28, 0.36], [0.6, 1.74, -0.14, 0.38, 0.26, 0.34]], 0.09);
  const fir = (x: number, y: number, z: number, s: number, lean: number): Part[] => { const X = M.euler([x, y, z], [-0.12, 0, lean], s); return [
    { name: 'firs', n: tm(U(0.02, [0, 1, 2].map((i) => cone([0, 0.1 + i * 0.24, 0], [0, 0.5 + i * 0.24, 0], 0.3 - i * 0.075, 0.02))), X), asym: true, loose: true, mat: 'moss', bone: y > 2 ? 'peak' : 'hump', col: '#2f6a58', h: 0.0265 * s, tris: 170, wear: 0.03 },
    { name: 'fir snow', n: tm(U(0.01, [0, 1, 2].map((i) => cone([0, 0.3 + i * 0.24, 0], [0, 0.52 + i * 0.24, 0], 0.16 - i * 0.04, 0.018))), X), asym: true, loose: true, mat: 'plain', bone: y > 2 ? 'peak' : 'hump', col: SNOW, h: 0.0225 * s, tris: 80, wear: 0.02 },
  ]; };
  const curl = (x: number, l: number, w: number, z: number): Mesh => strip([0, 0.35, 0.7, 1].map((t): V3 => [x * (1 + 0.25 * Math.sin(t * 3)) + 0.05 * Math.sin(t * 6 + x * 9), 1.0 - l * t, z + 0.14 * Math.sin(t * 2.6)]), w, [x * 0.6, 0.1, 1], { prof: (t) => [0.75, 1, 0.8, 0.08][Math.round(t * 3)], fold: 0.4, ao: 0.6 });
  const beard = join(...[-0.36, -0.22, -0.08, 0.08, 0.22, 0.36].map((x, i) => curl(x, 0.62 + 0.12 * (3 - Math.abs(i - 2.5)), 0.13, 0.9 - Math.abs(x) * 0.5)), ...[-0.28, -0.1, 0.1, 0.28].map((x) => curl(x, 0.5, 0.12, 1.0 - Math.abs(x) * 0.5)));
  const SX = M.frame(BLADE, AXIS, [0.45, 0.2, 0.87]), inS = (n: Parameters<typeof tm>[0]) => tm(n, SX);
  return [
    { name: 'body', n: trunk, asym: true, mat: 'fur', h: 0.034, facets: 200, bev: 0.025, cull: 0.1, skin: (_x, y) => ['body', 'chest', ss(0.75, 1.15, y)], col: (_x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.5, 1.6, y)), hex('#8a7fbc'), ss(0.4, 0.62, z) * ss(1.2, 0.8, y) * 0.6) },
    { name: 'hump', n: hump, asym: true, mat: 'plain', h: 0.036, tris: 2100, wear: 0.09, cull: 0.12, col: (x, y, z) => V.mix(snowTone(1.3, 2.3)(x, y), hex('#4a5f98'), ss(0.55, 0.9, Math.sin(x * 7 + y * 3) * Math.sin(y * 9 - z * 4)) * 0.45), skin: (_x, y) => ['hump', 'peak', ss(1.95, 2.35, y)] },
    // rocks jut from the slope
    { name: 'crags', n: U(0.02, ([[0.72, 1.62, 0.14, 0.24], [-0.74, 1.6, 0.12, 0.28], [-0.24, 2.02, 0.12, 0.2], [0.34, 1.96, 0.1, 0.17], [-0.62, 1.64, -0.6, 0.26], [0.56, 1.7, -0.6, 0.24]] as const).map(([x, y, z, r], i) => at(fell(r, r * 0.9, r * 0.8, 12, 0.03, i + 3, 0.45), [x, y, z], [0.3 * i, i, 0.2]))), asym: true, loose: true, mat: 'stone', moss: 0, bone: 'hump', col: '#6d6a94', h: 0.0255, tris: 560, wear: 0.04, cull: 0.05 },
    ...fir(0.5, 1.94, -0.26, 1.0, -0.28), ...fir(-0.5, 2.06, -0.3, 1.15, 0.22), ...fir(0.08, 2.58, -0.42, 0.9, 0.04), ...fir(-0.12, 1.84, -0.78, 0.9, 0.1),
    ...([[[0.86, 1.44, -0.3], [1, 0.7, -0.5], 0.62], [[-0.9, 1.44, -0.24], [-1, 0.8, -0.4], 0.7], [[0.34, 2.2, -0.62], [0.4, 0.8, -1], 0.5], [[-0.34, 1.6, -0.84], [-0.3, 0.5, -1], 0.52]] as const).map(([p, d, l]): Part => ({ ...ice, name: 'floes', n: shard([...p], [...d], l), asym: true, loose: true, bone: 'hump', col: iced([...p], [...d], l), h: 0.0185, tris: 80, wear: 0.016, cull: 0.04 })),
    ...mug(HEAD, 1.42, { wide: 1.02, eye: [0.13, 0.03, 0.25, -0.32], mat: 'skin', high: '#8a7dc6', teeth: [[0.06, 0.05]], fangs: [[0.13, 0.15]] }),
    { name: 'nose', n: at(fell(0.13, 0.12, 0.14, 14, 0.035, 5, 0.2, true), [0, 1.13, 1.2]), asym: true, mat: 'skin', bone: 'head', col: '#c26a86', h: 0.0205, tris: 130, wear: 0.03 },
    { name: 'visor', n: drift([[0, 1.5, 0.7, 0.5, 0.15, 0.48], [0, 1.44, 1.02, 0.42, 0.09, 0.2], [0, 1.6, 0.5, 0.42, 0.16, 0.34]], 0.06), asym: true, mat: 'plain', bone: 'brim', col: snowTone(1.35, 1.66), h: 0.0265, tris: 500, wear: 0.05, cull: 0.06 },
    { ...ice, name: 'icicles', n: U(0.02, [0.1, 0.24, 0.38].map((x, i) => cone([x, 1.4, 1.16 - x * 0.35], [x * 1.04, 1.4 - [0.2, 0.27, 0.32][i], 1.18 - x * 0.35], 0.04, 0.008))), mirror: true, loose: true, bone: 'brim', col: '#8fbede', h: 0.0145, tris: 130, wear: 0.014, cull: 0.02 },
    { name: 'brows', n: at(fell(0.17, 0.065, 0.09, 12, 0.025, 4, 0.3), [0.2, 1.33, 1.1], [0, 0.3, 0.34]), mirror: true, loose: true, mat: 'plain', bone: 'head', col: SNOW, h: 0.0185, tris: 90, wear: 0.03 },
    { name: 'beard', mesh: beard, asym: true, loose: true, mat: 'leaf', col: (_x, y) => V.mix(hex('#6f88bc'), hex('#b0c1dc'), ss(0.3, 0.95, y)), skin: (_x, y) => ['beard', 'jaw', ss(0.8, 1.0, y)] },
    ...haftArm('R', ...ARM.R, AXIS, [0.3, 0.25, 0.22], 1.4, { mat: 'fur', col: FUR.limb, fist: '#7a6db4' }), ...haftArm('L', ...ARM.L, AXIS, [0.3, 0.25, 0.22], 1.4, { mat: 'fur', col: FUR.limb, fist: '#7a6db4' }),
    { name: 'snow on the shoulders', n: drift([[0.86, 1.62, 0.16, 0.36, 0.17, 0.34]], 0.04), mirror: true, mat: 'plain', bone: 'arm.L', col: SNOW, h: 0.0255, tris: 170, wear: 0.04 },
    { name: 'pike', n: limb(END, V.add(BLADE, V.mul(AXIS, 0.05)), 0.06, 0.066, 8, 0.012), X: M.frame(END, AXIS), asym: true, mat: 'wood', bone: 'maul', col: '#8a5d3b', h: 0.0205, tris: 170, wear: 0.03 },
    { name: 'hilt', n: limb(V.add(END, V.mul(V.norm(V.cross(AXIS, [0, 0, 1])), 0.18)), V.add(END, V.mul(V.norm(V.cross(AXIS, [0, 0, 1])), -0.18)), 0.055, 0.055, 7, 0.012), asym: true, mat: 'wood', bone: 'maul', col: '#6d4630', h: 0.0185, tris: 90, wear: 0.02 },
    // half-meter shovel blade with a lump of snow on it
    { name: 'scoop', n: inS(U(0.02, at(box(0.36, 0.4, 0.065, 0.05), [0, 0.36, 0]), at(limb([0.34, 0.05, 0.02], [0.36, 0.7, 0.1], 0.045, 0.035, 5, 0.01)), at(limb([-0.34, 0.05, 0.02], [-0.36, 0.7, 0.1], 0.045, 0.035, 5, 0.01)), limb([0, -0.12, 0], [0, 0.2, 0.03], 0.1, 0.07, 7, 0.02))), X: SX, asym: true, mat: 'metal', bone: 'maul', col: '#7f8aa4', h: 0.0195, tris: 640, wear: 0.03, cull: 0.04 },
    { name: 'snow in the scoop', n: inS(drift([[0, 0.34, 0.12, 0.28, 0.26, 0.13], [0.04, 0.5, 0.14, 0.18, 0.16, 0.12]], 0.05)), asym: true, loose: true, mat: 'plain', bone: 'maul', col: SNOW, h: 0.0245, tris: 210, wear: 0.04 },
    ...bigLeg(HIP, FOOT, 1.05),
    { name: 'belt', n: BELT, asym: true, loose: true, mat: 'leather', bone: 'body', col: '#7d5a3c', h: 0.0265, tris: 320, wear: 0.04 },
    { name: 'bandage', mesh: join(strip([[0.64, 0.8, 0.6], [0.66, 0.6, 0.66], [0.66, 0.4, 0.64], [0.7, 0.24, 0.6]], 0.13, [0.6, 0, 1], { prof: () => 1, fold: 0.12, ao: 0.9 }), strip([[0.46, 0.8, 0.68], [0.46, 0.62, 0.74], [0.46, 0.46, 0.7], [0.44, 0.34, 0.66]], 0.12, [0.4, 0, 1], { prof: () => 1, fold: 0.12, ao: 0.9 })), asym: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'body', col: '#b3403a' },
  ];
}
export default define({ kind: 'boss', size: [3.0, 3.75, 2.6], slack: 0.5, tris: 20800, bones: BONES, reach: 1.9, points: { mouth: [0, 0.98, 1.0], chest: [0, 1.0, 0.7] }, options: { ground: 0, ao: 1.5 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.44, ['icicles', 'fir snow', 'bandage']) : parts()) });
