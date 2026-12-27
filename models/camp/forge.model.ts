// Forge: on the left an open stone hearth with a maw and chimney, on the right a workshop under a rusty roof, a weapon rack, a hammer sign. Faces +Z, 6 × 4 m.
import { at, box, cone, cut, define, ell, limb, M, node, rng, smax, stone, sub, torus, tube, U, type Part, type V3 } from '../kit/index.ts';
import { batten, beam, board, Bunch, GOLD, iron, linear, SLATE, WOOD, wood } from '../common/lib.ts';
import { crateAt } from '../forest/timber.ts';
import { flag, lampAt, paving, post, Q, roof, round, RUST, sphere, stones, X } from './kit.ts';

const HOT = ['#8f7a78', '#7d6d74', '#9c867c', '#86727a'], FX = -1.75, FZ = 0.35;
function furnace(R: ReturnType<typeof rng>): Part[] {
  const p: Part[] = [], w = 1.05, d = 0.95;
  // maw: an arch of wedges
  for (let r = 0; r < 6; r++) { const y = 0.17 + r * 0.32, k = 1 - Math.max(0, r - 3) * 0.075, W = w * k, D = d * k; for (const s of [-1, 1]) p.push(...stones([FX + s * W, y, FZ - D], [FX + s * W, y, FZ + D], 3, 0.155, 0.17, R, HOT)); p.push(...stones([FX - W, y, FZ - D], [FX + W, y, FZ - D], 4, 0.155, 0.17, R, HOT)); if (r < 1) p.push(...stones([FX - W, y, FZ + D], [FX + W, y, FZ + D], 4, 0.155, 0.17, R, HOT)); else if (r < 4) for (const s of [-1, 1]) p.push(stone(0.21, 0.155, 0.18, X([FX + s * (W - 0.14), y, FZ + D]), R, { colors: HOT, tris: 90, loose: true })); else p.push(...stones([FX - W, y, FZ + D], [FX + W, y, FZ + D], 4, 0.155, 0.17, R, HOT)); }
  for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI, c = Math.cos(a), s = Math.sin(a); p.push(stone(0.14, 0.12, 0.12, X([FX + c * 0.66, 1.0 + s * 0.5, FZ + d + 0.12], [0, 0, a - Q]), R, { colors: ['#b59a86', '#a58c80'], tris: 90, loose: true })); }
  p.push({ name: 'firebox', n: at(box(0.78, 0.75, 0.7, 0.03), [FX, 0.85, FZ - 0.05]), mat: 'plain', col: '#2a1210', h: 0.09, tris: 40, loose: true }, { name: 'throat', n: node((x, y, z) => smax(smax(Math.hypot(x - FX, Math.max(0, y - 0.95)) - 0.52, 0.34 - y, 0.02), Math.abs(z - FZ - d + 0.18) - 0.03, 0.01), [FX, 0.9, FZ + d - 0.18], 0.85), mat: 'plain', col: (_x, y) => { const k = Math.max(0, 1.25 - y); return [0.05 + 0.75 * k * k, 0.012 + 0.16 * k * k, 0.006 + 0.02 * k]; }, h: 0.045, tris: 90, noAO: true, loose: true }, ...Array.from({ length: 13 }, (_, i): Part => ({ name: 'charcoal', n: at(ell(0.085, 0.06, 0.075), [FX - 0.48 + (i % 7) * 0.16, 0.44 + (i % 3) * 0.03, FZ + d - (i < 7 ? 0.02 : 0.17)], [0, i, 0.2]), ...(i % 3 ? { glow: 'fire' as const, col: i % 2 ? '#ff8a34' : '#e8501c' } : { mat: 'plain' as const, col: '#2a1614' }), h: 0.03, tris: 40, noAO: true, loose: true })));
  p.push(stone(0.86, 0.06, 0.24, X([FX, 0.36, FZ + d + 0.16]), R, { colors: HOT, tris: 140, loose: true }));
  // tent roof and chimney
  for (let r = 0; r < 4; r++) { const k = 0.8 - r * 0.13, y = 2.08 + r * 0.26; for (let a = 0; a < 4; a++) for (const s of [-1, 1]) p.push(stone(k * 0.5, 0.125, 0.15, mulT(a, [s * k * 0.48, y, k * 0.9]), R, { colors: HOT, tris: 80, loose: true })); }
  for (let r = 0; r < 7; r++) for (let a = 0; a < 4; a++) p.push(stone(0.29, 0.12, 0.13, mulT(a, [r % 2 ? 0.08 : -0.08, 3.12 + r * 0.25, 0.27]), R, { colors: SLATE, tris: 70, loose: true }));
  for (let a = 0; a < 4; a++) p.push(stone(0.42, 0.075, 0.17, mulT(a, [0, 4.9, 0.3]), R, { colors: SLATE, tris: 80, loose: true }));
  p.push({ name: 'smut', n: at(box(0.24, 0.05, 0.24, 0.02), [FX, 4.86, FZ - 0.1]), mat: 'plain', col: '#120c10', h: 0.05, tris: 30, loose: true });
  return p;
}
const mulT = (a: number, q: V3): ReturnType<typeof M.id> => M.mul(X([FX, 0, FZ - 0.1], [0, a * Q, 0]), X(q));
/** Sword, axe and pickaxe on the rack. */
function arms(): Part[] {
  const p: Part[] = [], put = (x: number, r: number, list: (F: ReturnType<typeof M.id>) => Part[]): void => { p.push(...list(X([x, 1.18, 1.98], [0.1, 0, r], 1.25))); };
  put(0.5, 0.05, (F) => [iron(at(box(0.05, 0.46, 0.014, 0.012), [0, -0.1, 0]), F, { name: 'blade', col: '#b9c4d6', tris: 70, loose: true }), iron(at(box(0.15, 0.028, 0.03, 0.01), [0, 0.38, 0]), F, { name: 'guard', col: GOLD, tris: 50, loose: true }), wood(at(limb([0, 0.38, 0], [0, 0.62, 0], 0.026, 0.024, 7, 0.006), [0, 0, 0]), F, { name: 'hilt', tris: 50, loose: true })]);
  put(0.98, -0.06, (F) => [wood(limb([0, -0.55, 0], [0, 0.6, 0], 0.028, 0.026, 7, 0.006), F, { name: 'axe handle', tris: 60, loose: true }), iron(cut(0.008, at(box(0.17, 0.15, 0.022, 0.03), [0.13, 0.42, 0]), []), F, { name: 'axe', col: '#9aa4b8', tris: 90, loose: true })]);
  put(1.5, 0.04, (F) => [wood(limb([0, -0.55, 0], [0, 0.6, 0], 0.028, 0.026, 7, 0.006), F, { name: 'haft', tris: 60, loose: true }), iron(tube([[-0.3, 0.4, 0], [0, 0.54, 0], [0.3, 0.4, 0]], [0.012, 0.036, 0.012], 0.006), F, { name: 'pickaxe', col: '#7d8090', tris: 90, loose: true })]);
  p.push({ name: 'shield', n: at(cut(0.014, box(0.27, 0.34, 0.035, 0.05), [[0.75, -0.66, 0, 0.27], [-0.75, -0.66, 0, 0.27]]), [2.18, 1.12, 2.02], [0.12, -0.05, 0]), mat: 'metal', col: (x) => (x > 2.18 ? linear('#b8483a') : linear('#e0ab5c')), h: 0.022, tris: 170, wear: 0.02, loose: true }, sphere(0.06, X([2.18, 1.14, 2.07]), { name: 'boss', mat: 'metal', col: GOLD }));
  return p;
}
function parts(): Part[] {
  const R = rng(31), p: Part[] = [...furnace(R)], floor = new Bunch();
  for (let x = -2.9; x <= 3; x += 0.62) for (let z = -1.9; z <= 2.3; z += 0.6) if (!(x < -0.65 && z < 1.35)) flag(x + R.r(-0.07, 0.07), z + R.r(-0.07, 0.07), 0.36, 0.055, R, linear(R.pick(['#8a7d78', '#968a80', '#7d7278'])), floor);
  p.push(paving(floor, 'flooring'));
  // workshop: back and side walls of logs, posts, roof
  for (let i = 0; i < 9; i++) { const y = 0.18 + i * 0.26; p.push(round([-0.5, y, -1.7], [3.0, y, -1.7], 0.145, R)); p.push(round([2.75, y + 0.13, -1.95], [2.75, y + 0.13, i < 4 ? 1.5 : -0.2], 0.14, R)); }
  p.push(...post(-0.45, 1.75, 2.62, R, 0.1, WOOD.light), ...post(2.85, 1.75, 2.62, R, 0.1, WOOD.light), ...post(-0.45, -1.7, 2.6, R, 0.1), beam([-0.8, 2.6, 1.75], [3.15, 2.6, 1.75], 0.09, 0.1, R, { z: [0, 1, 0], loose: true, col: WOOD.light }), beam([-0.8, 2.55, -1.7], [3.15, 2.55, -1.7], 0.09, 0.1, R, { z: [0, 1, 0], loose: true }));
  for (const [x, s] of [[-0.45, 1], [2.85, -1]]) p.push(batten([x, 1.95, 1.75], [x + s * 0.55, 2.55, 1.75], 0.05, 0.05, { col: WOOD.mid }));
  for (const x of [-0.62, 2.98]) for (let i = 0; i < 9; i++) { const z = -1.72 + i * 0.43, h = 1.25 * (1 - Math.abs(z) / 1.95); p.push(board(0.03, Math.max(0.06, h / 2), 0.2, X([x, 2.62 + h / 2, z]), { name: 'pincer', col: R.pick([WOOD.mid, WOOD.light, WOOD.plain]), R, skew: 0.012 })); }
  p.push(...roof({ ridge: [1.18, 3.98, 0], w: 2.2, run: 2.35, h: 1.5, rows: 8, cols: 13, colors: RUST, R, sag: 0.1, cap: '#7b4d30' }));
  // workbench, bellows, rack, sign
  p.push(board(1.1, 0.05, 0.36, X([1.3, 0.86, -1.1]), { name: 'workbench', col: WOOD.light }), ...[0.35, 2.25].map((x) => board(0.06, 0.4, 0.3, X([x, 0.44, -1.1]), { name: 'leg', col: WOOD.old })));
  p.push(...[0.72, 1.52].map((y) => batten([0.15, y, 1.9], [2.6, y, 1.9], 0.045, 0.05, { z: [0, 1, 0], col: WOOD.mid })), ...arms());
  p.push(...crateAt(X([2.5, 0, 0.7], [0, 0.15, 0]), 0.3, R), { name: 'charcoal', n: at(sub(0.02, cone([0, 0, 0], [0, 0.35, 0], 0.5, 0.12), box(0.01, 0.01, 0.01, 0.001)), [-2.55, 0.02, 1.9]), mat: 'stone', col: '#2c2830', h: 0.045, tris: 140, moss: 0, loose: true });
  const S = X([-0.45, 2.42, 2.05]); // sign: a hammer on chains
  p.push(beam([-0.45, 2.5, 1.7], [-0.45, 2.5, 2.75], 0.045, 0.05, R, { z: [0, 1, 0], loose: true }), board(0.03, 0.27, 0.34, M.mul(S, X([0, -0.36, 0.28])), { name: 'signboard', col: '#c98a3e', b: 0.03 }), ...[-1, 1].map((s): Part => ({ ...iron(U(0.01, at(box(0.02, 0.17, 0.028, 0.008), [0, -0.04, 0]), at(box(0.026, 0.065, 0.15, 0.02), [0, 0.12, 0])), M.mul(S, X([s * 0.04, -0.38, 0.28])), { name: 'signboard hammer', col: '#5a5663', tris: 120 }), loose: true })), ...[0.05, 0.5].map((z): Part => ({ ...iron(at(torus(0.035, 0.009), [0, 0, 0], [0, 0, Q]), M.mul(S, X([0, -0.05, z])), { tris: 60 }), loose: true })));
  return [...p, ...lampAt(X([2.85, 2.5, 2.0]), 0.8), ...lampAt(X([1.2, 2.5, 1.95]), 0.6)];
}
export default define({ kind: 'house', size: [6.6, 5.1, 5.0], slack: 0.9, tris: 38000, options: { ground: 0, ao: 1.5 }, points: { fire: [FX, 0.45, FZ + 0.85], smoke: [FX, 5, FZ - 0.1] }, parts });
