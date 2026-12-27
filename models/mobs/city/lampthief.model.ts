// Lampthief: was a street lantern until it went out. Head behind glass on a bent neck, legs of cast iron posts, a pole with a snuffer cap in hand.
import type { Defined } from '../../kit/define.ts';
import { at, bez, box, cone, define, ell, fell, hex, limb, M, ss, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, runes, skeletonOf } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { gaze } from '../pass/snow.ts';
import { brass, coatTone, rag, RED } from './town.ts';

const HIP: V3 = [0.14, 0.86, -0.06], KNEE: V3 = [0.27, 0.56, 0.1], FOOT: V3 = [0.25, 0.08, -0.02], SH: V3 = [0.25, 1.2, 0.02], EL: V3 = [0.5, 1.0, -0.1], HA: V3 = [0.46, 0.96, 0.28], HEAD: V3 = [0, 1.78, 0.4], IRON = '#4d4668';
export const BONES = skeletonOf([['body', '', [0, 0.9, -0.04]], ['neck', 'body', [0, 1.28, -0.06]], ['head', 'neck', [0, 1.86, 0.24]], ['jaw', 'head', [0, 1.6, 0.46]], ['roof', 'head', [0, 1.98, 0.4]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['shin.L', 'leg.L', KNEE], ['foot.L', 'shin.L', FOOT], ['tails', 'body', [0, 0.95, -0.2]]]);
const BODY = U(0.08, at(fell(0.26, 0.24, 0.22, 20, 0.05, 3, 0.2, true), [0, 1.12, -0.02]), at(fell(0.2, 0.15, 0.18, 16, 0.04, 6, 0.2, true), [0, 0.9, -0.05]));

function parts(): Part[] {
  const iron = { mat: 'metal', col: IRON } as const, HX = M.euler(HEAD, [-0.3, 0, 0]), inH = (n: Parameters<typeof tm>[0]) => tm(n, HX), pt = (x: number, y: number, z: number): V3 => M.pt(HX, [x, y, z]);
  const neck = bez([[0, 1.22, -0.06], [0, 1.6, -0.2], [0, 2.02, -0.02], [0, 1.98, 0.26]], 8), hr: V3 = [-HA[0], HA[1], HA[2]], d = V.norm([-0.12, 0.92, 0.36]), top = V.add(hr, V.mul(d, 1.12)), low = V.add(hr, V.mul(d, -0.78));
  const posts = ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(([x, z]) => limb([x * 0.15, -0.2, z * 0.15], [x * 0.23, 0.2, z * 0.23], 0.026, 0.026, 6, 0.006));
  return [
    { name: 'torso trunk', n: BODY, asym: true, ...cloth, bone: 'body', h: 0.0185, tris: 800, wear: 0.04, cull: 0.06, col: coatTone(0.8, 1.35) },
    { name: 'coattails', tuck: true, mesh: rag([[0.12, 0.98, -0.2], [0.17, 0.78, -0.32], [0.2, 0.56, -0.4], [0.18, 0.4, -0.42]], 0.2, [1, 0, 0.2], 0.2), mirror: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'tails', col: '#3a326e' },
    { name: 'scarf', n: U(0.015, at(torus(0.17, 0.06, 0.06), [0, 1.33, -0.03], [0.1, 0, 0]), limb([0.1, 1.3, 0.12], [0.15, 0.98, 0.22], 0.05, 0.065, 6, 0.014)), asym: true, loose: true, mat: 'knit', bone: 'body', col: RED, h: 0.0165, tris: 330, wear: 0.02, cull: 0.03 },
    { name: 'buttons', n: U(0, [1.2, 1.06, 0.92].map((y) => at(ell(0.03, 0.03, 0.02), [-0.02, y, 0.2 - (y - 1.12) ** 2 * 1.2]))), ...brass, asym: true, loose: true, bone: 'body', h: 0.0105, tris: 110 },
    { name: 'neck stem', n: tube(neck, neck.map((_, i) => 0.058 - 0.002 * i), 0.012), ...iron, asym: true, h: 0.0155, tris: 340, wear: 0.02, skin: (_x, y, z) => (z > 0.1 ? ['neck', 'head', ss(0.24, 0.1, z)] : ['body', 'neck', ss(1.42, 1.24, y)]) },
    { name: 'neck rings', n: U(0, tm(torus(0.066, 0.022, 0.026), M.frame(neck[2], V.sub(neck[3], neck[1]))), tm(torus(0.064, 0.022, 0.026), M.frame(neck[5], V.sub(neck[6], neck[4])))), ...brass, asym: true, loose: true, bone: 'neck', h: 0.0115, tris: 220, wear: 0.014 },
    // glass head: darkness inside, the face shows in the panes
    { name: 'innards', n: inH(at(cone([0, -0.19, 0], [0, 0.2, 0], 0.15, 0.225), [0, 0, 0])), asym: true, mat: 'plain', bone: 'head', col: (_x, y) => V.mix(hex('#171034'), hex('#3b2f78'), ss(1.55, 1.95, y)), h: 0.0205, tris: 260, wear: 0.03 },
    { name: 'mirror frame', n: inH(U(0.008, ...posts, at(box(0.25, 0.028, 0.25, 0.012), [0, 0.21, 0]))), ...iron, asym: true, loose: true, bone: 'head', h: 0.0155, tris: 460, wear: 0.018 },
    gaze(pt(0.1, 0.06, 0.2), [0.088, 0.07, 0.032], [-0.2, 0.1, 0.32]),
    { name: 'teeth', n: inH(U(0, [-0.13, -0.065, 0, 0.065, 0.13].map((x) => cone([x, -0.04, 0.2], [x * 0.98, -0.12, 0.205], 0.026, 0.005)))), asym: true, loose: true, mat: 'horn', bone: 'head', col: '#efe6c8', h: 0.0105, tris: 170, wear: 0.01, cull: 0.01 },
    { name: 'jaw', n: inH(U(0.012, at(box(0.17, 0.035, 0.17, 0.015), [0, -0.22, 0.02]), at(fell(0.17, 0.06, 0.05, 14, 0.02, 4), [0, -0.19, 0.17]))), ...iron, asym: true, loose: true, bone: 'jaw', h: 0.0155, tris: 260, wear: 0.02 },
    { name: 'fangs', n: inH(cone([0.1, -0.15, 0.2], [0.115, -0.03, 0.225], 0.028, 0.005)), mirror: true, loose: true, mat: 'horn', bone: 'jaw', col: '#efe6c8', h: 0.0105, tris: 44, wear: 0.01, cull: 0.01 },
    { name: 'tongue', n: inH(at(fell(0.06, 0.022, 0.1, 10, 0.014, 3, 0.25), [0, -0.15, 0.2], [0.2, 0, 0])), asym: true, loose: true, mat: 'skin', bone: 'jaw', col: '#c2476b', h: 0.0115, tris: 60 },
    { name: 'roof', n: inH(U(0.012, cone([0, 0.22, 0], [0, 0.42, 0], 0.27, 0.08), cone([0, 0.42, 0], [0, 0.54, 0], 0.1, 0.05), at(ell(0.05, 0.06, 0.05), [0, 0.58, 0]))), ...brass, col: '#8f6a3a', asym: true, bone: 'roof', h: 0.0175, tris: 420, wear: 0.03, cull: 0.03 },
    { name: 'antlers', n: tube([pt(0.23, 0.26, 0), pt(0.38, 0.32, 0.02), pt(0.43, 0.48, 0.05), pt(0.36, 0.6, 0.08)], [0.05, 0.043, 0.028, 0.008], 0.01), ...brass, mirror: true, loose: true, bone: 'roof', h: 0.0125, tris: 150, wear: 0.014, cull: 0.02 },
    { name: 'sleeves', n: U(0.02, limb(SH, EL, 0.095, 0.075, 8, 0.02), limb(EL, V.mix(EL, HA, 0.78), 0.078, 0.1, 8, 0.02)), mirror: true, ...cloth, col: '#443a82', h: 0.0155, facets: 50, bev: 0.012, cull: 0.04, skin: chain('body', ['arm.L', SH, EL, 0.05], ['fore.L', EL, HA, 0.05]) },
    { name: 'hands', n: U(0.012, at(fell(0.07, 0.07, 0.075, 12, 0.02, 3), HA), [-1, 0, 1].map((k) => limb(V.add(HA, [0.03, k * 0.045, 0.03]), V.add(HA, [-0.03, k * 0.05, 0.09]), 0.028, 0.018, 6, 0.006))), mirror: true, loose: true, mat: 'skin', bone: 'fore.L', col: '#8d80cc', h: 0.0125, tris: 170, wear: 0.014, cull: 0.02 },
    // post legs: cast iron with a backward knee, foot like a post base
    { name: 'thighs', n: limb(HIP, KNEE, 0.062, 0.045, 8, 0.012), ...iron, mirror: true, loose: true, bone: 'leg.L', h: 0.0145, tris: 130, wear: 0.018 },
    { name: 'knees', n: at(ell(0.07, 0.07, 0.07), KNEE), ...brass, mirror: true, loose: true, bone: 'shin.L', h: 0.0145, tris: 100, wear: 0.018 },
    { name: 'shins', n: limb(KNEE, [FOOT[0], 0.14, FOOT[2]], 0.042, 0.052, 8, 0.012), ...iron, mirror: true, loose: true, bone: 'shin.L', h: 0.0145, tris: 130, wear: 0.018 },
    { name: 'bases', n: U(0.014, cone([FOOT[0], 0.0, FOOT[2] + 0.03], [FOOT[0], 0.16, FOOT[2]], 0.15, 0.06), [-0.5, 0, 0.5].map((a) => limb([FOOT[0], 0.045, FOOT[2] + 0.05], [FOOT[0] + Math.sin(a) * 0.23, 0.04, FOOT[2] + 0.05 + Math.cos(a) * 0.2], 0.045, 0.026, 6, 0.01))), ...iron, mirror: true, bone: 'foot.L', h: 0.0155, tris: 240, wear: 0.02, cull: 0.03 },
    // snuffer: a pole above the head, a hook and a black cap
    { name: 'pole', n: limb(low, top, 0.028, 0.026, 7, 0.006), asym: true, loose: true, mat: 'wood', bone: 'fore.R', col: '#8a5d3b', h: 0.0145, tris: 120, wear: 0.018 },
    { name: 'small cap', n: U(0.01, cone(V.add(top, [0, 0.14, 0.26]), V.add(top, [0, -0.2, 0.26]), 0.05, 0.13), cone(V.add(top, [0, -0.14, 0.26]), V.add(top, [0, -0.24, 0.26]), 0.13, 0.21)), mat: 'metal', col: '#6a5a86', asym: true, loose: true, bone: 'fore.R', h: 0.0155, tris: 260, wear: 0.018, cull: 0.02 },
    { name: 'hook', n: tube(bez([V.add(top, V.mul(d, -0.06)), V.add(top, [0, 0.2, 0.04]), V.add(top, [0, 0.28, 0.24]), V.add(top, [0, 0.1, 0.26])], 7), 0.028, 0.012), ...iron, asym: true, loose: true, bone: 'fore.R', h: 0.0115, tris: 240, wear: 0.014 },
  ];
}
export const lampthief = (elite = false): Defined => define({ kind: 'normal', size: [1.3, 2.4, 1.3], slack: 0.4, tris: 9000, bones: BONES, reach: 1.0, points: { mouth: [0, 1.6, 0.6], chest: [0, 1.1, 0.22] }, options: { ground: 0 }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.38 : 0.42, ['buttons', 'neck rings', 'tongue']) : parts()), ...(elite ? [runes(BODY, [0, 1.05, -0.03], { bone: 'body', lod, tris: lod ? 170 : 260 })] : [])] });
export default lampthief();
