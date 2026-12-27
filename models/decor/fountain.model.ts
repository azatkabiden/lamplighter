// Fountain: octagonal basin, two dishes, a copper fish on top, jets and ripples on the water.
import { at, cone, define, ell, rng, stone, U, type Part, type V3 } from '../kit/index.ts';
import { Bunch, GOLD, lathe, linear, ribbon, SLATE } from '../common/lib.ts';
import { X } from '../camp/kit.ts';
export default define({ kind: 'house', size: [3.4, 2.6, 3.4], slack: 0.6, tris: 10000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(21), p: Part[] = [], jets = new Bunch(), W = (x: number, _y: number, z: number): V3 => { const k = 0.5 + 0.5 * Math.sin(Math.hypot(x, z) * 22); return [0.16 + 0.16 * k, 0.42 + 0.16 * k, 0.52 + 0.14 * k]; };
  for (let r = 0; r < 2; r++) for (let i = 0; i < 16; i++) { const a = ((i + r * 0.5) / 16) * 6.283; p.push(stone(0.29, 0.13, 0.15, X([Math.cos(a) * 1.42, 0.12 + r * 0.25, Math.sin(a) * 1.42], [0, -a + 1.57, 0]), R, { colors: SLATE, tris: 100, loose: true })); }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; p.push(stone(0.39, 0.05, 0.2, X([Math.cos(a) * 1.44, 0.53, Math.sin(a) * 1.44], [0, -a + 1.57, 0]), R, { colors: ['#c0ab92', '#b3a28f'], tris: 90, loose: true })); }
  const water = (r: number, y: number): Part => ({ name: 'water', mesh: lathe(Array.from({ length: 9 }, (_, i): V3 => [Math.max(0.001, r * (1 - i / 8)), y, 1, 0]), 26), mat: 'gem', col: W, noAO: true, loose: true });
  const bowl = (r: number, y: number): Part => ({ name: 'bowl', mesh: lathe([[0.13, y - 0.24, 0.6, 0.3], [r * 0.75, y - 0.1, 0.8, 0.2], [r, y, 1, 0.8], [r, y + 0.05, 1, 0.8], [r * 0.9, y + 0.05, 0.8, 0.5], [r * 0.82, y, 0.6]], 18), mat: 'stone', col: '#b3a28f', loose: true });
  p.push(water(1.32, 0.4), { name: 'small leg', mesh: lathe([[0.3, 0.2, 0.6, 0.3], [0.26, 0.5, 0.9, 0.5], [0.15, 0.62, 0.9, 0.3], [0.17, 1.0, 1, 0.4], [0.11, 1.15, 0.9, 0.3], [0.09, 1.75, 1, 0.3]], 12), mat: 'stone', col: '#a5978c', loose: true }, bowl(0.78, 1.15), water(0.68, 1.18), bowl(0.42, 1.72), water(0.36, 1.75));
  for (const [n, r, y, out, down] of [[8, 0.4, 1.77, 0.17, 0.56], [10, 0.76, 1.2, 0.26, 0.78]]) for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, c = Math.cos(a), s = Math.sin(a); jets.add(ribbon([[c * r, y, s * r], [c * (r + out * 0.6), y - 0.02, s * (r + out * 0.6)], [c * (r + out), y - down * 0.45, s * (r + out)], [c * (r + out * 1.12), y - down, s * (r + out * 1.12)]], 0.045, [c, 0.4, s], { prof: (t) => 0.7 + 0.5 * t, nor: [c, 0.5, s] }), linear('#bfe8f0'), linear('#eafcff')); }
  p.push(jets.part({ name: 'jets', mat: 'gem', group: undefined, sway: undefined, shine: 0.12 }));
  const F = X([0, 1.8, 0], [-1.05, 0.5, 0]); p.push({ name: 'little fish', n: U(0.03, at(ell(0.1, 0.13, 0.24), [0, 2.08, 0.04], [-1.0, 0, 0]), at(cone([0, 0, 0], [0, 0.16, 0], 0.03, 0.12), [0, 2.24, -0.09], [-0.6, 0, 0]), at(ell(0.02, 0.08, 0.1), [0, 2.16, 0.13], [-1.0, 0, 0])), mat: 'metal', col: GOLD, h: 0.02, tris: 420, loose: true, X: F }); return p;
} });
