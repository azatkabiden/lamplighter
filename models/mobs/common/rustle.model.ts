// F2 Rustle: a ball of fur with horns, a toothy mouth and burning eyes. Sample small foe: 13 bones, all modeling in rest pose.
import { at, bez, blade, claws, cone, cut, define, disp, ell, fell, hex, limb, M, mirror, mossPads, node, rng, simpler, smax, ss, sub, tm, tube, U, V, type Part, type Skin, type V3 } from '../../kit/index.ts';
import type { Defined } from '../../kit/define.ts';
import { coat, hornLook, runes, type Coat, type World } from './beast.ts';

const bone = (name: string, parent: number, at: [number, number, number]): { name: string; parent: number; at: [number, number, number] } => ({ name, parent, at });
const SH = [0.27, 0.5, 0.04] as const, EL = [0.43, 0.4, 0.12] as const, HA = [0.47, 0.29, 0.27] as const, HIP = [0.16, 0.32, 0] as const, FOOT = [0.19, 0.1, 0] as const, JAW = [0, 0.4, 0.06] as const;
export const BONES = [
  bone('body', -1, [0, 0.42, 0]), bone('jaw', 0, [...JAW]), bone('tuft', 0, [0, 0.83, 0.04]),
  ...(['L', 'R'] as const).flatMap((n, k) => { const m = (p: readonly number[]): [number, number, number] => [k ? -p[0] : p[0], p[1], p[2]], b = 3 + k * 5; return [bone(`arm.${n}`, 0, m(SH)), bone(`fore.${n}`, b, m(EL)), bone(`leg.${n}`, 0, m(HIP)), bone(`foot.${n}`, b + 2, m(FOOT)), bone(`ear.${n}`, 0, m([0.29, 0.64, -0.02]))]; }),
];
const spike = (t: number): number => Math.max(0.2, Math.sin(Math.PI * (0.16 + 0.84 * t)) ** 0.8), C: V3 = [0, 0.54, -0.03], EYE = [0.142, 0.618, 0.236] as const, TILT = [0.28, 0.42, 0.42] as const, MOUTH = 0.09, MC = [0, 0.415, 0.3] as const;
/** Jaw: bottom of the face from the mouth corner. */
const furSkin = (_x: number, y: number, z: number): Skin => ['body', 'jaw', 1 - ss(0.43, 0.37, y) * ss(0.08, 0.2, z)];
const armSkin = (x: number, y: number, z: number): Skin => { const p = [x, y, z], e = V.dot(V.sub(p, EL), V.norm(V.sub(HA, SH))), s = V.dot(V.sub(p, SH), V.norm(V.sub(EL, SH))); return s < 0.07 ? ['body', 'arm.L', 1 - ss(-0.03, 0.07, s)] : ['arm.L', 'fore.L', 1 - ss(-0.04, 0.04, e)]; };
const legSkin = (_x: number, y: number, _z: number): Skin => (y > 0.2 ? ['body', 'leg.L', ss(0.2, 0.36, y)] : ['leg.L', 'foot.L', ss(0.09, 0.17, y)]);

/** World layer: moss on the nape in the forest, others also droop from the sides. */
const MOSS: readonly V3[] = [[0.12, 0.83, -0.16, 0.1], [-0.05, 0.84, -0.2, 0.09], [0.02, 0.75, -0.3, 0.11], [-0.17, 0.75, -0.2, 0.08]];
const COAT: Coat = { core: C, pads: [[0.03, 0.84, -0.18, 0.13], [0.29, 0.66, 0.05, 0.11], [-0.3, 0.65, 0.04, 0.12], [-0.06, 0.86, 0.06, 0.09]], plates: [[0.12, 0.7, -0.33, 0.11]], scarf: { at: [0, 0.32, 0.02], r: [0.31, 0, 0.29], w: 0.06, tilt: 0.1 }, hang: [[0.33, 0.62, -0.06, 0.26], [-0.34, 0.6, -0.02, 0.24], [0.26, 0.64, -0.22, 0.28], [-0.24, 0.62, -0.25, 0.27], [0.02, 0.6, -0.35, 0.28], [-0.12, 0.62, -0.32, 0.24]] };

const BODY = U(0.06, at(fell(0.36, 0.335, 0.33, 22, 0.05, 3, 0.25, true), [0, 0.56, -0.03]), at(fell(0.31, 0.24, 0.29, 18, 0.05, 5, 0.25, true), [0, 0.36, 0]), at(fell(0.25, 0.15, 0.15, 16, 0.04, 8, 0.2, true), [0, 0.45, 0.2]), mirror(cone([0.05, 0.655, 0.27], [0.26, 0.735, 0.16], 0.052, 0.045)));
function parts(world: World): Part[] {
  const R = rng(4), core = BODY;
  // fur tufts on the sides and a forelock
  const tufts = ([[0.98, 0.02, 0.22, 0.09, 0], [1.45, 0.36, 0.25, 0.1, 0], [1.4, -0.32, 0.24, 0.1, 0], [2.05, 0.62, 0.28, 0.11, 0.2], [1.98, 0.02, 0.29, 0.11, 0], [2.65, 0.35, 0.3, 0.12, 0.1], [2.5, -0.35, 0.27, 0.11, 0]] as const).map(([a, e, l, w, up]) => {
    const n = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], q = V.add(C, [n[0] * 0.31, n[1] * 0.29, n[2] * 0.29]), dn = V.norm([n[0] * 0.5, up - 0.75, n[2] * 0.5 - 0.35]), L = l * R.r(0.9, 1.15), mid = V.add(q, V.mul(n, L * 0.42));
    return blade([q, V.add(mid, V.mul(dn, L * 0.42)), V.add(mid, V.mul(dn, L))], w, 0.04, C, 5, spike);
  });
  const crest = [blade([[0, 0.8, 0.1], [0.03, 1.02, 0.02], [-0.03, 1.07, -0.14]], 0.07, 0.035, [0, 0.5, 0], 6, spike), blade([[0.05, 0.8, 0.03], [0.13, 0.98, -0.05], [0.12, 0.99, -0.2]], 0.065, 0.035, [0, 0.5, 0], 6, spike), blade([[-0.06, 0.8, 0.04], [-0.12, 1, -0.04], [-0.14, 0.99, -0.2]], 0.06, 0.035, [0, 0.5, 0], 6, spike)];
  const cave = node((x, y, z) => smax(ell(0.225, MOUTH, 0.24).f(x, y - MC[1] - x * x * 1.6, z - MC[2]), 0.12 - z, 0.01), MC, 0.3), face = sub(0.022, core, cave, mirror(at(ell(0.09, 0.066, 0.06), V.add(EYE, [0, 0, 0.035]), TILT)));
  const surf = (x: number, y: number): number => { let z = 1; for (let i = 0; i < 80; i++) { const d = core.f(x, y, z); if (d < 0.002) break; z -= Math.max(0.004, d * 0.7); } return z; }, gum = (x: number, s: number): number => MC[1] + x * x * 1.6 + s * MOUTH * Math.sqrt(Math.max(0.05, 1 - (x / 0.225) ** 2));
  const up = [0.034, 0.1, 0.165].map((x) => { const y = gum(x, 1), z = surf(x, y + 0.03) - 0.04; return cone([x, y + 0.004, z], [x * 0.96, y - (x === 0.1 ? 0.085 : 0.058), z + 0.026], 0.025, 0.004); });
  const low = [0.03, 0.082, 0.135].map((x) => { const y = gum(x, -1), z = surf(x, y - 0.03) - 0.036; return cone([x, y - 0.004, z], [x, y + (x > 0.1 ? 0.1 : 0.05), z + 0.026], 0.024, 0.004); });
  const horn = disp(tube(bez([[0.17, 0.79, 0.02], [0.36, 0.87, 0], [0.4, 1.06, 0.02], [0.3, 1.2, 0.09]], 9), Array.from({ length: 10 }, (_, i) => 0.066 * (1 - i / 9) ** 0.8 + 0.01), 0.01), (x, y) => 0.006 * Math.sin(Math.hypot(x, y - 0.6) * 95), 0.008);
  const paw = V.norm(V.sub(HA, EL)), sole = M.euler([0.19, 0.045, 0.05], [0, 0.35, 0]);
  const horns = (x: number, y: number, z: number): V3 => V.mix(hex('#7b6c8c'), hex('#e4d6b8'), ss(0.85, 1.12, y) + 0 * (x + z));
  return [
    { name: 'body', n: face, mat: 'fur', skin: furSkin, asym: true, h: 0.017, facets: 260, bev: 0.012, cull: 0.05, col: (_x, y, z) => V.mix(V.mix(hex('#3c3168'), hex('#5a4a96'), ss(0.4, 1, y)), hex('#8574b4'), ss(0.25, 0.42, z) * ss(0.62, 0.42, y) * 0.8) },
    { name: 'shreds', n: U(0.006, tufts), mirror: true, mat: 'fur', bone: 'body', h: 0.02, facets: 240, bev: 0, cull: 0.03, col: (_x, y) => V.mix(hex('#33295a'), hex('#5d4c9c'), ss(0.3, 1.05, y)) },
    { name: 'forelock', n: U(0.006, crest), mat: 'fur', asym: true, h: 0.0165, facets: 90, bev: 0, col: '#5b4a9a', skin: (_x, y) => ['body', 'tuft', 1 - ss(0.82, 0.92, y)] },
    { name: 'maw', n: at(ell(0.205, MOUTH * 0.94, 0.16), [0, 0.43, 0.13]), mat: 'plain', col: '#4a0f2c', h: 0.02, tris: 90, cull: false, skin: furSkin },
    { name: 'tongue', n: at(fell(0.1, 0.035, 0.12, 12, 0.02, 3, 0.25, true), [0, 0.415 - MOUTH * 0.62, 0.27], [0.25, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: '#c2476b', h: 0.014, tris: 60, bone: 'jaw' },
    { name: 'teeth upper', n: U(0, up), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0095, tris: 100, wear: 0.01, cull: 0.01, bone: 'body' },
    { name: 'teeth lower', n: U(0, low), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0095, tris: 90, wear: 0.01, cull: 0.01, bone: 'jaw' },
    { name: 'eyes', n: at(ell(0.078, 0.05, 0.034), [EYE[0], EYE[1], EYE[2] + 0.004], TILT), mirror: true, mat: 'plain', glow: 'eye', h: 0.012, tris: 90, cull: false, noAO: true, bone: 'body', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - EYE[0], y - EYE[1]) / 0.075)) },
    { name: 'antlers', n: horn, mirror: true, mat: 'horn', col: horns, h: 0.0125, tris: 210, wear: 0.02, bone: 'body', ...hornLook(world) },
    { name: 'ears', n: sub(0.01, blade([[0.27, 0.62, -0.02], [0.46, 0.79, -0.03], [0.64, 0.7, -0.12]], 0.1, 0.045, [0.4, 0.5, -0.6], 10, spike), blade([[0.33, 0.655, 0.035], [0.46, 0.77, 0.02], [0.59, 0.7, -0.06]], 0.055, 0.035, [0.4, 0.5, -0.6], 8, spike)), mirror: true, mat: 'fur', col: '#4d3f82', h: 0.0125, facets: 44, bev: 0.009, skin: (x) => ['body', 'ear.L', 1 - ss(0.28, 0.36, x)] },
    { name: 'paws', n: U(0.03, limb(SH, EL, 0.085, 0.066, 7, 0.02), limb(EL, HA, 0.07, 0.056, 7, 0.02), at(fell(0.076, 0.07, 0.076, 12, 0.02, 2), V.add(HA, V.mul(paw, 0.03)))), mirror: true, mat: 'fur', col: '#352b5c', h: 0.0145, facets: 44, bev: 0.01, cull: 0.05, skin: armSkin },
    { name: 'claws', n: claws(V.add(HA, V.mul(paw, 0.05)), paw, [0, 1, 0.4]), mirror: true, mat: 'horn', col: '#cfc3b0', h: 0.0095, tris: 150, wear: 0.012, cull: 0.02, bone: 'fore.L' },
    { name: 'legs', n: U(0.03, limb([0.16, 0.32, 0], [0.19, 0.09, -0.02], 0.1, 0.066, 7, 0.02), tm(cut(0.02, fell(0.095, 0.08, 0.14, 14, 0.025, 5), [[0, -1, 0, 0.045]]), sole)), mirror: true, mat: 'fur', col: '#2f2652', h: 0.0145, facets: 44, bev: 0.01, cull: 0.06, skin: legSkin },
    { name: 'leg claws', n: tm(U(0, [-1, 0, 1].map((k) => cone([k * 0.05, -0.012, 0.115 - k * k * 0.018], [k * 0.062, -0.034, 0.185 - k * k * 0.018], 0.024, 0.004))), sole), mirror: true, mat: 'horn', col: '#cfc3b0', h: 0.0088, tris: 90, wear: 0.012, cull: 0.02, bone: 'foot.L' },
  ];
}
/** World Rustle: differs only in the top layer. */
export const rustle = (world: World, elite = false): Defined => define({ kind: 'small', size: [1.3, 1.26, 1.03], slack: 0.12, bones: BONES, reach: 0.5, points: { mouth: [0, 0.41, 0.34], chest: [0, 0.5, 0] }, options: { ground: 0, symmetric: true }, lods: 2, parts: (lod) => {
  const top = world === 'forest' ? [mossPads(MOSS, { asym: true, h: 0.0145, facets: undefined, tris: lod ? 170 : 260, wear: 0.02, bone: 'body' })] : coat(world, COAT, lod);
  // pattern and rags fit the small foe budget by taking from the fur under them
  const near = elite ? simpler(parts(world), world === 'city' ? 0.86 : 0.9, []) : parts(world), far = elite ? (world === 'city' ? 0.29 : 0.3) : world === 'city' ? 0.35 : 0.36;
  return [...(lod ? simpler(parts(world), far, ['leg claws']) : near), ...top, ...(elite ? [runes(BODY, C, { bone: 'body', w: 0.026, lod, tris: lod ? 150 : 240 })] : [])];
} });
export default rustle('forest');
