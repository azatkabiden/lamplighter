// Blizzard: a snow spinning top. A funnel of drift instead of legs, sleeves and hair carried by the wind, a crown of ice.
import type { Defined } from '../../kit/define.ts';
import { at, define, ell, fell, hex, join, limb, M, node, ss, strip, tm, torus, U, V, type Mesh, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, FUR, runes, skeletonOf } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { ICE, ice, iced, mug, shard, SNOW } from './snow.ts';

const SH: V3 = [0.27, 1.22, 0.02], EL: V3 = [0.58, 1.12, 0.06], HA: V3 = [0.82, 0.98, 0.26], HEAD: V3 = [0, 1.52, 0.1];
export const BONES = skeletonOf([['body', '', [0, 0.95, 0]], ['head', 'body', [0, 1.38, 0.04]], ['jaw', 'head', [0, 1.42, 0.16]], ['crown', 'head', [0, 1.68, 0.02]], ['hair', 'head', [0, 1.55, -0.16]], ['swirl', 'body', [0, 0.8, 0]], ['tail', 'swirl', [0, 0.42, 0]], ['ring', 'body', [0, 0.72, 0]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL]]);
const TORSO = U(0.07, at(fell(0.26, 0.24, 0.2, 20, 0.05, 3, 0.2, true), [0, 1.14, 0]), at(fell(0.19, 0.2, 0.17, 16, 0.04, 6, 0.2, true), [0, 0.92, 0]));
/** Funnel radius at height y. */
const wide = (y: number): number => 0.03 + 0.31 * ss(-0.05, 0.74, y) ** 1.6 - 0.14 * ss(0.74, 1.02, y);

function parts(): Part[] {
  const cone = node((x, y, z) => { const a = Math.atan2(x, z), r = wide(y) + 0.05 * ss(0, 0.45, y) * Math.sin(a * 4 + y * 10); return Math.max((Math.hypot(x, z) - r) * 0.7, -y, y - 1.0); }, [0, 0.5, 0], 0.72);
  // drift: ragged ribbons wind around the funnel
  const wind = (k: number, r: number, y: number, w: number): Mesh => strip(Array.from({ length: 9 }, (_, i): V3 => { const t = i / 8, a = k + t * 2.7, q = r * (0.8 + 0.25 * t); return [Math.sin(a) * q, y + t * 0.24 + 0.03 * Math.sin(t * 9 + k), Math.cos(a) * q]; }), w, [0, 1, 0], { prof: (t) => Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.95)) * (0.8 + 0.2 * Math.sin(t * 17)), fold: 0.3, ao: 0.9 });
  const lockOf = (a: number, l: number, w: number, y: number): Mesh => { const s: V3 = [Math.sin(a), 0, -Math.abs(Math.cos(a))]; return strip([[0, 0], [0.35, 0.1], [0.7, 0.04], [1, 0.2]].map(([t, h]) => [s[0] * (0.16 + t * l * 0.75), y + h * l, -0.08 + s[2] * (0.1 + t * l)]), w, [s[0] * 0.3, 1, 0.2], { prof: (t) => [0.6, 1, 0.75, 0.05][Math.round(t * 3)], fold: 0.35, ao: 0.7 }); };
  const crown: readonly (readonly [V3, V3, number])[] = [[[0, 1.74, 0.16], [0, 1, 0.12], 0.44], [[0.13, 1.71, 0.12], [0.4, 1, 0.05], 0.36], [[0.19, 1.66, 0.04], [0.9, 0.9, -0.1], 0.32]];
  const sleeve = strip([V.mix(EL, HA, 0.1), V.add(V.mix(EL, HA, 0.6), [0, -0.12, -0.06]), V.add(HA, [0.02, -0.36, -0.2]), V.add(HA, [0.06, -0.62, -0.42])], 0.14, [0.6, 0.3, -0.5], { prof: (t) => [0.6, 1, 0.8, 0.1][Math.round(t * 3)], fold: 0.3, ao: 0.8 });
  const skirtTone = (_x: number, y: number): V3 => V.mix(V.mix(hex('#a9c4e4'), hex('#4d6cb4'), ss(0.0, 0.5, y)), hex('#4a3f86'), ss(0.5, 0.95, y));
  return [
    { name: 'chest', n: TORSO, asym: true, mat: 'fur', bone: 'body', h: 0.0175, facets: 130, bev: 0.012, cull: 0.05, col: (_x, y) => V.mix(hex(FUR.low), hex(FUR.high), ss(0.8, 1.3, y)) },
    { name: 'funnel', n: cone, asym: true, ...cloth, h: 0.0205, tris: 1500, wear: 0.04, cull: 0.05, col: skirtTone, skin: (_x, y) => (y < 0.5 ? ['tail', 'swirl', ss(0.15, 0.5, y)] : ['swirl', 'body', ss(0.7, 0.98, y)]) },
    { name: 'drift', mesh: join(wind(0.4, 0.56, 0.52, 0.1), wind(3.4, 0.58, 0.46, 0.11), wind(1.9, 0.42, 0.26, 0.09), wind(5.0, 0.42, 0.22, 0.09), wind(0.2, 0.28, 0.03, 0.07), wind(3.3, 0.28, 0.05, 0.07)), asym: true, loose: true, mat: 'leaf', bone: 'ring', col: (_x, y) => V.mix(hex('#c3d3ea'), hex('#6f8fcc'), ss(0.05, 0.75, y)) },
    { name: 'collar', n: U(0.02, [0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i / 8) * 6.2832 + 0.39; return at(fell(0.12, 0.09, 0.12, 12, 0.03, i + 2, 0.2), [Math.sin(a) * 0.2, 1.32 + 0.03 * Math.cos(i * 2), Math.cos(a) * 0.17]); })), asym: true, mat: 'plain', bone: 'body', col: SNOW, h: 0.0175, tris: 420, wear: 0.03, cull: 0.04 },
    ...mug(HEAD, 0.82, { wide: 0.92, tall: 1.05, eye: [0.13, 0.04, 0.24, -0.28], high: '#9184cc', teeth: [[0.05, 0.06]], fangs: [[0.12, 0.08]], mat: 'skin' }),
    ...crown.flatMap(([p, q, l], i): Part[] => [{ ...ice, name: 'rim crown', loose: true, n: shard(p, q, l, 0.05), mirror: i > 0, asym: !i, bone: 'crown', col: iced(p, q, l), h: 0.0125, tris: 64, wear: 0.012, cull: 0.03 }]),
    { ...ice, name: 'hoop', n: at(torus(0.215, 0.03, 0.035), [0, 1.66, 0.05], [0.12, 0, 0]), asym: true, bone: 'crown', col: ICE, h: 0.0145, tris: 180, wear: 0.012 },
    { name: 'hair', mesh: join(lockOf(0.0, 0.7, 0.13, 1.62), lockOf(0.55, 0.62, 0.13, 1.56), lockOf(-0.55, 0.62, 0.13, 1.56), lockOf(1.05, 0.5, 0.11, 1.47), lockOf(-1.05, 0.5, 0.11, 1.47), lockOf(0.28, 0.6, 0.12, 1.42), lockOf(-0.28, 0.6, 0.12, 1.42)), asym: true, loose: true, mat: 'leaf', bone: 'hair', col: (_x, _y, z) => V.mix(hex(SNOW), hex('#5674bc'), ss(-0.2, -0.75, z)) },
    { name: 'sleeves', n: U(0.02, limb(SH, EL, 0.095, 0.09, 7, 0.02), limb(EL, V.mix(EL, HA, 0.7), 0.09, 0.125, 7, 0.02)), mirror: true, ...cloth, col: '#5a6cb4', h: 0.0155, facets: 46, bev: 0.011, cull: 0.04, skin: chain('body', ['arm.L', SH, EL, 0.06], ['fore.L', EL, HA, 0.05]) },
    { name: 'drapes', mesh: sleeve, mirror: true, loose: true, mat: 'leaf', bone: 'fore.L', col: (_x, y) => V.mix(hex('#a9c4e4'), hex('#5674bc'), ss(0.4, 1.05, y)) },
    { name: 'hands', n: U(0.012, at(fell(0.075, 0.06, 0.08, 12, 0.02, 3), HA), [-1, 0, 1].map((k) => limb(V.add(HA, [0.02 + k * 0.03, 0.01, 0.05]), V.add(HA, [0.05 + k * 0.075, 0.03 - Math.abs(k) * 0.02, 0.21]), 0.028, 0.01, 5, 0.005))), mirror: true, loose: true, mat: 'skin', bone: 'fore.L', col: '#a99ddc', h: 0.0115, tris: 190, wear: 0.014, cull: 0.02 },
    { name: 'heart', n: tm(U(0, shard([0, 0, 0], [0, 1, 0], 0.17, 0.05), shard([0, 0, 0], [0, -1, 0], 0.17, 0.05)), M.euler([0, 1.14, 0.2])), asym: true, loose: true, mat: 'plain', glow: 'spot', noAO: true, bone: 'body', col: '#7fe6ff', h: 0.0115, tris: 70, cull: false },
    { name: 'tail', n: at(ell(0.05, 0.09, 0.05), [0, 0.06, 0]), asym: true, mat: 'plain', bone: 'tail', col: SNOW, h: 0.0145, tris: 50 },
  ];
}
export const blizzard = (elite = false): Defined => define({ kind: 'normal', size: [2.0, 2.15, 1.5], slack: 0.35, tris: 9000, bones: BONES, reach: 0.9, points: { mouth: [0, 1.38, 0.3], chest: [0, 1.1, 0.2] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.28 : 0.36, ['hoop']) : parts()), ...(elite ? [runes(TORSO, [0, 1.05, 0], { bone: 'body', lod, tris: lod ? 160 : 260, w: 0.028 })] : [])] });
export default blizzard();
