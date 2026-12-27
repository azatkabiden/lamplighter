// Rare spear: a winged partisan, golden vein, a lantern stone in the fork, red tassel.
import { at, fell, prism, tube, U } from '../kit/index.ts';
import { collar, dark, ember, gold, jewel, outline, pommel, ring, shaft, slab, sword, weapon } from './parts.ts';

const w = outline([[1.36, 0.028], [1.44, 0.04], [1.55, 0.1], [1.86, 0.002]]);
export default weapon([0.37, 2.3, 0.15], 1.66, () => [
  shaft(-0.38, 1.3, -0.15, 0.61, { wood: '#5b3a2a', leather: '#7a2f2a' }), pommel(-0.39, gold, 0.05), collar(-0.16, gold), collar(0.62, gold), collar(0.9, gold),
  { name: 'socket', n: U(0.01, at(prism(0.2, 0.052, 0.036, 8, 0.01, { ph: 0.3927 }), [0, 1.2, 0]), ring(1.19, 1.23, 0.058, 0.008, 8), at(fell(0.055, 0.05, 0.052, 16, 0.01, 2), [0, 1.375, 0])), ...gold, h: 0.0095, tris: 380 },
  { name: 'tassel brush', n: U(0.012, ring(1.1, 1.17, 0.05, 0.012), at(prism(0.13, 0.076, 0.05, 9, 0.014), [0, 0.985, 0])), mat: 'fur', col: '#b8362c', h: 0.0105, tris: 260 },
  { name: 'spearhead', n: sword(w, 1.36, 1.86, 0.022, 0.044), ...dark, col: '#66718f', h: 0.0095, tris: 560, wear: 0.026 },
  { name: 'wings', n: U(0.01, ...[1, -1].map((s) => tube([[s * 0.02, 1.36, 0], [s * 0.09, 1.355, 0], [s * 0.15, 1.41, 0], [s * 0.165, 1.5, 0]], [0.032, 0.027, 0.02, 0.006], 0.01))), ...gold, h: 0.0095, tris: 380 },
  ember(slab((x, y) => Math.max(Math.abs(x) - outline([[1.46, 0.006], [1.55, 0.015], [1.74, 0.003]])(y), 1.45 - y, y - 1.74), [0, 1.6, 0], 0.17, 0.027, 0.003), 120),
  jewel(0, 1.378, 0.048, 0.024),
], { grip2: [0, 0.46, 0] });
