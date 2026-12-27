// Old Man Stump in parts: trunk with annual rings, face, gray moss moustache and beard, root arms, an old axe in the crown. Front is +Z.
import { at, bez, blade, box, cone, cut, disp, ell, fell, hex, limb, M, mirror, node, noise3, poly, rng, ss, sub, tm, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { empty, finish, join, strip, type Mesh } from '../../kit/sheet.ts';
import { chain, lock, MAW, skeletonOf } from '../../mobs/common/beast.ts';
import { branch } from '../../mobs/forest/brute.ts';
import { shrooms } from '../../mobs/forest/leaves.ts';

const TAU = 6.28318;
export const SH: V3 = [1.12, 2.0, 0.12], EL: V3 = [1.95, 1.42, 0.3], WR: V3 = [1.98, 0.72, 0.86];
export const EYE: V3 = [0.46, 2.12, 1.12];
/** Root legs: origin, bend, tip. */
const LEGS = { front: [[0.62, 0.62, 0.86], [1.05, 0.62, 1.3], [1.42, 0.03, 1.72]], side: [[1.02, 0.6, -0.05], [1.6, 0.6, -0.12], [2.12, 0.03, -0.3]], back: [[0.6, 0.6, -0.86], [0.98, 0.62, -1.36], [1.3, 0.03, -1.85]] } as const;
export const BONES = skeletonOf([
  ['base', '', [0, 0.05, 0]], ['trunk', 'base', [0, 0.5, 0]], ['top', 'trunk', [0, 1.55, 0]], ['jaw', 'top', [0, 1.62, 0.8]], ['beard', 'jaw', [0, 1.12, 1.15]], ['crown', 'top', [0, 2.95, -0.55]], ['nose', 'top', [0, 1.92, 1.1]],
  ['brow.L', 'top', [0.48, 2.4, 1.05]], ['lid.L', 'top', [EYE[0], EYE[1] + 0.1, 0.9]], ['stache.L', 'top', [0.14, 1.78, 1.22]],
  ['arm.L', 'top', SH], ['fore.L', 'arm.L', EL], ['fist.L', 'fore.L', WR],
  ['front.L', 'base', LEGS.front[0]], ['side.L', 'base', LEGS.side[0]], ['back.L', 'base', LEGS.back[0]],
]);

const RIBS = 11, lean = (y: number): number => 0.045 * y;
/** Trunk radius: flare at the ground, bark ribs with narrow slits. */
const radius = (a: number, y: number): number => {
  const w = a * RIBS + y * 1.1 + 0.9 * noise3(Math.sin(a) * 2, y * 0.9, Math.cos(a) * 2), rib = Math.abs(Math.sin(w / 2)) ** 0.55;
  return 1.0 + 0.42 * Math.exp(-y / 0.5) + 0.1 * ss(1.9, 2.8, y) + 0.17 * rib - 0.11 + 0.05 * noise3(Math.sin(a) * 1.3, y * 1.4, Math.cos(a) * 1.3);
};
/** Point on the bark: angle, height, how far above it. */
export const onBark = (a: number, y: number, out = 0): V3 => { const r = radius(a, y) + out; return [Math.sin(a) * r, y, Math.cos(a) * r - lean(y)]; };
export const TOP = (x: number, z: number): number => 2.82 - 0.13 * z + 0.02 * Math.sin(x * 5);
const bark = (x: number, y: number, z: number): V3 => {
  const r = Math.hypot(x, z + lean(y)), deep = ss(radius(Math.atan2(x, z), y) - 0.1, radius(Math.atan2(x, z), y) + 0.02, r);
  return V.mul(V.mix(hex('#3a2c50'), hex('#7a6186'), ss(0.1, 2.7, y) * 0.75 + 0.25 * deep), 0.8 + 0.25 * noise3(x * 3, y * 2, z * 3));
};

const RINGS = 14;
/** Cut face as a grid along the annual rings: a lattice would smear the rings. */
function disc(): Mesh {
  const N = 40, m = empty();
  for (let k = 0; k <= RINGS; k++) for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU, r = (k / RINGS) * 0.99, x = Math.sin(a) * r, z = Math.cos(a) * r - 0.12, p = k * N + i, q = k * N + ((i + 1) % N);
    m.pos.push(x, TOP(x, z) + 0.035 + (k % 2 ? -0.014 : 0.004), z); m.paint.push(x, z, 0.4); m.ao.push(k % 2 ? 0.8 : 1);
    if (k < RINGS) { if (k) m.idx.push(p, p + N, q); m.idx.push(q, p + N, q + N); }
  }
  return finish(m);
}

export function body(): Part[] {
  const shell = node((x, y, z) => { const q = z + lean(y), r = Math.hypot(x, q); return Math.max((r - radius(Math.atan2(x, q), y)) * 0.62, y - TOP(x, z), -y); }, [0, 1.45, 0], 2.3);
  // cheeks and cheekbones: the face protrudes from the bark
  const face = U(0.12, at(fell(0.74, 0.3, 0.24, 18, 0.07, 6, 0.22, true), [0, 1.86, 0.92]), mirror(at(fell(0.36, 0.28, 0.24, 14, 0.06, 4), [0.58, 1.68, 0.86])), at(fell(0.86, 0.22, 0.22, 16, 0.06, 8, 0.2, true), [0, 2.4, 0.84]));
  const holes = [mirror(at(ell(0.3, 0.215, 0.24), [EYE[0], EYE[1], 1.2], [0, 0.3, 0])), at(ell(0.62, 0.3, 0.5), [0, 1.44, 1.0])];
  const skin = (_x: number, y: number): [string, string, number] => (y < 0.62 ? ['trunk', 'base', ss(0.05, 0.6, y)] : ['top', 'trunk', ss(0.75, 1.75, y)]);
  const rings = (x: number, z: number): V3 => { const k = Math.round((Math.hypot(x, z + 0.12) / 0.99) * RINGS); return V.mul(k % 2 ? hex('#a06a38') : hex('#f2d296'), k > RINGS - 2 ? 0.6 : 1 - 0.012 * k); };
  const crack = (a: number, l: number): Sdf => { const p = (r: number, w: number): V3 => { const x = Math.sin(a + w) * r - 0.05, z = Math.cos(a + w) * r - 0.12; return [x, TOP(x, z) + 0.035, z]; }; return tube([p(0.06, 0), p(l * 0.4, 0.16), p(l * 0.7, -0.05), p(l, 0.06)], [0.02, 0.026, 0.034, 0.045]); };
  const splinters: Sdf[] = [], R = rng(4);
  for (let i = 0; i < 15; i++) { const a = 1.75 + (i / 14) * 2.8 + R.r(-0.06, 0.06), h = 0.24 + 0.46 * Math.sin((i / 14) * 3.14) * R.r(0.6, 1.15), p: V3 = [Math.sin(a) * 1.03, 2.72, Math.cos(a) * 1.03 - 0.12]; splinters.push(limb(p, [p[0] * 0.98, 3.0 + h, p[2] * 0.98 - 0.05], 0.17, 0.02, 5, 0.012, { ph: i, sx: 1.15, sz: 0.7 })); }
  return [
    { name: 'trunk', n: sub(0.05, U(0.09, shell, face), ...holes), asym: true, mat: 'wood', h: 0.042, tris: 4600, wear: 0.085, cull: 0.14, skin, col: bark, paint: (x, y, z) => [Math.atan2(x, z) * 0.7, y, 0.3] },
    { name: 'saw cut', mesh: disc(), asym: true, loose: true, mat: 'plain', bone: 'top', col: (x, _y, z) => rings(x, z) },
    { name: 'cracks', n: U(0, crack(0.5, 0.95), crack(2.6, 0.75), crack(4.4, 0.9)), asym: true, loose: true, mat: 'plain', bone: 'top', h: 0.024, tris: 130, col: '#4a2c1c' },
    { name: 'splinters', n: U(0.02, splinters), asym: true, mat: 'wood', bone: 'top', h: 0.02, tris: 1500, wear: 0.035, cull: 0.05, col: (_x, y) => V.mix(hex('#5b4560'), hex('#e6bd80'), ss(2.85, 3.15, y)) },
  ];
}

export function face(): Part[] {
  const brow = tm(poly([[0, 1, 0, 0.13], [0, -1, 0, 0.12], [1, 0.25, 0, 0.42], [-1, 0.1, 0, 0.42], [0, 0.15, 1, 0.17], [0, 0, -1, 0.2], [0.5, 0, 1, 0.33], [-0.4, -0.5, 0.6, 0.25]], 0.035, 0.55), M.euler([0.48, 2.5, 1.08], [0.05, 0.32, 0.27]));
  const tooth = (x: number, y: number, l: number, up: number): Sdf => limb([x, y, 1.3 - x * x * 0.42], [x * 1.02, y + l * up, 1.33 - x * x * 0.42], 0.085, 0.06, 5, 0.014, { ph: x * 9, sz: 0.7 });
  /** Strands in sheets: root, length, where it droops, width. Upper ones lie over lower ones. */
  const hair = (seed: number, list: readonly (readonly [V3, V3, number, number])[]): Mesh => { const R = rng(seed); return join(...list.map(([p, d, l, w]) => { const g = V.norm(V.add(d, [R.r(-0.1, 0.1), R.r(-0.08, 0.08), 0])), side = V.norm([p[0] * 0.5, 0.5, 1]), L = l * R.r(0.88, 1.14); return strip([p, V.add(V.add(p, V.mul(g, L * 0.4)), V.mul(side, L * 0.14)), V.add(V.add(p, V.mul(g, L * 0.75)), V.mul(side, L * 0.09)), V.add(p, V.mul(g, L))], w, side, { prof: (t) => [0.62, 1, 0.72, 0.06][Math.round(t * 3)], fold: 0.32, ao: 0.55 }); })); };
  const range = <T>(n: number, f: (i: number, t: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0));
  const stache = [0, 1, 2].flatMap((row) => range(8 - row, (_i, t): [V3, V3, number, number] => [[0.07 + t * 0.52, 1.66 + row * 0.075 - t * t * 0.12, 1.36 + row * 0.035 - t * t * 0.24], [0.35 + t * 0.85, -1 + t * 0.55, 0.1 - t * 0.35], 0.5 + 0.16 * Math.sin(t * 3), 0.1]));
  const beard = [0, 1, 2].flatMap((row) => range(11 - row, (i, t): [V3, V3, number, number] => { const x = (t - 0.5) * (1.3 - row * 0.1); return [[x, 1.06 + row * 0.07, 1.26 + row * 0.03 - x * x * 0.42], [x * 0.22, -1, 0.12], (0.62 - Math.abs(x) * 0.5) * (1 - row * 0.12) + (i % 2) * 0.08, 0.1]; }));
  const bush = [0, 1].flatMap((row) => range(7, (_i, t): [V3, V3, number, number] => [[0.08 + t * 0.84, 2.46 + row * 0.08 + t * 0.2, 1.26 + row * 0.02 - t * t * 0.3], [0.7 + t * 0.6, -0.42 + t * 0.55, 0.7], 0.2 + 0.12 * t, 0.075]));
  const grey = (y0: number, y1: number) => (_x: number, y: number): V3 => V.mix(hex('#5f8238'), hex('#c3cf8e'), ss(y0, y1, y));
  const nose = U(0.05, limb([0, 2.02, 1.02], [0, 1.82, 1.5], 0.2, 0.235, 8, 0.04), at(fell(0.2, 0.17, 0.15, 12, 0.04, 5), [0, 1.8, 1.5]));
  return [
    { name: 'eyes', n: at(ell(0.25, 0.17, 0.11), EYE, [0, 0.3, 0]), mirror: true, mat: 'plain', glow: 'eye', bone: 'top', noAO: true, cull: false, h: 0.024, tris: 130, col: (x, y) => V.mix([0.75, 1, 1], [0.03, 0.42, 0.75], ss(0.12, 1, Math.hypot(Math.abs(x) - EYE[0], (y - EYE[1]) * 1.3) / 0.23)) },
    // eyelid raised at rest: peeks from under the brow and hides the top of the eye
    { name: 'eyelids', n: cut(0.02, at(fell(0.29, 0.2, 0.22, 14, 0.04, 3), [EYE[0], EYE[1] + 0.17, 1.03], [0.1, 0.3, -0.12]), []), mirror: true, mat: 'wood', bone: 'lid.L', h: 0.026, tris: 170, wear: 0.03, col: '#6a5276' },
    { name: 'brows', n: brow, mirror: true, mat: 'wood', bone: 'brow.L', h: 0.024, tris: 260, wear: 0.05, col: '#4c3a5e' },
    { name: 'brow moss', mesh: hair(3, bush), mirror: true, loose: true, mat: 'moss', bone: 'brow.L', col: grey(2.2, 2.7) },
    { name: 'nose', n: nose, asym: true, mat: 'wood', bone: 'nose', h: 0.028, tris: 460, wear: 0.05, cull: 0.05, col: (_x, y, z) => V.mix(hex('#6d5478'), hex('#a77f8e'), ss(1.25, 1.6, z) + 0 * y) },
    { name: 'hollow', n: at(ell(0.6, 0.3, 0.34), [0, 1.44, 0.72]), asym: true, mat: 'plain', bone: 'top', col: MAW, h: 0.045, tris: 130, cull: false },
    { name: 'lip', n: U(0.05, at(fell(0.66, 0.15, 0.3, 18, 0.05, 7, 0.22, true), [0, 1.13, 1.0]), mirror(at(fell(0.2, 0.16, 0.2, 12, 0.04, 5), [0.5, 1.2, 0.98]))), asym: true, mat: 'wood', bone: 'jaw', h: 0.032, tris: 560, wear: 0.06, cull: 0.07, col: '#5f4a6e' },
    { name: 'teeth lower', n: U(0, tooth(-0.38, 1.18, 0.2, 1), tooth(-0.13, 1.18, 0.14, 1), tooth(0.16, 1.18, 0.21, 1), tooth(0.4, 1.18, 0.13, 1)), asym: true, mat: 'horn', bone: 'jaw', h: 0.02, tris: 280, wear: 0.02, col: '#e6cfa0', cull: 0.03 },
    { name: 'teeth upper', n: U(0, tooth(-0.26, 1.72, 0.17, -1), tooth(0.02, 1.73, 0.13, -1), tooth(0.29, 1.72, 0.19, -1)), asym: true, mat: 'horn', bone: 'top', h: 0.02, tris: 210, wear: 0.02, col: '#e6cfa0', cull: 0.03 },
    { name: 'whiskers', mesh: hair(5, stache), mirror: true, loose: true, mat: 'moss', bone: 'stache.L', col: grey(1.05, 1.8) },
    { name: 'beard', mesh: hair(7, beard), asym: true, loose: true, mat: 'moss', bone: 'beard', col: grey(0.4, 1.15) },
  ];
}

/** Arm: a bundle of twisted roots ending in a half-meter knot fist. */
export function arms(): Part[] {
  const skin = chain('top', ['arm.L', SH, EL, 0.2], ['fore.L', EL, WR, 0.16], ['fist.L', WR, V.add(WR, V.sub(WR, EL)), 0.1]), path = bez([V.add(SH, [-0.2, 0.02, 0]), V.add(SH, [0.5, 0.12, 0]), V.add(EL, [0.22, 0, 0]), WR], 12), strands: Sdf[] = [];
  for (let k = 0; k < 4; k++) strands.push(tube(path.map((p, i) => { const t = i / 12, a = k * 1.571 + t * 4.4, r = 0.13 + 0.09 * t; return [p[0] + Math.cos(a) * r * 0.75, p[1] + Math.sin(a) * r, p[2] + Math.cos(a) * r * 0.75]; }), path.map((_, i) => 0.15 + 0.055 * Math.sin((i / 12) * 5 + k)), 0.03));
  const d = V.norm(V.sub(WR, EL)), F = M.frame(V.add(WR, V.mul(d, 0.3)), d, [0.15, 0.3, 1]), knot = fell(0.4, 0.3, 0.3, 16, 0.07, 5), F4 = [-1.5, -0.5, 0.5, 1.5], fingers = U(0, F4.map((i) => U(0.02, limb([i * 0.235, 0.0, 0.2], [i * 0.24, 0.36 - Math.abs(i) * 0.03, 0.42], 0.115, 0.13, 6, 0.03), limb([i * 0.24, 0.36 - Math.abs(i) * 0.03, 0.42], [i * 0.19, 0.5 - Math.abs(i) * 0.02, 0.06], 0.128, 0.085, 6, 0.03))), limb([-0.4, -0.06, 0.08], [-0.56, 0.26, 0.3], 0.13, 0.08, 6, 0.03));
  return [
    { name: 'arms', n: disp(U(0.035, strands), (x, y, z) => 0.012 * Math.sin((x + y + z) * 16), 0.015), mirror: true, mat: 'wood', h: 0.035, tris: 1500, wear: 0.055, cull: 0.06, skin, col: (x, y) => V.mix(hex('#5d4870'), hex('#85687f'), ss(2.0, 0.8, y) + 0 * x) },
    { name: 'fists', n: tm(knot, F), X: F, mirror: true, mat: 'wood', bone: 'fist.L', h: 0.034, facets: 40, bev: 0.028, cull: 0.07, col: '#5d4668' },
    { name: 'fingers', n: tm(fingers, F), X: F, mirror: true, mat: 'wood', bone: 'fist.L', h: 0.022, tris: 900, wear: 0.05, cull: 0.05, col: '#7f6282' },
    // earth and moss packed into the knots
    { name: 'arm moss', n: U(0.04, at(ell(0.3, 0.12, 0.26), V.add(SH, [0.34, 0.22, -0.02]), [0, 0, -0.45]), at(ell(0.2, 0.09, 0.2), V.add(SH, [0.62, 0.06, 0.02]), [0, 0, -0.75]), blade([V.add(SH, [0.5, 0.05, 0.2]), V.add(SH, [0.56, -0.24, 0.27]), V.add(SH, [0.52, -0.48, 0.22])], 0.12, 0.05, SH, 5, lock), blade([V.add(SH, [0.3, 0.1, 0.24]), V.add(SH, [0.32, -0.16, 0.33]), V.add(SH, [0.3, -0.36, 0.26])], 0.11, 0.05, SH, 5, lock)), mirror: true, mat: 'moss', bone: 'arm.L', h: 0.032, tris: 320, cull: 0.03, col: '#7d9a45' },
  ];
}

export function legs(): Part[] {
  return (['front', 'side', 'back'] as const).map((name, i): Part => {
    const p = LEGS[name], out = V.norm([p[2][0] - p[0][0], 0, p[2][2] - p[0][2]]), flank: V3 = [-out[2], 0, out[0]], toe = (k: number): Sdf => tube(bez([V.add(p[1], [0, -0.1, 0]), V.add(V.add(p[1], V.mul(out, 0.28)), V.mul(flank, k * 0.25)), V.add(V.add(p[2], V.mul(out, -0.12)), V.mul(flank, k * 0.5))], 5), [0.16, 0.145, 0.125, 0.1, 0.075, 0.03], 0.03);
    return { name: `roots ${name}`, n: disp(U(0.06, tube(bez([V.add(p[0], [-0.18 * out[0], 0, -0.18 * out[2]]), p[0], V.add(p[1], [0, 0.05, 0]), p[2]], 8), [0.36, 0.35, 0.32, 0.29, 0.25, 0.2, 0.15, 0.1, 0.04], 0.06), toe(1), toe(-1)), (x, y, z) => 0.016 * Math.sin(y * 20 + (x - z) * 9 + i), 0.02), mirror: true, mat: 'wood', bone: `${name}.L`, h: 0.038, tris: 620, wear: 0.06, cull: 0.08, col: (_x, y) => V.mix(hex('#31264a'), hex('#665073'), ss(0, 0.55, y)) };
  });
}

/** What grew over a hundred years: moss on the crown, dry branches, mushrooms, tinder fungi and a forgotten axe. */
export function crown(): Part[] {
  const cap = node((x, y, z) => { const r = Math.hypot(x, z + 0.12), a = Math.atan2(x, z), w = 0.3 + 0.22 * noise3(Math.sin(a) * 2, 4, Math.cos(a) * 2) + 0.12 * noise3(Math.sin(a) * 6, 9, Math.cos(a) * 6); return Math.max(Math.hypot((r - 1.08) / 1.7, y - 2.84 + 0.08 * z) - 0.12 - 0.03 * noise3(x * 5, y * 5, z * 5), -(Math.cos(a - 3.5) + 0.35 + w)); }, [0, 2.85, -0.12], 1.5);
  const R = rng(9), fringe = Array.from({ length: 17 }, (_, i): Sdf => { const a = 1.0 + (i / 16) * 5.0 + R.r(-0.1, 0.1), r = 1.12, l = R.r(0.3, 0.62), s = Math.sin(a), c = Math.cos(a); return blade([[s * r, 2.86, c * r - 0.12], [s * (r + 0.16), 2.78 - l * 0.45, c * (r + 0.16) - 0.12], [s * (r + 0.1), 2.76 - l, c * (r + 0.1) - 0.12]], R.r(0.12, 0.19), 0.06, [0, 2.8, -0.12], 5, lock); });
  const X = M.euler([0.34, 3.02, 0.02], [0.5, 0.7, -0.62]), shelf = (a: number, y: number, s: number): Sdf => { const r = 1.13; return at(cut(0.03, ell(0.3 * s, 0.1 * s, 0.26 * s), [[0, -1, 0, 0.03 * s]]), [Math.sin(a) * r, y, Math.cos(a) * r - lean(y)], [0, a, 0]); };
  return [
    { name: 'moss', n: U(0.03, cap, fringe), asym: true, mat: 'moss', bone: 'top', h: 0.034, facets: 330, bev: 0.022, cull: 0.05, col: (_x, y) => V.mix(hex('#4c7331'), hex('#9ab54e'), ss(2.7, 3, y)) },
    { name: 'boughs', n: U(0.03, branch([[-0.62, 2.7, -0.62], [-0.95, 3.25, -0.72], [-0.88, 3.7, -0.62], [-1.22, 4.1, -0.5]], 0.16, 0.035), branch([[-0.93, 3.45, -0.67], [-0.7, 3.75, -0.5], [-0.62, 4.0, -0.52]], 0.075, 0.02), branch([[-0.92, 3.2, -0.7], [-1.3, 3.4, -0.72], [-1.46, 3.7, -0.66]], 0.085, 0.02), branch([[0.66, 2.7, -0.66], [0.9, 3.2, -0.8], [1.2, 3.45, -0.7], [1.22, 3.85, -0.66]], 0.14, 0.03), branch([[1.02, 3.3, -0.76], [1.4, 3.36, -0.66], [1.62, 3.58, -0.56]], 0.07, 0.018)), asym: true, mat: 'wood', bone: 'crown', h: 0.022, tris: 1300, wear: 0.04, cull: 0.03, col: (_x, y) => V.mix(hex('#54415f'), hex('#a58a86'), ss(2.9, 4, y)) },
    { name: 'axe handle', n: tm(limb([0, 0.1, 0], [0, 1.02, 0.1], 0.055, 0.062, 7, 0.014, { sz: 1.3 }), X), asym: true, mat: 'wood', bone: 'top', h: 0.02, tris: 200, wear: 0.03, col: '#a9743f' },
    { name: 'axe', n: tm(U(0.01, box(0.05, 0.11, 0.13, 0.02), poly([[1, 0, 0.085, 0.05], [-1, 0, 0.085, 0.05], [0, 0, -1, -0.05], [0, 0.42, 1, 0.42], [0, -0.42, 1, 0.42], [0, 1, -0.45, 0.11], [0, -1, -0.45, 0.11]], 0.008, 0.6)), M.mul(X, M.euler([0, 0.05, 0], [1.05, 0, 0]))), asym: true, mat: 'metal', bone: 'top', h: 0.0115, tris: 460, wear: 0.03, col: '#8d8792' },
    { name: 'polypores', n: U(0, shelf(1.05, 2.5, 1), shelf(1.25, 2.22, 0.75), shelf(-1.2, 2.42, 1.1), shelf(-1.0, 2.68, 0.7), shelf(2.4, 1.5, 1.2), shelf(-2.3, 1.75, 1.1), shelf(-2.6, 1.3, 0.8)), asym: true, mat: 'mush', bone: 'top', h: 0.026, tris: 620, wear: 0.03, cull: 0.03, col: (_x, y) => V.mix(hex('#c9763a'), hex('#ecb065'), 0.5 + 0.5 * Math.sin(y * 60)) },
    ...shrooms([{ p: [-0.5, 2.9, 0.26], s: 0.34, tilt: [0.15, 0, 0.2] }, { p: [-0.84, 2.88, -0.16], s: 0.25, tilt: [0, 0, 0.4] }, { p: [0.12, 2.86, 0.68], s: 0.21, tilt: [0.35, 0, 0.1] }, { p: [0.78, 2.9, -0.42], s: 0.27, tilt: [-0.2, 0, -0.4] }], { bone: 'top' }),
  ];
}
