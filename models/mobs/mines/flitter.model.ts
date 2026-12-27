// Flitter: a fluffy ball with big floppy ears. Leathery wings on crystal fingers, a maw wider than the head.
import type { Defined } from '../../kit/define.ts';
import { at, define, ell, fell, hex, join, limb, mirror, sheet, ss, sub, tube, U, V, type Mesh, type Part, type Skin, type V3 } from '../../kit/index.ts';
import { eyes, far, FUR, furTone, MAW, runes, skeletonOf, teeth, TONGUE, tufts } from '../common/beast.ts';
import { gem, tipped } from './rocks.ts';

const C: V3 = [0, 0.36, 0], W1: V3 = [0.24, 0.46, -0.06], W2: V3 = [0.72, 0.66, -0.12], EAR: V3 = [0.15, 0.56, 0.02], HIP: V3 = [0.11, 0.14, 0.02];
export const BONES = skeletonOf([['body', '', C], ['jaw', 'body', [0, 0.32, 0.06]], ['ear.L', 'body', EAR], ['wing1.L', 'body', W1], ['wing2.L', 'wing1.L', W2], ['leg.L', 'body', HIP]]);
const BODY = at(fell(0.29, 0.28, 0.27, 26, 0.05, 3, 0.2, true), C);
const wing = (x: number): Skin => (x < 0.5 ? ['body', 'wing1.L', 1 - ss(0.2, 0.32, x)] : ['wing1.L', 'wing2.L', 1 - ss(0.6, 0.84, x)]);
/** Wing fingers: fanned from the bend. */
const TIPS: readonly V3[] = [[1.34, 0.86, 0.06], [1.2, 0.5, -0.36], [0.86, 0.34, -0.52], [0.4, 0.3, -0.42]];

function parts(): Part[] {
  const lead: readonly V3[] = [W1, V.mix(W1, W2, 0.5), W2, V.mix(W2, TIPS[0], 0.5), TIPS[0]];
  // membrane: leading edge on top, scallops between finger tips below
  const low = [[0.24, 0.26, -0.14], TIPS[3], TIPS[2], TIPS[1], TIPS[0]], pick = (q: readonly V3[], u: number): V3 => { const s = Math.min(3.999, u * 4), i = Math.floor(s); return V.mix(q[i], q[i + 1], s - i); };
  const skin: Mesh = sheet((u, v) => { const a = pick(lead, u), b = pick(low, u), arch = Math.sin((u * 4 - Math.floor(Math.min(3.999, u * 4))) * Math.PI), p = V.mix(a, b, v * (1 - 0.24 * arch * v)); return [p[0], p[1] + 0.05 * Math.sin(v * 3.1) * Math.sin(u * 3), p[2], 0.95]; }, 16, 4, { hem: 0 });
  return [
    { name: 'body', n: sub(0.016, BODY, mirror(at(ell(0.092, 0.082, 0.07), [0.125, 0.44, 0.235], [-0.1, 0.42, 0])), at(ell(0.21, 0.07, 0.2), [0, 0.29, 0.17])), asym: true, mat: 'fur', bone: 'body', h: 0.0155, facets: 150, bev: 0.012, cull: 0.05, col: (x, y, z) => V.mix(furTone(0.1, 0.62, '#4a3d80', '#7f70bc')(x, y), hex('#b9a8dc'), ss(0.12, 0.26, z) * ss(0.36, 0.2, y) * 0.8) },
    { name: 'jaw', n: at(fell(0.21, 0.075, 0.19, 16, 0.025, 8, 0.2, true), [0, 0.215, 0.09]), asym: true, mat: 'fur', bone: 'jaw', col: '#a493cc', h: 0.0135, facets: 50, bev: 0.01, cull: 0.03 },
    { name: 'maw', n: at(ell(0.19, 0.075, 0.16), [0, 0.285, 0.09]), mat: 'plain', col: MAW, h: 0.017, tris: 70, cull: false, bone: 'body' },
    { name: 'tongue', n: at(fell(0.085, 0.026, 0.13, 12, 0.02, 3, 0.25, true), [0, 0.27, 0.17], [0.1, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0115, tris: 60, bone: 'jaw' },
    { ...teeth([[0.045, 0.35, 0.265, 0.05], [0.115, 0.35, 0.24, 0.105], [0.17, 0.345, 0.19, 0.045]]), mirror: true, bone: 'body' },
    { ...teeth([[0.07, 0.255, 0.265, -0.045], [0.14, 0.255, 0.215, -0.05]]), mirror: true, bone: 'jaw' },
    { ...eyes([0.125, 0.44, 0.215], [0.08, 0.072, 0.042], [-0.1, 0.42, 0]), loose: true, bone: 'body' },
    { name: 'nose', n: at(fell(0.04, 0.032, 0.03, 10, 0.012, 3, 0.2, true), [0, 0.385, 0.285]), mat: 'skin', bone: 'body', col: '#c2688f', h: 0.0095, tris: 50, wear: 0.01 },
    // ears bigger than the head, pink inside
    { name: 'ears', n: sub(0.014, at(fell(0.13, 0.29, 0.055, 15, 0.025, 5), [0.3, 0.78, 0.0], [-0.12, 0.25, -0.52]), at(ell(0.08, 0.22, 0.05), [0.305, 0.775, 0.05], [-0.12, 0.25, -0.52])), mirror: true, mat: 'fur', loose: true, bone: 'ear.L', h: 0.0135, facets: 60, bev: 0.009, cull: 0.03, col: (x, y, z) => V.mix(hex('#5a4a96'), hex('#d583b0'), ss(0.005, 0.03, z + (y - 0.78) * 0.1) * ss(0.13, 0.09, Math.abs(x - 0.18 - (y - 0.55) * 0.55))) },
    { name: 'tuft', n: U(0.006, tufts(C, [0.27, 0.26, 0.25], 4, [[0.2, 1.25, 0.2, 0.08, 1], [1.5, 0.1, 0.2, 0.09, 0], [2.1, 0.5, 0.22, 0.1, 0.1], [2.7, 0.15, 0.24, 0.1, 0], [1.3, -0.4, 0.17, 0.08, 0]])), mirror: true, mat: 'fur', col: furTone(0.1, 0.7, FUR.low, '#8878c8'), h: 0.0155, facets: 130, bev: 0, cull: 0.02, bone: 'body' },
    { name: 'membrane', mesh: skin, mirror: true, asym: true, loose: true, mat: 'skin', paint: () => [0, -1, -1], skin: wing, col: (x, _y, z) => V.mix(hex('#6a3f8c'), hex('#c06aa8'), ss(0.3, 1.2, x + 0.4 * z)) },
    { name: 'fingers', n: U(0.006, tube(lead, [0.045, 0.04, 0.036, 0.026, 0.018], 0.008), TIPS.slice(1).map((t) => limb(W2, t, 0.024, 0.013, 5, 0.005))), mirror: true, mat: 'skin', col: FUR.ear, h: 0.0115, tris: 250, wear: 0.012, cull: 0.02, skin: wing },
    ...TIPS.slice(0, 3).map((t, i): Part => { const d = V.norm(V.sub(t, W2)), p = V.add(t, V.mul(d, -0.05)), l = [0.3, 0.2, 0.16][i]; return { name: 'tips', n: gem(p, d, l, 0.034), mirror: true, mat: 'gem', shine: 0.2, bone: 'wing2.L', col: tipped(p, d, l), h: 0.0095, tris: 50, wear: 0.01, cull: 0.02 }; }),
    { name: 'wing claw', n: gem(W2, [0.2, 1, 0.3], 0.17, 0.028), mirror: true, mat: 'gem', shine: 0.2, bone: 'wing2.L', col: '#d9c4ff', h: 0.0085, tris: 40, wear: 0.01, cull: 0.02 },
    { name: 'little legs', n: U(0.008, limb(HIP, [0.13, 0.02, 0.05], 0.034, 0.024, 5, 0.008), [-1, 0, 1].map((k) => limb([0.13, 0.025, 0.05], [0.13 + k * 0.035, -0.045, 0.1], 0.017, 0.006, 5, 0.004))), mirror: true, mat: 'skin', col: '#3f3366', h: 0.0085, tris: 130, wear: 0.01, bone: 'leg.L' },
  ];
}
export const flitter = (elite = false): Defined => define({ kind: 'small', size: [2.9, 1.25, 1.0], slack: 0.25, tris: 6500, bones: BONES, reach: 1, points: { mouth: [0, 0.3, 0.25], chest: [0, 0.35, 0.2] }, options: { symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.36 : 0.42, ['wing claw']) : parts()), ...(elite ? [runes(BODY, C, { bone: 'body', w: 0.026, lod, tris: lod ? 150 : 240 })] : [])] });
export default flitter();
