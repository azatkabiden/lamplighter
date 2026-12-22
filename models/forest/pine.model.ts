// Ель F2: ствол с корнями и хвоя ярусами. Три ступени: рядом, в середине кадра, вдали.
import { bez, conifer, define, disp, limb, mix, noise3, rng, tube, U, type Part } from '../kit/index.ts';

const H = 4.3;
export const pine = (seed: number, color: string) => (lod: number): Part[][] => {
  const R = rng(seed * 7 + 1), d = lod as 0 | 1 | 2;
  const roots = Array.from({ length: lod ? 0 : 6 }, (_, i) => { const a = i * 1.05 + R.r(-0.2, 0.2), l = R.r(0.42, 0.66), c = Math.cos(a), s = Math.sin(a); return tube(bez([[c * 0.08, 0.42, s * 0.08], [c * 0.24, 0.12, s * 0.24], [c * l, -0.14, s * l]], 5), [0.09, 0.095, 0.09, 0.075, 0.055, 0.03], 0.02); });
  const bark = disp(U(0.06, limb([0, -0.3, 0], [0.03, 3.4, 0.02], 0.2, 0.05, 8, 0.02), roots), (x, y, z) => 0.013 * Math.min(1, Math.hypot(x, z) / 0.2) * Math.sin(Math.atan2(x, z) * 5 + noise3(x * 3, y * 2, z * 3) * 3), 0.016);
  const sway = (x: number, y: number, z: number): number => Math.max(0, Math.hypot(x, z) * 0.012 + y * 0.003), f = conifer({ seed: seed + 9, y0: 0.86, y1: H - 0.62, tiers: [10, 8, 7][d], detail: d, color, len: (q) => mix(1.38, 0.46, q ** 0.95), count: (q) => mix([10, 8, 7][d], [5, 5, 4][d], q) });
  return [[
    { name: 'ствол', n: bark, mat: 'wood', col: '#6a4835', h: lod ? 0.045 : 0.022, tris: lod ? 60 : 480, wear: 0.035, paint: (x, y, z) => [Math.atan2(x, z) * 0.2, y, 0.2], group: 'leaf', sway: (_x, y) => Math.max(0, y * 0.003) },
    { name: 'хвоя', mesh: f.mesh, col: (_x, _y, _z, _up, i) => f.col[i], mat: 'leaf', group: 'leaf', sway, noAO: true },
  ]];
};
export default define({ kind: 'tree', size: [2.7, 4.75, 2.6], slack: 0.4, options: { ground: 0 }, lods: 3, parts: pine(0, '#2f6d52') });
