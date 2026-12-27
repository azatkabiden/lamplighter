// Bushling: a walking bush. Sleeps as a clump of leaves, wakes: from under the leaves a face and two long arms with sickle thorns.
import type { Defined } from '../../kit/define.ts';
import { at, bez, cone, define, disp, ell, fell, hex, limb, mirror, simpler, ss, sub, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, eyes, FUR, furTone, leg, MAW, skeletonOf, teeth, TONGUE, runes } from '../common/beast.ts';
import { foliage } from './leaves.ts';

const HIP: V3 = [0.18, 0.36, -0.06], FOOT: V3 = [0.24, 0.1, -0.02], SH: V3 = [0.36, 0.72, 0.1], EL: V3 = [0.72, 0.82, 0.12], HA: V3 = [0.78, 0.46, 0.42];
export const BONES = skeletonOf([['body', '', [0, 0.44, 0]], ['head', 'body', [0, 0.7, 0.12]], ['jaw', 'head', [0, 0.56, 0.2]], ['bush', 'body', [0, 0.72, -0.08]], ['twig.L', 'bush', [0.16, 1.16, 0]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
const C: V3 = [0, 0.78, -0.1];

function parts(lod: number): Part[] {
  const core = U(0.07, at(fell(0.36, 0.36, 0.34, 22, 0.05, 3, 0.25, true), [0, 0.6, -0.06])), skull = U(0.05, at(fell(0.28, 0.24, 0.26, 20, 0.045, 6, 0.2, true), [0, 0.76, 0.2]), mirror(cone([0.05, 0.86, 0.44], [0.24, 0.94, 0.32], 0.055, 0.045)));
  const n = lod ? 60 : 150, l = lod ? 0.34 : 0.235;
  // sickle: a curved thorn from the arm
  const hook = tube(bez([HA, [0.84, 0.3, 0.6], [0.74, 0.3, 0.84], [0.56, 0.42, 0.92]], 7), [0.06, 0.058, 0.052, 0.045, 0.036, 0.026, 0.016, 0.005], 0.01), thorn = cone([0.74, 0.5, 0.36], [0.92, 0.56, 0.44], 0.04, 0.005);
  const twig = U(0.012, tube(bez([[0.14, 1.1, -0.02], [0.2, 1.3, 0], [0.34, 1.36, 0.02], [0.4, 1.58, 0.06]], 6), [0.045, 0.04, 0.034, 0.028, 0.023, 0.017, 0.009]), tube([[0.26, 1.33, 0.01], [0.2, 1.46, 0.05], [0.22, 1.58, 0.08]], [0.028, 0.02, 0.009]), tube([[0.34, 1.42, 0.03], [0.46, 1.46, 0.0], [0.54, 1.56, -0.02]], [0.026, 0.018, 0.009]));
  const list: Part[] = [
    { name: 'body', n: core, asym: true, mat: 'fur', bone: 'body', h: 0.0205, facets: 110, bev: 0.014, cull: 0.06, col: furTone(0.3, 0.9) },
    { name: 'head', n: sub(0.02, skull, mirror(at(ell(0.092, 0.066, 0.07), [0.135, 0.8, 0.45], [0.05, 0.36, 0.44])), at(ell(0.19, 0.06, 0.16), [0, 0.585, 0.42])), asym: true, mat: 'fur', bone: 'head', h: 0.017, facets: 180, bev: 0.013, cull: 0.05, col: furTone(0.55, 1, '#54468c', '#6d5aa6') },
    { name: 'jaw', n: at(fell(0.21, 0.09, 0.2, 16, 0.03, 8, 0.2, true), [0, 0.53, 0.28]), asym: true, mat: 'fur', bone: 'jaw', col: FUR.pale, h: 0.0165, facets: 56, bev: 0.012, cull: 0.04 },
    { name: 'maw', n: at(ell(0.18, 0.07, 0.14), [0, 0.6, 0.28]), mat: 'plain', col: MAW, h: 0.02, tris: 70, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.08, 0.03, 0.12, 12, 0.02, 3, 0.25, true), [0, 0.6, 0.36], [0.2, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.014, tris: 60, bone: 'jaw' },
    { ...teeth([[0.035, 0.635, 0.465, 0.06], [0.1, 0.64, 0.445, 0.085], [0.16, 0.65, 0.4, 0.055]]), mirror: true, bone: 'head' },
    { ...teeth([[0.065, 0.575, 0.45, -0.07], [0.14, 0.575, 0.41, -0.1]]), mirror: true, bone: 'jaw' },
    { ...eyes([0.135, 0.8, 0.43], [0.082, 0.053, 0.036], [0.05, 0.36, 0.44]), bone: 'head' },
    { name: 'arms', n: U(0.03, limb(SH, EL, 0.085, 0.06, 7, 0.02), limb(EL, HA, 0.066, 0.05, 7, 0.02), at(fell(0.075, 0.075, 0.075, 12, 0.02, 2), EL)), mirror: true, mat: 'wood', col: '#5d4738', h: 0.0155, tris: 250, wear: 0.024, cull: 0.05, skin: chain('body', ['arm.L', SH, EL, 0.05], ['fore.L', EL, HA, 0.05]) },
    { name: 'sickles', n: U(0.012, hook, thorn), mirror: true, mat: 'horn', col: (x, y, z) => V.mix(hex('#6d5340'), hex('#efe6c8'), ss(0.45, 0.8, z) + 0 * (x + y)), h: 0.0115, tris: 220, wear: 0.018, bone: 'fore.L' },
    { name: 'antler branches', n: disp(twig, (x, y) => 0.003 * Math.sin(y * 30 + x * 20), 0.005), mirror: true, mat: 'wood', col: '#a58561', h: 0.0105, tris: 390, wear: 0.018, bone: 'twig.L' },
    ...leg(HIP, FOOT, 0.12, 0.075, 1.2),
    // the top layer moves with bone bush: it hops when it wakes
    foliage(C, [0.45, 0.42, 0.42], n, l, 5, '#3f7a35', { bone: 'bush', skip: (d) => d[2] > 0.5 && d[1] < 0.62 }),
    foliage([0, 0.6, -0.12], [0.42, 0.34, 0.4], n * 0.62, l * 1.1, 9, '#2f6a3a', { bone: 'body', skip: (d) => d[2] > 0.35 }),
    foliage([0.42, 0.76, 0.08], [0.13, 0.11, 0.13], n * 0.14, l * 0.8, 3, '#568f3a', { bone: 'arm.L', mirror: true, asym: undefined }),
    { name: 'berries', n: U(0.01, ([[0.3, 1.08, 0.12], [0.36, 1.03, 0.16], [0.31, 1.0, 0.2], [-0.24, 1.14, -0.1], [-0.3, 1.1, -0.05], [0.05, 1.17, 0.2], [-0.42, 0.86, 0.1]] as const).map(([x, y, z], i) => at(ell(0.042, 0.042, 0.042), [x * 1.06, y + 0.045, z * 1.06 - 0.02 + 0.001 * i]))), asym: true, mat: 'plain', col: '#d8433a', h: 0.0105, tris: 230, cull: false, bone: 'bush', loose: true },
  ];
  return lod ? simpler(list, 0.4, ['leg claws']) : list;
}
export const bushling = (elite = false): Defined => define({ kind: 'normal', size: [1.78, 1.6, 1.62], slack: 0.16, tris: 9000, bones: BONES, reach: 0.7, points: { mouth: [0, 0.6, 0.46], chest: [0, 0.6, 0.1] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => [...parts(lod), ...(elite ? [runes(at(ell(0.52, 0.47, 0.5), C), C, { bone: 'bush', w: 0.03, lod })] : [])] });
export default bushling();
