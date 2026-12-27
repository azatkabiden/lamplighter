// Ice Owl in parts: body, night sky on the chest, head with a facial disc and a stargazer's copper lens, wings of separate feathers. Modeled with wings spread, bones fold them. Front is +Z.
import { at, cone, cut, ell, fell, hex, limb, M, rng, ss, sub, tm, torus, U, V, type Part, type Sdf, type V3 } from '../../kit/index.ts';
import { finish, join, rope, type Mesh } from '../../kit/sheet.ts';
import { chain, MAW, skeletonOf } from '../../mobs/common/beast.ts';

export const HEAD: V3 = [0, 2.62, 0.02], EYE: V3 = [0.44, 3.08, 0.78];
export const SH: V3 = [0.86, 2.3, -0.12], EL: V3 = [1.62, 2.4, -0.22], WR: V3 = [2.6, 2.4, 0.0];
const HIP: V3 = [0.5, 0.85, 0.05], ANK: V3 = [0.56, 0.24, 0.16];
export const BONES = skeletonOf([
  ['base', '', [0, 0.05, 0]], ['body', 'base', [0, 0.95, -0.1]], ['head', 'body', HEAD], ['jaw', 'head', [0, 2.8, 0.8]], ['tail', 'body', [0, 0.95, -0.85]],
  ['ear.L', 'head', [0.6, 3.5, 0.2]], ['lid.L', 'head', EYE],
  ['arm.L', 'body', SH], ['fore.L', 'arm.L', EL], ['hand.L', 'fore.L', WR], ['tip.L', 'hand.L', [2.98, 2.38, 0]],
  ['leg.L', 'body', HIP], ['foot.L', 'leg.L', ANK],
]);

// ───────────── Feathers

/** Feather: ridge down the middle, sharp edges. [root, tip, half width]; bow is upward bend. Exactly RING·LEAF vertices. */
let RING = 5, PROF = [0.42, 0.88, 1, 0.74, 0.06], LEAF = PROF.length;
/** The far rank makes do with three-sided feathers of three pieces. */
const detail = (lod: number): void => { RING = lod ? 4 : 5; PROF = lod ? [0.5, 1, 0.8, 0.06] : [0.42, 0.88, 1, 0.74, 0.06]; LEAF = PROF.length; };
export const plume = (a: V3, b: V3, w: number, up: V3, bow = 0.08, thick = 0.16): Mesh => {
  const d = V.sub(b, a), l = V.len(d), P = Array.from({ length: LEAF }, (_, i): V3 => { const t = i / (LEAF - 1); return V.add(V.add(a, V.mul(d, t)), V.mul(up, l * bow * Math.sin(t * 3.14))); });
  return rope(P, RING - 1, (_t, q, i) => [Math.cos(q) * w * PROF[i], Math.sin(q) * w * thick * PROF[i], 0.72 + 0.28 * (i / (LEAF - 1))], { up });
};
/** Feather color from root to tip: dark shaft, light frost at the end. seed alternates neighbors. */
const vane = (low: string, high: string, tip: string, frost = 0.6): NonNullable<Part['col']> => {
  const A = hex(low), B = hex(high), C = hex(tip), R = RING, L = LEAF;
  return (_x, _y, _z, _u, i) => { const n = R * L, k = Math.floor((i % n) / R) / (L - 1), odd = Math.sin(Math.floor(i / n) * 2.4) * 0.09; return V.mix(V.mix(A, B, ss(0, 0.75, k) + odd), C, frost * ss(0.7, 1, k)); };
};
const NIGHT = '#2b2a63', INK = '#3f3b86', LILAC = '#6d66b8', RIME = '#d8efff', PALE = '#c4d4f2', BRASS = '#d9a441';

/** Body surface toward d from the middle. */
const surf = (f: Sdf, c: V3, d: V3): V3 => { const n = V.norm(d); let t = 3; for (let i = 0; i < 90; i++) { const p = V.add(c, V.mul(n, t)), v = f.f(p[0], p[1], p[2]); if (v < 0.004) break; t -= Math.max(0.004, v * 0.7); } return V.add(c, V.mul(n, t)); };
const HULL = U(0.25, at(fell(1.08, 1.22, 0.98, 30, 0.1, 3, 0.12, true), [0, 1.62, -0.05], [0.08, 0, 0]), at(fell(0.98, 0.62, 0.86, 22, 0.09, 5, 0.12, true), [0, 2.32, 0]));
const MID: V3 = [0, 1.7, -0.05];
/** Feather rows over the body: a row is [direction height, feathers, length, width], from and to angles from the face. */
const rows = (list: readonly V3[], from: number, to: number, o: { c?: V3; f?: Sdf; lift?: number; fall?: V3 } = {}): Mesh => {
  const { c = MID, f = HULL, lift = 0.05, fall = [0, -1, -0.12] } = o;
  return join(...list.flatMap(([e, n, l, w], row) => Array.from({ length: n }, (_, i): Mesh => {
    const a = from + ((to - from) * (i + (row % 2 ? 0.5 : 0) + 0.25)) / n, d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], p = surf(f, c, d), out = V.norm(V.sub(p, c)), dn = V.norm(V.sub(fall, V.mul(out, V.dot(fall, out))));
    return plume(V.add(p, V.mul(out, -0.03)), V.add(V.add(p, V.mul(dn, l)), V.mul(out, lift + 0.05)), w, out, 0.1, 0.2);
  })));
};

export function body(): Part[] {
  return [
    { name: 'carcass', n: HULL, asym: true, mat: 'fur', bone: 'body', h: 0.05, tris: 1000, wear: 0.05, cull: 0.12, col: (_x, y, z) => V.mix(V.mix(hex(NIGHT), hex(LILAC), ss(0.8, 2.6, y) * 0.7), hex('#1c1d52'), ss(0.1, 0.6, z) * 0.8) },
    { name: 'back', mesh: rows([[-0.62, 11, 0.62, 0.27], [-0.25, 12, 0.66, 0.29], [0.12, 11, 0.62, 0.28], [0.5, 9, 0.56, 0.26], [0.78, 8, 0.44, 0.22]], 1.15, 5.13), asym: true, loose: true, mat: 'plain', bone: 'body', col: vane(NIGHT, LILAC, RIME, 0.45) },
    // chest: rows of feathers, a star on each
    { name: 'chest', mesh: rows([[-0.66, 6, 0.5, 0.25], [-0.36, 7, 0.52, 0.25], [-0.06, 7, 0.5, 0.24], [0.24, 6, 0.44, 0.22]], -1.15, 1.15), asym: true, loose: true, mat: 'plain', bone: 'body', col: vane('#141a4a', '#27379a', '#5f8ff0', 0.7) },
    // light collar under the face
    { name: 'ruff', mesh: rows([[0.52, 9, 0.5, 0.2], [0.66, 7, 0.4, 0.18]], -1.35, 1.35, { lift: 0.12 }), asym: true, loose: true, mat: 'plain', bone: 'body', col: vane('#7f8ccb', PALE, '#ffffff', 0.7) },
    { name: 'stars', mesh: join(...STARS.map(star)), asym: true, loose: true, mat: 'plain', glow: 'eye', noAO: true, bone: 'body', col: (_x, y) => V.mix([0.5, 0.85, 1], [1, 0.95, 0.75], ss(1.2, 2.1, y)) },
    { name: 'tail', mesh: join(...[-3, -2, -1, 0, 1, 2, 3].map((k) => plume([k * 0.09, 1.05 - Math.abs(k) * 0.02, -0.78], [k * 0.27, 0.42 + Math.abs(k) * 0.05, -1.78 + Math.abs(k) * 0.1], 0.2, [0, 0.8, -0.6], 0.05))), asym: true, loose: true, mat: 'plain', bone: 'tail', col: vane(NIGHT, LILAC, RIME, 0.7) },
  ];
}
/** Constellations on the chest: [angle, height, size]. */
const STARS: readonly V3[] = [[-0.62, 0.02, 0.1], [-0.28, 0.2, 0.075], [0.05, 0.06, 0.13], [0.4, 0.2, 0.08], [0.68, -0.02, 0.1], [-0.42, -0.3, 0.08], [-0.05, -0.34, 0.09], [0.3, -0.24, 0.07], [0.56, -0.42, 0.1], [-0.68, -0.52, 0.07], [-0.24, -0.62, 0.075], [0.18, -0.6, 0.1]];
/** Flat four-pointed star on the chest. */
function star([a, e, r]: V3): Mesh {
  const d: V3 = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], q = surf(HULL, MID, d), n = V.norm(V.sub(q, MID)), p = V.add(q, V.mul(n, 0.16)), s = V.norm(V.cross([0, 1, 0], n)), u = V.cross(n, s), m: Mesh = { pos: [], nor: [], paint: [], ao: [], edge: [], gap: [], idx: [] };
  const put = (v: V3): void => { m.pos.push(...v); m.paint.push(0, 0, 0); m.ao.push(1); };
  put(V.add(p, V.mul(n, r * 0.35)));
  for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.28318, l = i % 2 ? r * 0.34 : i % 4 ? r * 0.8 : r * 1.35; put(V.add(p, V.add(V.mul(s, Math.sin(t) * l), V.mul(u, Math.cos(t) * l)))); }
  for (let i = 0; i < 8; i++) m.idx.push(0, 1 + ((i + 1) % 8), 1 + i);
  return finish(m);
}

const SKULL = U(0.2, at(fell(1.02, 0.78, 0.84, 30, 0.08, 6, 0.12, true), [0, 3.06, 0.02]), at(fell(0.8, 0.4, 0.62, 20, 0.07, 4, 0.12, true), [0, 3.42, -0.05]));
export function head(): Part[] {
  const FACE = M.euler([EYE[0], EYE[1], 0.62], [-0.12, 0.3, 0]), dish = tm(at(ell(0.56, 0.6, 0.24), [0, 0, 0]), FACE);
  const disc = sub(0.03, U(0.05, dish), tm(at(ell(0.46, 0.5, 0.2), [0, 0, 0.2]), FACE)), LOOK = M.euler(EYE, [-0.3, 0.26, 0]);
  /** Facial ruff: short feathers radiating from the eye. */
  const rays = join(...Array.from({ length: 15 }, (_, i): Mesh => { const a = -0.55 + (i / 14) * 4.5, x = Math.sin(a), y = Math.cos(a), p = M.pt(FACE, [x * 0.5, y * 0.54, 0.06]), q = M.pt(FACE, [x * 0.8, y * 0.86, -0.12]); return plume(p, q, 0.125, M.dir(FACE, [0, 0, 1]), 0.12, 0.25); }));
  const brow = (k: number): Mesh => plume(V.add([0.14, 3.42, 0.84], [k * 0.1, k * 0.1, -k * 0.09]), V.add([0.92, 3.78, 0.42], [k * 0.06, k * 0.16, -k * 0.12]), 0.16, V.norm([0.1, 0.8, 0.7]), 0.1, 0.3);
  return [
    { name: 'head', n: SKULL, asym: true, mat: 'fur', bone: 'head', h: 0.045, tris: 1000, wear: 0.05, cull: 0.1, col: (_x, y, z) => V.mix(V.mix(hex(INK), hex(LILAC), ss(2.7, 3.6, y)), hex(NIGHT), ss(0.3, -0.7, z) * 0.5) },
    { name: 'nape', mesh: rows([[-0.12, 9, 0.5, 0.25], [0.3, 9, 0.5, 0.25], [0.72, 7, 0.44, 0.24]], 1.2, 5.08, { c: [0, 3.06, 0], f: SKULL, fall: [0, -1, -0.35] }), asym: true, loose: true, mat: 'plain', bone: 'head', col: vane(INK, '#8279cc', RIME, 0.4) },
    { name: 'crown', mesh: rows([[1.02, 5, 0.42, 0.2], [1.25, 5, 0.46, 0.22]], -1.5, 1.5, { c: [0, 3.06, 0], f: SKULL, fall: [0, 0.1, -1] }), asym: true, loose: true, mat: 'plain', bone: 'head', col: vane(INK, '#8279cc', RIME, 0.4) },
    { name: 'face', n: disc, mirror: true, mat: 'plain', bone: 'head', h: 0.034, tris: 620, wear: 0.03, cull: 0.04, col: (x, y, z) => { const p = M.inv(FACE, Math.abs(x), y, z), r = Math.hypot(p[0] / 0.56, p[1] / 0.6); return V.mix(V.mix(hex('#6f7fc6'), hex('#dfeaff'), ss(0.45, 0.85, r)), hex('#6f7fc6'), ss(0.95, 1.05, r)); } },
    { name: 'face rim', mesh: rays, mirror: true, loose: true, mat: 'plain', bone: 'head', col: vane('#e4efff', '#9db0e6', '#4a4a9c', 0.8) },
    { name: 'eyes', n: at(ell(0.31, 0.31, 0.27), EYE), mirror: true, mat: 'plain', glow: 'eye', noAO: true, cull: false, bone: 'head', h: 0.03, tris: 360, col: (x, y, z) => { const p = M.inv(LOOK, Math.abs(x), y, z), r = Math.hypot(p[0], p[1]) / 0.31; return V.mix([0.5, 1, 1], [0.01, 0.26, 0.58], ss(0.35, 0.95, r)); } },
    { name: 'pupils', n: tm(at(ell(0.115, 0.13, 0.05), [0, 0, 0.262]), LOOK), mirror: true, loose: true, mat: 'eye', noAO: true, cull: false, bone: 'head', h: 0.02, tris: 110, col: '#0b0720' },
    { name: 'eyelids', n: cut(0.02, sub(0.015, at(ell(0.365, 0.365, 0.365), EYE), at(ell(0.319, 0.319, 0.319), EYE)), [[0, -0.75, 0.66, -0.75 * EYE[1] + 0.66 * EYE[2] + 0.1]]), mirror: true, mat: 'plain', bone: 'lid.L', cull: false, h: 0.026, tris: 420, wear: 0.04, col: (_x, y, z) => V.mix(hex(NIGHT), hex('#a49be6'), ss(0.02, 0.07, 0.75 * (y - EYE[1]) - 0.66 * (z - EYE[2]) + 0.1)) },
    { name: 'beak', n: U(0.04, cone([0, 2.98, 0.86], [0, 2.72, 1.24], 0.17, 0.09), cone([0, 2.74, 1.22], [0, 2.52, 1.17], 0.095, 0.014)), asym: true, mat: 'horn', bone: 'head', h: 0.026, tris: 300, wear: 0.03, cull: 0.02, col: (_x, y) => V.mix(hex('#f7d98a'), hex(BRASS), ss(2.6, 3, y)) },
    { name: 'underbeak', n: cone([0, 2.74, 0.86], [0, 2.6, 1.08], 0.1, 0.03), asym: true, mat: 'horn', bone: 'jaw', h: 0.022, tris: 100, wear: 0.02, cull: false, col: '#a8772f' },
    { name: 'gullet', n: at(ell(0.13, 0.12, 0.12), [0, 2.76, 0.88]), asym: true, loose: true, mat: 'plain', bone: 'head', h: 0.03, tris: 60, cull: false, col: MAW },
    // brow tufts: angled down toward the beak, so it always looks angry
    { name: 'ears', mesh: join(brow(0), brow(1), plume([0.6, 3.46, 0.3], [1.12, 4.12, -0.02], 0.2, [0.3, 0.2, 1], 0.12, 0.3)), mirror: true, loose: true, mat: 'plain', bone: 'ear.L', col: vane(NIGHT, LILAC, RIME, 0.8) },
    // stargazer's lens on a strap over the head
    { name: 'monocle', n: tm(U(0.01, at(torus(0.37, 0.06), [0, 0, 0.17], [1.5708, 0, 0]), at(torus(0.31, 0.04), [0, 0, 0.3], [1.5708, 0, 0]), ...[0, 1, 2, 3, 4, 5].map((i) => at(ell(0.045, 0.045, 0.045), [Math.sin(i * 1.047) * 0.42, Math.cos(i * 1.047) * 0.42, 0.17]))), M.euler([-EYE[0], EYE[1], EYE[2]], [-0.2, -0.26, 0])), asym: true, loose: true, mat: 'metal', bone: 'head', h: 0.026, tris: 700, wear: 0.02, cull: false, col: BRASS },
    { name: 'thong', mesh: rope(Array.from({ length: 15 }, (_, i): V3 => { const a = -0.88 - (i / 14) * 4.45, r: V3 = [Math.sin(a), 0.16 + 0.2 * Math.sin(i / 14 * 3.14), Math.cos(a)]; return V.add(surf(SKULL, [0, 3.06, 0], r), V.mul(V.norm(r), 0.1)); }), 4, (_t, q) => [Math.cos(q) * 0.055, Math.sin(q) * 0.03, 1], { up: (_t, p) => V.norm(V.sub(p, [0, 3.06, 0])) }), asym: true, loose: true, mat: 'leather', bone: 'head', col: '#7a4a2e' },
  ];
}

/** Row of wing feathers along bone a → b: n feathers from angle from to to (0 back, 1.57 outward along the wing). */
const row = (a: V3, b: V3, n: number, from: number, to: number, l0: number, l1: number, w: number, y: number): Mesh => join(...Array.from({ length: n }, (_, i): Mesh => {
  const t = n > 1 ? i / (n - 1) : 0, p = V.add(V.mix(a, b, t), [0, y, 0]), g = from + (to - from) * t, l = l0 + (l1 - l0) * t, d: V3 = [Math.sin(g), -0.05 - 0.06 * t, -Math.cos(g)];
  return plume(p, V.add(p, V.mul(d, l)), w * (1 - 0.12 * t), [0, 1, 0], 0.05 - i * 0.002, 0.13);
}));
export function wings(): Part[] {
  const bone = (r0: number, r1: number, a: V3, b: V3, n: number): Sdf => limb(a, b, r0, r1, n, 0.04), blade = (name: string, on: string, mesh: Mesh, low = NIGHT, high = LILAC, tip = RIME, frost = 0.75): Part => ({ name, mesh, mirror: true, loose: true, mat: 'plain', bone: on, col: vane(low, high, tip, frost) });
  const end: V3 = [3.22, 2.36, 0.02];
  return [
    { name: 'shoulders', n: U(0.08, bone(0.4, 0.25, V.add(SH, [-0.15, 0, 0]), EL, 9), bone(0.25, 0.18, EL, WR, 8), bone(0.18, 0.08, WR, end, 7)), mirror: true, mat: 'fur', h: 0.042, tris: 600, wear: 0.05, cull: 0.06, skin: chain('body', ['arm.L', SH, EL, 0.28], ['fore.L', EL, WR, 0.16], ['hand.L', WR, end, 0.12]), col: (x) => V.mix(hex(INK), hex(LILAC), ss(1, 3.4, Math.abs(x))) },
    // large feathers: back at the shoulder, fanned out at the wrist
    blade('scapulars', 'arm.L', row(V.add(SH, [0.02, 0, -0.1]), V.add(EL, [-0.05, 0, 0]), 4, -0.1, 0.05, 1.05, 1.35, 0.27, -0.05)),
    blade('secondaries', 'fore.L', row(V.add(EL, [0.1, 0, 0]), V.add(WR, [-0.04, 0, -0.05]), 6, 0.0, 0.3, 1.62, 1.8, 0.27, -0.06)),
    blade('primaries', 'hand.L', row(V.add(WR, [0.04, 0, -0.04]), [2.95, 2.38, -0.02], 4, 0.42, 0.82, 1.9, 2.05, 0.25, -0.07)),
    blade('outer primaries', 'tip.L', row([3.0, 2.38, 0], end, 3, 0.95, 1.38, 2.02, 1.72, 0.22, -0.07)),
    // coverts in two rows on top
    blade('shoulder coverts', 'arm.L', join(row(V.add(SH, [0.05, 0, 0]), EL, 4, -0.1, 0.05, 0.72, 0.8, 0.25, 0.1), row(V.add(SH, [0.05, 0.02, 0.12]), V.add(EL, [0, 0, 0.12]), 4, -0.1, 0.05, 0.46, 0.46, 0.2, 0.2)), INK, '#8279cc', RIME, 0.6),
    blade('coverts', 'fore.L', join(row(V.add(EL, [0.08, 0, 0]), WR, 6, 0.0, 0.3, 0.9, 0.95, 0.24, 0.06), row(V.add(EL, [0.08, 0, 0.12]), V.add(WR, [0, 0, 0.1]), 6, 0.0, 0.3, 0.46, 0.46, 0.19, 0.15)), INK, '#8279cc', RIME, 0.6),
    blade('hand coverts', 'hand.L', row(V.add(WR, [0.02, 0, 0.02]), end, 6, 0.5, 1.2, 0.95, 0.85, 0.2, 0.05), INK, '#8279cc', RIME, 0.7),
    // ice on the leading edge
    { name: 'wing ice', n: U(0, ...[0.1, 0.34, 0.56, 0.8].map((t, i) => { const p = V.mix(EL, WR, t); return cone(V.add(p, [0, 0.03, 0.12]), V.add(p, [0.1, 0.1 + 0.05 * (i % 2), 0.5 + 0.12 * (i % 3)]), 0.085, 0.01); })), mirror: true, loose: true, mat: 'gem', shine: 0.05, bone: 'fore.L', h: 0.022, tris: 260, cull: false, col: (_x, _y, z) => V.mix(hex('#5fa4dc'), hex('#e8faff'), ss(-0.1, 0.5, z)) },
  ];
}

export function legs(): Part[] {
  const R = rng(5), toe = (a: number, l: number): Sdf => { const d: V3 = [Math.sin(a), 0, Math.cos(a)], m = V.add(ANK, V.add(V.mul(d, l * 0.55), [0, -0.05, 0])), e = V.add(ANK, V.add(V.mul(d, l), [0, -0.12, 0])); return U(0.03, limb([ANK[0], 0.2, ANK[2]], m, 0.12, 0.1, 6, 0.02), limb(m, e, 0.1, 0.075, 6, 0.02)); };
  const claw = (a: number, l: number): Sdf => { const d: V3 = [Math.sin(a), 0, Math.cos(a)], e = V.add(ANK, V.add(V.mul(d, l + 0.02), [0, -0.1, 0])); return U(0.01, cone(e, V.add(e, V.add(V.mul(d, 0.17), [0, 0.04, 0])), 0.075, 0.05), cone(V.add(e, V.add(V.mul(d, 0.16), [0, 0.04, 0])), V.add(e, V.add(V.mul(d, 0.34 + R.r(0, 0.03)), [0, -0.12, 0])), 0.052, 0.008)); };
  const T = [[-0.62, 0.44], [-0.05, 0.52], [0.55, 0.46], [2.9, 0.36]] as const;
  return [
    { name: 'pants', n: U(0.05, at(fell(0.42, 0.52, 0.46, 16, 0.07, 3), [HIP[0], 0.72, 0.06]), limb([HIP[0], 0.6, 0.08], ANK, 0.3, 0.15, 8, 0.03)), mirror: true, mat: 'fur', h: 0.04, tris: 420, wear: 0.04, cull: 0.08, skin: chain('body', ['leg.L', HIP, ANK, 0.14]), col: (_x, y) => V.mix(hex('#a9b9e8'), hex('#5a56a6'), ss(0.2, 0.9, y)) },
    { name: 'paws', n: U(0.03, ...T.map(([a, l]) => toe(a, l))), mirror: true, mat: 'horn', bone: 'foot.L', h: 0.02, tris: 760, wear: 0.03, cull: 0.03, col: '#d8c08a' },
    { name: 'claws', n: U(0, ...T.map(([a, l]) => claw(a, l))), mirror: true, mat: 'gem', shine: 0.05, bone: 'foot.L', h: 0.02, tris: 280, wear: 0.02, cull: false, col: (_x, y) => V.mix(hex('#eefaff'), hex('#5a9cc9'), ss(0.02, 0.2, y)) },
  ];
}
export const owl = (lod = 0): Part[] => { detail(lod); return [...body(), ...head(), ...wings(), ...legs()]; };
/** For attachments: point on the body or head toward d. */
export const onBody = (d: V3): V3 => surf(HULL, MID, d);
export const onHead = (d: V3): V3 => surf(SKULL, [0, 3.06, 0], d);
