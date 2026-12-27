// Toad King in parts: body, head with a maw across its whole width, paws, the lamp room of the swallowed beacon on its head instead of a crown. Front is +Z.
import { at, bez, cone, cut, ell, fell, hex, limb, M, mirror, noise3, poly, prism, rng, ss, strip, sub, tm, torus, tube, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { join, rope, type Mesh } from '../../kit/sheet.ts';
import { chain, MAW, skeletonOf, TONGUE } from '../../mobs/common/beast.ts';
import { lily, weeds } from '../../mobs/swamp/weeds.ts';

const TAU = 6.28318;
export const HEAD: V3 = [0, 1.5, -0.1], EYE: V3 = [0.9, 2.42, 0.86], SAC: V3 = [0, 1.0, 0.35], CROWN: V3 = [0, 2.2, -0.12];
const SH: V3 = [1.2, 1.12, 0.62], EL: V3 = [1.92, 0.86, 0.72], WR: V3 = [1.62, 0.2, 1.42], HIP: V3 = [1.05, 0.8, -0.95], KNEE: V3 = [2.12, 1.0, -0.25], HEEL: V3 = [1.72, 0.18, -1.05];
export const BONES = skeletonOf([
  ['base', '', [0, 0.05, 0]], ['body', 'base', [0, 0.6, -0.6]], ['head', 'body', HEAD], ['jaw', 'body', [0, 1.36, -0.05]], ['sac', 'body', SAC], ['crown', 'head', CROWN],
  ['eye.L', 'head', [0.84, 2.0, 0.72]], ['lid.L', 'eye.L', EYE],
  ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', WR], ['thigh.L', 'body', HIP], ['shin.L', 'thigh.L', KNEE], ['foot.L', 'shin.L', HEEL],
]);
const HULL = U(0.22, at(fell(1.72, 1.02, 1.55, 34, 0.12, 3, 0.16, true), [0, 1.12, -0.5]), at(fell(1.4, 0.78, 0.8, 24, 0.1, 5, 0.16, true), [0, 1.2, 0.35]));
/** Hide: violet darkness below, greenish back with dark spots. */
const hide = (x: number, y: number, z: number): V3 => {
  const spot = ss(0.16, 0.34, noise3(Math.abs(x) * 1.5 + 3, y * 1.4, z * 1.5)), top = ss(1.1, 2.2, y);
  return V.mix(V.mix(V.mix(hex('#412c6c'), hex('#7d5cb6'), ss(0.2, 1.7, y)), hex('#4f8f86'), top * 0.5), hex('#2c2558'), spot * 0.6 * ss(0.7, 1.3, y));
};
/** Warts: [x, y, z, radius] on the body surface. */
export const WARTS: readonly V3[] = [[0.42, 2.1, -0.72, 0.17], [0.98, 1.96, -0.5, 0.2], [0.78, 1.98, -1.12, 0.15], [1.42, 1.62, -0.72, 0.19], [1.28, 1.6, -1.3, 0.16], [0.3, 1.98, -1.36, 0.16], [0.76, 1.66, -1.72, 0.18], [1.6, 1.26, -0.98, 0.13], [0.22, 1.56, -1.92, 0.14], [1.24, 1.16, -1.74, 0.15]];
const onHull = ([x, y, z]: V3): V3 => { const c: V3 = [0, 1.0, -0.4], d = V.norm(V.sub([x, y, z], c)); let t = 3; for (let i = 0; i < 90; i++) { const p = V.add(c, V.mul(d, t)), f = HULL.f(p[0], p[1], p[2]); if (f < 0.004) break; t -= Math.max(0.004, f * 0.6); } return V.add(c, V.mul(d, t)); };
/** A wart sits on the hide and faces outward. */
export const wart = (w: V3, k: number, flat = 0.62): Sdf => { const p = onHull(w); return tm(fell(w[3]! * k, w[3]! * k * flat, w[3]! * k, 12, 0.03, 4), M.frame(p, V.norm(V.sub(p, [0, 0.9, -0.4])), [0, 0, 1])); };

export function body(): Part[] {
  return [
    { name: 'carcass', n: HULL, asym: true, mat: 'skin', h: 0.05, tris: 2600, wear: 0.07, cull: 0.16, skin: (_x, y) => ['body', 'base', ss(0.05, 0.6, y)], col: hide },
    { name: 'warts', n: U(0, WARTS.map((w) => wart(w, 1))), mirror: true, mat: 'skin', bone: 'body', h: 0.026, tris: 760, wear: 0.03, cull: 0.03, col: (_x, y) => V.mix(hex('#8a56a6'), hex('#d79ac8'), ss(1.2, 2.2, y)) },
    // dark inside of the sac: the glowing belly covers it from outside
    { name: 'dewlap', n: at(ell(1.18, 0.66, 0.78), [0, 0.86, 0.86]), asym: true, mat: 'skin', bone: 'sac', h: 0.06, tris: 420, cull: 0.1, col: '#8a5f86' },
  ];
}

const mouthY = (x: number): number => 1.5 + 0.1 * x * x;
export function head(): Part[] {
  const skull = U(0.16, at(fell(1.44, 0.52, 1.0, 34, 0.09, 6, 0.16, true), [0, 1.86, 0.74], [0.06, 0, 0]), at(fell(1.16, 0.3, 0.5, 18, 0.07, 4, 0.16, true), [0, 1.78, 1.38]), mirror(at(fell(0.42, 0.36, 0.4, 18, 0.06, 9), [0.86, 2.12, 0.62])), at(fell(0.3, 0.1, 0.42, 12, 0.05, 7, 0.2, true), [0, 2.32, 0.9], [0.1, 0, 0]));
  const gape = at(ell(1.5, 0.2, 1.2), [0, 1.44, 1.0]), jaw = U(0.12, at(fell(1.38, 0.24, 0.98, 30, 0.07, 8, 0.16, true), [0, 1.32, 0.76]), mirror(at(fell(0.34, 0.24, 0.3, 14, 0.05, 5), [1.26, 1.42, 0.56])));
  // lip as a thick roll: the mouth reads from any height
  const lip = (up: number): Sdf => { const p = Array.from({ length: 17 }, (_, i): V3 => { const a = -1.34 + (2.68 * i) / 16, x = Math.sin(a) * 1.42; return [x, mouthY(x) + up, 0.62 + Math.cos(a) * 1.17]; }); return tube(p, p.map((_, i) => 0.075 + 0.03 * Math.sin((i / 16) * 3.14)), 0.02); };
  const fang = (x: number, l: number): Sdf => { const z = 0.62 + Math.sqrt(Math.max(0, 1 - (x / 1.42) ** 2)) * 1.12; return cone([x, mouthY(x) - 0.06, z + 0.05], [x * 1.05, mouthY(x) + l, z + 0.16], 0.125, 0.014); };
  // gaze up and slightly forward: from above you see where it looks
  const LOOK = M.euler(EYE, [-0.5, 0.2, 0]), ball = at(ell(0.39, 0.39, 0.36), EYE, [0, 0.3, 0]);
  return [
    { name: 'head', n: sub(0.05, skull, gape), asym: true, mat: 'skin', bone: 'head', h: 0.042, tris: 2600, wear: 0.06, cull: 0.1, col: (x, y, z) => V.mix(V.mix(hide(x, y + 0.1, z), hex('#8a76c4'), ss(1.1, 1.8, z) * 0.45), hex('#33295f'), 0.75 * ss(0.05, 0.16, noise3(Math.abs(x) * 2.4 + 9, y * 2, z * 2.4) - 0.12)) },
    // throat: without it you can see right through the open maw
    { name: 'gullet', n: at(ell(1.2, 0.62, 0.5), [0, 1.52, 0.12]), asym: true, mat: 'plain', bone: 'body', col: '#2a0a1e', h: 0.06, tris: 260, cull: false },
    { name: 'palate', n: at(ell(1.24, 0.12, 0.98), [0, 1.62, 0.66]), asym: true, mat: 'plain', bone: 'head', col: MAW, h: 0.05, tris: 220, cull: false },
    { name: 'lip upper', n: lip(0.075), asym: true, mat: 'skin', bone: 'head', h: 0.032, tris: 620, wear: 0.03, cull: 0.04, col: '#a592d6' },
    { name: 'jaw', n: jaw, asym: true, mat: 'skin', bone: 'jaw', h: 0.04, tris: 1300, wear: 0.05, cull: 0.08, col: (_x, y) => V.mix(hex('#6b5aa8'), hex('#b3a4dc'), ss(1.1, 1.5, y)) },
    { name: 'lip lower', n: lip(-0.115), asym: true, mat: 'skin', bone: 'jaw', h: 0.032, tris: 620, wear: 0.03, cull: 0.04, col: '#cbbdea' },
    { name: 'maw bottom', n: at(ell(1.24, 0.1, 0.98), [0, 1.45, 0.66]), asym: true, mat: 'plain', bone: 'jaw', col: MAW, h: 0.05, tris: 220, cull: false },
    { name: 'tongue', n: at(fell(0.62, 0.1, 0.72, 16, 0.04, 3, 0.2, true), [0, 1.55, 0.78], [-0.05, 0, 0]), asym: true, mat: 'skin', paint: () => [0, -1, -1], bone: 'jaw', col: TONGUE, h: 0.04, tris: 220 },
    { name: 'fangs', n: U(0, fang(0.56, 0.3), fang(1.02, 0.22)), mirror: true, mat: 'horn', bone: 'jaw', col: '#efe6c8', h: 0.026, tris: 170, wear: 0.025, cull: 0.03 },
    // eyes as balls on top of the head, slit pupils across: a toad, not a froglet
    { name: 'eyes', n: ball, mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, bone: 'eye.L', h: 0.03, tris: 460, col: (x, y, z) => { const p = M.inv(LOOK, Math.abs(x), y, z), r = Math.hypot(p[0], p[1]) / 0.39; return p[2] < 0 ? [0.01, 0.12, 0.22] : V.mix([0.35, 0.95, 1], [0.01, 0.24, 0.5], ss(0.35, 0.95, r)); } },
    { name: 'pupils', n: tm(at(ell(0.25, 0.1, 0.06), [0, 0, 0.345]), LOOK), mirror: true, loose: true, mat: 'eye', noAO: true, cull: false, bone: 'eye.L', h: 0.02, tris: 150, col: '#0b0720' },
    { name: 'eyelids', n: cut(0.025, sub(0.02, at(ell(0.47, 0.46, 0.46), [EYE[0], EYE[1], EYE[2] - 0.02]), at(ell(0.38, 0.38, 0.35), EYE)), [[0, -0.55, 0.84, -0.55 * EYE[1] + 0.84 * EYE[2] - 0.1]]), mirror: true, mat: 'skin', bone: 'lid.L', h: 0.032, tris: 420, wear: 0.05, col: '#6b58ad' },
    { name: 'nostrils', n: at(ell(0.07, 0.045, 0.06), [0.2, 1.98, 1.72], [0.4, 0.4, 0]), mirror: true, loose: true, mat: 'plain', bone: 'head', col: '#1e1742', h: 0.02, tris: 50, cull: false },
    { name: 'head warts', n: U(0, ([[0.5, 2.05, 1.42, 0.1], [0.98, 1.86, 1.36, 0.11], [1.22, 1.96, 0.86, 0.13], [0.34, 2.24, 1.02, 0.08], [1.36, 1.72, 0.5, 0.12]] as const).map(([x, y, z, r], i) => at(fell(r, r * 0.8, r, 11, 0.02, i + 2), [x, y, z]))), mirror: true, mat: 'skin', bone: 'head', h: 0.024, tris: 420, wear: 0.03, cull: 0.03, col: '#d79ac8' },
  ];
}

export function limbs(): Part[] {
  const front = chain('body', ['arm.L', SH, EL, 0.22], ['fore.L', EL, WR, 0.2]), back = chain('body', ['thigh.L', HIP, KNEE, 0.3], ['shin.L', KNEE, HEEL, 0.22]);
  /** Webbed paw: fanned toes, pads on the tips. */
  const web = (o: V3, spread: readonly number[], len: number, w: number): Sdf => U(0.03, spread.map((a, i) => { const l = len * (1 - 0.14 * Math.abs(i - (spread.length - 1) / 2)), e: V3 = [o[0] + Math.sin(a) * l, 0.075, o[2] + Math.cos(a) * l]; return U(0.02, limb([o[0], 0.15, o[2]], e, w, w * 0.62, 6, 0.02), at(fell(w * 1.05, 0.075, w * 1.05, 10, 0.02, i + 2), e)); }), cut(0.02, at(ell(len * 0.8, 0.11, len * 0.62), [o[0] + Math.sin(spread[(spread.length - 1) >> 1]) * len * 0.3, 0.06, o[2] + Math.cos(spread[0]) * len * 0.3]), [[0, -1, 0, -0.01]]));
  const A = [-0.75, -0.12, 0.48, 1.12], B = [-0.35, 0.12, 0.6, 1.08];
  return [
    { name: 'arms', n: U(0.08, limb(V.add(SH, [-0.25, 0.05, 0]), EL, 0.46, 0.34, 9, 0.06), limb(EL, WR, 0.36, 0.22, 9, 0.05)), mirror: true, mat: 'skin', h: 0.044, tris: 1300, wear: 0.05, cull: 0.08, skin: front, col: (x, y, z) => V.mix(hide(x, y, z), hex('#4a3d86'), 0.4) },
    { name: 'palms', n: web(WR, A, 0.62, 0.135), mirror: true, mat: 'skin', bone: 'hand.L', h: 0.03, tris: 820, wear: 0.03, cull: 0.04, col: (_x, y) => V.mix(hex('#4f8a94'), hex('#7f76bd'), ss(0.03, 0.22, y)) },
    // hips above the back: sits, ready to jump
    { name: 'thighs', n: U(0.12, tm(fell(0.62, 0.98, 0.72, 24, 0.09, 7), M.frame(V.mix(HIP, KNEE, 0.52), V.sub(KNEE, HIP), [0, 1, 0])), limb(V.add(KNEE, [0.02, -0.08, 0]), HEEL, 0.4, 0.22, 9, 0.05)), mirror: true, mat: 'skin', h: 0.048, tris: 2000, wear: 0.06, cull: 0.1, skin: back, col: hide },
    { name: 'feet', n: web(HEEL, B, 0.98, 0.16), mirror: true, mat: 'skin', bone: 'foot.L', h: 0.034, tris: 820, wear: 0.03, cull: 0.04, col: (_x, y) => V.mix(hex('#4f8a94'), hex('#7f76bd'), ss(0.03, 0.22, y)) },
    { name: 'thigh blotches', n: U(0, ([[1.9, 1.5, -0.45, 0.15], [2.22, 1.3, -0.12, 0.12], [1.5, 1.56, -0.72, 0.12]] as const).map(([x, y, z, r], i) => at(fell(r, r * 0.7, r, 11, 0.02, i + 5), [x, y, z], [0, 0, -0.4]))), mirror: true, loose: true, mat: 'skin', bone: 'thigh.L', h: 0.026, tris: 170, wear: 0.03, col: '#c08cc0' },
  ];
}

/** Block as a grid: a thin lattice turns the faces inside out. */
const bar = (X: ReturnType<typeof M.euler>, a: V3, b: V3, r: number): Mesh => { const d = V.sub(b, a); return rope([V.add(a, V.mul(d, -0.03)), a, b, V.add(b, V.mul(d, 0.03))].map((p) => M.pt(X, p)), 6, (_t, q) => [Math.cos(q) * r, Math.sin(q) * r, 0.9], { up: M.dir(X, Math.abs(d[1]) > 0.2 ? [0, 0, 1] : [0, 1, 0]) }); };
/** Beacon top in crown axes: a deck with a railing, a glass cage, a red roof. Tilted, like a slipped crown. */
const CX = M.euler([0.06, 2.24, -0.1], [-0.12, 0.35, -0.17], 1.12);
export function crown(): Part[] {
  const R = rng(6), S = 8, ring = (r: number, y: number, a: number): V3 => [Math.sin(a) * r, y, Math.cos(a) * r], T = (n: Sdf): Sdf => tm(n, CX), base = { asym: true, bone: 'crown' } as const;
  // tiles in overlapping rows, the cone slightly sagging
  const tiles: Mesh = join(...[0, 1, 2, 3].flatMap((row) => { const n = 13 - row * 2, r0 = 0.68 - row * 0.165, r1 = r0 - 0.24, y = 0.9 + row * 0.2; return Array.from({ length: n }, (_, i) => { const a = ((i + (row % 2) * 0.5) / n) * TAU, d = V.norm(ring(1, 0.7, a)); return strip([ring(r1, y + 0.27, a), ring((r0 + r1) / 2, y + 0.115, a), ring(r0, y - 0.02 + R.r(-0.015, 0.015), a)].map((p) => M.pt(CX, p)), ((r0 + 0.02) * TAU) / n * 1.12 * 1.12, M.dir(CX, d), { prof: (t) => [0.62, 0.95, 0.8][Math.round(t * 2)], fold: 0.05, ao: 0.7 }); }); }));
  const planks = Array.from({ length: 12 }, (_, i): Sdf => { const a = ((i + 0.5) / 12) * TAU; return at(poly([[1, 0, -0.26, 0.138], [-1, 0, -0.26, 0.138], [0, 1, 0, 0.05], [0, -1, 0, 0.05], [0, 0, 1, 0.19], [0, 0, -1, 0.24]], 0.012, 0.32), ring(0.64, 0.2, a), [0, a, 0]); });
  const posts = Array.from({ length: S }, (_, i) => i).filter((i) => i !== 5), rail = [...posts.map((i): Mesh => { const a = (i / S) * TAU; return bar(CX, ring(0.76, 0.2, a), ring(0.78, 0.56, a), 0.042); }), ...posts.filter((i) => i !== 4 && i !== 2).map((i): Mesh => bar(CX, ring(0.78, 0.53, (i / S) * TAU), ring(0.78, 0.53, ((i + 1) / S) * TAU), 0.036)), bar(CX, ring(0.78, 0.53, (4 / S) * TAU), ring(0.95, 0.24, (4.7 / S) * TAU), 0.034)];
  return [
    { name: 'spawn', n: T(U(0, Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * TAU; return at(fell(0.2, 0.13, 0.13, 12, 0.025, i + 3, 0.3), ring(0.5, 0.06, a), [0, a, 0]); }), at(prism(0.2, 0.46, 0.46, 9, 0.02), [0, -0.06, 0]))), ...base, mat: 'stone', moss: 0, h: 0.03, facets: 90, bev: 0.02, cull: 0.04, col: (x, _y, z) => V.mix(hex('#8b8794'), hex('#a79d9c'), 0.5 + 0.5 * Math.sin(x * 9 + z * 7)) },
    { name: 'platform', n: T(U(0, planks)), ...base, loose: true, mat: 'wood', h: 0.02, facets: 130, bev: 0.014, wear: 0.03, col: '#8a5a38' },
    { name: 'railing', mesh: join(...rail), ...base, loose: true, mat: 'wood', col: '#a06a40' },
    { name: 'beacon lantern', n: T(at(prism(0.5, 0.3, 0.3, 8, 0.02), [0, 0.3, 0])), ...base, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.04, tris: 130, col: (x, y) => V.mix(hex('#fff0b0'), hex('#ffa63a'), ss(0, 0.45, Math.hypot(x - 0.1, y - 2.8))) },
    { name: 'muntins', mesh: join(...Array.from({ length: S }, (_, i) => { const a = (i / S) * TAU, b = ((i + 1) / S) * TAU; return join(bar(CX, ring(0.325, 0.22, a), ring(0.325, 0.88, a), 0.034), bar(CX, ring(0.325, 0.55, a), ring(0.325, 0.55, b), 0.03)); })), ...base, loose: true, mat: 'metal', col: '#4a4258' },
    { name: 'tiles', mesh: tiles, ...base, loose: true, mat: 'leather', col: (x, y, z, _u, i) => V.mul(V.mix(hex('#8f2a2c'), hex('#d8573f'), ss(2.9, 4, y) + 0.12 * Math.sin(Math.floor(i / 9) * 5.1)), 0.94 + 0.06 * Math.sin(x * 9 + z * 5)) },
    { name: 'ridge', n: T(U(0.01, at(prism(0.76, 0.6, 0.03, 9, 0.02), [0, 0.86, 0]), at(ell(0.075, 0.075, 0.075), [0, 1.74, 0]), limb([0, 1.6, 0], [0, 1.98, 0], 0.03, 0.01, 5, 0.006))), ...base, loose: true, mat: 'metal', h: 0.024, tris: 300, wear: 0.03, cull: 0.02, col: (_x, y) => (y > 3.95 ? hex('#d9a94a') : hex('#5a2630')) },
  ];
}

/** Swamp on the back: ooze, water lilies, weeds on the sides. */
export function swamp(): Part[] {
  const pads = [[-0.62, 2.06, -0.62, 0.36], [0.1, 2.12, -1.0, 0.42], [-1.2, 1.76, -1.1, 0.34], [0.55, 1.86, -1.5, 0.34], [1.15, 1.86, -0.9, 0.26], [-0.35, 1.76, -1.75, 0.36]] as const;
  const green = (_x: number, y: number): V3 => V.mix(hex('#2d5a40'), hex('#7fb055'), ss(1.5, 2.3, y));
  return [
    { name: 'slime', n: U(0.05, pads.map((p, i) => { const q = onHull([p[0], p[1], p[2]]); return tm(fell(p[3], p[3] * 0.34, p[3] * 0.95, 15, 0.04, i + 3), M.frame(q, V.norm(V.sub(q, [0, 0.8, -0.5])), [0, 0, 1])); })), asym: true, mat: 'moss', bone: 'body', h: 0.036, facets: 170, bev: 0.024, cull: 0.05, col: green },
    weeds([[1.5, 1.5, -0.6, 0.7], [1.55, 1.4, -0.95, 0.8], [1.3, 1.5, -1.45, 0.75], [0.85, 1.5, -1.85, 0.8], [0.3, 1.5, -2.02, 0.7], [-0.3, 1.5, -2.02, 0.8], [-0.85, 1.5, -1.85, 0.7], [-1.3, 1.5, -1.45, 0.8], [-1.55, 1.4, -0.95, 0.7], [-1.5, 1.5, -0.6, 0.75]].map((p): V3 => [...onHull([p[0], p[1], p[2]]), p[3]] as unknown as V3), [0, 1, -0.5], 0.17, 8, { bone: 'body', loose: true, curl: 0.12 }),
    weeds([[1.28, 1.62, 1.0, 0.5], [1.36, 1.64, 0.72, 0.62], [-1.3, 1.62, 0.96, 0.6], [-1.38, 1.64, 0.68, 0.5]], [0, 1.6, 0.4], 0.14, 5, { bone: 'head', loose: true, curl: 0.1 }),
    ...lily(V.add(onHull([-0.72, 2.0, -1.2]), [0, 0.06, 0]), [-0.42, 0.6, 0.3], 0.66, { bone: 'body', loose: true, h: 0.0145, tris: 260 }), ...lily(V.add(onHull([1.2, 1.7, -1.05]), [0.02, 0.06, 0]), [-0.3, 2.2, -0.6], 0.46, { bone: 'body', loose: true, h: 0.0115, tris: 260 }),
    // swallowed the fishing rod along with the beacon: a float dangles from its lip
    { name: 'fishing line', n: U(0, tube(bez([[-1.05, 1.62, 1.44], [-1.2, 1.5, 1.6], [-1.24, 1.2, 1.62], [-1.22, 1.02, 1.6]], 6), 0.018), at(torus(0.05, 0.018), [-1.05, 1.62, 1.46], [1.2, 0, 0])), asym: true, loose: true, mat: 'metal', bone: 'jaw', h: 0.0105, tris: 150, col: '#d9cfae' },
    { name: 'bobber', n: U(0.01, at(ell(0.1, 0.13, 0.1), [-1.22, 0.92, 1.6]), limb([-1.22, 1.0, 1.6], [-1.22, 1.14, 1.6], 0.022, 0.016, 5, 0.004)), asym: true, loose: true, mat: 'plain', bone: 'jaw', h: 0.02, tris: 130, col: (_x, y) => (y > 0.93 ? hex('#e2523a') : hex('#f4ead0')) },
  ];
}
