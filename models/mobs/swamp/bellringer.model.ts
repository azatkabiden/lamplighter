// Bellringer: a drowned one with a bell. A cracked bell pulled down to the brows, a chapel door in the left hand, the clapper in the right.
import { at, bez, box, cone, cut, define, disp, ell, fell, hex, limb, M, mirror, node, plank, rng, ss, sub, tint, tm, torus, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { chain, far, FUR, MAW, skeletonOf, TONGUE } from '../common/beast.ts';
import { bigLeg } from '../forest/brute.ts';
import { cord, lily, shell, weeds, wet } from './weeds.ts';

const SH: V3 = [0.68, 1.5, 0.02], EL: V3 = [1.08, 1.14, 0.02], HA: V3 = [0.98, 0.86, 0.5], HIP: V3 = [0.36, 0.72, -0.06], FOOT: V3 = [0.44, 0.24, -0.02], HEAD: V3 = [0, 1.62, 0.16], TIP: V3 = [-1.2, 1.72, 0.94];
/** Bell: zero at the rim, Y axis up, the front edge raised. */
const B = M.euler([0, 1.9, 0.14], [-0.2, 0, 0.09]), D = M.euler([0.42, 0.98, 0.98], [-0.05, 0.22, -0.05]);
const base = skeletonOf([['body', '', [0, 0.8, -0.02]], ['chest', 'body', [0, 1.15, 0]], ['head', 'chest', HEAD], ['jaw', 'head', [0, 1.56, 0.3]], ['bell', 'head', [0, 1.95, 0.12]], ['door', 'chest', [0.7, 1.0, 0.8]], ['arm.L', 'chest', SH], ['fore.L', 'arm.L', EL], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT]]);
export const BONES = [...base, { name: 'clap', parent: base.findIndex((b) => b.name === 'fore.R'), at: [-HA[0], HA[1], HA[2]] as [number, number, number] }];

/** Chapel door: pointed arch top, planks, two forged bands, a ring. */
function door(): Part[] {
  const R = rng(9), out: Part[] = [], at3 = (p: V3): V3 => M.pt(D, p), up = M.dir(D, [0, 0, 1]);
  for (let i = -2; i <= 2; i++) { const x = i * 0.222, top = 0.98 - Math.abs(i) ** 1.6 * 0.15 + R.r(-0.03, 0.03), low = -0.86 + (i === 1 ? 0.16 : 0) + R.r(-0.04, 0.04); out.push(plank(at3([x, low, 0]), at3([x, top, 0]), 0.114, 0.055, { name: 'door', z: up, col: tint('#6d5a4a', R, 0.18), tris: 130, k: 0.02, wear: 0.035, bone: 'door', asym: true, seed: i + 4 })); }
  const inD = (n: Parameters<typeof tm>[0]) => tm(n, D), iron = { mat: 'metal', bone: 'door', asym: true, X: D } as const;
  out.push({ ...iron, name: 'stripes', n: inD(U(0.01, [0.5, -0.42].flatMap((y) => [at(box(0.55, 0.055, 0.035, 0.01), [0, y, 0.07]), at(fell(0.1, 0.1, 0.05, 12, 0.02, 3), [0.5, y, 0.07]), ...[-0.36, 0, 0.3].map((x) => at(fell(0.05, 0.05, 0.05, 10, 0.015, 3), [x, y, 0.105]))]))), col: '#4f6a6c', h: 0.0205, tris: 460, wear: 0.03 });
  out.push({ ...iron, name: 'ring', n: inD(U(0.01, at(fell(0.13, 0.13, 0.05, 12, 0.02, 3), [-0.2, 0.06, 0.07]), at(torus(0.13, 0.026, 0.026), [-0.2, -0.05, 0.15], [1.35, 0, 0]))), col: '#b08a4a', h: 0.0145, tris: 240, wear: 0.02 });
  // cross rosette on top: whose door it is shows at once
  out.push({ ...iron, name: 'rosette', n: inD(U(0.01, at(torus(0.12, 0.024, 0.024), [0, 0.76, 0.08], [1.57, 0, 0]), at(box(0.12, 0.018, 0.02, 0.006), [0, 0.76, 0.08]), at(box(0.018, 0.12, 0.02, 0.006), [0, 0.76, 0.08]))), col: '#b08a4a', h: 0.0135, tris: 260, wear: 0.014 });
  return out;
}
function parts(): Part[] {
  const BODY = U(0.14, at(fell(0.72, 0.5, 0.52, 26, 0.08, 3, 0.2, true), [0, 1.38, 0.0]), at(fell(0.66, 0.6, 0.58, 24, 0.08, 5, 0.2, true), [0, 0.92, 0.04]));
  const skull = U(0.07, at(fell(0.42, 0.36, 0.4, 22, 0.06, 6, 0.2, true), [0, 1.86, 0.24]), at(fell(0.34, 0.18, 0.24, 14, 0.04, 4, 0.2, true), [0, 1.7, 0.46]));
  // bell profile: skirt, waist, shoulder; cracked on the right from the rim up
  const wide = (y: number): number => 0.72 - 0.2 * ss(0, 0.34, y) - 0.07 * ss(0.3, 0.72, y), cup = (o: number) => node((x, y, z) => { const top = 0.98 - o, r = wide(y) - o, q = Math.hypot(x, z); return Math.max(q - r, (Math.hypot(q / (r + 0.04), Math.max(0, y - 0.52) / (top - 0.52)) - 1) * 0.4, -y - o * 3) * 0.8; }, [0, 0.45, 0], 1.02);
  const crack = U(0.004, [[-0.38, 0], [-0.3, 0.2], [-0.42, 0.34], [-0.33, 0.5], [-0.38, 0.6]].slice(1).map((p, i, l) => { const a = i ? l[i - 1] : [-0.38, -0.05]; return limb([a[0] * 1.2, a[1], 0.62], [p[0] * 1.2, p[1], 0.62], 0.05 - i * 0.007, 0.044 - i * 0.007, 4, 0.002, { sz: 6 }); }));
  const bell = sub(0.006, U(0.02, cup(0), at(torus(0.7, 0.05, 0.06), [0, 0.05, 0]), at(torus(0.53, 0.026, 0.026), [0, 0.42, 0]), at(torus(0.515, 0.026, 0.026), [0, 0.5, 0])), cup(0.085), crack);
  const bronze = (x: number, y: number, z: number): V3 => { const q = M.inv(B, x, y, z), n = Math.sin(q[0] * 9 + q[1] * 5) * Math.sin(q[2] * 8 - q[1] * 7); return V.mix(V.mix(hex('#8a5a2c'), hex('#dba552'), ss(0, 0.9, q[1])), hex('#4fae9c'), ss(0.15, 0.6, n + 0.35 * ss(0.4, 0, q[1])) * 0.85); };
  const front = (x: number): number => 0.68 - x * x * 0.9, d = V.norm(V.sub(TIP, [-HA[0], HA[1], HA[2]])), grip: V3 = [-HA[0], HA[1], HA[2]];
  const fist = (F: ReturnType<typeof M.frame>) => tm(U(0.025, fell(0.15, 0.14, 0.13, 14, 0.03, 5), [-1, 0, 1].map((i) => at(fell(0.055, 0.085, 0.075, 10, 0.02, 3), [i * 0.09, 0.08, 0.09]))), F), F = M.frame(HA, V.sub(HA, EL), [0, 0.5, 1], 1.15);
  return [
    { name: 'body', n: BODY, asym: true, mat: 'skin', h: 0.034, facets: 210, bev: 0.025, cull: 0.1, skin: (_x, y) => ['chest', 'body', ss(0.85, 1.25, y)], col: (_x, y, z) => V.mix(V.mix(hex(FUR.deep), hex(FUR.high), ss(0.5, 1.7, y)), hex('#8a86bc'), ss(0.3, 0.56, z) * ss(1.3, 0.9, y) * 0.75) },
    { name: 'head', n: sub(0.025, skull, mirror(at(ell(0.13, 0.09, 0.1), [0.19, 1.86, 0.6], [0, 0.3, 0.2])), at(ell(0.3, 0.08, 0.24), [0, 1.6, 0.52])), asym: true, mat: 'skin', bone: 'head', h: 0.026, facets: 190, bev: 0.018, cull: 0.07, col: wet(1.55, 2.05, '#5a4f96', '#7a72b4') },
    { name: 'jaw', n: at(fell(0.35, 0.15, 0.32, 18, 0.04, 8, 0.2, true), [0, 1.48, 0.42], [0.08, 0, 0]), asym: true, mat: 'skin', bone: 'jaw', col: '#8f88c4', h: 0.0255, facets: 76, bev: 0.018, cull: 0.06 },
    { name: 'maw', n: at(ell(0.29, 0.1, 0.25), [0, 1.59, 0.4]), mat: 'plain', col: MAW, h: 0.029, tris: 80, cull: false, bone: 'head' },
    { name: 'tongue', n: at(fell(0.13, 0.045, 0.2, 12, 0.025, 3, 0.25, true), [0, 1.57, 0.53], [0.15, 0, 0]), mat: 'skin', paint: () => [0, -1, -1], col: TONGUE, h: 0.0205, tris: 70, bone: 'jaw' },
    { name: 'teeth', n: U(0, [[0.06, 0.09], [0.16, 0.12], [0.25, 0.08]].map(([x, l]) => cone([x, 1.665, front(x) - 0.04], [x * 0.96, 1.665 - l, front(x)], 0.04, 0.006))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0145, tris: 120, wear: 0.016, cull: 0.02, bone: 'head' },
    { name: 'fangs', n: U(0, [[0.11, 0.12], [0.24, 0.26]].map(([x, l]) => cone([x, 1.55, front(x) - 0.01], [x * 1.08, 1.55 + l, front(x) + 0.05], 0.05, 0.006))), mirror: true, mat: 'horn', col: '#efe6c8', h: 0.0155, tris: 120, wear: 0.016, cull: 0.02, bone: 'jaw' },
    { name: 'eyes', n: at(ell(0.12, 0.075, 0.05), [0.19, 1.86, 0.565], [0, 0.3, 0.2]), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, h: 0.0175, tris: 100, bone: 'head', col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - 0.19, y - 1.86) / 0.12)) },
    { name: 'bell', n: tm(bell, B), X: B, asym: true, mat: 'metal', bone: 'bell', col: bronze, h: 0.0225, tris: 3300, wear: 0.04, cull: 0.05 },
    { name: 'eyelet', n: tm(U(0.015, at(torus(0.12, 0.04, 0.04), [0, 1.08, 0], [1.57, 0, 0]), at(torus(0.1, 0.034, 0.034), [0, 1.04, 0], [1.57, 1.57, 0])), B), X: B, asym: true, mat: 'metal', bone: 'bell', col: '#a8763a', h: 0.0175, tris: 260, wear: 0.02 },
    { name: 'arms', n: U(0.05, limb(SH, EL, 0.25, 0.19, 8, 0.04), limb(EL, HA, 0.2, 0.15, 8, 0.04)), mirror: true, mat: 'skin', col: FUR.limb, h: 0.0285, facets: 84, bev: 0.02, cull: 0.07, skin: chain('chest', ['arm.L', SH, EL, 0.12], ['fore.L', EL, HA, 0.1]) },
    { name: 'fists', n: fist(F), X: F, mirror: true, mat: 'skin', col: '#6a5fa4', h: 0.0215, facets: 90, bev: 0.013, cull: 0.04, bone: 'fore.L' },
    ...bigLeg(HIP, FOOT, 0.95),
    // bell clapper: forged rod, a banded pear, wrapping by the fist
    { name: 'shaft', n: limb(V.add(grip, V.mul(d, -0.3)), TIP, 0.055, 0.075, 8, 0.012), asym: true, loose: true, mat: 'metal', bone: 'clap', col: '#5a6a70', h: 0.0195, tris: 150, wear: 0.03 },
    { name: 'pear', n: U(0.03, at(fell(0.24, 0.24, 0.24, 18, 0.04, 4), TIP), limb(TIP, V.add(TIP, V.mul(d, 0.3)), 0.15, 0.08, 8, 0.03)), asym: true, loose: true, mat: 'metal', bone: 'clap', col: '#c08a42', h: 0.0265, tris: 260, wear: 0.04, cull: 0.05 },
    cord([-0.14, -0.05, 0.16, 0.24].map((t) => [M.frame(V.add(grip, V.mul(d, t)), d), 0.085, 0.085] as const), 0.026, { bone: 'clap' }),
    { name: 'bell rope', n: tube(bez([V.add(grip, V.mul(d, -0.3)), [-1.0, 0.2, 0.4], [-1.24, 0.26, 0.1], [-1.2, 0.06, -0.1]], 8), 0.035, 0.005), asym: true, loose: true, mat: 'leather', bone: 'clap', col: '#b59a68', h: 0.0155, tris: 170, wear: 0.02 },
    { name: 'staple', n: limb(HA, M.pt(D, [0.3, 0.06, 0]), 0.06, 0.06, 6, 0.012), asym: true, mat: 'leather', bone: 'door', col: '#4a3428', h: 0.0205, tris: 50 },
    ...door(),
    // mantle of weeds: shoulders and belt
    ...([[1.72, 0.66, 0.44, 0.62, 'chest', 3], [1.02, 0.7, 0.62, 0.6, 'body', 7]] as const).map(([y, rx, rz, l, bone, seed]) => weeds(Array.from({ length: 16 }, (_, i): V3 => { const a = 0.45 + (i / 15) * 5.4; return [Math.sin(a) * rx, y - 0.12 * Math.abs(Math.sin(a)), Math.cos(a) * rz, l * (0.75 + 0.12 * ((i * 5) % 4))]; }), [0, y, 0], 0.15, seed, { bone, loose: true, curl: 0.09, low: '#1f4238', high: bone === 'chest' ? '#6fa04c' : '#4a7f4c' })),
    { name: 'slime', n: U(0.05, mirror(at(fell(0.3, 0.13, 0.28, 14, 0.04, 3), [0.56, 1.76, -0.02], [0, 0, -0.4])), at(fell(0.4, 0.14, 0.22, 14, 0.04, 5, 0.2, true), [0, 1.76, -0.3], [-0.4, 0, 0])), asym: true, mat: 'moss', bone: 'chest', col: '#4f8a48', h: 0.028, facets: 100, bev: 0.02 },
    { name: 'slime on the bell', n: U(0.04, tm(fell(0.26, 0.09, 0.2, 12, 0.03, 3), M.mul(B, M.euler([0.2, 0.9, -0.2], [-0.3, 0, -0.4]))), tm(fell(0.2, 0.07, 0.16, 12, 0.03, 5), M.mul(B, M.euler([0.44, 0.62, -0.18], [0, 0, -1.2])))), asym: true, mat: 'moss', bone: 'bell', col: '#5f9a4c', h: 0.0255, facets: 60, bev: 0.018 },
    { name: 'seashells', n: U(0, ([[-0.5, 0.16, -0.45, 0.24], [-0.62, 0.12, -0.28, 0.17], [0.55, 0.2, 0.22, 0.2]] as const).map(([x, y, z, s]) => tm(shell([0, 0, 0], [0, 0, 0], s), M.mul(B, M.frame([x, y, z], [x, 0.2, z])))), shell(M.pt(D, [0.36, -0.62, 0.06]), [1.5, 0, 0], 0.24), shell(M.pt(D, [0.12, -0.72, 0.06]), [1.5, 0, 0], 0.17)), asym: true, loose: true, mat: 'horn', bone: 'bell', col: '#d9b89a', h: 0.0155, tris: 420, wear: 0.02, cull: 0.02, skin: (x, y) => (y < 1.4 && x > 0 ? ['door', 'door', 1] : ['bell', 'bell', 1]) },
    ...lily(M.pt(B, [0.28, 0.93, 0.05]), [0.1, 0.4, -0.3], 0.32, { bone: 'bell' }),
  ];
}
export default define({ kind: 'boss', size: [2.75, 3.1, 2.2], slack: 0.35, tris: 20800, bones: BONES, reach: 1.4, points: { mouth: [0, 1.6, 0.7], chest: [0, 1.2, 0.5] }, options: { ground: 0, symmetric: true, ao: 1.4 }, lods: 2, parts: (lod) => (lod ? far(parts(), 0.49, ['leg claws', 'flower', 'rosette']) : parts()) });
