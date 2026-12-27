// Marsh props: boats, raft, bell on a frame, gas bubble, fireflies, water lanterns, nets, fish traps, herbs, stone toad.
import { at, ball, bez, box, cone, define, ell, fell, finish, empty, hex, M, mix, node, rng, stone, sub, TAU, torus, tube, U, V, type Frame, type Mesh, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, beam, board, Bunch, GOLD, hangLamp, iron, lathe, lashing, linear, ribbon, ROPE, shade } from '../common/lib.ts';
import { crateAt, sackAt } from '../forest/timber.ts';
import { bellAt, cock, herbs, MOLD } from './built.ts';
import { DAMP } from './shores.ts';

const Q = Math.PI / 2, free = (p: Part[]): Part[] => p.map((q) => ({ ...q, loose: true }));
/** Grid by two fractions. flip turns the face inside out. */
function grid(fn: (u: number, v: number) => V3, nu: number, nv: number, flip: boolean, X: Frame): Mesh {
  const m = empty();
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = fn(i / nu, j / nv); m.pos.push(...M.pt(X, p)); m.paint.push(p[1] + p[2], p[0], 0); m.ao.push(p[3] ?? 1); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + 1, c = a + nu + 1, d = c + 1; m.idx.push(...(flip ? [a, c, d, a, d, b] : [a, d, c, a, b, d])); }
  return finish(m);
}
/** Punt: overlapping hull, pointed bow and stern, thwarts, ribs. Bow toward +X, length 2L. Bottom at zero. */
export function boatAt(X: Frame, L: number, W: number, H: number, seed: number, o: { col?: readonly string[]; hole?: boolean } = {}): Part[] {
  const R = rng(seed), p: Part[] = [], half = (u: number): number => W * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.7, rise = (u: number): number => 0.5 * H * Math.abs(u) ** 3, top = (u: number): number => H * (1 + 0.42 * u * u);
  // across: flat bottom, flared sides
  const cross = (u: number, v: number, inside: number): V3 => { const s = Math.sign(v), q = Math.abs(v), w = half(u) - inside, f = q < 0.45 ? q / 0.45 : 1, k = q < 0.45 ? 0 : (q - 0.45) / 0.55; return [u * (L - inside), rise(u) + inside + k * (top(u) - rise(u) - inside), s * Math.max(0, w) * (f * 0.72 + k * 0.28)]; };
  const cols = (o.col ?? DAMP).map(linear), paint = (n: number): Part['col'] => (_x, _y, _z, _up, i) => V.mul(cols[(Math.floor(((i / 19) | 0) * 0.9) * 7) % cols.length], n) as unknown as V3;
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const a = s * (k / 5), b = s * ((k + 1) / 5 + (k < 4 ? 0.03 : 0)), c = R.pick(o.col ?? DAMP), out = (u: number, t: number): V3 => { const q = cross(u * 2 - 1, mix(a, b, t), 0), e = k > 1 ? 0.02 * t : 0; return [q[0], q[1], q[2] + s * e]; }; p.push({ name: 'sheathing', mesh: grid(out, 18, 1, s < 0, X), mat: 'wood', col: c, loose: true }, { name: 'sheathing inside', mesh: grid((u, t) => cross(u * 2 - 1, mix(s * (k / 5), s * ((k + 1) / 5), t), 0.045), 14, 1, s > 0, X), mat: 'wood', col: DAMP[(k + seed) % 5], loose: true }); }
  void paint;
  for (const s of [-1, 1]) { const P: V3[] = Array.from({ length: 13 }, (_, i): V3 => { const u = -0.985 + (i * 1.97) / 12; return [u * L, top(u), s * (half(u) + 0.005)]; }); for (let i = 1; i < 13; i++) p.push(batten(M.pt(X, P[i - 1]) as unknown as V3, M.pt(X, P[i]) as unknown as V3, 0.05, 0.032, { name: 'gunwale', col: '#8a7458', z: M.dir(X, [0, 1, 0]) as unknown as V3, b: 0.01 })); }
  for (const u of [-0.55, 0.05, 0.6]) p.push(batten(M.pt(X, [u * L, H * 0.68, -half(u) * 0.93]) as unknown as V3, M.pt(X, [u * L, H * 0.68, half(u) * 0.93]) as unknown as V3, 0.11, 0.022, { name: 'jar', col: '#8a7458', z: M.dir(X, [0, 1, 0]) as unknown as V3, b: 0.01 }));
  for (const s of [-1, 1]) p.push(batten(M.pt(X, [s * L * 0.965, rise(1) * 0.8, 0]) as unknown as V3, M.pt(X, [s * L * 1.03, top(1) + 0.1, 0]) as unknown as V3, 0.045, 0.05, { name: 'stempost', col: '#6b5540', b: 0.014 }));
  if (o.hole) p.push({ name: 'breach', mesh: lathe([[0.17, -0.01, 1], [0.001, 0.012, 1]], 7, M.mul(X, M.euler([L * 0.3, H * 0.5, W * 0.9], [Q - 0.25, 0, 0]))), mat: 'plain', col: '#0d0c10', loose: true });
  return p;
}
const oar = (a: V3, b: V3): Part[] => { const v = V.norm(V.sub(b, a)), e = V.sub(b, V.mul(v, 0.42)) as unknown as V3; return [{ name: 'oar', n: tube([a, e], 0.024, 0), mat: 'wood', col: '#8a7458', h: 0.014, tris: 60, loose: true }, batten(e, b, 0.075, 0.014, { name: 'oar blade', col: '#7a6650', b: 0.006, z: [0, 1, 0.2] })]; };
/** Boat on water or shore: 0 empty with oars, 1 with a lantern on the bow and cargo. */
export const boat = (k: number): Defined => define({ kind: 'prop', size: [3.5, [0.95, 2, 0.95][k], 1.5], slack: 0.6, tris: 5400, options: { ground: -0.2, ao: 1.2 }, parts() {
  const R = rng(k + 601), X = M.euler([0, -0.1, 0], [k ? 0 : 0.05, 0, 0.02]), p = boatAt(X, 1.6, 0.62, 0.46, k + 2, k ? { col: ['#4f6f6a', '#46625f', '#5b7a70'] } : {});
  if (!k) p.push(...oar([-1.1, 0.42, 0.25], [1.0, 0.34, 0.12]), ...oar([-1.2, 0.42, -0.22], [0.95, 0.36, -0.1]), ...[0, 1, 2].map((i): Part => ({ name: 'hawser', n: at(torus(0.16 - i * 0.012, 0.024, 0.024, 0), [-0.42, 0.0 + i * 0.043, 0], [0.04 * i, 0, 0.03]), mat: 'leather', col: ROPE, h: 0.015, tris: 150, loose: true })));
  else p.push(...lampPole([1.42, 0.3, 0], 1.45, -0.3), ...crateAt(M.euler([-0.25, 0.02, 0.06], [0, 0.3, 0]), 0.2, R), ...sackAt(0.35, 0, 0.12, 0.8, 2), ...sackAt(0.38, 0, -0.22, 0.65, 3));
  return free(p);
} });
/** Pole with a forged hook and lantern: base, height, reach along X. */
export function lampPole(o: V3, h: number, reach: number): Part[] {
  const s = Math.sign(reach), top: V3 = [o[0] + reach, o[1] + h - 0.03, o[2]];
  return free([{ name: 'pole', n: U(0.02, tube([o, [o[0], o[1] + h, o[2]]], [0.045, 0.036], 0), tube(bez([[o[0], o[1] + h - 0.06, o[2]], [o[0] + reach * 0.5, o[1] + h + 0.16, o[2]], top], 6), 0.026, 0)), mat: 'wood', col: DAMP[2], h: 0.017, tris: 210 }, iron(torus(0.036, 0.013, 0.013, 0), M.euler([top[0], top[1] - 0.035, top[2]], [Q, 0, 0]), { name: 'hook', tris: 110, h: 0.008 }), ...hangLamp(M.euler([top[0] - 0 * s, top[1] - 0.07, top[2]]), true, 0.7)]);
}
/** Sunken boat: stern up, side holed, a water lily inside. */
export const boatSunk = define({ kind: 'prop', size: [3.1, 1.7, 1.5], slack: 0.7, tris: 4200, options: { ground: -0.5, ao: 1.2 }, parts: () => boatAt(M.euler([0, 0.18, 0], [0.35, 0.2, 0.42]), 1.6, 0.62, 0.46, 5, { hole: true, col: ['#54503f', '#4d463a', '#5f5a45'] }) });
/** Mint's rescue: the boat stuck in a snag over the deep pool, herb cargo spilled, the lantern still burns. Lies along X. */
export const rescue = define({ kind: 'prop', size: [3.9, 2.3, 2.3], slack: 0.8, tris: 7800, options: { ground: -0.3, ao: 1.3 }, parts() {
  const R = rng(611), snags = [[[-1.3, -0.4, 0.6], [-0.9, 0.7, 0.75], [-0.3, 1.1, 0.45], [0.2, 1.65, 0.7]], [[1.2, -0.4, -0.55], [1, 0.5, -0.75], [0.5, 1.2, -0.65], [0.75, 1.8, -0.9]], [[0.9, -0.35, 0.8], [0.6, 0.35, 0.85], [-0.1, 0.55, 0.8], [-0.7, 0.42, 0.95]]] as V3[][];
  const p: Part[] = snags.map((P, i) => ({ name: 'snag', n: U(0.03, tube(bez(P, 8), [0.17, 0.16, 0.14, 0.13, 0.12, 0.1, 0.085, 0.07, 0.045], 0.03), tube(bez([P[2], V.add(P[2], [0.3, 0.3, 0.1]), V.add(P[2], [0.55, 0.25, 0.3])] as unknown as V3[], 4), [0.07, 0.065, 0.055, 0.045, 0.034], 0.02)), mat: 'wood', col: '#54483f', h: 0.028, tris: 420, wear: 0.03, loose: true, seed: i }));
  const X = M.euler([0, 0.25, 0], [0.2, 0.06, -0.16]);
  p.push(...boatAt(X, 1.6, 0.64, 0.46, 9, { col: ['#6f8f5a', '#64824f', '#7a9960'] }), ...lampPole([-1.35, 0.7, 0.05], 1.1, 0.32), ...herbs([-0.7, 1.32, 0.3], [0.4, 1.42, 0.35], 5, 9));
  for (let i = 0; i < 3; i++) p.push(...basket(M.mul(X, M.euler([-0.6 + i * 0.55, 0.06, R.r(-0.15, 0.15)])), 0.19, i));
  return free(p);
} });
/** Herb basket. */
export function basket(X: Frame, r: number, seed: number): Part[] {
  const R = rng(seed + 5), b = new Bunch(), c = linear(['#7fa04a', '#a884c4', '#c9b04e'][seed % 3]);
  for (let i = 0; i < 12; i++) { const a = i * 2.4, q = r * 0.75 * Math.sqrt((i + 0.5) / 12), l = R.r(0.12, 0.2); b.add(ribbon([M.pt(X, [Math.cos(a) * q, r * 1.05, Math.sin(a) * q]), M.pt(X, [Math.cos(a) * q * 1.4, r * 1.05 + l, Math.sin(a) * q * 1.4]), M.pt(X, [Math.cos(a) * q * 2, r * 1.05 + l * 0.8, Math.sin(a) * q * 2])] as unknown as V3[], 0.045, M.dir(X, [Math.cos(a), 1, Math.sin(a)]) as unknown as V3, { prof: (t) => [0.4, 1, 0.1][Math.round(t * 2)], ao: 0.7 }), shade(c, 0.6), shade(c, 1.2)); }
  return [{ name: 'basket', mesh: lathe([[r * 0.72, 0, 0.5, 0.3], [r * 0.95, r * 0.4, 0.8], [r * 0.9, r * 0.55, 0.65], [r * 1.05, r * 1.0, 1, 0.6], [r * 1.1, r * 1.08, 1, 0.8], [r * 0.96, r * 1.08, 0.8], [r * 0.9, r * 0.9, 0.4], [0.001, r * 0.88, 0.4]], 12, X), mat: 'fur', col: '#a8834e', loose: true }, b.part({ name: 'herbs', group: 'solid', sway: undefined })];
}
/** Raft: seven logs, roped crosspieces, pole rails at the corners and a lantern. 4×4 m, deck top at zero. */
export const raft = define({ kind: 'prop', size: [4.2, 2, 4.1], slack: 0.6, tris: 7600, options: { ground: -0.6, ao: 1.2 }, parts() {
  const R = rng(621), p: Part[] = [], n = 8;
  for (let i = 0; i < n; i++) { const x = -1.75 + i * 0.5, L = R.r(1.86, 2.02), r = R.r(0.225, 0.245), F = M.frame([x, -0.2, -L], [0, 0, 1], [0, 1, 0]), c = linear(R.pick(DAMP)); p.push({ name: 'timber', mesh: lathe([[0.001, 0, 0.9], [r * 0.92, 0, 1, 0.7], [r, 0.04, 0.9, 0.4], [r * 0.96, L, 0.9, 0.2], [r, 2 * L - 0.04, 0.9, 0.4], [r * 0.92, 2 * L, 1, 0.7], [0.001, 2 * L, 0.9]], 9, F), mat: 'wood', col: (_x, y, z) => (Math.abs(z) > L - 0.012 ? [0.42, 0.29, 0.15] : y < -0.25 ? [0.03, 0.045, 0.02] : c) as unknown as V3, loose: true }); }
  for (const z of [-1.45, 0, 1.45]) { p.push(batten([-1.98, 0.045, z], [1.98, 0.045, z], 0.1, 0.045, { name: 'crosspiece', col: DAMP[2], z: [0, 1, 0], b: 0.016 })); for (let i = 0; i < n; i += 2) p.push(lashing(0.12, 0.075, M.euler([-1.75 + i * 0.5, 0.045, z], [0, 0, Q]), 2, { tris: 90, h: 0.015, loose: true })); }
  for (let i = 0; i < 9; i++) p.push(batten([-1.6 + i * 0.4, 0.105, -1.3 + (i % 2) * 0.05], [-1.6 + i * 0.4, 0.105, 1.3 - (i % 3) * 0.06], 0.17, 0.018, { name: 'board', col: R.pick(DAMP), R, skew: 0.012, z: [0, 1, 0], b: 0.01 }));
  for (const [x, z] of [[-1.75, -1.75], [1.75, -1.75], [1.75, 1.75], [-1.75, 1.75]]) p.push(beam([x, -0.1, z], [x, 0.85, z], 0.055, 0.055, R, { loose: true, tris: 70, name: 'bollard', col: DAMP[1] }));
  p.push({ name: 'hawser', n: U(0, tube(bez([[-1.75, 0.72, -1.75], [0, 0.45, -1.78], [1.75, 0.72, -1.75]], 8), 0.026, 0), tube(bez([[-1.75, 0.72, -1.75], [-1.78, 0.45, 0], [-1.75, 0.72, 1.75]], 8), 0.026, 0), tube(bez([[1.75, 0.72, -1.75], [1.78, 0.45, 0], [1.75, 0.72, 1.75]], 8), 0.026, 0)), mat: 'leather', col: ROPE, h: 0.018, tris: 420, wear: 0.01, loose: true });
  p.push(...lampPole([-1.62, 0.02, -1.62], 1.95, 0.34));
  return p;
} });
/** Waterside bell frame: two posts, a beam, a canopy, a rope. Bell is a separate model, suspension point [0, 2.12, 0]. */
export const bellFrame = define({ kind: 'prop', size: [2.3, 2.95, 1.4], slack: 0.6, tris: 5200, options: { ground: 0, ao: 1.2 }, parts() {
  const R = rng(631), p: Part[] = [];
  for (const s of [-1, 1]) p.push(stone(0.36, 0.16, 0.42, M.euler([s * 0.88, 0.06, 0]), R, { colors: MOLD, tris: 130, loose: true }), beam([s * 0.88, 0.1, 0], [s * 0.84, 2.5, 0], 0.11, 0.11, R, { loose: true, name: 'rack', col: DAMP[0], tris: 150 }), batten([s * 0.87, 0.75, 0.05], [s * 0.88, 0.15, 0.5], 0.05, 0.05, { name: 'strut', col: DAMP[3] }), batten([s * 0.87, 0.75, -0.05], [s * 0.88, 0.15, -0.5], 0.05, 0.05, { name: 'strut', col: DAMP[3] }), batten([s * 0.85, 1.75, 0], [s * 0.42, 2.22, 0], 0.05, 0.05, { name: 'strut', col: DAMP[3] }));
  p.push(batten([-1.1, 2.3, 0], [1.1, 2.3, 0], 0.1, 0.1, { name: 'beam', col: DAMP[2], b: 0.022 }), batten([-1.15, 2.78, 0], [1.15, 2.78, 0], 0.05, 0.05, { name: 'ridge', col: DAMP[1] }));
  for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) p.push(batten([-0.98 + i * 0.39, 2.82, s * 0.03], [-0.98 + i * 0.39, 2.45, s * 0.52], 0.18, 0.018, { name: 'planking', col: R.pick(['#7c4a40', '#6f6a4a', '#80483c', '#6a5a48']), R, skew: 0.012, z: [0, 1, s * 0.7], b: 0.01 })); for (const x of [-0.84, 0.84]) p.push(batten([x, 2.74, s * 0.03], [x, 2.42, s * 0.47], 0.035, 0.03, { name: 'ridge board', col: DAMP[1], z: [1, 0, 0] })); }
  return free(p);
} });
export const bell = define({ kind: 'prop', size: [0.95, 1.05, 0.95], slack: 0.3, tris: 1500, options: { ground: -2 }, parts: () => [...bellAt(M.id(), 0.92), { name: 'rope', n: tube([[0, -0.9, 0], [0.02, -1.25, 0.01]], 0.018, 0), mat: 'leather', col: ROPE, h: 0.012, tris: 50, loose: true }, { name: 'slime', mesh: lathe([[0.44, -0.845, 1], [0.36, -0.66, 1], [0.345, -0.62, 0.7]], 9, M.euler([0, 0.0, 0.004])), mat: 'metal', col: '#5b8f7a', loose: true }] });
/** Gas bubble: a dome of three films, see-through. */
export const gas = define({ kind: 'prop', size: [1.2, 0.7, 1.1], slack: 0.4, tris: 700, options: { ground: 0 }, parts: () => [[0, 0, 0.42], [0.42, 0.16, 0.2], [-0.38, 0.26, 0.24], [0.1, 0.44, 0.14]].flatMap(([x, z, r], i): Part[] => [{ name: 'bubble', mesh: lathe([[r, -0.03, 1], [r * 0.98, r * 0.35, 1], [r * 0.78, r * 0.85, 1], [r * 0.42, r * 1.2, 1], [0.001, r * 1.32, 1]], i ? 8 : 12, M.euler([x, 0, z])), mat: 'gem', shine: 0.22, col: i % 2 ? '#9fd04a' : '#6fae3a', noAO: true, loose: true }, { name: 'glint', mesh: lathe([[r * 0.17, 0, 1], [0.001, 0.012, 1]], 5, M.euler([x - r * 0.42, r * 1.02, z + r * 0.4], [0.75, 0, 0.5])), glow: 'eye', col: '#e8ffb0', noAO: true, loose: true }]) });
/** Firefly swarm around zero: sparks on three rings. The view spins two such models against each other. */
export const fireflies = define({ kind: 'prop', size: [2.6, 1.5, 2.6], slack: 0.7, tris: 500, options: { ground: -2 }, parts() { const R = rng(651), b = new Bunch(); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = R.r(0.25, 1.25), s = R.r(0.03, 0.055); b.add(lathe([[0.001, -s, 1], [s, 0, 1], [0.001, s, 1]], 4, M.euler([Math.cos(a) * r, R.r(-0.65, 0.65), Math.sin(a) * r])), hex('#d8ff5a')); } return [b.part({ name: 'fireflies', glow: 'eye', mat: undefined, group: 'solid', sway: undefined, cull: false })]; } });
/** Floating lantern: a plank on floats with a light under a little roof. Lights along the channel. */
export const float = define({ kind: 'prop', size: [0.9, 0.75, 0.8], slack: 0.4, tris: 1500, options: { ground: -0.2 }, parts: () => free([
  ...[-0.17, 0, 0.17].map((z, i) => batten([-0.4, 0.03, z], [0.4, 0.03, z], 0.08, 0.03, { name: 'plank', col: DAMP[i], z: [0, 1, 0], b: 0.01 })), ...[-0.32, 0.32].map((x): Part => ({ name: 'bobber', mesh: lathe([[0.001, -0.36, 0.8], [0.09, -0.34, 1, 0.5], [0.1, 0, 0.9], [0.09, 0.34, 1, 0.5], [0.001, 0.36, 0.8]], 8, M.euler([x, -0.05, 0], [Q, 0, 0])), mat: 'horn', col: '#b8995e' })),
  ...hangLamp(M.euler([0, 0.63, 0]), true, 0.7)]) });
/** Lantern on a pile: old pier, fishing lights. */
export const pileLamp = define({ kind: 'prop', size: [1, 3, 0.6], slack: 0.6, tris: 1700, options: { ground: -0.6 }, parts: () => [{ name: 'stilt', n: tube([[0, -0.8, 0], [0.04, 1.2, 0.02]], [0.15, 0.12], 0.02), mat: 'wood', col: DAMP[1], h: 0.024, tris: 150, loose: true }, ...lampPole([0.04, 1.05, 0.02], 1.3, 0.42), lashing(0.12, 0.12, M.euler([0.04, 1.1, 0.02]), 3, { tris: 160, loose: true })] });
/** Net on a trestle: drying, floats and a fish in the mesh. */
export const net = define({ kind: 'prop', size: [2.7, 1.75, 1], slack: 0.5, tris: 2600, options: { ground: 0 }, parts() {
  const R = rng(661), p: Part[] = [], b = new Bunch(), c = linear('#b09a6a'), P = (u: number, v: number): V3 => [-1.12 + u * 2.24, 1.5 - 0.22 * Math.sin(u * Math.PI) - v * 1.15, 0.08 + 0.42 * v ** 1.5 + 0.05 * Math.sin(u * 9 + v * 4)];
  for (const s of [-1, 1]) p.push(beam([s * 1.15, -0.05, 0.4], [s * 1.12, 1.68, -0.02], 0.05, 0.05, R, { loose: true, name: 'trestle', col: DAMP[0], tris: 60 }), beam([s * 1.15, -0.05, -0.45], [s * 1.12, 1.6, 0.05], 0.05, 0.05, R, { loose: true, name: 'trestle', col: DAMP[3], tris: 60 }));
  p.push(batten([-1.3, 1.56, 0.03], [1.3, 1.56, 0.03], 0.04, 0.04, { name: 'long pole', col: DAMP[2] }));
  const nu = 12, nv = 6; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = P(i / nu, j / nv), d = P((i + 1) / nu, (j + 1) / nv), e = P((i + 1) / nu, j / nv), f = P(i / nu, (j + 1) / nv); for (const [m, n] of [[a, d], [e, f]]) b.add(ribbon([m, n], 0.011, [0, 0.3, 1], { prof: () => 1, ao: 1 }), c); }
  for (let i = 0; i <= 6; i++) b.add(lathe([[0.001, -0.06, 0.8], [0.05, 0, 1], [0.001, 0.06, 1]], 6, M.euler(P(i / 6, 1), [0, 0, Q])), hex(i % 2 ? '#c25a3e' : '#e0d4b0'));
  return [...p, b.part({ name: 'net', mat: 'plain', group: 'leaf', sway: (_x, y) => Math.max(0, 1.5 - y) * 0.03 })];
} });
/** Fish traps: a heap of woven traps, one with a lid. */
export const traps = define({ kind: 'prop', size: [1.5, 0.75, 1], slack: 0.5, tris: 1300, options: { ground: 0 }, parts() {
  const one = (X: Frame, s: number): Part[] => { const b = new Bunch(), c = linear('#a88a56'), R2 = (t: number): number => s * (0.24 + 0.1 * Math.sin(t * 2.4)); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; b.add(ribbon([0, 0.25, 0.5, 0.75, 1].map((t) => M.pt(X, [Math.cos(a) * R2(t), t * s * 0.85, Math.sin(a) * R2(t)])) as unknown as V3[], 0.022, M.dir(X, [Math.cos(a), 0, Math.sin(a)]) as unknown as V3, { prof: () => 1, ao: 1 }), shade(c, 0.7), c); } return [b.part({ name: 'bars', mat: 'wood', group: 'solid', sway: undefined }), ...[0.02, 0.35, 0.68, 0.98].map((t): Part => ({ name: 'hoop', mesh: lathe([[R2(t), t * s * 0.85 - 0.018, 0.8], [R2(t) + 0.025, t * s * 0.85, 1, 0.6], [R2(t), t * s * 0.85 + 0.018, 0.9]], 12, X), mat: 'wood', col: '#7a5f3e', loose: true })), { name: 'riverbed', mesh: lathe([[R2(0), 0.01, 0.4], [0.001, 0.012, 0.4]], 10, X), mat: 'plain', col: '#1a1612', loose: true }]; };
  return [...one(M.euler([-0.4, 0, 0]), 0.8), ...one(M.euler([0.3, 0.26, -0.2], [0, 0.5, -Q]), 0.75), ...one(M.euler([0.12, 0, 0.42]), 0.6)];
} });
/** Mint's herb dryer: frame, bunches, baskets. */
export const herbRack = define({ kind: 'prop', size: [2.3, 1.75, 0.95], slack: 0.5, tris: 2800, options: { ground: 0 }, parts() { const R = rng(671); return free([...[-1, 1].flatMap((s) => [beam([s * 0.98, -0.05, 0.3], [s * 0.95, 1.65, 0], 0.045, 0.045, R, { name: 'rack', col: DAMP[0], tris: 60 }), beam([s * 0.98, -0.05, -0.3], [s * 0.95, 1.65, 0], 0.045, 0.045, R, { name: 'rack', col: DAMP[3], tris: 60 })]), ...herbs([-1.05, 1.58, 0], [1.05, 1.58, 0], 8, 4), ...herbs([-1.02, 1.05, 0.13], [1.02, 1.05, 0.13], 7, 8), ...basket(M.euler([-0.45, 0, 0.35]), 0.21, 0), ...basket(M.euler([0.25, 0, 0.4]), 0.18, 1)]); } });
/** Stone toad: an old idol on a plinth, a place for a light in its mouth. */
export const idol = define({ kind: 'prop', size: [1.5, 1.75, 1.4], slack: 0.5, tris: 3600, options: { ground: 0, ao: 1.3 }, parts() {
  const R = rng(681), B = U(0.09, at(ell(0.52, 0.42, 0.46), [0, 0.98, -0.04]), at(ell(0.46, 0.27, 0.36), [0, 1.27, 0.16]), ...[-1, 1].flatMap((s) => [at(ball(0.145), [s * 0.27, 1.5, 0.14]), at(ell(0.17, 0.26, 0.3), [s * 0.46, 0.8, 0.05], [0.3, 0, s * 0.2]), tube([[s * 0.36, 0.95, 0.3], [s * 0.42, 0.68, 0.44], [s * 0.36, 0.59, 0.52]], [0.13, 0.095, 0.1], 0.02)]));
  const mouth = at(ell(0.4, 0.07, 0.3), [0, 1.18, 0.42]);
  return [stone(0.62, 0.17, 0.58, M.euler([0, 0.1, 0]), R, { colors: MOLD, tris: 170, loose: true }), stone(0.5, 0.15, 0.46, M.euler([0, 0.41, 0], [0, 0.06, 0]), R, { colors: MOLD, tris: 170, loose: true }), { name: 'toad', n: sub(0.03, B, mouth), mat: 'stone', moss: 1, col: '#71807a', h: 0.024, tris: 1300, wear: 0.035, loose: true }, ...[-1, 1].map((s): Part => ({ name: 'eye', n: at(ball(0.06), [s * 0.29, 1.52, 0.255]), glow: 'eye', col: '#a8e03a', h: 0.02, tris: 60, noAO: true, loose: true })), { name: 'moss', n: U(0.03, at(ell(0.26, 0.06, 0.22), [-0.12, 1.4, -0.12]), at(ell(0.2, 0.05, 0.16), [0.45, 0.26, 0.4])), mat: 'moss', col: '#64853a', h: 0.03, tris: 120, loose: true }];
} });
/** Fish skeleton. */
export const fishbones = define({ kind: 'prop', size: [1.2, 0.4, 0.55], slack: 0.4, tris: 1000, options: { ground: 0 }, parts() { const C = '#e3d8bd', p: Part[] = [{ name: 'spine ridge', n: tube([[-0.5, 0.05, 0], [0, 0.09, 0.02], [0.4, 0.07, 0]], [0.02, 0.032, 0.03], 0), mat: 'horn', col: C, h: 0.014, tris: 120, loose: true }, { name: 'skull', n: sub(0.01, at(ell(0.17, 0.12, 0.09), [0.52, 0.1, 0]), at(ball(0.035), [0.55, 0.15, 0.08]), at(box(0.12, 0.012, 0.12, 0.005), [0.64, 0.07, 0])), mat: 'horn', col: C, h: 0.013, tris: 260, loose: true }], b = new Bunch(); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) { const x = -0.32 + i * 0.09, l = 0.2 * Math.sin(0.5 + i * 0.32); b.add(ribbon([[x, 0.085, 0], [x - 0.03, 0.13, s * l * 0.6], [x - 0.07, 0.03, s * l]], 0.017, [0, 1, 0], { prof: (t) => 1 - t * 0.6, ao: 1 }), hex(C)); } for (const s of [-1, 1]) b.add(ribbon([[-0.48, 0.05, 0], [-0.62, 0.07, s * 0.1], [-0.7, 0.04, s * 0.19]], 0.03, [0, 1, 0], { ao: 1 }), hex(C)); return [...p, b.part({ name: 'ribs', mat: 'horn', group: 'solid', sway: undefined })]; } });
/** Rooster fallen from the belfry: sticks out of the silt. */
export const fallenCock = define({ kind: 'prop', size: [1, 1.1, 0.5], slack: 0.5, tris: 700, options: { ground: 0 }, parts: () => free([iron(tube([[0, -0.2, 0], [0.12, 0.62, 0.02]], 0.028, 0), M.id(), { name: 'spire', tris: 60 }), ...cock(M.euler([0.12, 0.6, 0.02], [0.1, 0.3, -0.2], 1.3)), { name: 'silt', n: fell(0.3, 0.09, 0.26, 14, 0.04, 5, 0.4), mat: 'moss', col: '#4d5a34', h: 0.03, tris: 70 }]) });
/** Marsh stash: a tub under a lily pad, something glints inside. */
export const stash = define({ kind: 'prop', size: [0.95, 0.65, 0.95], slack: 0.4, tris: 1200, options: { ground: 0 }, parts() { const r = 0.31, p: Part[] = [{ name: 'tub', mesh: lathe([[r * 0.92, 0, 0.5, 0.3], [r * 1.05, 0.25, 0.9], [r, 0.46, 1, 0.8], [r * 0.88, 0.46, 1, 0.7], [r * 0.86, 0.34, 0.4], [0.001, 0.33, 0.35]], 12), mat: 'wood', col: DAMP[2], loose: true }, ...[0.09, 0.37].map((y): Part => ({ name: 'hoop', mesh: lathe([[r * 1.0, y - 0.03, 0.8], [r * 1.06, y, 1, 0.7], [r * 1.02, y + 0.03, 0.9]], 12), mat: 'metal', col: '#5b8f7a', loose: true }))], g = new Bunch(); for (let i = 0; i < 7; i++) g.add(lathe([[0.05, 0, 0.8, 0.5], [0.05, 0.016, 1, 0.9], [0.001, 0.018, 1]], 7, M.euler([Math.cos(i * 2.4) * 0.03 * i, 0.345 + (i % 3) * 0.012, Math.sin(i * 2.4) * 0.03 * i], [0.2, 0, 0.2])), hex(GOLD)); p.push(g.part({ name: 'coins', mat: 'metal', group: 'solid', sway: undefined }), { name: 'moss', n: at(fell(0.44, 0.07, 0.4, 13, 0.03, 6, 0.4), [0, 0, 0]), mat: 'moss', col: '#5d7d33', h: 0.03, tris: 90, loose: true }); return p; } });
void cone; void node; void board;
