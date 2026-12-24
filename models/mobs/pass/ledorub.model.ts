// Ледоруб: сухой верхолаз на длинных ногах. Острый капюшон, очки на лбу, моток верёвки, вместо кистей ледяные клювы.
import type { Defined } from '../../kit/define.ts';
import { at, bez, cut, define, disp, ell, fell, hex, join, limb, M, mirror, node, rope, ss, sub, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, FUR, leg, runes, skeletonOf } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { ice, iced, mug, shard, SNOW } from './snow.ts';

const HIP: V3 = [0.15, 0.66, -0.06], FOOT: V3 = [0.24, 0.1, 0.0], SH: V3 = [0.32, 1.2, 0.1], EL: V3 = [0.62, 1.12, -0.12], HA: V3 = [0.56, 0.92, 0.3], HEAD: V3 = [0, 1.36, 0.36];
export const BONES = skeletonOf([['body', '', [0, 0.72, -0.04]], ['chest', 'body', [0, 0.95, 0.02]], ['head', 'chest', [0, 1.32, 0.26]], ['jaw', 'head', [0, 1.24, 0.42]], ['hood', 'head', [0, 1.5, 0.12]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const BODY = U(0.09, at(fell(0.31, 0.27, 0.27, 20, 0.05, 3, 0.25, true), [0, 1.14, 0.08]), at(fell(0.22, 0.24, 0.2, 18, 0.05, 6, 0.25, true), [0, 0.8, -0.03]));

function parts(lod = 0): Part[] {
  // клюв: рукоять вдоль предплечья, лёд дугой вперёд и вниз, сзади лопатка
  const d = V.norm(V.sub(HA, EL)), tip = V.add(HA, V.mul(d, 0.22)), beak = bez([V.add(tip, [0, 0.12, -0.12]), V.add(tip, [0, 0.16, 0.12]), V.add(tip, [0.01, 0.08, 0.38]), V.add(tip, [0.01, -0.2, 0.52])], 8), crest: readonly (readonly [V3, V3, number])[] = [[[0, 1.3, -0.12], [0, 1, -0.8], 0.4], [[0, 1.1, -0.2], [0, 0.6, -1], 0.36], [[0, 0.9, -0.2], [0, 0.3, -1], 0.28]];
  const hood = sub(0.04, U(0.06, at(fell(0.35, 0.33, 0.33, 20, 0.06, 5, 0.2, true), [0, 1.43, 0.26]), tm(node((x, y, z) => Math.max(Math.hypot(x, z) - 0.24 * (1 - y / 0.6), -y - 0.05) * 0.8, [0, 0.26, 0], 0.45), M.frame([0, 1.5, 0.06], [0, 0.42, -0.9]))), at(ell(0.27, 0.27, 0.3), [0, 1.36, 0.5]));
  return [
    { name: 'тело', n: BODY, asym: true, mat: 'fur', h: 0.0185, facets: 120, bev: 0.013, cull: 0.05, skin: (_x, y) => ['body', 'chest', ss(0.8, 1.05, y)], col: (_x, y) => V.mix(hex(FUR.deep), hex(FUR.high), ss(0.6, 1.3, y)) },
    { name: 'капюшон', n: hood, asym: true, ...cloth, bone: 'hood', col: (_x, y, z) => V.mix(hex('#1f3f70'), hex('#3a6f9c'), ss(1.2, 1.9, y - z * 0.4)), h: 0.0165, tris: 880, wear: 0.03, cull: 0.04 },
    // меховая опушка белым кольцом вокруг морды
    { name: 'опушка', n: disp(at(node((x, y, z) => torus(1, 0.145, 0.19).f(x / 0.29, z / 0.29, y / 0.29) * 0.27, [0, 0, 0], 0.4), [0, 1.37, 0.46], [-0.1, 0, 0]), (x, y) => 0.014 * Math.sin(Math.atan2(x, y - 1.37) * 14), 0.016), asym: true, loose: true, mat: 'fur', bone: 'hood', col: SNOW, h: 0.0155, tris: 440, wear: 0.03, cull: 0.04 },
    ...mug(HEAD, 0.86, { eye: [0.13, 0.05, 0.25, 0.42], teeth: [[0.04, 0.07], [0.12, 0.08]], fangs: [[0.08, 0.08], [0.16, 0.1]] }),
    { name: 'очки', n: U(0.008, mirror(tm(torus(0.082, 0.024, 0.03), M.frame([0.1, 1.6, 0.42], [0.25, 0.5, 1]))), limb([-0.03, 1.61, 0.45], [0.03, 1.61, 0.45], 0.02, 0.02, 5, 0.004)), asym: true, loose: true, mat: 'metal', bone: 'hood', col: '#c98f3a', h: 0.0115, tris: 300, wear: 0.014 },
    { ...ice, name: 'стёкла', n: tm(ell(0.07, 0.022, 0.07), M.frame([0.1, 1.6, 0.42], [0.25, 0.5, 1])), mirror: true, loose: true, bone: 'hood', col: '#8fe0ea', h: 0.0125, tris: 60 },
    { name: 'моток', mesh: join(...[0, 1, 2].map((i) => { const X = M.euler([0.02, 1.04 + i * 0.05, 0.05], [0.1, 0, 0.72]), n = lod ? 9 : 15; return rope(Array.from({ length: n + 1 }, (_, j): V3 => { const a = (j / n) * 6.2832; return M.pt(X, [Math.sin(a) * (0.35 + i * 0.012), 0, Math.cos(a) * (0.35 + i * 0.012)]); }), 5, (_t, a) => [Math.cos(a) * 0.032, Math.sin(a) * 0.032, 1], { closed: true }); })), asym: true, loose: true, mat: 'leather', bone: 'chest', col: '#c9973f' },
    { name: 'пояс', n: at(torus(0.215, 0.04, 0.05), [0, 0.76, -0.03]), asym: true, mat: 'leather', bone: 'body', col: '#5a3626', h: 0.0155, tris: 170, wear: 0.02 },
    ...crest.map(([p, q, l]): Part => ({ ...ice, name: 'гребень', n: shard(p, q, l), asym: true, bone: 'chest', col: iced(p, q, l), h: 0.0135, tris: 70, wear: 0.012, cull: 0.03 })),
    { name: 'рукава', loose: true, n: U(0.02, limb(SH, EL, 0.12, 0.09, 7, 0.02), limb(EL, HA, 0.095, 0.1, 7, 0.02)), mirror: true, ...cloth, col: '#2a4c7c', h: 0.0155, facets: 52, bev: 0.012, cull: 0.04, skin: chain('chest', ['arm.L', SH, EL, 0.06], ['fore.L', EL, HA, 0.05]) },
    { name: 'кулаки', loose: true, n: at(fell(0.085, 0.09, 0.1, 12, 0.02, 3), HA), mirror: true, mat: 'fur', bone: 'fore.L', col: FUR.pale, h: 0.0145, tris: 90, wear: 0.02 },
    { name: 'рукоять', loose: true, n: limb(V.add(HA, V.mul(d, -0.16)), V.add(tip, V.mul(d, 0.05)), 0.036, 0.04, 6, 0.008), mirror: true, mat: 'wood', bone: 'fore.L', col: '#8a5d3b', h: 0.0135, tris: 70, wear: 0.02 },
    { ...ice, name: 'клюв', loose: true, n: U(0.01, tube(beak, [0.05, 0.075, 0.085, 0.08, 0.07, 0.056, 0.042, 0.026, 0.008], 0.02), shard(V.add(tip, [0, 0.1, -0.08]), [0, 0.35, -1], 0.24, 0.055)), mirror: true, bone: 'fore.L', col: (x, y, z) => V.mix(hex('#2f6fa8'), hex('#bfe0f2'), ss(tip[2] + 0.05, tip[2] + 0.5, z) + 0 * (x + y)), h: 0.0135, tris: 260, wear: 0.014, cull: 0.02 },
    ...leg(HIP, FOOT, 0.13, 0.08, 1.15).map((p) => (p.name === 'когти ног' ? { ...p, ...ice, h: 0.0075, tris: 110, col: '#9cc6e0' } : p)),
    { name: 'обмотки', n: U(0.004, [0.2, 0.28, 0.36].map((y, i) => at(torus(0.098 + i * 0.006, 0.022, 0.026), [FOOT[0] - (y - 0.1) * 0.16, y, -(y - 0.1) * 0.1]))), mirror: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'leg.L', col: '#a7b0c4', h: 0.0125, tris: 170, wear: 0.014 },
    { name: 'бахрома', n: cut(0.01, at(fell(0.29, 0.2, 0.24, 16, 0.03, 8, 0.35, true), [0, 0.72, -0.03]), [[0, 1, 0, 0.75]]), asym: true, tuck: true, ...cloth, bone: 'body', col: '#2c4f7c', h: 0.0185, tris: 210, wear: 0.03 },
  ];
}
export const ledorub = (elite = false): Defined => define({ kind: 'normal', size: [1.45, 1.85, 1.55], slack: 0.3, tris: 9000, bones: BONES, reach: 1.1, points: { mouth: [0, 1.25, 0.6], chest: [0, 1.05, 0.25] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(1), elite ? 0.32 : 0.4, ['когти ног', 'обмотки', 'стёкла']) : parts()), ...(elite ? [runes(BODY, [0, 1.0, 0.03], { bone: 'chest', lod, tris: lod ? 160 : 230 })] : [])] });
export default ledorub();
