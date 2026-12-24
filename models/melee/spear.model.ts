// Копьё: ясеневое древко, лист наконечника на втулке, подвязка из кожи. Две обмотки под две ладони.
import { at, prism, torus, U } from '../kit/index.ts';
import { brass, collar, iron, outline, pommel, ring, shaft, slab, sword, weapon, K } from './parts.ts';

const w = outline([[1.36, 0.03], [1.43, 0.092], [1.53, 0.08], [1.8, 0.002]]);
export default weapon([0.2, 2.23, 0.12], 1.6, () => [
  shaft(-0.38, 1.3, -0.15, 0.61), pommel(-0.39, brass, 0.045), collar(-0.16), collar(0.62),
  { name: 'втулка', n: U(0.01, at(prism(0.17, 0.05, 0.034, 8, 0.01, { ph: 0.3927 }), [0, 1.22, 0]), ring(1.21, 1.25, 0.056, 0.008, 8)), ...iron, col: '#626a7c', h: 0.0095, tris: 260 },
  { name: 'подвязка', n: U(0.006, ring(1.1, 1.198, 0.042), ...[1.117, 1.149, 1.181].map((y) => at(torus(0.04, 0.0115), [0, y, 0]))), mat: 'leather', col: K.leaL, h: 0.0075, tris: 330, wear: 0.012 },
  { name: 'наконечник', n: sword(w, 1.34, 1.8, 0.022, 0.044), ...iron, col: '#98a2b2', h: 0.0095, tris: 520, wear: 0.026 },
  { name: 'ребро', n: slab((x, y) => Math.max(Math.abs(x) - outline([[1.36, 0.017], [1.68, 0.004]])(y), 1.34 - y, y - 1.68), [0, 1.5, 0], 0.2, 0.0275, 0.006), ...iron, col: '#5d6577', h: 0.0085, tris: 130 },
], { grip2: [0, 0.46, 0] });
