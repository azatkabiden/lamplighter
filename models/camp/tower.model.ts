// Tikhon's watchtower: splayed legs, a ladder, a room under a tent roof, snow on the roof, a spyglass, mountain flags. Faces +Z, 3 × 3 m.
import { cone, define, limb, M, rng, tube, type Part, type V3 } from '../kit/index.ts';
import { batten, beam, board, BRASS, GOLD, iron, lathe, WOOD } from '../common/lib.ts';
import { bunting, lampAt, mul, PARTY, Q, sphere, stones, TEAL, windowAt, X } from './kit.ts';
const FL = 3.3;
function parts(): Part[] {
  const R = rng(71), p: Part[] = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.push(beam([sx * 1.42, -0.2, sz * 1.42], [sx * 1.02, FL + 0.05, sz * 1.02], 0.11, 0.11, R, { name: 'leg', loose: true, col: WOOD.mid }), ...stones([sx * 1.42 - 0.24, 0.12, sz * 1.42], [sx * 1.42 + 0.24, 0.12, sz * 1.42], 2, 0.15, 0.22, R));
  const leg = (sx: number, sz: number, y: number): V3 => { const k = 1.42 - (0.4 * y) / FL; return [sx * k, y, sz * k]; };
  for (const [y0, y1] of [[0.45, 1.75], [1.85, 3.1]]) for (const [a, b] of [[[-1, 1], [1, 1]], [[1, 1], [1, -1]], [[1, -1], [-1, -1]], [[-1, -1], [-1, 1]]]) p.push(batten(leg(a[0], a[1], y0), leg(b[0], b[1], y1), 0.05, 0.04, { col: WOOD.light, R }), batten(leg(b[0], b[1], y0), leg(a[0], a[1], y1), 0.05, 0.04, { col: WOOD.plain, R }), batten(leg(a[0], a[1], y1 + 0.03), leg(b[0], b[1], y1 + 0.03), 0.06, 0.06, { col: WOOD.old }));
  // deck with a railing
  for (let i = 0; i < 11; i++) p.push(board(0.155, 0.05, 1.72, X([-1.65 + i * 0.33, FL + 0.1, 0]), { name: 'decking', col: R.pick([WOOD.light, WOOD.mid]), R, skew: 0.01 }));
  for (const s of [-1, 1]) { for (const x of [-1.65, -0.82, 0, 0.82, 1.65]) { if (!(s > 0 && x === 0)) p.push(batten([x, FL + 0.1, s * 1.65], [x, FL + 0.95, s * 1.65], 0.045, 0.045, { col: WOOD.mid })); p.push(batten([s * 1.65, FL + 0.1, x], [s * 1.65, FL + 0.95, x], 0.045, 0.045, { col: WOOD.mid })); } p.push(batten([-1.72, FL + 0.95, s * 1.65], [1.72, FL + 0.95, s * 1.65], 0.045, 0.06, { z: [0, 1, 0], col: WOOD.light }), batten([s * 1.65, FL + 0.95, -1.72], [s * 1.65, FL + 0.95, 1.72], 0.045, 0.06, { z: [0, 1, 0], col: WOOD.light })); }
  // room
  for (const [t, n] of [[0, 1], [Q, 0], [Math.PI, 0], [-Q, 1]]) for (let i = 0; i < 7; i++) p.push(board(0.143, 0.9, 0.04, mul(X([0, FL + 1.05, 0], [0, t, 0]), X([-0.9 + i * 0.3, 0, 1.0])), { name: 'wall', col: R.pick(n ? ['#a9764c', '#9c6c45', '#94683f'] : ['#8a5d3b', '#7b4d30']), R, skew: 0.008 }));
  p.push(...windowAt(X([0, FL + 1.12, 1.05]), 0.42, 0.4, { R, shutters: '#3a828a' }), ...windowAt(X([-1.05, FL + 1.12, 0], [0, -Q, 0]), 0.36, 0.38, { R }), ...windowAt(X([1.05, FL + 1.12, 0], [0, Q, 0]), 0.36, 0.38, { R }));
  // octagonal tent roof with shingles and snow
  const top = FL + 1.95, rows = 6, H = 1.9, RAD = 1.75;
  p.push({ name: 'tent', mesh: lathe([[RAD - 0.1, top - 0.08, 0.5], [RAD * 0.45, top + H * 0.42, 0.8], [0.03, top + H - 0.05, 1]], 12), mat: 'wood', col: '#1f3f48', loose: true });
  for (let l = 0; l < rows; l++) { const t = (l + 0.5) / rows, q = (1 - t) ** 1.18, r = RAD * q + 0.05, y = top + H * (1 - (1 - t) ** 1.0) - 0.1, n = Math.max(6, Math.round((r * 6.283) / 0.33)), a0 = Math.atan2(H / rows, RAD * ((1 - l / rows) ** 1.18 - (1 - (l + 1) / rows) ** 1.18)); for (let i = 0; i < n; i++) { const a = ((i + (l % 2) * 0.5) / n) * 6.283, snow = l > 3 || (l > 1 && R() < 0.4) || Math.sin(a * 2 + 1) > 0.75; p.push(board((r * 3.1416) / n, 0.235, 0.028, mul(X([0, y, 0], [0, a, 0]), X([0, 0, r], [a0 - Q - 0.06, 0, R.r(-0.03, 0.03)])), { name: 'shingles', mat: snow ? 'plain' : 'wood', col: snow ? '#e8eef8' : R.pick(TEAL), R, skew: 0.013, b: 0.016, taper: 0.22, back: false })); } }
  p.push(iron(limb([0, top + H - 0.15, 0], [0, top + H + 0.75, 0], 0.035, 0.022, 7, 0.006), M.id(), { name: 'spire', col: BRASS, tris: 60, loose: true }), sphere(0.1, X([0, top + H + 0.05, 0]), { name: 'ball', mat: 'metal', col: GOLD }));
  // mountain weathervane, spyglass, flags, ladder
  p.push(board(0.26, 0.15, 0.012, X([0.18, top + H + 0.52, 0], [0, 0.4, 0]), { name: 'pennant', mat: 'cloth', col: '#e0523c', taper: 0, tuck: true }));
  p.push(iron(limb([1.35, FL + 1.05, 1.35], [1.75, FL + 1.38, 1.95], 0.075, 0.1, 10, 0.012), M.id(), { name: 'pipe', col: BRASS, tris: 110, loose: true }), iron(tube([[1.4, FL + 0.95, 1.45], [1.45, FL + 1.12, 1.48]], 0.03, 0), M.id(), { name: 'pipe support', tris: 40, loose: true }), { name: 'glass', mesh: lathe([[0.09, 0, 1], [0.001, 0.02, 1]], 10, M.frame([1.755, FL + 1.385, 1.96], [0.4, 0.33, 0.6])), mat: 'gem', col: '#9fe8ff', shine: 0.4, loose: true });
  for (const s of [-1, 1]) p.push(batten([s * 0.26 - 0.55, 0, 2.05], [s * 0.26 - 0.55, FL + 0.75, 1.62], 0.042, 0.042, { col: WOOD.light })); for (let i = 0; i < 11; i++) { const y = 0.3 + i * 0.3; p.push(batten([-0.84, y, 2.05 - (0.43 * y) / (FL + 0.75)], [-0.26, y, 2.05 - (0.43 * y) / (FL + 0.75)], 0.026, 0.026, { col: WOOD.mid })); }
  p.push({ name: 'snowdrift', n: cone([1.55, -0.1, -1.2], [1.6, 0.05, -1.1], 0.4, 0.3), mat: 'plain', col: '#dfe8f4', h: 0.06, tris: 90, loose: true });
  return [...p, ...bunting([1.65, FL + 0.98, 1.7], [2.35, 0.9, 2.4], 0.1, 8, PARTY), ...bunting([-1.65, FL + 0.85, 1.72], [1.65, FL + 0.85, 1.72], 0.12, 9), ...lampAt(X([-1.5, FL - 0.02, 1.72]), 0.7), ...lampAt(X([0, top + 0.02, 1.62]), 0.6)];
}
export default define({ kind: 'house', size: [4.3, 8, 4.4], slack: 1, tris: 24000, options: { ground: 0, ao: 1.5 }, parts });
