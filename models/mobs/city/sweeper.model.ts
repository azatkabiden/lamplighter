// Street Sweeper: a mountain in an apron. A trash can of stolen lanterns on the back, earflap hat askew, moustache like two brushes, a broom wider than a door.
import { at, bez, box, cone, define, ell, fell, hex, join, limb, M, node, ss, sheet, sub, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { far, FUR, skeletonOf } from '../common/beast.ts';
import { cloth, haftArm } from '../mines/rocks.ts';
import { mug } from '../pass/snow.ts';
import { boot, brass, button, coatTone, lantern, rag, RED } from './town.ts';

const HIP: V3 = [0.26, 0.72, -0.02], FOOT: V3 = [0.34, 0.14, 0.02], HEAD: V3 = [0, 1.94, 0.34];
/** The broom stands slanted: twigs by the right leg, handle over the left shoulder. */
const BRUSH: V3 = [-0.96, 0.68, 0.84], END: V3 = [0.72, 2.06, 0.62], AXIS = V.norm(V.sub(BRUSH, END)), HR = V.mix(BRUSH, END, 0.42), HL = V.mix(BRUSH, END, 0.8), PIVOT = V.mix(HR, HL, 0.5);
const ARM = { L: [[0.62, 1.72, 0.04], [1.0, 1.36, 0.22], HL], R: [[-0.62, 1.72, 0.04], [-1.02, 1.3, 0.2], HR] } as const;
const base = skeletonOf([['body', '', [0, 0.9, 0]], ['chest', 'body', [0, 1.3, 0]], ['head', 'chest', [0, 1.78, 0.16]], ['jaw', 'head', [0, 1.8, 0.44]], ['tash', 'head', [0, 1.86, 0.72]], ['hat', 'head', [0, 2.14, 0.3]], ['ear.L', 'hat', [0.36, 2.16, 0.26]], ['bin', 'chest', [0, 1.5, -0.4]], ['lid', 'bin', [0, 2.5, -0.95]], ['apron', 'body', [0, 1.0, 0.36]], ['maul', 'chest', PIVOT], ['arm.L', 'chest', ARM.L[0]], ['fore.L', 'arm.L', ARM.L[1]], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
export const BONES = [...base, ...(['L', 'R'] as const).map((s) => ({ name: `grip${s}`, parent: base.findIndex((b) => b.name === 'maul'), at: [...ARM[s][2]] as [number, number, number] }))];

const broom = (x: number, y: number, z: number): V3 => V.mix(hex('#6b4630'), hex('#c98f4a'), ss(0.0, 0.7, V.dot(V.sub([x, y, z], BRUSH), AXIS)));

function parts(): Part[] {
  const trunk = U(0.16, at(fell(0.68, 0.42, 0.46, 28, 0.07, 3, 0.2, true), [0, 1.6, -0.02]), at(fell(0.5, 0.42, 0.42, 24, 0.06, 6, 0.2, true), [0, 1.14, 0.02]), at(fell(0.42, 0.24, 0.36, 22, 0.05, 8, 0.2, true), [0, 0.84, 0]));
  const BX = M.euler([0, 1.62, -0.72], [-0.22, 0, 0.05]), inB = (n: Parameters<typeof tm>[0]) => tm(n, BX), bp = (x: number, y: number, z: number): V3 => M.pt(BX, [x, y, z]), KX = M.euler([0, 2.2, 0.28], [-0.08, 0, 0.1]), inK = (n: Parameters<typeof tm>[0]) => tm(n, KX);
  const barrel = sub(0.03, node((x, y, z) => { const r = 0.46 + 0.035 * Math.cos(y * 2.4) + 0.012 * Math.cos(Math.atan2(x, z) * 16); return Math.max((Math.hypot(x, z) - r) * 0.9, Math.abs(y) - 0.56); }, [0, 0, 0], 0.76), at(node((x, y, z) => Math.max(Math.hypot(x, z) - 0.4, Math.abs(y) - 0.3), [0, 0, 0], 0.5), [0, 0.52, 0]));
  const SX = M.frame(BRUSH, AXIS, [0.3, 0.25, 0.9]);
  const tash = bez([[0.03, 1.86, 0.74], [0.2, 1.9, 0.78], [0.4, 1.78, 0.68], [0.5, 1.56, 0.6]], 8);
  return [
    { name: 'sheepskin coat', n: trunk, asym: true, ...cloth, h: 0.0305, tris: 2300, wear: 0.07, cull: 0.12, col: (x, y) => V.mix(coatTone(0.7, 1.9, '#2a2358', '#4c4390')(x, y), hex('#6a3b62'), ss(1.02, 0.8, y) * 0.6), skin: (_x, y) => ['body', 'chest', ss(1.1, 1.45, y)] },
    { name: 'ruff', n: node((x, y, z) => { const a = Math.atan2(x, z), q = Math.hypot(x / 1.35, z); return Math.hypot(q - 0.32 - 0.015 * Math.sin(a * 11), (y - 1.96 + 0.16 * Math.cos(a)) * 0.9) - 0.105 - 0.012 * Math.sin(a * 17); }, [0, 1.94, 0], 0.62), asym: true, loose: true, mat: 'fur', bone: 'chest', col: '#7a5a78', h: 0.0275, tris: 620, wear: 0.05, cull: 0.07 },
    // apron with a pocket and a badge
    { name: 'apron', mesh: sheet((u, v) => { const x = (u - 0.5) * 2, y = 1.62 - v * 1.1, w = 0.3 + 0.16 * ss(0.15, 0.4, v); return [x * w, y, 0.47 + 0.05 * ss(0.2, 0.9, v) - 0.17 * x * x + 0.02 * Math.sin(u * 14) * v, 0.95]; }, 12, 12, { hem: 0.02 }), asym: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, col: (_x, y) => V.mix(hex('#8a7f6e'), hex('#b8a984'), ss(0.5, 1.3, y)), skin: (_x, y) => (y > 1.0 ? ['chest', 'apron', ss(1.05, 1.35, y)] : ['apron', 'apron', 1]) },
    { name: 'pocket', n: at(box(0.2, 0.12, 0.03, 0.02), [0, 0.92, 0.55]), asym: true, loose: true, ...cloth, bone: 'apron', col: RED, h: 0.0205, tris: 150, wear: 0.02 },
    { name: 'badge', n: button([0.02, 1.44, 0.5], [0, 0.1, 1], 0.1), ...brass, asym: true, loose: true, bone: 'chest', h: 0.0155, tris: 170, wear: 0.02 },
    { name: 'belt', n: node((x, y, z) => Math.max(Math.abs(Math.hypot(x / 0.51, z / 0.44) - 1) * 0.46 - 0.05, Math.abs(y - 1.06) - 0.07), [0, 1.06, 0], 0.62), asym: true, loose: true, mat: 'leather', bone: 'body', col: '#5a3626', h: 0.0225, tris: 330, wear: 0.03 },
    ...mug(HEAD, 1.42, { wide: 1.02, eye: [0.13, 0.07, 0.25, -0.3], mat: 'skin', high: '#8d80cc', teeth: [[0.05, 0.06], [0.14, 0.07]], fangs: [[0.1, 0.14]] }),
    { name: 'nose', n: at(fell(0.13, 0.115, 0.13, 14, 0.035, 5, 0.2, true), [0, 1.98, 0.8]), asym: true, mat: 'skin', bone: 'head', col: '#b0628f', h: 0.0205, tris: 130, wear: 0.03 },
    { name: 'whiskers', n: U(0.012, tube(tash, tash.map((_, i) => 0.085 * (1 - i / 11)), 0.02), [2, 4, 6, 8].map((i) => limb(tash[i], V.add(tash[i], [0.02, -0.17, 0.03]), 0.045, 0.016, 5, 0.008))), mirror: true, loose: true, mat: 'fur', bone: 'tash', col: '#a08cb0', h: 0.0175, tris: 330, wear: 0.02, cull: 0.03 },
    { name: 'brows', n: at(fell(0.15, 0.055, 0.07, 12, 0.025, 4, 0.3), [0.2, 2.15, 0.7], [0, 0.35, 0.3]), mirror: true, loose: true, mat: 'fur', bone: 'head', col: '#a08cb0', h: 0.0175, tris: 90, wear: 0.03 },
    { name: 'earflap hat', n: inK(U(0.04, at(fell(0.45, 0.22, 0.42, 22, 0.05, 6, 0.2, true), [0, 0.14, -0.02]), at(fell(0.36, 0.13, 0.09, 16, 0.03, 5, 0.2), [0, 0.13, 0.4], [-0.2, 0, 0]))), X: KX, asym: true, mat: 'fur', bone: 'hat', col: '#5d4460', h: 0.0265, tris: 560, wear: 0.05, cull: 0.06 },
    { name: 'star', n: inK(tm(cone([0, 0, 0], [0, 0.03, 0], 0.08, 0.05), M.frame([0, 0.16, 0.5], [0, 0.2, 1]))), ...brass, asym: true, loose: true, bone: 'hat', h: 0.0145, tris: 90, wear: 0.016 },
    // ear flaps stick out, one is bent
    { name: 'hat ears', n: U(0.03, at(fell(0.26, 0.1, 0.15, 16, 0.035, 4, 0.2), [0.58, 2.28, 0.24], [0, 0, 0.35]), at(fell(0.14, 0.085, 0.12, 12, 0.03, 7, 0.2), [0.84, 2.34, 0.22], [0, 0, -0.2])), mirror: true, loose: true, mat: 'fur', bone: 'ear.L', col: '#5d4460', h: 0.0235, tris: 240, wear: 0.04 },
    // the can and what is in it
    { name: 'tank', n: inB(barrel), X: BX, asym: true, loose: true, mat: 'metal', bone: 'bin', col: (_x, y) => V.mix(hex('#4a4a66'), hex('#8088a6'), ss(1.1, 2.2, y)), h: 0.0335, tris: 1150, wear: 0.05, cull: 0.08 },
    { name: 'hoops', n: inB(U(0, at(torus(0.485, 0.048, 0.05), [0, 0.54, 0]), at(torus(0.5, 0.046, 0.05), [0, 0, 0]), at(torus(0.47, 0.046, 0.05), [0, -0.5, 0]))), X: BX, asym: true, loose: true, ...brass, bone: 'bin', h: 0.0215, tris: 760, wear: 0.03 },
    { name: 'lid', n: inB(tm(U(0.02, at(fell(0.52, 0.085, 0.52, 20, 0.02, 3, 0.05, true), [0, 0.05, 0]), at(torus(0.1, 0.034, 0.036), [0, 0.17, 0], [1.57, 0, 0])), M.euler([0.06, 0.78, -0.4], [-0.95, 0, 0.1]))), asym: true, loose: true, mat: 'metal', bone: 'lid', col: '#8088a6', h: 0.0235, tris: 560, wear: 0.03 },
    ...lantern(bp(0.2, 0.42, 0.06), 1.3, 'bin', { lit: '#ffb347', tilt: [-0.05, 0.25, -0.33] }), ...lantern(bp(-0.2, 0.4, 0.1), 1.15, 'bin', { lit: '#ffb347', tilt: [0.1, 0, 0.35] }), ...lantern(bp(-0.02, 0.5, -0.12), 1.3, 'bin', { lit: '#ffb347', tilt: [-0.16, 0.6, 0.08] }),
    { name: 'braces', n: tube(bez([[0.34, 1.9, -0.42], [0.44, 2.06, 0.0], [0.42, 1.8, 0.42], [0.46, 1.3, 0.36]], 9), 0.05, 0.01), mirror: true, loose: true, mat: 'leather', bone: 'chest', col: '#5a3626', h: 0.0195, tris: 230, wear: 0.03 },
    { name: 'antlers', n: tube([inKp(KX, 0.26, 0.26, 0.1), inKp(KX, 0.36, 0.44, 0.12), inKp(KX, 0.32, 0.62, 0.18), inKp(KX, 0.22, 0.72, 0.24)], [0.085, 0.07, 0.045, 0.012], 0.014), mirror: true, asym: true, loose: true, mat: 'horn', bone: 'hat', col: (_x, y) => V.mix(hex('#a98f6a'), hex('#efe6c8'), ss(2.4, 2.8, y)), h: 0.0185, tris: 190, wear: 0.02, cull: 0.02 },
    ...haftArm('R', ...ARM.R, AXIS, [0.24, 0.2, 0.17], 1.2, { ...cloth, col: '#3a3174', fist: '#8d80cc' }), ...haftArm('L', ...ARM.L, AXIS, [0.24, 0.2, 0.17], 1.2, { ...cloth, col: '#3a3174', fist: '#8d80cc' }),
    { name: 'haft', n: limb(END, V.add(BRUSH, V.mul(AXIS, 0.02)), 0.05, 0.055, 8, 0.01), X: M.frame(END, AXIS), asym: true, mat: 'wood', bone: 'maul', col: '#9a6a42', h: 0.0185, tris: 280, wear: 0.02 },
    // fanned twigs tied with wire
    { name: 'bars', n: tm(node((x, y, z) => { const w = 0.24 + 0.42 * ss(-0.05, 0.6, y) * (0.7 + 0.3 * y), g = 0.011 * Math.cos((x / w) * 17) * ss(0.05, 0.3, y); return Math.max((Math.abs(x) - w) * 0.8, Math.abs(z) - 0.085 - 0.05 * ss(0.1, 0.5, y) + g, -0.06 - y, y - 0.52 + 0.1 * (x / w) ** 2) * 0.85; }, [0, 0.24, 0], 0.75), SX), X: SX, asym: true, loose: true, mat: 'wood', bone: 'maul', col: broom, h: 0.0215, tris: 1500, wear: 0.015, cull: 0.04 },
    { name: 'bar ends', mesh: join(...[0.07, -0.07].flatMap((z, r) => Array.from({ length: 11 }, (_, i) => { const x = (i - 5 + r * 0.5 - 0.25) / 5.4, p = (k: number, y: number, dz: number): V3 => M.pt(SX, [x * k, y - 0.1 * x * x, z * dz + 0.02 * Math.sin(i * 2.1)]); return rag([p(0.42, 0.3, 1.5), p(0.54, 0.48, 1.6), p(0.64, 0.64, 1.7), p(0.7, 0.8 + 0.05 * Math.sin(i * 2.7), 1.9)], 0.12, M.dir(SX, [1, 0, 0]), 0.1); }))), asym: true, loose: true, mat: 'leaf', bone: 'maul', col: broom },
    { name: 'strapping', n: tm(U(0.01, at(box(0.3, 0.035, 0.12, 0.03), [0, 0.02, 0]), at(box(0.33, 0.035, 0.13, 0.03), [0, 0.15, 0])), SX), X: SX, asym: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'maul', col: RED, h: 0.0195, tris: 300, wear: 0.02 },
    { name: 'coat skirts', mesh: join(...[-0.36, -0.12, 0.12, 0.36].map((x) => rag([[x, 0.86, -0.38], [x * 1.1, 0.66, -0.44], [x * 1.15, 0.44, -0.46], [x * 1.2, 0.3, -0.48]], 0.28, [1, 0, -x], 0.5))), asym: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'body', col: '#3d3476' },
    { name: 'pants', n: limb(HIP, [FOOT[0], 0.3, FOOT[2]], 0.2, 0.15, 9, 0.03), mirror: true, mat: 'fur', col: FUR.foot, h: 0.0245, facets: 40, bev: 0.018, cull: 0.06, bone: 'leg.L' },
    boot([FOOT[0], 0.14, FOOT[2]], 1.45),
  ];
}
const inKp = (X: Parameters<typeof M.pt>[0], x: number, y: number, z: number): V3 => M.pt(X, [x, y, z]);
export default define({ kind: 'boss', size: [3.0, 3.0, 2.3], slack: 0.5, tris: 20800, bones: BONES, reach: 1.9, points: { mouth: [0, 1.7, 0.75], chest: [0, 1.4, 0.45] }, options: { ground: 0, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.41, ['star', 'pocket', 'brows', 'hoops', 'braces']) : parts()) });
