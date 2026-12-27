// Start and end of the path in five worlds. Entrance: a stone circle underfoot and a gate behind it (circle center at zero, gate at z −2.6, passage 3.4 m).
// Beacon: dressing over the shared common/beacon tower, in its sizes and axes; night lights with glow 'window' light up with the beacon.
import { at, bez, define, fell, hex, M, mix, rng, rope, TAU, tube, U, V, type Frame, type Mesh, type Part, type Rng, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { bunting, flag, garland, lampAt, mul, paving, pot, Q, stones, X } from '../camp/kit.ts';
import { crown } from '../forest/plants.ts';
import { druse, GEM, TIMBER } from '../mines/rocks.ts';
import { caps, FLAGS, icicles } from '../pass/snow.ts';
import { bellAt } from '../swamp/built.ts';
import { DAMP } from '../swamp/shores.ts';
import { batten, board, BRASS, Bunch, GOLD, iron, lathe, ribbon } from './lib.ts';

const free = (p: Part[]): Part[] => p.map((q) => ({ ...q, loose: true })), c3 = (s: string): V3 => hex(s) as V3;
/** Rope or rod through points. */
const cord = (P: readonly V3[], r: number, n: number): Mesh => rope(P, n, (_t, a) => [Math.cos(a) * r, Math.sin(a) * r]);
const HALF = 2.05, BACK = -2.6;

// ───────────── Entrance

/** Lamplighters' circle: a ring of slabs, a gap and a sun in the middle. Flush with the ground. */
function ring(cols: readonly string[], heart: string, seed: number): Part[] {
  const R = rng(seed), b = new Bunch(), put = (n: number, r: number, s: number, c: readonly string[], y: number): void => { for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.r(-0.03, 0.03); flag(Math.sin(a) * r, Math.cos(a) * r, s * R.r(0.92, 1.06), y + 0.03 + R.r(0, 0.012), R, V.mul(c3(c[i % c.length]), R.r(0.86, 1.12)) as unknown as V3, b); } };
  put(15, 1.42, 0.27, cols, 0.03); put(8, 0.78, 0.21, [heart], 0.034); put(1, 0, 0.42, [heart], 0.04);
  return [paving(b, 'circle')];
}
const moss = (b: Bunch, p: V3, len: number, R: Rng, a: string, z: string): void => { const w = R.r(0.05, 0.1), x = R.r(-0.05, 0.05); b.add(ribbon([p, [p[0] + x, p[1] - len * 0.55, p[2] + 0.03], [p[0] + x * 0.4, p[1] - len, p[2]]], w, [0, 0, 1], { prof: (t) => 0.75 * (1 - t) + 0.25 * Math.sin(t * 9) ** 2 * (1 - t), ao: 0.8 }), c3(a), c3(z)); };

const gateForest = (): Part[] => {
  const R = rng(1501), wood = (n: ReturnType<typeof tube>, tris: number): Part => ({ name: 'living trunk', n, mat: 'wood', col: '#7a5238', h: 0.035, tris, wear: 0.03, loose: true }), p: Part[] = [];
  for (const s of [-1, 1]) p.push(wood(U(0.05, tube(bez([[s * HALF, -0.1, BACK], [s * (HALF + 0.28), 1.7, BACK], [s * 0.9, 3.15, BACK], [-s * 0.35, 3.05, BACK + s * 0.08]], 10), [0.24, 0.2, 0.18, 0.16, 0.15, 0.14, 0.13, 0.12, 0.1, 0.08, 0.05], 0.02), ...[0.4, 2.1, 3.7, 5.2].map((a) => tube([[s * HALF, 0.35, BACK], [s * HALF + Math.cos(a) * 0.35, 0.06, BACK + Math.sin(a) * 0.35], [s * HALF + Math.cos(a) * 0.6, -0.1, BACK + Math.sin(a) * 0.6]], [0.15, 0.1, 0.04], 0.02))), 900));
  p.push(...crown([[-1.75, 2.75, BACK, 0.62], [1.8, 2.7, BACK, 0.58], [-0.75, 3.3, BACK, 0.55], [0.7, 3.35, BACK, 0.6], [-2.3, 2.15, BACK - 0.1, 0.4], [2.35, 2.1, BACK, 0.38]].map((v) => v as unknown as V3), { seed: 1502, lod: 0, color: '#d08a2c', leaves: 230 }));
  return [...p, ...lampAt(X([0, 3, BACK + 0.05]), 1), ...lampAt(X([-1.35, 2.55, BACK + 0.2]), 0.6), ...lampAt(X([1.4, 2.45, BACK + 0.2]), 0.6), ...bunting([-1.9, 2.25, BACK + 0.12], [1.9, 2.25, BACK + 0.12], 0.3, 13, ['#e0643a', '#f0c458', '#f4ecd6', '#5a9a6a'], 0.13)].map((q) => ({ ...q, seed: q.seed ?? R.r(0, 9) }));
};
const gateSwamp = (): Part[] => {
  const R = rng(1511), b = new Bunch(), p: Part[] = [], pole = (P: V3[], r: number): Part => ({ name: 'snag', n: tube(bez(P, 8), [r, r * 0.95, r * 0.9, r * 0.86, r * 0.8, r * 0.74, r * 0.66, r * 0.55, r * 0.4], 0.02), mat: 'wood', col: DAMP[0], h: 0.03, tris: 420, wear: 0.03 });
  p.push(pole([[-HALF, -0.2, BACK], [-HALF - 0.35, 1.2, BACK], [-HALF + 0.3, 2.3, BACK], [-HALF - 0.15, 3.3, BACK]], 0.17), pole([[HALF, -0.2, BACK], [HALF + 0.2, 1.1, BACK], [HALF - 0.35, 2.1, BACK], [HALF + 0.25, 3.1, BACK]], 0.17), pole([[-HALF - 0.6, 2.4, BACK + 0.1], [-0.8, 2.95, BACK + 0.12], [0.7, 2.6, BACK + 0.12], [HALF + 0.7, 2.75, BACK + 0.1]], 0.13));
  for (let i = 0; i < 46; i++) { const x = R.r(-HALF - 0.4, HALF + 0.4); moss(b, [x, 2.72 + 0.1 * Math.sin(x * 2), BACK + 0.12 + R.r(-0.1, 0.1)], R.r(0.35, 1) * (Math.abs(x) > 1.2 ? 1 : 0.6), R, '#4f7a4a', '#a8c86a'); }
  p.push(b.part({ name: 'moss', sway: (_x, y) => Math.max(0, 2.8 - y) * 0.05 }), ...bellAt(X([-0.75, 2.62, BACK + 0.14]), 0.42), ...bellAt(X([0.05, 2.6, BACK + 0.14]), 0.55), ...bellAt(X([0.8, 2.56, BACK + 0.14]), 0.36), ...lampAt(X([-HALF + 0.42, 2.45, BACK + 0.2]), 0.9), ...lampAt(X([HALF - 0.42, 2.4, BACK + 0.2]), 0.9));
  for (const [x, z, s] of [[-HALF - 0.45, BACK + 0.35, 1], [HALF + 0.4, BACK + 0.4, 0.85], [HALF + 0.75, BACK, 0.6]]) for (let i = 0; i < 3; i++) p.push({ name: 'lotus', mesh: lathe([[0.02, 0, 0.7], [0.12 * s, (0.3 + i * 0.05) * s, 0.9], [0.2 * s, (0.42 + i * 0.09) * s, 1, 0.6], [0.16 * s, (0.44 + i * 0.09) * s, 1], [0.001, (0.34 + i * 0.08) * s, 1]], 7, X([x + Math.cos(i * 2.1) * 0.22 * s, 0, z + Math.sin(i * 2.1) * 0.2 * s], [0.15, i, 0.1])), mat: 'cloth', col: i % 2 ? '#e88ab8' : '#f2b8d2' });
  return free(p);
};
const gateMines = (): Part[] => {
  const R = rng(1521), p: Part[] = [], bar = (a: V3, b: V3, w: number): number => p.push(batten(a, b, w, w * 0.9, { name: 'pit prop', col: R.pick(TIMBER), R, skew: 0.012, b: 0.025 }));
  for (const s of [-1, 1]) { bar([s * (HALF + 0.35), -0.1, BACK], [s * (HALF - 0.1), 2.85, BACK], 0.17); bar([s * (HALF + 0.02), 1.85, BACK + 0.12], [s * 1.0, 2.7, BACK + 0.12], 0.1); p.push(...stones([s * HALF - 0.1, 0, BACK + 0.35], [s * (HALF + 0.8), 0, BACK + 0.3], 4, 0.3, 0.3, R, ['#6d6880', '#7b7288', '#857a86']), ...druse(s * (HALF + 0.55), 0.1, BACK + 0.05, s > 0 ? 1.15 : 0.85, 7, 1522 + s, GEM[s > 0 ? 0 : 1]), ...lampAt(X([s * 1.25, 2.62, BACK + 0.2]), 1)); }
  bar([-HALF - 0.55, 2.82, BACK], [HALF + 0.55, 2.94, BACK], 0.19); bar([-HALF - 0.2, 3.16, BACK - 0.02], [HALF + 0.25, 3.1, BACK - 0.02], 0.12);
  // a cross of two pickaxes over the passage
  for (const s of [-1, 1]) { const F = X([0, 3.02, BACK + 0.24], [0, 0, s * 0.75]); p.push({ ...batten(M.pt(F, [0, -0.55, 0]) as unknown as V3, M.pt(F, [0, 0.62, 0]) as unknown as V3, 0.034, 0.034, { name: 'haft', col: '#b9824e', z: [0, 0, 1] }) }, iron(tube(bez([[-0.44, 0.44, 0], [-0.2, 0.62, 0], [0.2, 0.62, 0], [0.44, 0.44, 0]], 6), [0.012, 0.035, 0.05, 0.055, 0.05, 0.035, 0.012], 0), F, { name: 'pickaxe', col: '#b7b3c4', tris: 160, h: 0.014 })); }
  p.push(...druse(-0.9, 3.2, BACK, 0.42, 5, 1525, GEM[2]), ...druse(1.1, 3.18, BACK, 0.36, 5, 1526, GEM[1]));
  return free(p);
};
const gatePass = (): Part[] => {
  const R = rng(1531), p: Part[] = [], snow: number[][] = [], G = ['#6c7a98', '#7d88a2', '#8b91a6'];
  for (const s of [-1, 1]) {
    let y = 0; for (let i = 0; i < 6; i++) { const r = 0.52 - i * 0.065, h = R.r(0.17, 0.25); p.push({ name: 'cairn', n: at(fell(r, h * 0.62, r * 0.88, 13, 0.03, i * 3 + s, 0.4), [s * (HALF + 0.25) + R.r(-0.05, 0.05), y + h * 0.4, BACK + R.r(-0.05, 0.05)], [R.r(-0.06, 0.06), R.r(0, 3), R.r(-0.06, 0.06)]), mat: 'stone', col: R.pick(G), h: 0.035, tris: 110, wear: 0.04 }); y += h * 0.86; }
    snow.push([s * (HALF + 0.25), y + 0.03, BACK, 0.22, 0.1, 0.2], [s * (HALF + 0.3), 0, BACK + 0.12, 0.85, 0.2, 0.6]);
    p.push(batten([s * (HALF + 0.25), 0.6, BACK], [s * (HALF + 0.12), 3.35, BACK], 0.06, 0.06, { name: 'pole', col: '#c0452f' }), ...[1.5, 2.1, 2.7].map((q) => board(0.066, 0.11, 0.066, X([s * (HALF + 0.21 - (q - 1.5) * 0.05), q, BACK]), { name: 'stripe', col: '#eadcc0' })), { name: 'ball', mesh: lathe([[0.001, 3.32, 1], [0.1, 3.42, 1], [0.001, 3.52, 1]], 8, X([s * (HALF + 0.12), 0, BACK])), mat: 'metal', col: GOLD }, ...lampAt(X([s * (HALF - 0.12), 2.35, BACK + 0.14]), 1), batten([s * (HALF + 0.17), 2.36, BACK], [s * (HALF - 0.2), 2.4, BACK + 0.14], 0.03, 0.03, { name: 'bracket', col: '#7b4d30' }));
    // guy lines with flags from the posts to the ground
    p.push(...bunting([s * (HALF + 0.12), 3.2, BACK], [s * (HALF + 2.1), 0.1, BACK + 0.9], 0.18, 11, FLAGS, 0.15));
  }
  p.push(caps(snow, 260, 0.06), ...bunting([-HALF - 0.1, 3.3, BACK], [HALF + 0.1, 3.3, BACK], 0.42, 15, FLAGS, 0.19), ...bunting([-HALF - 0.1, 2.85, BACK - 0.05], [HALF + 0.1, 2.85, BACK - 0.05], 0.3, 14, [...FLAGS].reverse(), 0.15));
  return free(p);
};
const gateCity = (): Part[] => {
  const R = rng(1541), p: Part[] = [], INK = '#3a4660', rod = (P: V3[], r: number): number => p.push({ name: 'ironwork', mesh: cord(bez(P, 14) as unknown as V3[], r, 6), mat: 'metal', col: INK });
  for (const s of [-1, 1]) { p.push(...stones([s * HALF - 0.28, 0, BACK], [s * HALF + 0.28, 0, BACK], 1, 0.5, 0.56, R, ['#a39aa2']), ...stones([s * HALF - 0.22, 0.48, BACK], [s * HALF + 0.22, 0.48, BACK], 1, 0.22, 0.44, R, ['#8d8798'])); rod([[s * HALF, 0.6, BACK], [s * HALF, 1.6, BACK], [s * HALF, 2.4, BACK]], 0.055); rod([[s * HALF, 1.7, BACK], [s * (HALF + 0.55), 1.9, BACK], [s * (HALF + 0.5), 2.6, BACK], [s * (HALF + 0.12), 2.35, BACK]], 0.026); rod([[s * HALF, 1.75, BACK], [s * 1.5, 1.95, BACK], [s * 1.55, 2.5, BACK], [s * 1.8, 2.45, BACK]], 0.026); p.push(...pot(s * (HALF + 0.75), 0, BACK + 0.3, 1.5, R, '#4a6fa0', '#5f9a48'), ...lampAt(X([s * (HALF + 0.52), 1.98, BACK]), 0.7), { name: 'pinecone', mesh: lathe([[0.06, 2.38, 0.8], [0.12, 2.48, 1, 0.7], [0.001, 2.66, 1]], 8, X([s * HALF, 0, BACK])), mat: 'metal', col: BRASS }); }
  rod([[-HALF, 2.35, BACK], [-HALF + 0.2, 3.4, BACK], [HALF - 0.2, 3.4, BACK], [HALF, 2.35, BACK]], 0.05); rod([[-HALF, 2.35, BACK], [-HALF + 0.5, 3.0, BACK], [HALF - 0.5, 3.0, BACK], [HALF, 2.35, BACK]], 0.032);
  for (let i = 1; i < 8; i++) { const t = i / 8, x = mix(-HALF + 0.2, HALF - 0.2, t), k = 4 * t * (1 - t); p.push(iron(tube([[x, 2.42 + k * 0.42, BACK], [x, 2.5 + k * 0.62, BACK]], 0.018, 0), M.id(), { name: 'rod', col: INK, tris: 40 })); }
  p.push({ name: 'sun', mesh: lathe([[0.34, -0.03, 0.8], [0.36, 0, 1, 0.8], [0.34, 0.03, 1, 0.7], [0.001, 0.05, 1]], 14, X([0, 3.42, BACK], [Q, 0, 0])), mat: 'metal', col: GOLD }, ...lampAt(X([0, 2.86, BACK + 0.03]), 1.2), ...garland([-HALF, 2.5, BACK + 0.1], [HALF, 2.5, BACK + 0.1], 0.36, 9).map((q) => (q.glow ? { ...q, glow: 'window' as const } : q)));
  return free(p);
};
const GATE = [gateForest, gateSwamp, gateMines, gatePass, gateCity], RING = [[['#a49a96', '#8b8794', '#b0a79f'], '#c99a52'], [['#7c8480', '#6b7674', '#8b8d83'], '#9ab06a'], [['#8b8092', '#7a7088', '#988c96'], '#a88ad8'], [['#7d88a2', '#8b91a6', '#6c7a98'], '#c89a7a'], [['#8d8798', '#9a93a0', '#7c778a'], '#d0a04c']] as const;
export const start = (w: number): Defined => define({ kind: 'house', size: [[5.6, 4, 5], [5.8, 3.4, 5], [5.8, 3.6, 5], [8.6, 3.5, 5], [6.4, 3.8, 5]][w] as V3, slack: 1.1, tris: 16000, options: { ground: -0.1, ao: 1.3 }, parts: () => [...ring(RING[w][0], RING[w][1], 1500 + w), ...GATE[w]()] });

// ───────────── Beacon dressing

const rad = (y: number): number => 1.5 - (y - 0.3) * 0.128;
/** Point on the tower wall: angle a (0 toward the hero), height y, outset out. */
const on = (a: number, y: number, out = 0.05): V3 => [Math.sin(a) * (rad(y) + out), y, Math.cos(a) * (rad(y) + out)];
const wall = (a: number, y: number, out = 0.05): Frame => X(on(a, y, out), [0, a, 0]);
/** Tower door and windows: hang nothing here. */
const clear = (a: number, y: number): boolean => ![[0.4, 0.9, 0.55, 1.35], [-0.45, 2.6, 0.32, 0.5], [1.4, 2.1, 0.32, 0.5]].some(([b, h, da, dy]) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < da && Math.abs(y - h) < dy);
/** Strings of lights around the tower from balcony to ground: lit with the beacon. */
function beads(turns: number, n: number, y0: number, y1: number, from: number, cols: readonly string[]): Part[] {
  const g = new Bunch(), P = Array.from({ length: n * 2 + 1 }, (_, i): V3 => on(from + (i / (n * 2)) * turns * TAU, mix(y0, y1, i / (n * 2)) + 0.05 * Math.sin(i * 1.57), 0.09));
  for (let i = 0; i < n; i++) { const t = i / n, a = from + t * turns * TAU, y = mix(y0, y1, t); if (clear(a, y)) g.add(lathe([[0.03, -0.17, 1], [0.08, -0.1, 1], [0.065, -0.01, 1], [0.001, 0.03, 1]], 6, wall(a, y, 0.11)), c3(cols[i % cols.length])); }
  return [...[0, 1, 2, 3].map((i): Part => ({ name: 'wire', mesh: cord(P.slice(Math.floor((i * n) / 2), Math.floor(((i + 1) * n) / 2) + 1), 0.014, 3), mat: 'leather', col: '#4a3a34' })), g.part({ name: 'lights', glow: 'window', mat: undefined, group: undefined, sway: undefined })];
}
const dressForest = (): Part[] => {
  const R = rng(1601), p: Part[] = [], b = new Bunch(), leaf = ['#4c8a2e', '#6aa53a', '#3a7434', '#c98a2c', '#d2602c'];
  for (const [from, turns, top] of [[-1.5, 0.95, 4], [2.4, 0.7, 3.6]]) { const P = Array.from({ length: 22 }, (_, i): V3 => on(from + (i / 21) * turns * TAU + 0.12 * Math.sin(i), mix(-0.1, top, i / 21), 0.06)); p.push({ name: 'vine', n: tube(P, Array.from({ length: 22 }, (_, i) => mix(0.13, 0.04, i / 21)), 0.01), mat: 'wood', col: '#6d4a34', h: 0.04, tris: 700 }); for (let i = 0; i < 120; i++) { const t = R(), a = from + t * turns * TAU + R.r(-0.22, 0.22), y = mix(0.1, top, t) + R.r(-0.22, 0.28), l = R.r(0.16, 0.28), w = R.r(-0.8, 0.8), F = wall(a, y, 0.08); if (!clear(a, y)) continue; const g = c3(R.pick(leaf)); b.add(ribbon([M.pt(F, [0, 0, 0]) as unknown as V3, M.pt(F, [Math.sin(w) * l * 0.5, -Math.cos(w) * l * 0.5, 0.09]) as unknown as V3, M.pt(F, [Math.sin(w) * l, -Math.cos(w) * l, 0.04]) as unknown as V3], l * 0.42, M.dir(F, [0, 0, 1]) as unknown as V3, { prof: (q) => [0.4, 1, 0.05][Math.round(q * 2)], ao: 0.75 }), V.mul(g, 0.65) as unknown as V3, g); } }
  // step mushrooms at the foot
  for (const [a, y, s] of [[-0.75, 0.35, 1], [-1.05, 0.75, 0.75], [-0.62, 0.95, 0.5], [1.75, 0.4, 0.9], [2.0, 0.85, 0.6]]) { const F = wall(a, y, 0.14 * s); p.push({ name: 'cap', mesh: lathe([[0.3 * s, -0.03, 0.6, 0.4], [0.46 * s, 0, 1, 0.8], [0.4 * s, 0.09 * s, 1], [0.2 * s, 0.16 * s, 1], [0.001, 0.18 * s, 1]], 11, F), mat: 'horn', col: '#e07a3c' }, { name: 'platelets', mesh: lathe([[0.001, -0.05, 1], [0.3 * s, -0.05, 1], [0.43 * s, -0.012, 1]], 11, F), glow: 'spot', col: '#6fe8c8', noAO: true }); }
  return [...p, b.part({ name: 'foliage', sway: () => 0.012 }), ...beads(1.2, 26, 3.8, 1.0, 2.6, ['#ffd98a', '#ffb050'])];
};
const dressSwamp = (): Part[] => {
  const R = rng(1611), b = new Bunch(), p: Part[] = [];
  for (let i = 0; i < 92; i++) { const a = (i / 92) * TAU, r = 1.42; moss(b, [Math.sin(a) * r, 4.12, Math.cos(a) * r], R.r(0.35, 1.5) * (Math.abs(a - 0.2) < 0.5 || a > 6 ? 0.45 : 1), R, '#466f4c', '#b0cc72'); }
  for (let i = 0; i < 60; i++) { const a = R.r(0, TAU), y = R.r(0.1, 1.3); if (clear(a, y)) moss(b, on(a, y + 0.3, 0.05), R.r(0.25, 0.6), R, '#3f6a48', '#86ac58'); }
  // deck on stilts around the tower and a boat bell
  for (let i = 0; i < 26; i++) { const a = 0.95 + (i / 25) * 4.7, r = 1.95; p.push(board(0.2, 0.3, 0.035, mul(X([Math.sin(a) * r, 0.24, Math.cos(a) * r], [0, a, 0]), X([0, 0, 0], [-Q, 0, R.r(-0.04, 0.04)])), { name: 'dais', col: R.pick(DAMP), R, skew: 0.01 })); if (i % 4 === 0) p.push(batten([Math.sin(a) * 2.2, -0.2, Math.cos(a) * 2.2], [Math.sin(a) * 2.2, i % 8 ? 0.34 : 0.95, Math.cos(a) * 2.2], 0.07, 0.07, { name: 'stilt', col: DAMP[1] })); }
  const e = on(-1.05, 3.1, 0.75); p.push(batten(on(-1.05, 3.12, -0.1), e, 0.05, 0.05, { name: 'beam', col: DAMP[0] }), batten(on(-1.05, 2.6, 0), on(-1.05, 3.08, 0.45), 0.035, 0.035, { name: 'strut', col: DAMP[2] }), ...bellAt(X([e[0] * 0.95, 3.06, e[2] * 0.95]), 0.8));
  for (const [a, c] of [[1.9, '#d8583c'], [2.15, '#e8dcc0'], [2.4, '#3f8a86']] as const) p.push({ name: 'bobber', mesh: lathe([[0.001, -0.2, 0.8], [0.13, -0.12, 1], [0.15, 0, 1], [0.12, 0.12, 1], [0.001, 0.18, 1]], 9, wall(a, 1.5 + 0.2 * Math.sin(a * 9), 0.14)), mat: 'cloth', col: c });
  return [...p, b.part({ name: 'moss', sway: (_x, y) => Math.max(0, 4 - y) * 0.03 }), ...beads(-1.3, 30, 3.7, 0.9, -0.6, ['#c8f08a', '#ffe08a'])];
};
const dressMines = (): Part[] => {
  const R = rng(1621), p: Part[] = [];
  for (const [a, y, s, c] of [[-0.75, 0.05, 1.5, 0], [-1.15, 0.05, 1.05, 1], [-0.9, 1.25, 0.8, 0], [-1.25, 2.1, 0.62, 2], [-1.0, 3.0, 0.5, 1], [1.25, 0.05, 1.15, 2], [1.6, 0.05, 1.4, 0], [1.85, 1.3, 0.7, 1], [2.8, 0.05, 1.3, 0], [3.8, 0.05, 1.2, 1]]) p.push(...druse(0, 0, 0, s, 8, 1622 + Math.round(a * 20), GEM[c], { X: mul(wall(a, y, y > 1 ? -0.02 : 0.12), X([0, 0, 0], [y > 1 ? 0.95 : 0.45, 0, 0])), lit: s > 0.7 && c !== 2 && y > 1 }));
  // hoops and scaffolding with a ladder
  for (const y of [1.72, 3.3]) p.push({ name: 'hoop', mesh: lathe([[rad(y) + 0.03, y - 0.09, 0.8, 0.6], [rad(y) + 0.09, y - 0.07, 1, 0.8], [rad(y) + 0.08, y + 0.07, 1, 0.8], [rad(y) + 0.02, y + 0.09, 1]], 26), mat: 'metal', col: '#8f5a3c' });
  for (const a of [0.95, 1.55]) p.push(batten([Math.sin(a) * 2.15, -0.1, Math.cos(a) * 2.15], [Math.sin(a) * 1.95, 2.95, Math.cos(a) * 1.95], 0.075, 0.075, { name: 'scaffolding', col: R.pick(TIMBER) }), batten([Math.sin(a) * 2.02, 2.05, Math.cos(a) * 2.02], on(a, 2.05, -0.1), 0.06, 0.06, { name: 'scaffolding', col: TIMBER[1] }));
  for (let i = 0; i < 5; i++) { const a = 0.93 + i * 0.16; p.push(board(0.13, 0.36, 0.035, mul(X([Math.sin(a) * 1.68, 2.14, Math.cos(a) * 1.68], [0, a, 0]), X([0, 0, 0], [-Q, 0, 0])), { name: 'decking', col: R.pick(TIMBER), R, skew: 0.01 })); }
  const L = (s: number, y: number): V3 => [Math.sin(1.25) * mix(2.55, 2.02, y / 2.2) + s * 0.2 * Math.cos(1.25), y, Math.cos(1.25) * mix(2.55, 2.02, y / 2.2) - s * 0.2 * Math.sin(1.25)];
  for (const s of [-1, 1]) p.push(batten(L(s, -0.05), L(s, 2.5), 0.035, 0.035, { name: 'ladder', col: TIMBER[2] })); for (let i = 0; i < 8; i++) p.push(batten(L(-1, 0.25 + i * 0.28), L(1, 0.25 + i * 0.28), 0.022, 0.022, { name: 'step', col: TIMBER[3] }));
  return [...p, ...beads(1.4, 28, 3.75, 1.2, 1.9, ['#ffc06a', '#ffd98a'])];
};
const dressPass = (): Part[] => {
  const p: Part[] = [], snow: number[][] = [], R = rng(1631);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU; snow.push([Math.sin(a) * 1.36, 4.68, Math.cos(a) * 1.36, 0.27, 0.09, 0.27]); if (Math.abs(a - 0.4) > 0.55) snow.push([Math.sin(a) * 1.85, 0.05, Math.cos(a) * 1.85, 0.6, 0.3 + 0.16 * Math.sin(i * 2.3), 0.45]); }
  p.push(caps(snow, 900, 0.07), { name: 'beanie', mesh: lathe([[0.99, 5.44, 0.7, 0.3], [1.08, 5.52, 1, 0.5], [0.86, 5.82, 1], [0.5, 6.2, 1], [0.22, 6.46, 1], [0.12, 6.52, 1]], 18), mat: 'plain', col: (_x, y) => (y < 5.5 ? [0.36, 0.48, 0.72] : [0.66, 0.75, 0.9]) });
  for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU, b = ((i + 1) / 10) * TAU; p.push(icicles([Math.sin(a) * 1.42, 4.1, Math.cos(a) * 1.42], [Math.sin(b) * 1.42, 4.1, Math.cos(b) * 1.42], 6, 0.62, 1632 + i)); }
  // flags from the balcony to pegs: visible from afar
  for (const [a, l] of [[-1.15, 3.1], [1.35, 3.1], [-2.1, 2.9], [2.3, 2.9]]) { const e: V3 = [Math.sin(a) * l, 0.35, Math.cos(a) * l]; p.push(...bunting([Math.sin(a) * 1.4, 4.45, Math.cos(a) * 1.4], e, 0.35, 15, FLAGS, 0.17), batten([e[0], -0.1, e[2]], [e[0] * 1.02, 0.5, e[2] * 1.02], 0.045, 0.045, { name: 'peg', col: '#8a5d3b' })); }
  // wool scarf around the tower
  p.push({ name: 'scarf', mesh: lathe([[rad(3.35) - 0.02, 3.2, 0.7, 0.3], [rad(3.35) + 0.1, 3.26, 0.9, 0.5], [rad(3.35) + 0.13, 3.4, 1, 0.3], [rad(3.35) + 0.1, 3.54, 1, 0.5], [rad(3.35) - 0.03, 3.6, 0.8]], 26), mat: 'knit', col: (x, _y, z) => c3(Math.floor(((Math.atan2(x, z) + Math.PI) / TAU) * 16) % 2 ? '#d8452f' : '#eadcc0') }, ...[0, 1].map((i): Part => board(0.15, 0.42, 0.04, mul(wall(-0.95 + i * 0.22, 2.95 - i * 0.1, 0.12), X([0, 0, 0], [0, 0, 0.06 - i * 0.14])), { name: 'scarf end', mat: 'knit', col: i ? '#d8452f' : '#eadcc0', R })));
  return [...p, ...beads(1.2, 26, 2.9, 1.0, 2.6, ['#ffb050', '#ffd98a'])];
};
/** Forged awning with brass edge and braces: the lantern hall has no market cloths. */
const ironHood = (D: Frame): Part[] => [
  board(0.68, 0.36, 0.02, mul(D, X([0, 0, 0.3], [-1.1, 0, 0])), { name: 'awning', mat: 'metal', col: '#2f3450' }),
  ...[-0.66, -0.22, 0.22, 0.66].map((x) => board(0.018, 0.36, 0.034, mul(D, X([x, 0, 0.3], [-1.1, 0, 0])), { name: 'rib', mat: 'metal', col: GOLD })),
  board(0.7, 0.03, 0.04, mul(D, X([0, -0.163, 0.62], [-1.1, 0, 0])), { name: 'lining', mat: 'metal', col: GOLD }),
  ...[-0.6, 0.6].map((x) => board(0.025, 0.3, 0.025, mul(D, X([x, -0.22, 0.24], [0.9, 0, 0])), { name: 'staple', mat: 'metal', col: '#33343f' })),
];
const dressCity = (tower = false): Part[] => {
  const p: Part[] = [], F = wall(-0.42, 3.22, 0.1), cloth = ['#b8443c', '#3f6f9a', '#c98f3c'], R = rng(1641);
  // clock over the window: the glass lights up with the beacon
  p.push({ name: 'clock rim', mesh: lathe([[0.5, -0.06, 0.7], [0.56, 0.02, 1, 0.8], [0.52, 0.08, 1, 0.8], [0.45, 0.06, 0.8]], 20, mul(F, X([0, 0, 0], [Q, 0, 0]))), mat: 'metal', col: GOLD }, { name: 'dial', mesh: lathe([[0.47, 0.03, 1], [0.001, 0.045, 1]], 20, mul(F, X([0, 0, 0], [Q, 0, 0]))), glow: 'window', col: '#fff0c8', noAO: true });
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; p.push(board(0.014, i % 3 ? 0.035 : 0.06, 0.012, mul(F, X([Math.sin(a) * 0.38, Math.cos(a) * 0.38, 0.06], [0, 0, -a])), { name: 'ticks', mat: 'metal', col: '#33343f' })); }
  for (const [a, l] of [[0.5, 0.3], [-1.15, 0.2]]) p.push(board(0.02, l / 2, 0.012, mul(F, X([Math.sin(a) * l * 0.5, Math.cos(a) * l * 0.5, 0.075], [0, 0, -a])), { name: 'arrow', mat: 'metal', col: '#33343f' }));
  // cloths from the balcony
  [[1.0, 0], [1.55, 1], [-1.2, 2], [2.4, 0], [3.3, 1], [-2.1, 0]].forEach(([a, c]) => { const H = 2.15, B = wall(a, 4.05, 0.42); p.push(board(0.3, H / 2, 0.018, mul(B, X([0, -H / 2, -0.14], [0.13, 0, 0])), { name: 'standard', mat: 'cloth', col: cloth[c], tuck: true, R }), board(0.2, 0.2, 0.024, mul(B, X([0, -H * 0.42, -0.1], [0.13, 0, 0.785])), { name: 'emblem', mat: 'cloth', col: '#f0d9a0', tuck: true }), board(0.31, 0.05, 0.026, mul(B, X([0, -H + 0.1, 0.13], [0.13, 0, 0])), { name: 'border', mat: 'cloth', col: '#f0d9a0', tuck: true })); });
  // canopy over the door and planters
  const D = X([Math.sin(0.4) * 1.5, 1.98, Math.cos(0.4) * 1.5], [0, 0.4, 0]); if (!tower) for (let i = 0; i < 6; i++) p.push(board(0.11, 0.34, 0.016, mul(D, X([-0.55 + i * 0.22, 0, 0.3], [-1.1, 0, 0])), { name: 'visor', mat: 'cloth', col: i % 2 ? '#eadcc0' : '#b8443c', tuck: true })); else p.push(...ironHood(D));
  p.push(...pot(on(0.95, 0, 0.55)[0], 0, on(0.95, 0, 0.55)[2], 1.15, R, '#4a6fa0'), ...pot(on(-0.15, 0, 0.6)[0], 0, on(-0.15, 0, 0.6)[2], 1.15, R, '#4a6fa0'));
  return [...p, ...beads(2.2, 46, 3.9, 0.7, 0.9, ['#ffcf7a', '#ff9d5c', '#ffd98a'])];
};
/** 5: city, but at the lantern hall atop the tower. */
const DRESS = [dressForest, dressSwamp, dressMines, dressPass, () => dressCity(), () => dressCity(true)];
export const dress = (w: number): Defined => define({ kind: 'house', size: [[4, 4.4, 4], [4.6, 4.5, 4.6], [5.2, 4.2, 5.2], [6, 6.6, 4.8], [4, 4.3, 4], [4, 4.3, 4]][w] as V3, slack: 1.6, tris: 20000, options: { ground: -0.1, ao: 1.2 }, parts: () => free(DRESS[w]()) });
