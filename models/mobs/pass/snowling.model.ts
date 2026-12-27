// Snowling: a snowdrift that grew paws. Eyes peer from under a snow cap, a carrot sticks out, shovel mittens for hands.
import type { Defined } from '../../kit/define.ts';
import { at, cone, define, ell, fell, hex, limb, ss, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, FUR, leg, runes, skeletonOf } from '../common/beast.ts';
import { CARROT, drift, ice, iced, mitt, mug, shard, SNOW, snowTone } from './snow.ts';

const HIP: V3 = [0.22, 0.32, 0], FOOT: V3 = [0.29, 0.1, 0.02], SH: V3 = [0.42, 0.84, 0.08], EL: V3 = [0.7, 0.62, 0.1], HA: V3 = [0.68, 0.38, 0.36], HEAD: V3 = [0, 0.86, 0.3];
export const BONES = skeletonOf([['body', '', [0, 0.45, 0]], ['drift', 'body', [0, 0.8, -0.2]], ['head', 'body', HEAD], ['jaw', 'head', [0, 0.76, 0.38]], ['cap', 'head', [0, 1.1, 0.28]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const BODY = U(0.1, at(fell(0.46, 0.42, 0.42, 26, 0.07, 3, 0.2, true), [0, 0.56, 0.02]), at(fell(0.36, 0.26, 0.28, 20, 0.05, 6, 0.2, true), [0, 0.86, 0.02]));

function parts(): Part[] {
  const d = V.norm(V.sub(HA, EL)), horns: readonly (readonly [V3, V3, number])[] = [[[0.24, 1.16, 0.22], [0.9, 0.7, -0.1], 0.36], [[0.33, 1.08, 0.16], [1, 0.1, -0.2], 0.24]];
  const back: readonly (readonly [V3, V3, number])[] = [[[0.1, 1.3, -0.32], [0.2, 1, -0.5], 0.42], [[0.34, 1.08, -0.4], [0.7, 0.8, -0.7], 0.36], [[0.2, 0.84, -0.58], [0.4, 0.3, -1], 0.3]];
  return [
    { name: 'body', n: BODY, asym: true, mat: 'fur', bone: 'body', h: 0.0205, facets: 170, bev: 0.015, cull: 0.06, col: (_x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.3, 1.0, y)), hex('#a79fd2'), ss(0.26, 0.44, z) * ss(0.85, 0.6, y) * 0.7) },
    // drift-like hump: why it is mistaken for a pile of snow
    { name: 'snowdrift', n: drift([[0, 0.98, -0.24, 0.5, 0.36, 0.4], [0, 1.2, -0.16, 0.34, 0.24, 0.3], [0, 0.72, -0.36, 0.42, 0.3, 0.26]]), asym: true, mat: 'plain', bone: 'drift', h: 0.0215, tris: 900, wear: 0.05, cull: 0.06, col: snowTone(0.5, 1.15) },
    ...back.map(([p, q, l]): Part => ({ ...ice, name: 'crest', n: shard(p, q, l), mirror: true, bone: 'drift', col: iced(p, q, l), h: 0.0145, tris: 60, wear: 0.012, cull: 0.03 })),
    ...mug(HEAD, 1.05, { wide: 1.1, eye: [0.13, 0.05, 0.25, -0.2], fangs: [[0.13, 0.1]] }),
    { name: 'beanie', n: drift([[0, 1.1, 0.26, 0.4, 0.13, 0.35], [0, 1.2, 0.2, 0.28, 0.14, 0.26]], 0.05), asym: true, mat: 'plain', bone: 'cap', h: 0.0185, tris: 480, wear: 0.04, cull: 0.05, col: snowTone(1.0, 1.24) },
    ...horns.map(([p, q, l]): Part => ({ ...ice, name: 'antlers', n: shard(p, q, l), mirror: true, bone: 'cap', col: iced(p, q, l), h: 0.0135, tris: 60, wear: 0.012, cull: 0.03 })),
    { name: 'carrot', n: U(0, cone([0, 0.86, 0.56], [0.03, 0.83, 0.93], 0.066, 0.012)), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'head', col: (x, y, z) => V.mix(hex('#c4581f'), hex(CARROT), 0.5 + 0.5 * Math.sin(z * 60) + 0 * (x + y)), h: 0.0135, tris: 90, wear: 0.016 },
    { name: 'coals', n: U(0, ([[0.02, 0.66, 0.42], [-0.02, 0.5, 0.45], [0.02, 0.34, 0.41]] as const).map((p) => at(fell(0.05, 0.05, 0.035, 9, 0.012, 3), [p[0], p[1], p[2]]))), asym: true, loose: true, mat: 'stone', moss: 0, bone: 'body', col: '#2a2440', h: 0.0125, tris: 100, wear: 0.02, cull: 0.02 },
    { name: 'paws', n: U(0.03, limb(SH, EL, 0.14, 0.11, 7, 0.02), limb(EL, HA, 0.12, 0.12, 7, 0.02)), mirror: true, mat: 'fur', col: FUR.limb, h: 0.0175, facets: 48, bev: 0.012, cull: 0.05, skin: chain('body', ['arm.L', SH, EL, 0.07], ['fore.L', EL, HA, 0.05]) },
    { name: 'mittens', n: mitt(V.add(HA, V.mul(d, 0.08)), d, 0.21), mirror: true, mat: 'plain', bone: 'fore.L', col: snowTone(0.1, 0.44), h: 0.0185, tris: 330, wear: 0.03, cull: 0.05 },
    { ...ice, name: 'mitten claws', n: U(0, [-1, 0, 1].map((k) => shard(V.add(HA, [k * 0.09, -0.12, 0.2]), [k * 0.25, -0.5, 1], 0.2, 0.035))), mirror: true, bone: 'fore.L', col: '#9cc6e0', h: 0.0115, tris: 130, wear: 0.012, cull: 0.02 },
    { name: 'shirt cuffs', n: at(ell(0.17, 0.09, 0.17), V.mix(EL, HA, 0.72), [0.9, 0, 0]), mirror: true, mat: 'plain', bone: 'fore.L', col: SNOW, h: 0.0185, tris: 90, wear: 0.03 },
    ...leg(HIP, FOOT, 0.17, 0.12, 1.35).map((p) => (p.name === 'leg claws' ? { ...p, ...ice, col: '#9cc6e0' } : p)),
    { ...ice, name: 'icicles', n: U(0.02, ([[0.36, 0.66, -0.3, 0.26], [0.44, 0.76, -0.14, 0.3], [0.22, 0.56, -0.5, 0.24]] as const).map(([x, y, z, l]) => cone([x, y, z], [x * 1.03, y - l, z * 1.02], 0.042, 0.008))), mirror: true, loose: true, bone: 'drift', col: '#8fbede', h: 0.0125, tris: 130, wear: 0.012, cull: 0.02 },
  ];
}
export const snowling = (elite = false): Defined => define({ kind: 'normal', size: [1.75, 1.7, 1.75], slack: 0.3, tris: 9000, bones: BONES, reach: 0.9, points: { mouth: [0, 0.74, 0.55], chest: [0, 0.6, 0.3] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.23 : 0.39, ['leg claws', 'coals']) : parts()), ...(elite ? [runes(U(0.05, BODY, drift([[0, 0.98, -0.24, 0.5, 0.36, 0.4], [0, 1.2, -0.16, 0.34, 0.24, 0.3], [0, 0.72, -0.36, 0.42, 0.3, 0.26]])), [0, 0.8, -0.08], { bone: 'drift', lod, w: 0.042, tris: lod ? 260 : 330 })] : [])] });
export default snowling();
