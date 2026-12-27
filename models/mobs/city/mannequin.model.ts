// Mannequin: a tailor's torso on a tripod. No head, the whole face is on the chest: a ripped seam for a maw. Wooden jointed arms down to the floor.
import type { Defined } from '../../kit/define.ts';
import { at, bez, cone, define, ell, fell, hex, limb, M, ss, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { far, runes, skeletonOf } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { mug } from '../pass/snow.ts';
import { brass, button, coatTone, RED, WOOD } from './town.ts';

const SH: V3 = [0.62, 1.86, 0.02], EL: V3 = [1.02, 1.36, -0.06], HA: V3 = [1.06, 0.78, 0.24], FACE: V3 = [0, 1.52, 0.12];
export const BONES = skeletonOf([['body', '', [0, 0.95, 0]], ['head', 'body', [0, 1.2, 0]], ['jaw', 'head', [0, 1.3, 0.24]], ['knob', 'head', [0, 2.12, 0]], ['arm.L', 'head', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', HA], ['leg.L', 'body', [0.12, 0.86, 0.06]], ['back', 'body', [0, 0.86, -0.12]], ['tag', 'head', [0.34, 1.2, 0.3]]]);
const TORSO = U(0.14, at(fell(0.6, 0.34, 0.36, 26, 0.06, 3, 0.15, true), [0, 1.74, 0]), at(fell(0.4, 0.34, 0.32, 24, 0.05, 6, 0.15, true), [0, 1.34, 0]), at(fell(0.44, 0.2, 0.34, 24, 0.05, 8, 0.15, true), [0, 1.04, 0]));

function parts(): Part[] {
  const dir = V.norm(V.sub(HA, EL)), H = M.frame(HA, dir, [0, 0.2, 1]), inH = (n: Parameters<typeof tm>[0]) => tm(n, H);
  const FL: V3 = [0.5, 0.05, 0.42], FB: V3 = [0, 0.05, -0.62];
  const wood = { mat: 'wood', col: WOOD } as const, legOf = (a: V3, b: V3) => U(0.012, limb(a, V.mix(a, b, 0.5), 0.05, 0.075, 8, 0.012), limb(V.mix(a, b, 0.5), b, 0.075, 0.045, 8, 0.012), at(ell(0.085, 0.07, 0.085), b));
  const stitch = [-0.3, -0.18, -0.06, 0.06, 0.18, 0.3].map((x) => limb([x, 1.36 + x * x * 0.5, 0.52 - x * x * 1.3], [x + 0.012, 1.2 + x * x * 0.5, 0.5 - x * x * 1.3], 0.016, 0.016, 5, 0.004));
  return [
    { name: 'torso', n: TORSO, asym: true, ...cloth, h: 0.0265, tris: 2300, wear: 0.05, cull: 0.1, col: (x, y, z) => { const seam = Math.min(Math.abs(Math.abs(x) - 0.3 - 0.06 * Math.sin(y * 5)), z < 0 ? Math.abs(x) : 9); return V.mix(hex('#8a7a4e'), coatTone(0.9, 2.0, '#4a3f7c', '#8577b8')(x, y), ss(0.008, 0.022, seam)); }, skin: (_x, y) => ['body', 'head', ss(1.05, 1.3, y)] },
    ...mug(FACE, 1.5, { wide: 1.02, tall: 1.05, eye: [0.13, 0.08, 0.25, 0.25], low: '#4a3f7c', high: '#8577b8', teeth: [[0.03, 0.07], [0.1, 0.09], [0.17, 0.07]], fangs: [[0.07, 0.08], [0.15, 0.11]], mat: 'plain' }).map((p) => (p.name === 'head' || p.name === 'jaw' ? { ...p, ...cloth, facets: undefined, bev: undefined, tris: p.name === 'head' ? 900 : 260 } : p)),
    // eyes are glowing buttons in brass rims
    { name: 'small rims', n: at(torus(0.125, 0.032, 0.036), [0.2, 1.65, 0.49], [1.5, 0, 0]), ...brass, mirror: true, loose: true, bone: 'head', h: 0.0135, tris: 260, wear: 0.02 },
    { name: 'brows', n: limb([0.08, 1.77, 0.52], [0.36, 1.88, 0.4], 0.035, 0.022, 6, 0.008), mirror: true, loose: true, mat: 'leather', bone: 'head', col: '#3a2338', h: 0.0145, tris: 70, wear: 0.02 },
    { name: 'threading', n: U(0, stitch), asym: true, loose: true, mat: 'leather', bone: 'head', col: RED, h: 0.0115, tris: 260 },
    // a pincushion instead of a head
    { name: 'neck stem', n: U(0.02, limb([0, 1.98, 0], [0, 2.14, 0], 0.15, 0.12, 12, 0.02), at(fell(0.17, 0.035, 0.17, 16, 0.014, 4), [0, 2.14, 0])), ...wood, asym: true, bone: 'knob', h: 0.0185, tris: 260, wear: 0.03 },
    { name: 'pincushion', n: at(fell(0.19, 0.14, 0.19, 18, 0.04, 5, 0.2, true), [0, 2.25, 0]), asym: true, ...cloth, bone: 'knob', col: RED, h: 0.0195, tris: 240, wear: 0.03 },
    { name: 'spines', n: U(0, ([[0.06, 0.05, 0.3, 0.42], [-0.09, 0.02, -0.4, 0.36], [0.02, -0.09, 0.05, 0.5], [0.13, -0.04, 0.7, 0.34], [-0.03, 0.1, -0.12, 0.4], [-0.14, -0.05, -0.75, 0.3]] as const).map(([x, z, l, h]) => limb([x, 2.32, z], [x + l * h, 2.32 + h, z * 1.8], 0.02, 0.012, 6, 0.004))), asym: true, loose: true, mat: 'metal', bone: 'knob', col: '#c9c4dc', h: 0.0095, tris: 420 },
    { name: 'needle heads', n: U(0, ([[0.06, 0.05, 0.3, 0.42], [-0.09, 0.02, -0.4, 0.36], [0.02, -0.09, 0.05, 0.5], [0.13, -0.04, 0.7, 0.34], [-0.03, 0.1, -0.12, 0.4], [-0.14, -0.05, -0.75, 0.3]] as const).map(([x, z, l, h]) => at(ell(0.034, 0.034, 0.034), [x + l * h, 2.32 + h, z * 1.8]))), ...brass, asym: true, loose: true, bone: 'knob', h: 0.0125, tris: 200 },
    { name: 'pauldrons', n: at(fell(0.2, 0.2, 0.2, 16, 0.03, 3, 0.15, true), SH), ...wood, mirror: true, loose: true, bone: 'arm.L', h: 0.0215, tris: 260, wear: 0.03 },
    { name: 'shoulder', n: limb(V.mix(SH, EL, 0.18), V.mix(SH, EL, 0.85), 0.1, 0.13, 9, 0.02), ...wood, mirror: true, loose: true, bone: 'arm.L', h: 0.0215, tris: 200, wear: 0.03 },
    { name: 'elbows', n: at(ell(0.13, 0.13, 0.13), EL), ...brass, mirror: true, loose: true, bone: 'fore.L', h: 0.0215, tris: 160, wear: 0.03 },
    { name: 'forearm', n: limb(V.mix(EL, HA, 0.18), V.mix(EL, HA, 0.86), 0.115, 0.17, 9, 0.022), ...wood, mirror: true, loose: true, bone: 'fore.L', h: 0.0225, tris: 240, wear: 0.03 },
    { name: 'ribbon', n: tm(torus(0.165, 0.03, 0.045), M.frame(V.mix(EL, HA, 0.62), dir)), mirror: true, loose: true, ...cloth, bone: 'fore.L', col: RED, h: 0.0165, tris: 170, wear: 0.02 },
    // palm like a shovel, fingers of blocks
    { name: 'palms', n: inH(U(0.02, at(ell(0.12, 0.12, 0.12), [0, 0, 0]), at(fell(0.21, 0.19, 0.1, 16, 0.03, 4, 0.1, true), [0, 0.2, 0]))), ...wood, mirror: true, loose: true, bone: 'hand.L', h: 0.0215, tris: 330, wear: 0.03, cull: 0.04 },
    { name: 'fingers', n: inH(U(0.014, [-0.18, -0.06, 0.06, 0.18].flatMap((x, i) => [limb([x, 0.36, 0], [x * 1.15, 0.5, 0.05], 0.052, 0.048, 8, 0.014), limb([x * 1.15, 0.49, 0.045], [x * 1.2, 0.68 - 0.04 * (i % 3), 0.17], 0.048, 0.03, 8, 0.012)]), limb([-0.22, 0.14, 0.02], [-0.34, 0.3, 0.12], 0.055, 0.034, 8, 0.014))), mat: 'wood', mirror: true, loose: true, bone: 'hand.L', col: '#c9a066', h: 0.0145, tris: 900, wear: 0.02, cull: 0.02 },
    { name: 'rack', n: U(0.02, limb([0, 0.8, 0], [0, 1.0, 0], 0.09, 0.14, 12, 0.02), at(fell(0.2, 0.05, 0.2, 18, 0.016, 5), [0, 0.84, 0])), ...brass, asym: true, bone: 'body', h: 0.0205, tris: 300, wear: 0.03 },
    { name: 'legs', n: legOf([0.12, 0.82, 0.06], FL), ...wood, mirror: true, loose: true, bone: 'leg.L', h: 0.0185, tris: 320, wear: 0.03 },
    { name: 'hind leg', n: legOf([0, 0.82, -0.12], FB), ...wood, asym: true, loose: true, bone: 'back', h: 0.0185, tris: 320, wear: 0.03 },
    { name: 'meter', n: tube(bez([[-0.42, 1.98, -0.16], [-0.5, 1.9, 0.26], [-0.44, 1.5, 0.4], [-0.5, 0.86, 0.36]], 10), 0.036, 0.008), asym: true, loose: true, mat: 'leather', bone: 'head', col: '#c9973f', h: 0.0145, tris: 300, wear: 0.02 },
    { name: 'buttons', n: U(0, button([0, 1.08, 0.36], [0, -0.1, 1], 0.05), button([0, 0.96, 0.35], [0, -0.2, 1], 0.05)), ...brass, asym: true, loose: true, bone: 'body', h: 0.0125, tris: 160, wear: 0.014 },
    { name: 'antlers', n: tube([[0.46, 1.98, 0.02], [0.66, 2.14, 0.02], [0.72, 2.38, 0.06], [0.62, 2.56, 0.1]], [0.085, 0.07, 0.048, 0.016], 0.02), mirror: true, loose: true, mat: 'horn', bone: 'head', col: (_x, y) => V.mix(hex('#a98f6a'), hex('#efe6c8'), ss(2, 2.4, y)), h: 0.0155, tris: 260, wear: 0.02, cull: 0.02 },
    { name: 'price tag', n: at(fell(0.1, 0.14, 0.016, 10, 0.01, 4, 0.1), [0.36, 1.06, 0.36], [-0.1, 0.3, 0.1]), asym: true, loose: true, mat: 'plain', bone: 'tag', col: '#c9b98e', h: 0.0135, tris: 70, wear: 0.014 },
    { name: 'cones', n: cone([0, 0.92, 0], [0, 0.6, 0], 0.12, 0.05), ...wood, asym: true, bone: 'body', h: 0.0195, tris: 90, wear: 0.02 },
  ];
}
export const mannequin = (elite = false): Defined => define({ kind: 'heavy', size: [2.5, 2.9, 1.3], slack: 0.5, tris: 18000, bones: BONES, reach: 1.7, points: { mouth: [0, 1.3, 0.5], chest: [0, 1.2, 0.35] }, options: { ground: 0, ao: 1.4 }, lods: 2, parts: (lod) => [...(lod ? far(parts(), 0.44, ['threading', 'buttons', 'ribbon']) : parts()), ...(elite ? [runes(TORSO, [0, 1.5, 0], { bone: 'head', lod, w: 0.045, tris: lod ? 260 : 460 })] : [])] });
export default mannequin();
