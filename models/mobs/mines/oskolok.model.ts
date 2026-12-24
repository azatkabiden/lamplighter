// Осколок: треснувший пополам камень на лапах. Половины держит светящаяся жила, вместо рук кристальные косы.
import type { Defined } from '../../kit/define.ts';
import { at, box, cone, cut, define, ell, fell, hex, limb, ss, sub, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { chain, eyes, far, FUR, leg, MAW, runes, skeletonOf, teeth, TONGUE } from '../common/beast.ts';
import { GEM, gem, PALE, slab, tipped } from './rocks.ts';

const HIP: V3 = [0.17, 0.42, -0.02], FOOT: V3 = [0.24, 0.1, 0.02], SH: V3 = [0.46, 1.0, 0.0], EL: V3 = [0.78, 0.92, -0.12], TIP: V3 = [0.74, 0.14, 0.7], HEAD: V3 = [0, 1.16, 0.1];
export const BONES = skeletonOf([['body', '', [0, 0.62, 0]], ['vein', 'body', [0, 0.35, 0]], ['half.L', 'body', [0.05, 0.6, 0]], ['head.L', 'half.L', HEAD], ['jaw.L', 'head.L', [0, 1.1, 0.16]], ['arm.L', 'half.L', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
/** Левая половина: срез неровный, поэтому щель светится зигзагом. */
const left = (n: Sdf, gap: number, y0: number): Sdf => cut(0.006, n, [[-1, 0.2, 0.05, -gap + 0.2 * y0], [-1, -0.25, 0, -gap - 0.25 * y0]]);
const BODY = U(0.06, at(fell(0.5, 0.36, 0.34, 15, 0.03, 3, 0.4), [0.02, 0.9, -0.03]), at(fell(0.33, 0.27, 0.28, 13, 0.03, 8, 0.4), [0.02, 0.56, 0.02]));

function parts(): Part[] {
  const skull = U(0.03, at(fell(0.27, 0.22, 0.24, 14, 0.025, 6, 0.4), [0.01, 1.32, 0.16]), at(fell(0.19, 0.11, 0.14, 11, 0.02, 4, 0.3), [0.02, 1.21, 0.32]));
  const horns: readonly (readonly [V3, V3, number])[] = [[[0.16, 1.44, 0.08], [0.7, 1, -0.25], 0.4], [[0.07, 1.48, 0.02], [0.2, 1, -0.5], 0.3], [[0.22, 1.36, 0.0], [1, 0.45, -0.5], 0.26]];
  const back: readonly (readonly [V3, V3, number])[] = [[[0.18, 1.08, -0.2], [0.5, 1, -0.9], 0.56], [[0.28, 0.9, -0.2], [0.9, 0.5, -0.9], 0.4], [[0.12, 0.78, -0.24], [0.3, 0.3, -1], 0.36], [[0.34, 1.12, -0.02], [0.8, 1, -0.2], 0.36]];
  const d = V.sub(TIP, EL), stone = { mat: 'stone', moss: 0 } as const, tone = (x: number, y: number, z: number): V3 => V.mix(V.mix(hex('#3b3168'), hex('#6f63a6'), ss(0.35, 1.4, y)), hex('#b9a4ee'), ss(0.06, 0.02, x) * 0.8 + 0 * z);
  return [
    { ...stone, name: 'тело', n: left(BODY, 0.022, 0.86), mirror: true, bone: 'half.L', h: 0.0195, facets: 84, bev: 0.014, cull: 0.05, col: tone },
    // жила между половинами
    { name: 'жила', n: U(0.01, at(box(0.016, 0.3, 0.2, 0.008), [0, 0.86, 0.02], [0, 0, 0.1]), at(box(0.014, 0.2, 0.17, 0.008), [0, 0.5, 0.04], [0, 0, -0.14])), asym: true, loose: true, mat: 'plain', glow: 'magic', noAO: true, bone: 'vein', col: '#a98cff', h: 0.0145, tris: 120, cull: false },
    { ...stone, name: 'голова', n: left(sub(0.012, skull, at(ell(0.08, 0.055, 0.07), [0.135, 1.34, 0.37], [0.1, 0.35, 0.42]), at(ell(0.18, 0.045, 0.16), [0, 1.155, 0.34])), 0.01, 1.3), mirror: true, bone: 'head.L', h: 0.0165, facets: 80, bev: 0.011, cull: 0.04, col: tone },
    { ...stone, name: 'челюсть', n: left(at(fell(0.19, 0.075, 0.18, 12, 0.02, 8, 0.3), [0.01, 1.08, 0.28], [0.12, 0, 0]), 0.01, 1.08), mirror: true, bone: 'jaw.L', col: '#7d70b4', h: 0.0145, facets: 30, bev: 0.01, cull: 0.03 },
    { name: 'пасть', n: at(ell(0.15, 0.05, 0.13), [0, 1.145, 0.26]), mat: 'plain', col: MAW, h: 0.018, tris: 60, cull: false, bone: 'head.L', asym: true },
    { name: 'язык', n: at(fell(0.05, 0.024, 0.12, 12, 0.02, 3, 0.25), [0.055, 1.135, 0.36], [0.1, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0115, tris: 50, bone: 'jaw.L', asym: true },
    { ...teeth([[0.05, 1.19, 0.44, 0.055], [0.11, 1.19, 0.41, 0.07], [0.16, 1.185, 0.36, 0.045]]), mirror: true, bone: 'head.L', col: '#e9dcff' },
    { ...teeth([[0.08, 1.115, 0.42, -0.06], [0.14, 1.115, 0.37, -0.075]]), mirror: true, bone: 'jaw.L', col: '#e9dcff' },
    { ...eyes([0.135, 1.34, 0.345], [0.072, 0.045, 0.034], [0.1, 0.35, 0.42]), loose: true, bone: 'head.L' },
    ...horns.map(([p, q, l]): Part => ({ name: 'рога', n: gem(p, q, l, 0.05), mirror: true, mat: 'gem', shine: 0.2, bone: 'head.L', col: tipped(p, q, l), h: 0.0125, tris: 60, wear: 0.012, cull: 0.03 })),
    ...back.map(([p, q, l]): Part => ({ name: 'гребень', n: gem(p, q, l, 0.07), mirror: true, mat: 'gem', shine: 0.2, bone: 'half.L', col: tipped(p, q, l), h: 0.0155, tris: 64, wear: 0.014, cull: 0.03 })),
    { ...stone, name: 'лапы', n: U(0.02, limb(SH, EL, 0.14, 0.1, 6, 0.018), slab([0.5, 1.06, -0.02], [0.2, 0.17, 0.2], [0, 0.4, 0.3], 7), slab(EL, [0.12, 0.12, 0.12], [0.3, 0.2, 0], 4)), mirror: true, col: FUR.limb, h: 0.0165, facets: 56, bev: 0.011, cull: 0.04, skin: chain('half.L', ['arm.L', SH, EL, 0.05], ['fore.L', EL, TIP, 0.05]) },
    // косы: длинный клинок и малый над ним
    { name: 'косы', n: gem(EL, d, V.len(d) * 1.02, 0.13), mirror: true, mat: 'gem', shine: 0.22, bone: 'fore.L', col: tipped(EL, d, V.len(d), '#6a4fc0', '#f0e6ff'), h: 0.0165, tris: 110, wear: 0.014, cull: 0.03 },
    { name: 'шипы', n: U(0, gem(V.mix(EL, TIP, 0.18), [0.35, -0.1, -0.5], 0.34, 0.06), gem(EL, [0.5, 0.6, -0.6], 0.34, 0.065)), mirror: true, mat: 'gem', shine: 0.2, bone: 'fore.L', col: GEM, h: 0.0125, tris: 96, wear: 0.012, cull: 0.03 },
    ...leg(HIP, FOOT, 0.14, 0.085, 1.2).map((p) => (p.name === 'ноги' ? { ...p, ...stone, facets: 40 } : { ...p, col: PALE })),
    { ...stone, name: 'наколенники', n: U(0.01, slab([0.22, 0.32, 0.09], [0.1, 0.1, 0.07], [0.2, 0.3, 0], 3, 9), cone([0.23, 0.33, 0.12], [0.26, 0.42, 0.22], 0.035, 0.008)), mirror: true, col: '#7d70b4', h: 0.0125, tris: 70, wear: 0.02, bone: 'leg.L', cull: 0.03 },
  ];
}
export const oskolok = (elite = false): Defined => define({ kind: 'normal', size: [1.95, 1.86, 0.98], slack: 0.2, tris: 9000, bones: BONES, reach: 1, points: { mouth: [0, 1.15, 0.4], chest: [0, 0.85, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.34 : 0.42, ['когти ног']) : parts()), ...(elite ? [runes(BODY, [0, 0.78, 0], { bone: 'half.L', lod, tris: lod ? 190 : 280 })] : [])] });
export default oskolok();
