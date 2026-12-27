// Drowner: a stooped drowned one from the pier. Head hangs forward under a mop of weeds, pier piles roped on the back, arms to the ground.
import type { Defined } from '../../kit/define.ts';
import { at, cut, define, disp, ell, fell, hex, limb, M, mirror, ss, sub, tm, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, eyes, far, FUR, MAW, runes, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { cord, reachArm, shell, weeds, wet } from './weeds.ts';

const SH: V3 = [0.31, 1.02, 0.02], EL: V3 = [0.56, 0.72, -0.06], HA: V3 = [0.6, 0.36, 0.22], HIP: V3 = [0.15, 0.5, -0.06], KNEE: V3 = [0.25, 0.3, 0.06], FOOT: V3 = [0.24, 0.1, -0.02], HEAD: V3 = [0, 1.1, 0.24];
export const BONES = skeletonOf([['body', '', [0, 0.56, -0.02]], ['head', 'body', HEAD], ['jaw', 'head', [0, 0.98, 0.4]], ['weed', 'head', [0, 1.34, 0.4]], ['pile', 'body', [0, 0.95, -0.24]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', HA], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const BODY = U(0.09, at(fell(0.31, 0.3, 0.25, 22, 0.05, 3, 0.2, true), [0, 0.98, -0.04], [0.35, 0, 0]), at(fell(0.27, 0.27, 0.27, 22, 0.05, 5, 0.2, true), [0, 0.62, 0.04]));

function parts(lod: number): Part[] {
  const HC: V3 = [0, 1.13, 0.46], skull = U(0.05, at(fell(0.25, 0.26, 0.25, 22, 0.04, 6, 0.2, true), HC), at(fell(0.17, 0.12, 0.14, 14, 0.03, 4, 0.2, true), [0, 1.03, 0.6]));
  const P = M.euler([0.08, 1.05, -0.36], [-0.12, 0.2, -0.42]), P2 = M.euler([-0.12, 0.86, -0.38], [-0.05, 0.9, 0.36]), n = lod ? 12 : 22;
  const mop: V3[] = Array.from({ length: n }, (_, i) => { const a = -2.5 + (5 * i) / (n - 1), front = Math.cos(a); return [Math.sin(a) * 0.235, 1.32 - 0.02 * (i % 3), 0.44 + front * 0.22, front > 0.75 ? 0.08 + 0.05 * (i % 3) : 0.42 + 0.12 * ((i * 7) % 4)]; });
  return [
    { name: 'body', n: sub(0.02, U(0.05, BODY, limb([0, 1.08, 0.02], [0, 1.13, 0.34], 0.15, 0.13, 8, 0.03)), at(ell(0.03, 0.14, 0.05), [0.05, 0.62, 0.31], [0, 0, -0.5])), asym: true, mat: 'skin', bone: 'body', h: 0.0215, facets: 150, bev: 0.014, cull: 0.06, col: (x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.45, 1.2, y)), hex('#7f86b8'), ss(0.16, 0.3, z) * ss(0.9, 0.6, y) * 0.75) },
    { name: 'head', n: sub(0.02, skull, mirror(at(ell(0.082, 0.07, 0.07), [0.12, 1.17, 0.67], [0, 0.32, -0.18])), at(ell(0.17, 0.075, 0.16), [0, 0.955, 0.62])), asym: true, mat: 'skin', bone: 'head', h: 0.0175, facets: 170, bev: 0.013, cull: 0.05, col: wet(0.9, 1.35, '#4a4285', '#7a72b4') },
    { name: 'jaw', n: at(fell(0.18, 0.075, 0.19, 16, 0.03, 8, 0.2, true), [0, 0.875, 0.51], [0.18, 0, 0]), asym: true, mat: 'skin', bone: 'jaw', col: '#6a62a4', h: 0.0165, facets: 54, bev: 0.012, cull: 0.04 },
    { name: 'maw', n: at(ell(0.16, 0.085, 0.14), [0, 0.945, 0.5]), mat: 'plain', col: MAW, h: 0.02, tris: 70, cull: false, bone: 'head' },
    // tongue lolled to one side
    { name: 'tongue', n: U(0.02, at(fell(0.062, 0.028, 0.12, 12, 0.02, 3, 0.25, true), [0.04, 0.925, 0.62], [0.2, 0.2, 0]), at(fell(0.055, 0.1, 0.026, 12, 0.02, 3, 0.25, true), [0.075, 0.855, 0.725], [-0.15, 0.2, 0.1])), asym: true, mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0135, tris: 90, bone: 'jaw' },
    { ...teeth([[0.045, 1.0, 0.725, 0.055], [0.105, 1.0, 0.7, 0.085], [0.15, 0.995, 0.65, 0.05]]), mirror: true, bone: 'head' },
    { ...teeth([[0.075, 0.915, 0.68, -0.075], [0.135, 0.92, 0.62, -0.06]]), mirror: true, bone: 'jaw' },
    { ...eyes([0.12, 1.17, 0.655], [0.068, 0.056, 0.034], [0, 0.32, -0.18]), loose: true, bone: 'head' },
    ...reachArm(SH, EL, HA, [0.1, 0.074, 0.06], 1.12, { palm: [0, 0.2, 1] }),
    { name: 'legs', n: U(0.03, limb(HIP, KNEE, 0.115, 0.08, 7, 0.02), limb(KNEE, [FOOT[0], 0.07, FOOT[2]], 0.08, 0.06, 7, 0.02), at(cut(0.02, fell(0.13, 0.07, 0.19, 14, 0.025, 5), [[0, -1, 0, 0.04]]), [0.26, 0.04, 0.07], [0, 0.35, 0])), mirror: true, mat: 'skin', col: FUR.foot, h: 0.0165, facets: 60, bev: 0.011, cull: 0.06, skin: chain('body', ['leg.L', HIP, FOOT, 0.07], ['foot.L', FOOT, [FOOT[0], 0, FOOT[2]], 0.05]) },
    // pier pile: sticks up over the shoulder, top split
    { name: 'pilings', n: disp(U(0, tm(cut(0.012, limb([0, -0.5, 0], [0, 0.72, 0], 0.115, 0.1, 8, 0.02), [[0.5, 0.86, 0, 0.56]]), P), tm(limb([0, -0.42, 0], [0, 0.46, 0], 0.085, 0.075, 7, 0.02), P2)), (x, y, z) => 0.006 * Math.sin((x + z) * 60 + y * 6), 0.008), asym: true, mat: 'wood', bone: 'pile', col: (_x, y) => V.mix(hex('#2f4a44'), hex('#8a7a62'), ss(0.7, 1.35, y)), h: 0.0165, tris: 520, wear: 0.022, cull: 0.03 },
    cord([...[0.02, 0.09, 0.4].map((y) => [M.mul(P, M.euler([0, y, 0])), 0.128, 0.128] as const), [M.euler([0, 0.86, -0.03], [0.3, 0, 0.55]), 0.35, 0.33]], 0.023, { bone: 'body' }),
    weeds(mop, [0, 1.2, 0.42], 0.05, 4, { bone: 'weed', curl: 0.06 }),
    { name: 'slime', n: U(0.03, at(fell(0.25, 0.11, 0.24, 16, 0.03, 3), [0, 1.335, 0.41], [0.1, 0, 0]), at(fell(0.13, 0.07, 0.12, 12, 0.03, 5), [0.06, 1.42, 0.36])), asym: true, mat: 'moss', bone: 'weed', col: '#4f8a48', h: 0.0185, facets: 60, bev: 0.014 },
    weeds([[0.33, 1.1, -0.04, 0.4], [0.3, 1.12, 0.1, 0.3], [-0.33, 1.1, 0, 0.44], [-0.3, 1.1, -0.12, 0.36], [0.2, 0.7, 0.2, 0.26], [-0.22, 0.68, 0.16, 0.3], [-0.12, 0.62, 0.28, 0.2], [0.24, 0.62, -0.1, 0.3], [-0.24, 0.62, -0.14, 0.3]], [0, 0.9, 0], 0.055, 8, { bone: 'body', curl: 0.05, low: '#1f4238', high: '#4f8a48' }),
    { name: 'seashells', n: U(0, shell([-0.29, 1.17, -0.06], [0.2, 0.6, 0.5], 0.2), shell([-0.13, 1.27, -0.16], [0, 2, 0.2], 0.14), shell([0.17, 1.24, -0.42], [0.3, 1, -0.6], 0.16)), asym: true, mat: 'horn', bone: 'body', col: '#d9b89a', h: 0.0095, tris: 300, wear: 0.01, cull: 0.015 },
  ];
}
export const drowner = (elite = false): Defined => define({ kind: 'normal', size: [1.68, 1.75, 1.35], slack: 0.2, tris: 9000, bones: BONES, reach: 1, points: { mouth: [0, 0.95, 0.72], chest: [0, 0.8, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(lod), elite ? 0.29 : 0.38) : parts(lod)), ...(elite ? [runes(BODY, [0, 0.85, 0], { bone: 'body', lod, tris: lod ? 170 : 260 })] : [])] });
export default drowner();
