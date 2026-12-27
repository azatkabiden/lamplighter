// Rare scythe: a wide carved sickle with a tooth on the spine, a claw behind, a lantern burning in the heel.
import { at, fell, tube, U } from '../kit/index.ts';
import { bar, collar, dark, ember, gold, jewel, plate, pommel, shaft, sickle, slab, weapon } from './parts.ts';

const T = 1.3, S = sickle(0.09, T - 0.51, 0.6, 0.2, T - 0.17, 0.62);
export default weapon([0.96, 1.91, 0.16], 1.22, () => [
  shaft(-0.36, 1.32, -0.15, 0.59, { wood: '#5b3a2a', leather: '#7a2f2a' }), pommel(-0.37, gold, 0.05), collar(-0.16, gold), collar(0.6, gold), collar(0.9, gold),
  { name: 'edge blade', n: plate(S.d, [0.36, T - 0.25, 0], 0.52, 0.021, 0.05, 0.005), ...dark, col: '#66718f', h: 0.0105, tris: 960, wear: 0.03 },
  { name: 'spine', n: U(0.006, slab(S.back, [0.32, T - 0.15, 0], 0.48, 0.028, 0.008), slab((x, y) => Math.max(-(y - (T + 0.08)), Math.abs(x - 0.18) * 1.1 + (y - T - 0.17), 0.12 - x), [0.18, T + 0.12, 0], 0.09, 0.022, 0.006)), ...gold, h: 0.0105, tris: 560 },
  ember(U(0, [1.42, 1.22, 1.02, 0.82, 0.62, 0.42].map((u, i) => { const [a, b] = S.at(u, 0.072), q = 0.027 - i * 0.0022; return slab((x, y) => Math.abs(x - a) + Math.abs(y - b) - q, [a, b, 0], 0.03, 0.0275, 0.003); })), 260),
  { name: 'heel', n: U(0.014, bar(0.06, 0.095, 0.058, [0, T - 0.01, 0], 0.02), at(fell(0.05, 0.045, 0.05, 14, 0.01, 2), [0, T + 0.1, 0])), ...gold, h: 0.0105, tris: 320 },
  { name: 'claw', n: tube([[-0.04, T, 0], [-0.14, T + 0.015, 0], [-0.22, T - 0.035, 0], [-0.25, T - 0.12, 0]], [0.042, 0.035, 0.022, 0.006], 0.012), ...dark, col: '#66718f', h: 0.0105, tris: 240, wear: 0.026 },
  jewel(0, T - 0.01, 0.056, 0.03),
], { grip2: [0, 0.44, 0] });
