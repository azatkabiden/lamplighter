// A singer of The Choir: a bell-shaped cassock, starched collar, round singing mouth. Behind the head a fan of crystal organ pipes, sheet music in hands.
import { at, box, cut, define, ell, fell, hex, join, limb, M, mirror, node, sheet, ss, strip, sub, tm, torus, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, MAW, skeletonOf, TONGUE } from '../common/beast.ts';
import { cloth, PALE } from './rocks.ts';

const SH: V3 = [0.36, 1.12, 0.04], EL: V3 = [0.56, 0.86, 0.12], HA: V3 = [0.3, 0.9, 0.52], HEAD: V3 = [0, 1.32, 0.04], BOOK: V3 = [0, 0.92, 0.6];
export const BONES = skeletonOf([['body', '', [0, 0.3, 0]], ['chest', 'body', [0, 0.8, 0]], ['head', 'chest', HEAD], ['jaw', 'head', [0, 1.42, 0.2]], ['pipes', 'chest', [0, 1.1, -0.24]], ['book', 'chest', BOOK], ['hem', 'body', [0, 0.45, 0]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL]]);
/** Seven pipes in a fan: angle, length. The middle one is longer. */
const PIPES = [0, 1, 2, 3, 4, 5, 6].map((i) => { const k = i - 3, a = k * 0.3; return { a, l: 1.22 - Math.abs(k) * 0.17, r: 0.075 - Math.abs(k) * 0.006 }; });

function parts(): Part[] {
  const robe = node((x, y, z) => { const a = Math.atan2(x, z), r = 0.5 - 0.22 * ss(0.05, 0.95, y) + 0.02 * ss(0.9, 0.2, y) * Math.sin(a * 11), q = Math.hypot(x, z * 1.05); return Math.max((q - r) * 0.85, y - 1.26 + q * 0.5, 0.02 + 0.03 * Math.sin(a * 5.5) - y); }, [0, 0.62, 0], 0.9);
  const skull = U(0.05, at(fell(0.3, 0.3, 0.28, 24, 0.05, 6, 0.2, true), [0, 1.6, 0.06]), at(fell(0.22, 0.16, 0.16, 14, 0.035, 4, 0.2, true), [0, 1.5, 0.22]));
  const ruff = join(...[0, 1].map((k) => sheet((u, v) => { const a = u * Math.PI * 2, w = Math.sin(a * 13) * (k ? 1 : -1), r = 0.15 + v * (0.3 - k * 0.05); return [Math.sin(a) * r, 1.31 + k * 0.05 + 0.035 * w * v - 0.05 * v, 0.03 + Math.cos(a) * r, 0.75 + 0.25 * v]; }, 52, 2, { closed: true, hem: 0 })));
  const dir = (a: number): V3 => V.norm([Math.sin(a), Math.cos(a), -0.2]), root = (a: number): V3 => [Math.sin(a) * 0.12, 1.12 + Math.cos(a) * 0.1, -0.26];
  const BX = M.euler(BOOK, [0.55, 0, 0]), robeTone = (_x: number, y: number): V3 => V.mix(hex('#3a2a62'), hex('#6a4f9e'), ss(0.1, 1.2, y));
  return [
    { name: 'cassock', n: robe, asym: true, ...cloth, h: 0.0265, tris: 1500, wear: 0.05, cull: 0.07, col: robeTone, skin: (_x, y) => (y < 0.5 ? ['hem', 'body', ss(0.5, 0.15, y)] : ['chest', 'body', ss(0.55, 0.95, y)]) },
    { name: 'border', n: node((x, y, z) => { const a = Math.atan2(x, z), q = Math.hypot(x, z * 1.05), r = 0.505 + 0.02 * Math.sin(a * 11); return Math.max(Math.abs(q - r) - 0.022, Math.abs(y - 0.09 - 0.03 * Math.sin(a * 5.5)) - 0.045); }, [0, 0.09, 0], 0.58), asym: true, loose: true, ...cloth, bone: 'hem', col: '#d9a441', h: 0.0165, tris: 520, wear: 0.02 },
    { name: 'ribbon', mesh: join(...[1, -1].map((k) => strip([[k * 0.13, 1.24, 0.25], [k * 0.14, 0.9, 0.34], [k * 0.15, 0.6, 0.44], [k * 0.16, 0.3, 0.53]], 0.055, [0, 0.2, 1], { prof: () => 1, fold: 0.1, ao: 0.9 }))), asym: true, loose: true, mat: 'cloth', paint: cloth.paint, col: '#d9a441', skin: (_x, y) => ['chest', 'body', ss(0.5, 0.9, y)] },
    { name: 'ruff', mesh: ruff, asym: true, loose: true, tuck: true, mat: 'cloth', bone: 'chest', col: '#efe9f6' },
    { name: 'head', n: sub(0.02, skull, mirror(at(ell(0.085, 0.065, 0.07), [0.13, 1.67, 0.31], [-0.05, 0.35, -0.35])), at(ell(0.12, 0.11, 0.2), [0, 1.47, 0.33])), asym: true, mat: 'skin', bone: 'head', h: 0.0185, facets: 170, bev: 0.013, cull: 0.05, col: (_x, y) => V.mix(hex('#6a5ca4'), hex('#8f82c8'), ss(1.35, 1.85, y)) },
    // round mouth: lips as a ring, dark inside with a tongue
    { name: 'lips', n: U(0.01, at(torus(0.112, 0.034, 0.034), [0, 1.47, 0.36], [1.5, 0, 0])), asym: true, mat: 'skin', bone: 'jaw', col: '#b0628f', h: 0.0125, tris: 230, wear: 0.02, cull: 0.02 },
    { name: 'maw', n: at(ell(0.11, 0.1, 0.1), [0, 1.47, 0.27]), mat: 'plain', col: MAW, h: 0.018, tris: 70, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.06, 0.03, 0.08, 12, 0.02, 3, 0.25, true), [0, 1.41, 0.33]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0115, tris: 50, bone: 'jaw' },
    { name: 'teeth', n: U(0, [0.035, -0.035].map((x) => at(box(0.026, 0.032, 0.014, 0.008), [x, 1.555, 0.355]))), mat: 'horn', col: '#efe6c8', h: 0.0095, tris: 70, wear: 0.01, cull: 0.01, bone: 'head', asym: true, loose: true },
    { name: 'eyes', n: at(ell(0.076, 0.056, 0.036), [0.13, 1.67, 0.285], [-0.05, 0.35, -0.35]), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, loose: true, h: 0.0125, tris: 90, bone: 'head', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - 0.13, y - 1.67) / 0.076)) },
    // choirboy cap
    { name: 'little cap', n: cut(0.02, U(0.02, at(ell(0.3, 0.26, 0.28), [0, 1.68, 0.03]), at(fell(0.07, 0.06, 0.07, 10, 0.02, 3), [0, 1.95, 0.02])), [[0, -1, 0.35, -1.7]]), asym: true, ...cloth, bone: 'head', col: '#8f2f4a', h: 0.0195, tris: 300, wear: 0.03, cull: 0.04 },
    ...PIPES.map(({ a, l, r }): Part => { const p = root(a), d = dir(a), X = M.frame(p, d), end = V.add(p, V.mul(d, l)); return { name: 'pipes', n: tm(sub(0.006, U(0.01, limb([0, 0, 0], [0, l, 0], r * 0.62, r, 8, 0.01), at(torus(r * 0.98, 0.018, 0.026), [0, l - 0.03, 0])), at(ell(r * 0.72, 0.12, r * 0.72), [0, l + 0.02, 0])), X), X, asym: true, loose: true, mat: 'gem', shine: 0.05, bone: 'pipes', h: 0.0155, tris: 190, wear: 0.02, cull: 0.03, col: (x, y, z) => V.mix(hex('#6a4fc0'), hex(PALE), ss(0.2, 1, V.dot(V.sub([x, y, z], p), d) / V.len(V.sub(end, p)))) }; }),
    { name: 'pipe hoop', loose: true, n: U(0.008, PIPES.slice(1).map((q, i) => { const f = (o: typeof q): V3 => V.add(root(o.a), V.mul(dir(o.a), 0.5)); return limb(V.add(f(PIPES[i]), [0, 0, 0.055]), V.add(f(q), [0, 0, 0.055]), 0.034, 0.034, 5, 0.008); })), asym: true, mat: 'metal', bone: 'pipes', col: '#dba23d', h: 0.0145, tris: 230, wear: 0.02 },
    { name: 'sleeves', loose: true, n: U(0.03, limb(SH, EL, 0.13, 0.13, 7, 0.02), limb(EL, V.mix(EL, HA, 0.72), 0.12, 0.17, 8, 0.02)), mirror: true, ...cloth, col: '#5b438e', h: 0.0185, facets: 54, bev: 0.013, cull: 0.04, skin: chain('chest', ['arm.L', SH, EL, 0.06], ['fore.L', EL, HA, 0.05]) },
    { name: 'shirt cuffs', loose: true, n: tm(torus(0.155, 0.028, 0.028), M.frame(V.mix(EL, HA, 0.72), V.sub(HA, EL))), mirror: true, ...cloth, bone: 'fore.L', col: '#efe9f6', h: 0.0145, tris: 130, wear: 0.02 },
    { name: 'palms', loose: true, n: U(0.012, at(fell(0.075, 0.06, 0.08, 12, 0.02, 3), HA), [-1, 0, 1].map((k) => limb(V.add(HA, [-0.03, k * 0.03, 0.03]), V.add(HA, [-0.12, k * 0.045 + 0.02, 0.09]), 0.026, 0.015, 5, 0.005))), mirror: true, mat: 'skin', bone: 'fore.L', col: '#8f82c8', h: 0.0115, tris: 170, wear: 0.014, cull: 0.02 },
    { name: 'notes', n: tm(U(0.006, [1, -1].map((k) => at(box(0.15, 0.02, 0.2, 0.012), [k * 0.145, 0.02, 0], [0, 0, k * 0.2]))), BX), X: BX, asym: true, loose: true, mat: 'plain', bone: 'book', col: '#f2e6c4', h: 0.0135, tris: 170, wear: 0.02 },
    { name: 'muntins', n: tm(U(0.006, [1, -1].map((k) => at(box(0.17, 0.016, 0.22, 0.01), [k * 0.155, -0.018, 0], [0, 0, k * 0.2]))), BX), X: BX, asym: true, loose: true, mat: 'leather', bone: 'book', col: '#8f2f4a', h: 0.0135, tris: 170, wear: 0.02 },
    { name: 'stitching', n: tm(U(0, [1, -1].flatMap((k) => [-0.11, 0, 0.11].map((z) => at(box(0.1, 0.008, 0.011, 0.003), [k * 0.145, 0.047, z], [0, 0, k * 0.2])))), BX), asym: true, loose: true, mat: 'plain', bone: 'book', glow: 'magic', noAO: true, col: '#b79bff', h: 0.0078, tris: 150, cull: false },
  ];
}
export default define({ kind: 'boss', size: [1.4, 2.4, 1.25], slack: 0.3, tris: 12000, bones: BONES, reach: 1, points: { mouth: [0, 1.47, 0.4], chest: [0, 1, 0.3] }, options: { ground: 0, symmetric: true, ao: 1.2 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.44, ['stitching', 'teeth']) : parts()) });
