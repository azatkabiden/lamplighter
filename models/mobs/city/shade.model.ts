// Shade: the same lamplighter, only turned inside out. Hooded cloak, dead lantern, jagged blade, and instead of legs a black train over the pavement.
import type { Defined } from '../../kit/define.ts';
import { at, define, ell, fell, hex, join, limb, M, poly, ss, sub, tm, tube, bez, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, runes, skeletonOf } from '../common/beast.ts';
import { cloth } from '../mines/rocks.ts';
import { bell, mug } from '../pass/snow.ts';
import { brass, coatTone, lantern, rag, tatters } from './town.ts';

const SH: V3 = [0.3, 1.24, 0.04], EL: V3 = [0.56, 1.0, 0.0], HA: V3 = [0.6, 0.86, 0.32], HEAD: V3 = [0, 1.5, 0.16];
const base = skeletonOf([['body', '', [0, 0.8, 0]], ['head', 'body', [0, 1.36, 0.06]], ['jaw', 'head', [0, 1.4, 0.2]], ['hood', 'head', [0, 1.66, -0.08]], ['cape', 'body', [0, 1.2, -0.16]], ['tail', 'body', [0, 0.5, -0.1]], ['tail2', 'tail', [0, 0.12, -0.6]], ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL]]);
/** The lantern hangs on the left arm and swings by itself. */
export const BONES = [...base, { name: 'lamp', parent: base.findIndex((b) => b.name === 'fore.L'), at: [...HA] as [number, number, number] }];
const TRUNK = U(0.1, at(fell(0.31, 0.25, 0.23, 20, 0.05, 3, 0.2, true), [0, 1.16, 0]), bell(0.28, 1.2, 0.34, 0.22, { folds: 6, wave: 0.045 }));

function parts(): Part[] {
  const hood = sub(0.045, U(0.08, at(fell(0.33, 0.32, 0.31, 20, 0.05, 5, 0.2, true), [0, 1.55, 0.06]), tube(bez([[0, 1.7, -0.04], [0, 1.92, -0.14], [0.02, 1.9, -0.42], [0.06, 1.7, -0.56]], 8), [0.24, 0.21, 0.17, 0.14, 0.1, 0.075, 0.05, 0.03, 0.012], 0.03)), at(ell(0.245, 0.26, 0.24), [0, 1.47, 0.3]));
  const hr: V3 = [-HA[0], HA[1], HA[2]], d = V.norm([-0.18, 0.62, 0.75]), B = M.frame(hr, d, [0, -0.6, 0.6]);
  const blade = tm(poly([[1, 0, 0, 0.075], [-1, 0, 0, 0.085], [0, 0, 1, 0.02], [0, 0, -1, 0.02], [0, -1, 0, -0.16], [0.55, 1, 0, 0.92], [-0.4, 1, 0, 1.0]], 0.008, 1.0, [0, 0.52, 0]), B);
  return [
    { name: 'robe', n: TRUNK, asym: true, ...cloth, h: 0.0205, tris: 1500, wear: 0.05, cull: 0.08, col: (x, y) => V.mix(coatTone(0.3, 1.35, '#171233', '#403682')(x, y), hex('#0d0a22'), ss(0.7, 0.3, y)), skin: (_x, y, z) => ['body', 'tail', ss(0.75, 0.35, y) * ss(0.25, -0.1, z)] },
    { name: 'tatters', mesh: join(tatters(12, 0.47, 0.38, 0.34)), asym: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, col: '#1b1540', skin: (_x, _y, z) => ['body', 'tail', ss(0.2, -0.2, z)] },
    // the train trails on the ground, like a real shadow
    { name: 'train', mesh: join(rag([[0, 0.34, -0.14], [0.02, 0.1, -0.5], [-0.05, 0.05, -1.0], [0.04, 0.04, -1.5]], 0.62, [1, 0, 0], 0.03), rag([[0.18, 0.26, -0.1], [0.3, 0.09, -0.46], [0.36, 0.05, -0.86], [0.26, 0.04, -1.2]], 0.26, [1, 0, 0.3], 0.05), rag([[-0.18, 0.26, -0.1], [-0.3, 0.09, -0.46], [-0.4, 0.05, -0.8], [-0.34, 0.04, -1.12]], 0.26, [1, 0, -0.3], 0.05)), asym: true, loose: true, mat: 'plain', col: (_x, _y, z) => V.mix(hex('#1b1540'), hex('#4b3f9c'), ss(-0.5, -1.5, z)), skin: (_x, _y, z) => ['tail', 'tail2', ss(-0.4, -0.75, z)] },
    { name: 'cloak', mesh: join(...[-0.24, -0.08, 0.08, 0.24].map((x, i) => rag([[x, 1.32, -0.37], [x * 1.35, 1.0, -0.46], [x * 1.7, 0.7, -0.5], [x * 1.9 + 0.04, 0.42 + 0.05 * (i % 2), -0.62]], 0.24, [1, 0, x], 0.12))), asym: true, tuck: true, loose: true, mat: 'cloth', paint: cloth.paint, bone: 'cape', col: coatTone(0.5, 1.3, '#17123a', '#6a3b78') },
    { name: 'hood', n: hood, asym: true, ...cloth, bone: 'hood', col: (_x, y, z) => V.mix(hex('#2a2360'), hex('#5b4ea6'), ss(1.3, 2, y - z * 0.4)), h: 0.0165, tris: 1150, wear: 0.02, cull: 0.04 },
    ...mug(HEAD, 0.8, { wide: 0.9, eye: [0.13, 0.05, 0.25, 0.5], low: '#1a1438', high: '#3a2f70', teeth: [[0.04, 0.09], [0.12, 0.1]], fangs: [[0.09, 0.1], [0.17, 0.12]], mat: 'plain' }),
    { name: 'clasp', n: at(fell(0.06, 0.06, 0.03, 10, 0.014, 3), [0, 1.27, 0.25]), ...brass, asym: true, loose: true, bone: 'body', h: 0.0125, tris: 70, wear: 0.016 },
    { name: 'sleeves', n: U(0.02, limb(SH, EL, 0.12, 0.1, 8, 0.024), limb(EL, V.mix(EL, HA, 0.72), 0.1, 0.15, 8, 0.024)), mirror: true, ...cloth, col: '#352c74', h: 0.0175, facets: 56, bev: 0.013, cull: 0.04, skin: chain('body', ['arm.L', SH, EL, 0.06], ['fore.L', EL, HA, 0.05]) },
    { name: 'fingers', n: U(0.012, at(fell(0.07, 0.075, 0.075, 12, 0.02, 3), HA), [-1, 0, 1].map((k) => limb(V.add(HA, [k * 0.045, 0.02, 0.04]), V.add(HA, [k * 0.05, -0.07, 0.11]), 0.028, 0.014, 5, 0.005))), mirror: true, loose: true, mat: 'skin', bone: 'fore.L', col: '#6d5fb8', h: 0.0125, tris: 170, wear: 0.016, cull: 0.02 },
    // dead lantern: a cold dot inside
    ...lantern([HA[0], HA[1] - 0.56, HA[2] + 0.02], 0.95, 'lamp', { lit: '#8a6dff' }),
    { name: 'bail', n: limb([HA[0], HA[1] - 0.14, HA[2] + 0.02], [HA[0], HA[1] + 0.0, HA[2] + 0.02], 0.016, 0.016, 5, 0.004), ...brass, asym: true, loose: true, bone: 'lamp', h: 0.0105, tris: 40 },
    { name: 'blade', n: blade, asym: true, loose: true, mat: 'metal', bone: 'fore.R', col: (_x, y, z) => V.mix(hex('#3a2f70'), hex('#b9a6ff'), ss(0.9, 1.7, y + z * 0.5)), h: 0.0175, tris: 90, wear: 0.02 },
    { name: 'guard', n: tm(U(0.01, at(fell(0.17, 0.035, 0.045, 12, 0.014, 4), [0, 0.12, 0]), limb([0, -0.16, 0], [0, 0.12, 0], 0.03, 0.03, 6, 0.006)), B), ...brass, asym: true, loose: true, bone: 'fore.R', h: 0.0125, tris: 150, wear: 0.016 },
  ];
}
export const shade = (elite = false): Defined => define({ kind: 'normal', size: [1.55, 2.15, 2.5], slack: 0.4, tris: 9000, bones: BONES, reach: 1.0, points: { mouth: [0, 1.4, 0.4], chest: [0, 1.1, 0.25] }, options: { ground: 0, ao: 1.2 }, lods: 2, parts: (lod) => [...(lod ? far(parts(), elite ? 0.31 : 0.4, ['clasp', 'bail']) : parts()), ...(elite ? [runes(TRUNK, [0, 1.0, 0], { bone: 'body', lod, tris: lod ? 140 : 280 })] : [])] });
export default shade();
