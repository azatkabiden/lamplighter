// Снежная горка: сугроб с накатанным жёлобом, ступени сзади, санки, снежная крепость, ёлочки в снегу, флажки. 5 × 4 м, съезд к −X.
import { at, define, ell, limb, noise3, node, rng, smax, tube, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lathe, WOOD } from '../common/lib.ts';
import { bunting, garland, post, X } from './kit.ts';
const SNOW = '#d3ddee';
function parts(): Part[] {
  const R = rng(81), p: Part[] = [];
  p.push({ name: 'горка', n: node((x, y, z) => { const top = (x < 1.15 ? 1.72 * Math.max(0, Math.min(1, (x + 2.75) / 3.6)) ** 1.25 : 1.72) + 0.03, e = Math.hypot(Math.max(0, x - 1.5) / 1.05, Math.max(0, -x - 2.2) / 0.5, z / (1.25 + 0.65 * Math.max(0, Math.min(1, (x + 2.6) / 3.6)))), dome = y - top * Math.sqrt(Math.max(0, 1 - Math.min(1, e) ** 2.6)), run = Math.hypot((z - 0.12 * Math.sin(x * 1.3)) / 0.62, (y - top - 0.22) / 0.46) - 1, body = Math.max(smax(dome * 0.62, -0.25 - y, 0.05), (e - 1) * 0.6); return smax(body, -run * 0.42, 0.09) + 0.035 * (noise3(x * 2.3, y * 2.3, z * 2.3) - 0.5); }, [0, 0.5, 0], 3.4), mat: 'plain', col: (x, y, z, up) => { const k = Math.max(0, 1 - Math.abs(z - 0.12 * Math.sin(x * 1.3)) / 0.5); const w = 0.8 + 0.12 * noise3(x * 1.4, y * 2, z * 1.4); return [(0.46 + 0.14 * up - 0.17 * k) * w, (0.56 + 0.12 * up - 0.12 * k) * w, (0.76 + 0.08 * up - 0.05 * k) * w]; }, h: 0.06, tris: 3600, wear: 0.04, loose: true, soft: [0.1, 0.5] });
  // комья крепости и снежки
  for (let r = 0; r < 2; r++) for (let i = 0; i < 6 - r; i++) { const a = -0.5 + (i + r * 0.5) * 0.23; p.push({ name: 'ком', n: at(ell(0.23, 0.17, 0.17), [-2.9 + Math.sin(a * 2.2) * 0.35 - 0.1, 0.12 + r * 0.27, 1.0 + (i + r * 0.5) * 0.37 - 0.4], [0, a, 0]), mat: 'plain', col: SNOW, h: 0.045, tris: 110, wear: 0.03, loose: true }); }
  for (let i = 0; i < 4; i++) p.push({ name: 'снежок', n: at(ell(0.09, 0.085, 0.09), [[-2.35, 0.06, 1.1], [-2.18, 0.06, 1.25], [-2.35, 0.06, 1.32], [-2.27, 0.19, 1.22]][i] as V3), mat: 'plain', col: SNOW, h: 0.03, tris: 50, loose: true });
  // ступени и перильца
  for (let i = 0; i < 6; i++) p.push(board(0.17, 0.035, 0.42, X([2.72 - i * 0.2, 0.18 + i * 0.27, 0.05]), { name: 'ступень', col: R.pick([WOOD.light, WOOD.mid]), R, skew: 0.01 }));
  p.push(...post(1.75, 0.72, 2.55, R, 0.045), ...post(1.75, -0.72, 2.55, R, 0.045), ...bunting([1.75, 2.5, 0.72], [1.75, 2.5, -0.72], 0.12, 6, ['#4fb0e8', '#f4f8ff', '#e0523c']), ...garland([1.75, 2.45, 0.72], [-0.6, 1.9, 1.75], 0.18, 6, ['#a8dcff', '#ffe2a0']), ...post(-0.6, 1.75, 1.9, R, 0.045));
  // санки наверху
  const S = X([0.85, 1.83, 0.02], [0, 0, 0.2]); for (const s of [-1, 1]) p.push({ name: 'полоз', n: tube([[0.42, 1.86, s * 0.17], [0.0, 1.74, s * 0.17], [-0.0 + 0.42 - 0.95, 1.66, s * 0.17], [-0.62, 1.78, s * 0.17]].map((q): V3 => [q[0] + 0.9, q[1] - 0.05, q[2]]), 0.022, 0), mat: 'metal', col: '#c98f3c', h: 0.02, tris: 90, loose: true }); for (const z of [-0.14, 0, 0.14]) p.push(board(0.4, 0.018, 0.055, { ...S, t: [0.9, 1.88, z + 0.02] }, { name: 'сиденье', col: '#c0492f' }));
  // ёлочки
  for (const [x, z, s] of [[2.55, -1.5, 1.15], [-1.4, -1.75, 0.9], [2.75, 1.6, 0.8]]) { p.push({ name: 'ствол', n: limb([x, -0.1, z], [x, 0.4 * s, z], 0.07 * s, 0.05 * s, 7, 0.01), mat: 'wood', col: WOOD.old, h: 0.03, tris: 50, loose: true }); for (let i = 0; i < 4; i++) { const r = (0.62 - i * 0.14) * s, y = (0.28 + i * 0.36) * s; p.push({ name: 'лапы', mesh: lathe([[r * 0.35, y - 0.02, 0.4], [r, y, 0.7, 0.6], [r * 0.72, y + 0.16 * s, 1, 0.3], [0.03, y + 0.5 * s, 1]], 9, X([x, 0, z], [0, i, 0])), mat: 'moss', col: '#2f6b4a', loose: true }, { name: 'снег', mesh: lathe([[r * 0.85, y + 0.075 * s, 1, 0.5], [r * 0.62, y + 0.21 * s, 1, 0.3], [0.02, y + 0.53 * s, 1]], 9, X([x, 0, z], [0, i + 0.4, 0])), mat: 'plain', col: SNOW, loose: true }); } }
  p.push(batten([-1.9, 0, -1.2], [-1.75, 1.0, -1.3], 0.022, 0.022, { col: WOOD.light }), board(0.13, 0.17, 0.014, X([-1.93, 0.02, -1.19], [0, 0.4, 0.14]), { name: 'лопата', mat: 'metal', col: '#8b94a8' }));
  return p;
}
export default define({ kind: 'house', size: [6.4, 2.6, 4.4], slack: 1, tris: 12000, options: { ground: 0, ao: 1.3 }, parts });
