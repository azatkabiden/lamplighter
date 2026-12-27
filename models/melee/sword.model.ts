// Sword: a wide plain blade with a fuller, straight iron guard.
import { at, box, fell, U } from '../kit/index.ts';
import { bar, brass, collar, iron, outline, pommel, shaft, slab, sword, weapon, K } from './parts.ts';

const w = outline([[0.17, 0.072], [0.78, 0.064], [0.86, 0.056], [1.02, 0.002]]);
export default weapon([0.36, 1.26, 0.12], 0.75, () => [
  shaft(-0.17, 0.17, -0.155, 0.13), pommel(-0.185, brass, 0.055), collar(0.128),
  { name: 'blade', n: sword(w, 0.17, 1.02, 0.021, 0.034), ...iron, col: '#939dae', h: 0.0095, tris: 700, wear: 0.026 },
  { name: 'fuller', n: slab((x, y) => Math.max(Math.abs(x) - 0.013, 0.2 - y, y - 0.72), [0, 0.46, 0], 0.3, 0.0245, 0.006), ...iron, col: '#5d6577', h: 0.0085, tris: 180 },
  { name: 'guard', n: U(0.012, bar(0.155, 0.02, 0.028, [0, 0.165, 0], 0.012), at(fell(0.036, 0.034, 0.036, 14, 0.01, 2), [0.155, 0.165, 0]), at(fell(0.036, 0.034, 0.036, 14, 0.01, 2), [-0.155, 0.165, 0]), at(box(0.052, 0.036, 0.042, 0.014), [0, 0.17, 0])), ...iron, col: '#626a7c', h: 0.0095, tris: 420 },
]);
