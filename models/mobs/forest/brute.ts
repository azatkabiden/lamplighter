// F2 brute in rest pose: shared parts of Antlerback and Old Bruin. Sizes in Antlerback meters, Old Bruin is scaled by k.
import { at, bez, blade, cone, cut, disp, ell, fell, hex, limb, M, mix, noise3, node, poly, rng, smax, sub, tm, torus, tube, U, V, ss, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { chain, CLAW, HORN, lock } from '../common/beast.ts';

export const TAU = 6.28318;
/** Maw, muzzle and eyes in head axes X, each foe sets its own head fur. */
export function face(X: ReturnType<typeof M.euler>, skull: Sdf, k = 1): Part[] {
  const inX = (n: Sdf): Sdf => tm(n, X), up: Sdf[] = [], low: Sdf[] = [];
  low.push(tube([[0.185, -0.24, 0.3], [0.22, -0.12, 0.36], [0.2, 0.03, 0.375]], [0.05, 0.043, 0.007], 0.01));
  for (const [x, l] of [[0.04, 0.07], [0.105, 0.075], [0.255, 0.06]]) low.push(cone([x, -0.215, 0.36 - x * x * 1.8], [x, -0.215 + l, 0.37 - x * x * 1.8], 0.026, 0.007));
  for (const x of [0.05, 0.115, 0.18]) up.push(cone([x, -0.09, 0.33 - x * x * 1.4], [x, -0.185, 0.345 - x * x * 1.4], 0.028, 0.006));
  const jaw = sub(0.02, U(0.04, at(fell(0.31, 0.13, 0.25, 20, 0.04, 8, 0.2, true), [0, -0.27, 0.12]), at(fell(0.16, 0.09, 0.1, 12, 0.03, 3, 0.2, true), [0, -0.29, 0.32])), at(ell(0.24, 0.07, 0.22), [0, -0.17, 0.16]));
  const eye = M.pt(X, [0.15, 0.05, 0]);
  return [
    { name: 'head', n: inX(sub(0.025, skull, mirrorX(at(ell(0.092, 0.062, 0.07), [0.15, 0.05, 0.285], [0, 0.35, 0.3])), at(ell(0.3, 0.07, 0.2), [0, -0.19, 0.24]))), X, asym: true, mat: 'fur', bone: 'head', col: '#574b7c', h: 0.02 * k, facets: 200, bev: 0.016, cull: 0.04 },
    { name: 'jaw', n: inX(jaw), X, asym: true, mat: 'fur', bone: 'jaw', col: '#4a3f6c', h: 0.02 * k, facets: 96, bev: 0.014, cull: 0.04 },
    { name: 'maw', n: inX(at(ell(0.25, 0.1, 0.2), [0, -0.2, 0.08])), asym: true, mat: 'plain', bone: 'head', col: '#3a0c26', h: 0.025, tris: 70, cull: false },
    { name: 'tongue', n: inX(at(fell(0.12, 0.04, 0.17, 12, 0.02, 3, 0.25, true), [0, -0.2, 0.2], [0.12, 0, 0])), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'jaw', col: '#c2476b', h: 0.018, tris: 70 },
    { name: 'fangs', n: inX(U(0.01, low)), X, mirror: true, mat: 'horn', bone: 'jaw', col: HORN, h: 0.0105, tris: 280, wear: 0.016, cull: 0.02 },
    { name: 'teeth', n: inX(U(0, up)), X, mirror: true, mat: 'horn', bone: 'head', col: HORN, h: 0.0125, tris: 110, wear: 0.016, cull: 0.015 },
    { name: 'eyes', n: inX(at(ell(0.082, 0.046, 0.036), [0.15, 0.05, 0.24], [0, 0.35, 0.32])), mirror: true, mat: 'plain', glow: 'eye', bone: 'head', noAO: true, cull: false, h: 0.0125, tris: 90, col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.15, 1, Math.hypot(Math.abs(x) - eye[0], y - eye[1]) / (0.08 * k))) },
  ];
}
const mirrorX = (n: Sdf): Sdf => node((x, y, z) => n.f(Math.abs(x), y, z), [0, n.c[1], n.c[2]], n.r + Math.abs(n.c[0]));

/** Arm to the ground: fur, bark plates, rope, a fist with knuckles and claws. Bones arm and fore. */
export function bigArm(sh: V3, el: V3, wr: V3, k: number, o: { rope?: boolean; bark?: number; seed?: number; toes?: V3; root?: string } = {}): Part[] {
  const d = V.norm(V.sub(wr, el)), L = V.len(V.sub(wr, el)), out: Part[] = [], R = rng(o.seed ?? 3), F = M.frame(V.add(wr, V.mul(d, 0.16 * k)), d, o.toes ?? [0, 0.5, 1], k), skin = chain(o.root ?? 'body', ['arm.L', sh, el, 0.14 * k], ['fore.L', el, wr, 0.12 * k]);
  out.push({ name: 'arms', n: U(0.06 * k, limb(sh, el, 0.26 * k, 0.2 * k, 8, 0.05, { bulge: 0.03 }), limb(el, wr, 0.21 * k, 0.2 * k, 8, 0.05, { bulge: 0.05 }), at(fell(0.22 * k, 0.2 * k, 0.22 * k, 14, 0.05, 3), el)), mirror: true, mat: 'fur', col: '#4a406e', h: 0.026 * k, facets: 96, bev: 0.02, cull: 0.07, skin });
  // fist: Y axis along the forearm, knuckles forward along Z
  out.push({ name: 'fists', n: tm(U(0.03, fell(0.2, 0.19, 0.19, 16, 0.04, 5), [-1.5, -0.5, 0.5, 1.5].map((i) => at(fell(0.062, 0.1, 0.085, 10, 0.025, 3), [i * 0.088, 0.1 - Math.abs(i) * 0.012, 0.13], [0.35, 0, 0]))), F), X: F, mirror: true, mat: 'fur', col: '#3f3462', h: 0.0215 * k, facets: 110, bev: 0.014, bone: 'fore.L', cull: 0.06 });
  out.push({ name: 'claws', n: tm(U(0, [-1.5, -0.5, 0.5, 1.5].map((i) => cone([i * 0.088, 0.13, 0.2], [i * 0.1, 0.21, 0.31], 0.04, 0.007))), F), X: F, mirror: true, mat: 'horn', col: CLAW, h: 0.012 * k, tris: 180, wear: 0.018, bone: 'fore.L', cull: 0.03 });
  const bark: Sdf[] = [];
  for (let i = 0; i < (o.bark ?? 6); i++) { const a = i * (TAU / (o.bark ?? 6)) + 0.3, lk = 0.36 + 0.09 * R(), X = M.frame(V.mix(el, wr, 0.12), d), n = [Math.sin(a), 0, Math.cos(a)]; bark.push(tm(at(poly([[1, 0, 0, 0.1 * k], [-1, 0, 0, 0.1 * k], [0, 1, 0, L * lk], [0.6, 1, 0, L * lk], [0, -1, 0, L * 0.4], [-0.6, -1, 0, L * 0.4], [0, 0.05, 1, 0.04 * k], [0.2, 0, 1, 0.04 * k], [0, 0, -1, 0.035 * k]], 0.03, L * 0.6), [n[0] * 0.236 * k, L * 0.4, n[2] * 0.236 * k], [0, a, 0]), X)); }
  if (bark.length) out.push({ name: 'bark', n: U(0.012, bark), X: M.frame(el, d), mirror: true, mat: 'wood', col: '#6d5340', h: 0.0145 * k, tris: 96 * bark.length, wear: 0.026, bone: 'fore.L', cull: 0.04 });
  if (o.rope) for (const q of [0.2, 0.68]) { const X = M.frame(V.mix(el, wr, q), d); out.push({ name: 'rope', n: tm(disp(torus(0.275 * k, 0.027 * k, 0.03 * k), (x, y, z) => 0.005 * Math.sin(Math.atan2(x, z) * 12 + y * 60), 0.008), X), X, mirror: true, mat: 'leather', col: '#a88c5c', h: 0.0165, tris: 170, wear: 0.02, bone: 'fore.L', cull: 0.03 }); }
  return out;
}
/** Big leg. Bones leg and foot. */
export function bigLeg(hip: V3, foot: V3, k: number): Part[] {
  const X = M.euler([foot[0], 0.12 * k, foot[2] + 0.1 * k], [0, 0.3, 0], k), top: V3 = [foot[0], 0.24 * k, foot[2]];
  return [
    { name: 'legs', n: U(0.06, limb(hip, [foot[0], 0.16 * k, foot[2] - 0.04], 0.3 * k, 0.21 * k, 8, 0.05), tm(cut(0.03, fell(0.25, 0.2, 0.32, 18, 0.05, 6), [[0, -1, 0, 0.12]]), X)), mirror: true, mat: 'fur', col: '#3a3058', h: 0.026 * k, facets: 84, bev: 0.02, cull: 0.08, skin: chain('body', ['leg.L', hip, top, 0.12 * k], ['foot.L', top, [top[0], 0, top[2]], 0.08 * k]) },
    { name: 'leg claws', n: tm(U(0, [-1, 0, 1].map((i) => at(fell(0.062, 0.055, 0.085, 12, 0.02, 3), [i * 0.13, -0.062, 0.28 - i * i * 0.04]))), X), mirror: true, mat: 'horn', col: '#b8a88c', h: 0.0135 * k, tris: 190, wear: 0.02, cull: 0.03, bone: 'foot.L' },
  ];
}
/** Moss cape over the top of the body and strands on the edge. top: no moss below this height. */
export function mane(torso: Sdf, top: number, seed: number, k: number, edge: { r: readonly [number, number]; y: number; z: number; n: number }, tris: number, bone = 'body'): Part[] {
  const R = rng(seed), cape = node((x, y, z) => smax(torso.f(x, y, z) - (0.05 + 0.03 * (k - 1) * 3) * k - 0.028 * noise3(x * 8, y * 8, z * 8), top + 0.3 * ss(0.1, 0.55 * k, z) + 0.13 * noise3(x * 4, 3, z * 4) + 0.07 * noise3(x * 11, 7, z * 11) - 0.1 * ss(0, -0.6, z) - y, 0.05), torso.c, torso.r + 0.1, 1.3), locks: Sdf[] = [];
  for (let i = 0; i < edge.n; i++) {
    const a = R.r(0, TAU), x = Math.sin(a) * R.r(edge.r[0] * 0.8, edge.r[0]), z = edge.z + Math.cos(a) * edge.r[1], y = edge.y + R.r(-0.08, 0.1), L = R.r(0.24, 0.46) * k;
    if (z > edge.r[1] * 0.55 + edge.z && Math.abs(x) < edge.r[0] * 0.55) continue;
    locks.push(blade([[x, y, z], [x * 1.12, y - L * 0.5, z * 1.15 - 0.02], [x * 1.08 + R.r(-0.05, 0.05), y - L, z * 1.1]], R.r(0.06, 0.09) * k, 0.036 * k, [0, y, edge.z], 5, lock));
  }
  return [{ name: 'moss', n: U(0.02, cape, locks), asym: true, mat: 'moss', bone, col: (_x, y) => V.mix(hex('#3f6b2e'), hex('#87a83c'), ss(top - 0.2, top + 0.55 * k, y)), h: 0.026 * k, facets: tris, bev: 0.018, cull: 0.05 }];
}
/** Antler branch: curve points and end radii. */
export const branch = (pts: readonly V3[], r0: number, r1: number): Sdf => { const q = bez(pts, 6); return tube(q, q.map((_, i) => mix(r0, r1, i / 6)), 0.02); };
