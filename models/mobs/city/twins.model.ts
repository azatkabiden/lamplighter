// The Twins: two dandies from a shop window. Cracked porcelain mask, top hat, wasp waist, coattails to the ground. Each holds half of the same scissors.
import { at, box, cone, define, ell, fell, hex, join, limb, M, node, poly, ss, sub, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, MAW, skeletonOf, TONGUE } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { gaze } from '../pass/snow.ts';
import { boot, brass, button, coatTone, PORCELAIN, rag, RED } from './town.ts';

const HIP: V3 = [0.13, 1.12, 0], KNEE: V3 = [0.2, 0.64, 0.08], FOOT: V3 = [0.2, 0.1, 0.0], SH: V3 = [0.42, 1.78, 0], EL: V3 = [0.72, 1.44, -0.12], HA: V3 = [0.7, 1.26, 0.3], HEAD: V3 = [0, 2.16, 0.14];
export const BONES = skeletonOf([['body', '', [0, 1.18, 0]], ['chest', 'body', [0, 1.36, 0]], ['head', 'chest', [0, 1.94, 0.04]], ['jaw', 'head', [0, 2.04, 0.2]], ['hat', 'head', [0, 2.36, 0.08]], ['tail.L', 'body', [0.14, 1.16, -0.16]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['shin.L', 'leg.L', KNEE], ['foot.L', 'shin.L', FOOT]]);

function parts(): Part[] {
  const bust = U(0.1, at(fell(0.4, 0.26, 0.26, 24, 0.05, 3, 0.2, true), [0, 1.68, 0]), at(fell(0.19, 0.24, 0.17, 18, 0.04, 6, 0.2, true), [0, 1.36, 0]), at(fell(0.27, 0.13, 0.22, 18, 0.04, 8, 0.2, true), [0, 1.16, 0]));
  const mask = sub(0.014, U(0.05, at(fell(0.25, 0.29, 0.2, 22, 0.02, 3, 0.05, true), [0, 2.2, 0.16]), at(fell(0.15, 0.13, 0.14, 14, 0.02, 4, 0.05, true), [0, 1.98, 0.22])), at(ell(0.082, 0.05, 0.08), [0.11, 2.22, 0.34], [0, 0.3, 0.28]), at(ell(0.082, 0.05, 0.08), [-0.11, 2.22, 0.34], [0, -0.3, -0.28]), node((x, y, z) => Math.max(Math.abs(y - 2.0 - x * x * 2.4) - 0.022, Math.abs(x) - 0.17, 0.2 - z), [0, 2.03, 0.3], 0.3));
  const HX = M.euler([0.03, 2.42, 0.06], [-0.12, 0, -0.14]), inH = (n: Parameters<typeof tm>[0]) => tm(n, HX);
  const hr: V3 = [-HA[0], HA[1], HA[2]], d = V.norm([0.1, -0.3, 0.95]), B = M.frame(hr, d, [0, 1, 0.3]), inB = (n: Parameters<typeof tm>[0]) => tm(n, B);
  const crack = tube([[0.05, 2.46, 0.3], [0.09, 2.38, 0.345], [0.06, 2.32, 0.365], [0.12, 2.28, 0.355]], 0.011, 0.002);
  return [
    { name: 'tailcoat', n: bust, asym: true, ...cloth, h: 0.0235, tris: 1700, wear: 0.04, cull: 0.08, col: (x, y, z) => V.mix(coatTone(1.1, 1.9, '#2c2560', '#5a4fa4')(x, y), hex('#c9b3a8'), ss(0.13, 0.1, Math.abs(x) + (1.86 - y) * 0.16) * ss(0.08, 0.16, z) * ss(1.3, 1.36, y)), skin: (_x, y) => ['body', 'chest', ss(1.2, 1.42, y)] },
    { name: 'lapels', mesh: join(...[1, -1].map((k) => rag([[k * 0.14, 1.92, 0.16], [k * 0.23, 1.76, 0.27], [k * 0.15, 1.54, 0.26], [k * 0.05, 1.36, 0.2]], 0.15, [1, 0.2 * k, -0.3 * k], 0.25, 0.08))), asym: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'chest', col: RED },
    { name: 'bow', n: U(0.012, at(ell(0.05, 0.05, 0.045), [0, 1.87, 0.25]), cone([0.02, 1.87, 0.25], [0.2, 1.89, 0.23], 0.03, 0.09), cone([-0.02, 1.87, 0.25], [-0.2, 1.89, 0.23], 0.03, 0.09)), asym: true, loose: true, ...cloth, bone: 'chest', col: RED, h: 0.0155, tris: 240, wear: 0.02 },
    { name: 'ruff', n: node((x, y, z) => { const q = Math.hypot(x, z * 1.05), f = 0.15 + 0.13 * ss(1.86, 2.1, y); return Math.max(Math.abs(q - f) - 0.022, Math.abs(y - 1.98) - 0.13, z - 0.1); }, [0, 1.98, -0.02], 0.36), asym: true, loose: true, ...cloth, bone: 'chest', col: '#5a4fa4', h: 0.0175, tris: 420, wear: 0.03 },
    { name: 'buttons', n: U(0, ...[1.56, 1.44, 1.32].flatMap((y) => [button([0.07, y, 0.2], [0.2, 0, 1], 0.026), button([-0.07, y, 0.2], [-0.2, 0, 1], 0.026)])), ...brass, asym: true, loose: true, bone: 'chest', h: 0.0095, tris: 260, wear: 0.01 },
    { name: 'poufs', n: at(fell(0.2, 0.19, 0.2, 18, 0.045, 5, 0.2, true), V.add(SH, [0.02, 0.02, 0])), mirror: true, loose: true, ...cloth, bone: 'arm.L', col: '#6a5fb4', h: 0.0215, tris: 280, wear: 0.03, cull: 0.04 },
    { name: 'sleeves', n: U(0.02, limb(SH, EL, 0.1, 0.075, 8, 0.02), limb(EL, V.mix(EL, HA, 0.85), 0.078, 0.07, 8, 0.02)), mirror: true, ...cloth, col: '#443a86', h: 0.0175, facets: 56, bev: 0.013, cull: 0.04, skin: chain('chest', ['arm.L', SH, EL, 0.06], ['fore.L', EL, HA, 0.05]) },
    { name: 'shirt cuffs', n: tm(torus(0.085, 0.035, 0.05), M.frame(V.mix(EL, HA, 0.8), V.sub(HA, EL))), mirror: true, loose: true, ...cloth, bone: 'fore.L', col: '#c9b3a8', h: 0.0155, tris: 170, wear: 0.02 },
    { name: 'gloves', n: U(0.012, at(fell(0.075, 0.08, 0.085, 14, 0.02, 3), HA), [-1.5, -0.5, 0.5, 1.5].map((k) => limb(V.add(HA, [k * 0.032, 0.02, 0.05]), V.add(HA, [k * 0.045, -0.06, 0.14]), 0.026, 0.017, 6, 0.006))), mirror: true, loose: true, mat: 'plain', bone: 'fore.L', col: '#b7aecb', h: 0.0125, tris: 330, wear: 0.014, cull: 0.02 },
    // face: porcelain, painted cheeks, darkness under the mask
    { name: 'nape', n: at(fell(0.21, 0.24, 0.17, 18, 0.03, 6, 0.2, true), [0, 2.17, 0.05]), asym: true, mat: 'fur', bone: 'head', col: '#2a2358', h: 0.0215, tris: 200, wear: 0.03 },
    { name: 'mask', n: mask, asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'head', h: 0.0165, tris: 1500, wear: 0.02, cull: 0.04, col: (x, y, z) => V.mix(V.mix(hex('#8f84ae'), hex(PORCELAIN), ss(1.9, 2.3, y)), hex('#c2566e'), ss(0.075, 0.035, Math.hypot(Math.abs(x) - 0.165, y - 2.1)) * ss(0.2, 0.28, z) * 0.8) },
    { name: 'dimness', n: at(fell(0.2, 0.2, 0.12, 16, 0.02, 4), [0, 2.12, 0.19]), asym: true, mat: 'plain', bone: 'head', col: MAW, h: 0.0215, tris: 120, cull: false },
    { name: 'chin', n: at(fell(0.14, 0.06, 0.12, 14, 0.02, 5, 0.1, true), [0, 1.92, 0.24]), asym: true, loose: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'jaw', col: PORCELAIN, h: 0.0155, tris: 170, wear: 0.02 },
    gaze([0.11, 2.22, 0.315], [0.068, 0.046, 0.03], [0, 0.3, 0.28]),
    { name: 'teeth', n: U(0, [-0.12, -0.072, -0.024, 0.024, 0.072, 0.12].map((x) => cone([x, 2.02 + x * x * 2.4, 0.33 - x * x * 2], [x, 1.95 + x * x * 2.4, 0.345 - x * x * 2], 0.027, 0.008))), asym: true, loose: true, mat: 'horn', bone: 'head', col: '#efe6c8', h: 0.0095, tris: 230, wear: 0.01, cull: 0.01 },
    { name: 'fangs', n: cone([0.075, 1.94, 0.35], [0.085, 2.06, 0.36], 0.024, 0.004), mirror: true, loose: true, mat: 'horn', bone: 'jaw', col: '#efe6c8', h: 0.0095, tris: 44, wear: 0.01, cull: 0.01 },
    { name: 'tongue', n: at(fell(0.05, 0.02, 0.1, 10, 0.014, 3, 0.25), [0, 1.97, 0.35], [0.25, 0, 0]), asym: true, loose: true, mat: 'skin', bone: 'jaw', col: TONGUE, h: 0.0115, tris: 60 },
    { name: 'crack', n: crack, asym: true, loose: true, mat: 'plain', bone: 'head', col: '#2a1540', h: 0.0085, tris: 130 },
    { name: 'top hat', n: inH(U(0.02, node((x, y, z) => { const r = 0.21 + 0.07 * ss(0.05, 0.5, y); return Math.max(Math.hypot(x, z) - r, y - 0.52, -y); }, [0, 0.26, 0], 0.42), at(node((x, y, z) => Math.max(Math.hypot(x, z) - 0.36, Math.abs(y - 0.35 * x * x) - 0.032), [0, 0, 0], 0.4), [0, 0.01, 0]))), X: HX, asym: true, ...cloth, bone: 'hat', col: '#2f2862', h: 0.0225, tris: 760, wear: 0.03, cull: 0.04 },
    { name: 'ribbon', n: inH(at(node((x, y, z) => Math.max(Math.abs(Math.hypot(x, z) - 0.225) - 0.022, Math.abs(y) - 0.05), [0, 0, 0], 0.3), [0, 0.09, 0])), X: HX, asym: true, loose: true, ...cloth, bone: 'hat', col: RED, h: 0.0165, tris: 260, wear: 0.02 },
    { name: 'antlers', n: tube([[0.24, 2.44, 0.06], [0.42, 2.5, 0.06], [0.54, 2.66, 0.1], [0.5, 2.84, 0.16]], [0.055, 0.047, 0.03, 0.008], 0.012), mirror: true, loose: true, mat: 'horn', bone: 'head', col: (_x, y) => V.mix(hex('#a98f6a'), hex('#efe6c8'), ss(2.45, 2.75, y)), h: 0.0135, tris: 170, wear: 0.014, cull: 0.02 },
    { name: 'coattails', mesh: join(rag([[0.12, 1.2, -0.2], [0.18, 0.9, -0.34], [0.22, 0.56, -0.46], [0.24, 0.26, -0.6]], 0.24, [1, 0, 0.3], 0.3), rag([[0.24, 1.18, -0.08], [0.34, 0.9, -0.2], [0.4, 0.62, -0.3], [0.42, 0.4, -0.4]], 0.2, [0.5, 0, 1], 0.2)), mirror: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'tail.L', col: coatTone(0.2, 1.2, '#7a3560', '#443a86') },
    { name: 'thighs', n: limb(HIP, KNEE, 0.105, 0.07, 9, 0.02), mirror: true, loose: true, ...cloth, bone: 'leg.L', col: '#6a5a8c', h: 0.0175, tris: 200, wear: 0.02 },
    { name: 'shins', n: limb(KNEE, [FOOT[0], 0.2, FOOT[2]], 0.068, 0.058, 9, 0.02), mirror: true, loose: true, ...cloth, bone: 'shin.L', col: '#6a5a8c', h: 0.0165, tris: 180, wear: 0.02 },
    { name: 'knees', n: at(ell(0.082, 0.082, 0.082), KNEE), ...brass, mirror: true, loose: true, bone: 'shin.L', h: 0.0165, tris: 110, wear: 0.02 },
    boot(FOOT, 0.95),
    // half a scissors: a ring for the palm, a screw, a blade as tall as its owner
    { name: 'ring', n: inB(at(node((x, y, z) => torus(1, 0.2, 0.2).f(x / 0.15, z / 0.15, y / 0.2) * 0.15, [0, 0, 0], 0.26), [0, -0.12, 0])), ...brass, asym: true, loose: true, bone: 'fore.R', h: 0.0155, tris: 300, wear: 0.02 },
    { name: 'edge blade', n: inB(poly([[1, 0, 0, 0.1], [-1, 0, 0, 0.07], [0, 0, 1, 0.024], [0, 0, -1, 0.024], [0, -1, 0, -0.1], [0.32, 1, 0, 1.42], [-0.1, 1, 0, 1.5]], 0.01, 1.5, [0, 0.8, 0])), asym: true, loose: true, mat: 'metal', bone: 'fore.R', col: (_x, _y, z) => V.mix(hex('#5d5a80'), hex('#c3c6dc'), ss(0.4, 1.5, z)), h: 0.0205, tris: 130, wear: 0.03 },
    { name: 'screw', n: inB(tm(U(0.006, ell(0.075, 0.03, 0.075), at(box(0.06, 0.012, 0.012, 0.004), [0, 0.03, 0])), M.frame([0, 0.34, 0.02], [0, 0, 1]))), ...brass, asym: true, loose: true, bone: 'fore.R', h: 0.0135, tris: 130, wear: 0.016 },
    { name: 'price tag', n: at(fell(0.085, 0.12, 0.018, 10, 0.01, 4, 0.1), [0.33, 1.44, 0.23], [0, 0.3, -0.2]), asym: true, loose: true, mat: 'plain', bone: 'chest', col: '#c9b98e', h: 0.0105, tris: 120, wear: 0.01 },
  ];
}
export default define({ kind: 'boss', size: [1.85, 2.95, 2.2], slack: 0.5, tris: 20800, bones: BONES, reach: 1.7, points: { mouth: [0, 2.0, 0.4], chest: [0, 1.6, 0.25] }, options: { ground: 0, ao: 1.3 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.46, ['buttons', 'crack', 'screw', 'tongue']) : parts()) });
