// Rare sword: waisted leaf blade, winged guard, golden vein and lantern fire at the heel.
import { at, fell, tube, U } from '../kit/index.ts';
import { dark, ember, gold, jewel, outline, pommel, collar, shaft, slab, sword, weapon, K } from './parts.ts';

const w = outline([[0.19, 0.05], [0.24, 0.098], [0.3, 0.056], [0.42, 0.054], [0.74, 0.088], [0.84, 0.076], [1.08, 0.002]]), v = outline([[0.3, 0.02], [0.7, 0.026], [0.93, 0.004]]);
export default weapon([0.45, 1.33, 0.13], 0.78, () => [
  shaft(-0.17, 0.17, -0.155, 0.13, { leather: '#7a2f2a' }), pommel(-0.185, gold, 0.06), collar(0.128, gold),
  { name: 'blade', n: sword(w, 0.17, 1.08, 0.022, 0.036), ...dark, col: '#66718f', h: 0.0095, tris: 1000, wear: 0.026 },
  { name: 'vein', n: slab((x, y) => Math.max(Math.abs(x) - v(y), 0.28 - y, y - 0.93), [0, 0.6, 0], 0.36, 0.0265, 0.006), ...gold, h: 0.008, tris: 260 },
  ember(U(0, [0.42, 0.52, 0.62, 0.72].map((y) => slab((x, q) => Math.abs(x) * 1.3 + Math.abs(q - y) - 0.024, [0, y, 0], 0.03, 0.0305, 0.003))), 180),
  { name: 'guard', n: U(0.016, ...[1, -1].map((s) => U(0.012, tube([[s * 0.03, 0.165, 0], [s * 0.12, 0.15, 0], [s * 0.185, 0.195, 0], [s * 0.2, 0.265, 0]], [0.034, 0.028, 0.02, 0.008], 0.01), tube([[s * 0.09, 0.16, 0], [s * 0.13, 0.215, 0]], [0.022, 0.007], 0.008))), at(fell(0.062, 0.05, 0.05, 18, 0.012, 2), [0, 0.17, 0])), ...gold, h: 0.0095, tris: 620 },
  jewel(0, 0.172, 0.046, 0.024),
]);
