// Blind Drill in parts: low mole body, a star nose instead of a drill bit, shovel paws wider than the body, dark glasses and an ill-sized helmet. Front is +Z.
import { at, bez, box, cone, cut, disp, ell, fell, hex, limb, M, mirror, noise3, poly, prism, rng, ss, sub, tm, torus, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { join, rope, strip, type Mesh } from '../../kit/sheet.ts';
import { chain, MAW, skeletonOf, TONGUE } from '../../mobs/common/beast.ts';
import { slab } from '../../mobs/mines/rocks.ts';

const TAU = 6.28318;
const HEAD: V3 = [0, 1.1, 0.75], NOSE: V3 = [0, 0.98, 2.5], CAP: V3 = [0, 1.74, 1.3], EYE: V3 = [0.46, 1.44, 1.98];
const SH: V3 = [1.2, 1.0, 0.72], EL: V3 = [1.82, 0.92, 0.9], WR: V3 = [2.0, 0.5, 1.42], HIP: V3 = [0.98, 0.62, -1.35], FOOT: V3 = [1.42, 0.12, -1.25], TAIL: V3 = [0, 0.8, -2.0];
export const BONES = skeletonOf([
  ['base', '', [0, 0.05, 0]], ['body', 'base', [0, 0.75, -0.7]], ['head', 'body', HEAD], ['jaw', 'head', [0, 0.86, 1.5]], ['nose', 'head', NOSE], ['cap', 'head', CAP], ['tail', 'body', TAIL],
  ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', WR], ['leg.L', 'body', HIP], ['foot.L', 'leg.L', FOOT],
]);
const HULL = U(0.24, at(fell(1.42, 1.02, 1.62, 32, 0.12, 4, 0.16, true), [0, 1.14, -0.55]), at(fell(1.44, 0.84, 0.86, 24, 0.1, 6, 0.16, true), [0, 1.04, 0.5]));
const pelt = (x: number, y: number, z: number): V3 => V.mix(V.mix(hex('#33264f'), hex('#76589c'), ss(0.3, 2.0, y)), hex('#a883b8'), 0.4 * ss(0.08, 0.3, noise3(x * 1.6, y * 1.6, z * 1.1)) * ss(1.2, 2, y));
const onHull = (x: number, y: number, z: number): V3 => { const c: V3 = [0, 0.9, -0.4], d = V.norm(V.sub([x, y, z], c)); let t = 3; for (let i = 0; i < 90; i++) { const p = V.add(c, V.mul(d, t)), f = HULL.f(p[0], p[1], p[2]); if (f < 0.004) break; t -= Math.max(0.004, f * 0.6); } return V.add(c, V.mul(d, t)); };
/** Point on the back and where it faces: rocks and crystals seat here. */
export const seat = (x: number, y: number, z: number): { p: V3; n: V3 } => { const p = onHull(x, y, z); return { p, n: V.norm(V.sub(p, [0, 0.7, -0.5])) }; };

export function body(): Part[] {
  const R = rng(5);
  // fur in overlapping strands, tail to nape: upper ones lie over lower ones
  const hair: Mesh = join(...[-2.1, -1.75, -1.4, -1.05, -0.7, -0.35, 0.02, 0.4].flatMap((z, row) => { const n = 11 - (row % 2); return Array.from({ length: n }, (_, i) => { const a = ((i / (n - 1)) - 0.5) * 3.5 + R.r(-0.05, 0.05), l = R.r(0.44, 0.66), at = (t: number, up: number): V3 => { const { p, n: out } = seat(Math.sin(a) * 1.6, 0.8 + Math.cos(a) * 1.4, z + 0.2 - l * t); return V.add(p, V.mul(out, up)); }, { n: face } = seat(Math.sin(a) * 1.6, 0.8 + Math.cos(a) * 1.4, z); return strip([at(0, 0.01), at(0.35, 0.09), at(0.7, 0.12), at(1, 0.1)], 0.17 * R.r(0.85, 1.2), face, { prof: (t) => [0.55, 1, 0.75, 0.06][Math.round(t * 3)], fold: 0.3, ao: 0.6 }); }); }));
  return [
    { name: 'carcass', n: HULL, asym: true, mat: 'fur', h: 0.05, tris: 2600, wear: 0.06, cull: 0.16, skin: (_x, y) => ['body', 'base', ss(0.05, 0.6, y)], col: pelt },
    { name: 'tufts', mesh: hair, asym: true, loose: true, mat: 'fur', bone: 'body', col: (x, y, z, _u, i) => V.mix(V.mix(hex('#3f2f66'), hex('#9476b8'), ss(0.5, 2.1, y)), hex('#c4a0cc'), 0.22 * (0.5 + 0.5 * Math.sin(Math.floor(i / 12) * 2.3)) + 0 * (x + z)) },
    { name: 'tail', n: disp(tube(bez([TAIL, [0, 0.74, -2.3], [0.1, 0.5, -2.6], [0.22, 0.5, -2.95]], 7), [0.24, 0.2, 0.17, 0.14, 0.115, 0.09, 0.06, 0.02], 0.02), (_x, _y, z) => 0.012 * Math.sin(z * 42), 0.014), asym: true, mat: 'skin', bone: 'tail', h: 0.028, tris: 420, wear: 0.03, col: '#c9789a' },
    // piled up over years underground: slate slabs and dust on the nape
    { name: 'shale', n: U(0.02, ([[-0.7, 1.9, -0.7, 0.3], [0.62, 1.95, -1.05, 0.26], [0.1, 2.1, -0.3, 0.24], [-0.35, 1.8, -1.6, 0.24], [0.95, 1.7, -0.35, 0.22]] as const).map(([x, y, z, r], i) => { const { p, n } = seat(x, y, z); return tm(slab([0, 0, 0], [r, r * 0.4, r * 0.85], [0.1, i * 1.3, 0.1], i + 3), M.frame(p, n, [0, 0, 1])); })), asym: true, mat: 'stone', moss: 0, bone: 'body', h: 0.032, facets: 110, bev: 0.022, cull: 0.04, col: '#7d7890' },
  ];
}

export function head(): Part[] {
  const skull = U(0.16, at(fell(0.96, 0.72, 0.86, 28, 0.08, 6, 0.16, true), [0, 1.2, 1.3]), limb([0, 1.08, 1.6], [0, 1.0, 2.34], 0.56, 0.3, 12, 0.08, { sx: 1.15 }), mirror(at(fell(0.4, 0.36, 0.4, 14, 0.06, 5), [0.52, 0.98, 1.6])));
  const star: Sdf[] = Array.from({ length: 11 }, (_, i) => { const a = (i / 11) * TAU, l = i % 2 ? 0.5 : 0.64, s = Math.sin(a), c = Math.cos(a); return tube([[s * 0.13, c * 0.13, 0.02], [s * l * 0.55, c * l * 0.55, 0.1], [s * l * 0.9, c * l * 0.9, 0.08], [s * l * 1.12, c * l * 1.12, 0.18]], [0.09, 0.085, 0.078, 0.058], 0.02); }), NX = M.euler(NOSE, [-0.4, 0, 0]);
  const G = M.euler(EYE, [-0.28, 0.42, 0]), tooth = (x: number): Sdf => tm(poly([[1, 0, 0, 0.105], [-1, 0, 0, 0.105], [0, 0, 1, 0.05], [0, 0, -1, 0.06], [0, 1, 0, 0.2], [0, -1, 0.35, 0.2]], 0.02, 0.3), M.euler([x, 0.62, 2.16], [-0.12, 0, x * 0.3]));
  const whisker = (y: number, l: number, up: number): Mesh => strip([[0.3, y, 2.2], [0.3 + l * 0.5, y + up * 0.6, 2.32], [0.3 + l, y + up - 0.05, 2.2]], 0.022, [0, 0.3, 1], { prof: (t) => 1 - 0.8 * t, ao: 1 });
  return [
    { name: 'head', n: sub(0.04, skull, at(ell(0.5, 0.16, 0.6), [0, 0.76, 2.0])), asym: true, mat: 'fur', bone: 'head', h: 0.04, tris: 2400, wear: 0.05, cull: 0.1, col: (x, y, z) => V.mix(pelt(x, y + 0.3, z), hex('#a78bbd'), ss(1.8, 2.4, z) * 0.75) },
    { name: 'snout', n: at(fell(0.3, 0.26, 0.2, 14, 0.05, 3, 0.2, true), [0, 0.99, 2.38]), asym: true, mat: 'skin', bone: 'head', h: 0.034, tris: 260, wear: 0.04, col: '#d98aa6' },
    // star of eleven tentacles: spins like a drill bit
    { name: 'star', n: tm(U(0.03, star, at(ell(0.17, 0.17, 0.14), [0, 0, 0.06])), NX), X: NX, asym: true, mat: 'skin', bone: 'nose', h: 0.03, tris: 1500, wear: 0.04, cull: false, col: (x, y) => V.mix(hex('#c24a7c'), hex('#ffb0c4'), ss(0.1, 0.5, Math.hypot(x - NOSE[0], y - NOSE[1]))) },
    { name: 'nostrils', n: tm(U(0, at(ell(0.05, 0.06, 0.04), [0.07, 0.02, 0.19]), at(ell(0.05, 0.06, 0.04), [-0.07, 0.02, 0.19])), NX), asym: true, loose: true, mat: 'plain', bone: 'nose', h: 0.018, tris: 70, cull: false, col: '#4a1230' },
    { name: 'whiskers', mesh: join(whisker(0.96, 0.75, 0.2), whisker(0.9, 0.8, 0.02), whisker(0.84, 0.7, -0.14)), mirror: true, loose: true, mat: 'leaf', bone: 'head', col: '#e8d8ee' },
    { name: 'maw', n: at(ell(0.42, 0.14, 0.5), [0, 0.76, 1.92]), asym: true, mat: 'plain', bone: 'head', h: 0.04, tris: 110, cull: false, col: MAW },
    { name: 'jaw', n: at(fell(0.46, 0.13, 0.52, 16, 0.04, 7, 0.2, true), [0, 0.6, 1.8]), asym: true, mat: 'fur', bone: 'jaw', h: 0.034, tris: 380, wear: 0.04, cull: 0.05, col: '#8c6fae' },
    { name: 'tongue', n: at(fell(0.2, 0.05, 0.3, 10, 0.02, 3, 0.2, true), [0, 0.72, 1.98]), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'jaw', h: 0.026, tris: 100, col: TONGUE },
    { name: 'incisors', n: U(0, tooth(0.11), tooth(-0.11)), asym: true, mat: 'horn', bone: 'head', h: 0.022, tris: 220, wear: 0.03, cull: false, col: '#f0dfae' },
    // glasses: copper rims, black lenses with a teal crescent
    { name: 'rings', n: tm(at(torus(0.3, 0.075, 0.085, 0.02), [0, 0, 0], [Math.PI / 2, 0, 0]), G), mirror: true, mat: 'metal', bone: 'head', h: 0.024, tris: 420, wear: 0.03, cull: 0.02, col: '#b27a45' },
    { name: 'lenses', n: tm(at(ell(0.28, 0.28, 0.12), [0, 0, 0.0]), G), mirror: true, mat: 'plain', glow: 'eye', noAO: true, bone: 'head', h: 0.026, tris: 420, cull: false, col: (x, y, z) => { const p = M.inv(G, Math.abs(x), y, z), r = Math.hypot(p[0], p[1]) / 0.27, moon = ss(0.92, 0.84, r) * ss(0.84, 0.94, Math.hypot(p[0] - 0.05, p[1] + 0.09) / 0.27); return V.mix([0.004, 0.02, 0.045], [0.25, 0.95, 1], moon); } },
    { name: 'strap', mesh: rope(Array.from({ length: 19 }, (_, i): V3 => { const a = (i / 18) * TAU; return [Math.sin(a) * (0.97 - 0.1 * Math.cos(a)), 1.42 + 0.06 * Math.cos(a), 1.26 + Math.cos(a) * 0.86]; }), 6, (_t, q) => [Math.cos(q) * 0.035, Math.sin(q) * 0.085, 0.9], { closed: true }), asym: true, loose: true, mat: 'leather', bone: 'head', col: '#6a4632' },
    { name: 'nose bridge', n: tube([[-0.2, 1.46, 2.14], [0, 1.5, 2.2], [0.2, 1.46, 2.14]], 0.05), asym: true, loose: true, mat: 'metal', bone: 'head', h: 0.022, tris: 90, col: '#b27a45' },
  ];
}
/** Helmet with a lamp, in the axes of the middle of its bottom. */
export const helmet = (X: ReturnType<typeof M.euler>, bone?: string): Part[] => {
  const T = (n: Sdf): Sdf => tm(n, X), base = { asym: true, loose: true, ...(bone ? { bone } : {}) } as const, lamp: V3 = [0, 0.3, 0.62];
  return [
    { name: 'hardhat', n: T(U(0.03, cut(0.02, sub(0.02, ell(0.66, 0.58, 0.7), ell(0.58, 0.5, 0.62)), [[0, -1, 0, 0.02]]), cut(0.015, at(ell(0.82, 0.09, 0.9), [0, 0.02, 0.06]), [[0, -1, 0, 0.03]]), tube([[0, 0.26, -0.66], [0, 0.54, -0.36], [0, 0.61, 0], [0, 0.54, 0.38]], 0.06, 0.02))), ...base, mat: 'metal', h: 0.03, tris: 1300, wear: 0.05, cull: false, col: (x, y, z) => V.mix(hex('#e8921e'), hex('#ffc648'), 0.5 + 0.5 * noise3(x * 3, y * 3, z * 3)) },
    { name: 'lantern', n: T(at(prism(0.2, 0.2, 0.25, 10, 0.02), lamp, [Math.PI / 2, 0, 0])), ...base, mat: 'metal', h: 0.024, tris: 260, wear: 0.03, cull: false, col: '#5d5064' },
    { name: 'lamp', n: T(at(ell(0.19, 0.19, 0.09), V.add(lamp, [0, 0, 0.2]))), ...base, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.024, tris: 170, col: (x, y) => V.mix(hex('#fff6cf'), hex('#ffc04a'), ss(0.04, 0.2, Math.hypot(x - X.t[0], y - X.t[1] - 0.3))) },
    // patch and dent: the helmet is a hundred years old
    { name: 'patch', n: T(at(box(0.14, 0.02, 0.11, 0.01), [-0.42, 0.42, 0.14], [0.2, 0.3, 0.75])), ...base, mat: 'metal', h: 0.0145, tris: 90, wear: 0.02, cull: false, col: '#8d8792' },
  ];
};
const ON = M.euler(CAP, [-0.14, 0.1, 0.1]);
export const cap = (): Part[] => helmet(ON, 'cap');
/** The same helmet on its own: in the dark it alone glows. */
export const lone = (): Part[] => helmet(ON);

export function limbs(): Part[] {
  const front = chain('body', ['arm.L', SH, EL, 0.2], ['fore.L', EL, WR, 0.18]), F = M.euler(V.add(WR, [0.02, -0.02, 0.22]), [0.18, 0.28, -0.12]), claw = (i: number): Sdf => { const x = (i - 2) * 0.27, z = 0.5 - 0.055 * (i - 2) ** 2; return tm(tube([[x * 0.92, 0.02, z - 0.12], [x, 0.09, z + 0.18], [x * 1.08, 0.06, z + 0.55], [x * 1.1, -0.14, z + 0.86]], [0.135, 0.14, 0.125, 0.088], 0.02), F); };
  const back = chain('body', ['leg.L', HIP, FOOT, 0.2]), toe = (k: number): Sdf => cone([FOOT[0] + k * 0.12, 0.09, FOOT[2] + 0.36], [FOOT[0] + k * 0.15, 0.04, FOOT[2] + 0.62], 0.06, 0.01);
  const Q = rng(2);
  return [
    { name: 'shoulders', n: U(0.08, limb(V.add(SH, [-0.2, 0.04, 0]), EL, 0.5, 0.4, 9, 0.06), limb(EL, WR, 0.42, 0.34, 9, 0.05)), mirror: true, mat: 'fur', h: 0.04, tris: 1500, wear: 0.05, cull: 0.08, skin: front, col: (x, y, z) => V.mix(pelt(x, y + 0.2, z), hex('#4a3870'), 0.3) },
    // shovel palms: turned outward, like a mole's
    { name: 'shovels', n: tm(U(0.05, fell(0.66, 0.25, 0.56, 22, 0.06, 4, 0.2), [-2, -1, 0, 1, 2].map((i) => at(fell(0.16, 0.17, 0.22, 11, 0.03, i + 6), [i * 0.265, 0.05, 0.42 - 0.05 * i * i]))), F), X: F, mirror: true, mat: 'skin', bone: 'hand.L', h: 0.036, tris: 1100, wear: 0.05, cull: 0.05, col: (_x, y) => V.mix(hex('#a8557c'), hex('#e79ab0'), ss(0.25, 0.8, y)) },
    { name: 'claws', n: U(0.05, [0, 1, 2, 3, 4].map(claw)), mirror: true, mat: 'horn', bone: 'hand.L', h: 0.022, tris: 1500, wear: 0.03, cull: 0.02, col: (_x, _y, z) => V.mix(hex('#b79a80'), hex('#fff2d2'), ss(2.0, 2.5, z)) },
    { name: 'hind paws', n: U(0.05, at(fell(0.42, 0.5, 0.55, 16, 0.06, 5), [1.08, 0.6, -1.3]), limb([1.15, 0.5, -1.25], [FOOT[0], 0.14, FOOT[2]], 0.28, 0.16, 8, 0.04), cut(0.015, at(fell(0.24, 0.13, 0.4, 14, 0.04, 5), [FOOT[0], 0.08, FOOT[2] + 0.12]), [[0, -1, 0, 0]])), mirror: true, mat: 'fur', h: 0.036, tris: 900, wear: 0.04, cull: 0.06, skin: back, col: (_x, y) => V.mix(hex('#c9789a'), hex('#5c457f'), ss(0.14, 0.34, y)) },
    { name: 'leg claws', n: U(0, toe(-1), toe(0), toe(1)), mirror: true, mat: 'horn', bone: 'foot.L', h: 0.018, tris: 150, wear: 0.02, cull: 0.02, col: '#e8d8b4' },
    // cuffs: burlap wraps so the paws do not wear
    { name: 'wraps', mesh: join(...[0, 1, 2].map((k) => { const c = V.mix(EL, WR, 0.45 + 0.2 * k), X = M.frame(c, V.norm(V.sub(WR, EL)), [0, 0, 1]); return rope(Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * TAU; return M.pt(X, [Math.sin(a) * 0.42, 0.02 * Math.sin(a * 2 + k) + Q.r(-0.01, 0.01), Math.cos(a) * 0.42]); }), 6, (_t, q) => [Math.cos(q) * 0.035, Math.sin(q) * 0.075, 0.9], { closed: true, up: M.dir(X, [0, 1, 0]) }); })), mirror: true, loose: true, tuck: true, mat: 'cloth', bone: 'fore.L', col: '#b9a079' },
  ];
}
/** Hewer's harness: crossed straps, a coil of cable and a pickaxe on the side. */
export function gear(): Part[] {
  const loop = (z0: number, z1: number, w: number): V3[] => Array.from({ length: 21 }, (_, i): V3 => { const a = (i / 20) * TAU, z = z0 + (z1 - z0) * (0.5 + 0.5 * Math.sin(a)), { p, n } = seat(Math.sin(a) * 1.5, 1.0 + Math.cos(a) * 1.2, z); return V.add(p, V.mul(n, w)); });
  const coil = M.euler([-1.42, 1.32, -0.6], [0, 0, 1.15]), PX = M.euler([0.55, 2.02, -0.75], [1.35, 0.5, 0.25]);
  return [
    { name: 'belts', mesh: join(...[[0.35, -1.1], [-1.1, 0.35]].map(([a, b]) => rope(loop(a, b, 0.02), 6, (_t, q) => [Math.cos(q) * 0.1, Math.sin(q) * 0.04, 0.9], { closed: true, up: (_t, p) => V.norm(V.sub(p, [0, 0.7, -0.5])) }))), asym: true, loose: true, mat: 'leather', bone: 'body', col: '#6a4632' },
    { name: 'cable', n: tm(U(0.01, [0, 1, 2].map((i) => at(torus(0.26, 0.055), [0, i * 0.085, 0]))), coil), asym: true, loose: true, mat: 'cloth', bone: 'body', h: 0.026, tris: 620, wear: 0.02, col: '#c9a66a' },
    { name: 'haft', n: tm(limb([0, -0.65, 0], [0, 0.62, 0], 0.055, 0.062, 7, 0.014), PX), asym: true, loose: true, mat: 'wood', bone: 'body', h: 0.022, tris: 220, wear: 0.03, col: '#a9743f' },
    { name: 'pickaxe', n: tm(U(0.01, tube([[-0.56, 0.42, 0], [-0.28, 0.58, 0], [0, 0.63, 0], [0.28, 0.58, 0], [0.56, 0.42, 0]], [0.02, 0.065, 0.085, 0.065, 0.02], 0.02), box(0.09, 0.08, 0.085, 0.015)), PX), asym: true, loose: true, mat: 'metal', bone: 'body', h: 0.022, tris: 360, wear: 0.03, cull: false, col: '#8d8792' },
  ];
}
