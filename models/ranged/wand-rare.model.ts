// Rare wand: a golden sun with a blue heart, rays around and a second spark by the grip.
import { at, fell, torus, tube, U } from '../kit/index.ts';
import { collar, dark, gold, jewel, pommel, shaft, weapon } from '../melee/parts.ts';

export default weapon([0.36, 0.91, 0.13], 0.5, () => [
  shaft(-0.17, 0.15, -0.15, 0.115, { wood: '#4a3038', leather: '#7a2f2a' }), pommel(-0.18, gold, 0.056), collar(0.12, gold),
  { name: 'trunk', n: tube([[0, 0.13, 0], [0, 0.22, 0], [0, 0.31, 0], [0, 0.37, 0]], [0.035, 0.026, 0.026, 0.04], 0.008), ...dark, col: '#66718f', h: 0.0105, tris: 220 },
  { name: 'windings', n: U(0, [0.2, 0.25, 0.3].map((y) => at(torus(0.029, 0.009), [0, y, 0], [0.28, 0, 0.1]))), ...gold, h: 0.0085, tris: 300 },
  { name: 'rim', n: at(torus(0.092, 0.017, 0.022, 0.006), [0, 0.47, 0], [Math.PI / 2, 0, 0]), ...gold, h: 0.0095, tris: 420 },
  { name: 'rays', n: U(0.004, Array.from({ length: 9 }, (_, i) => { const a = -0.45 * Math.PI + (i / 8) * 0.9 * Math.PI, s = Math.sin(a), c = Math.cos(a), l = i % 2 ? 0.045 : 0.082; return tube([[s * 0.1, 0.47 + c * 0.1, 0], [s * (0.1 + l), 0.47 + c * (0.1 + l), 0]], [0.018, 0.005], 0.004); })), ...gold, h: 0.0085, tris: 520 },
  { name: 'heart', n: at(fell(0.062, 0.068, 0.052, 16, 0.004, 6), [0, 0.47, 0]), mat: 'gem', col: '#5cc4ff', shine: 0.7, h: 0.0095, tris: 220 },
  { name: 'spokes', n: U(0, [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2 + Math.PI, s = Math.sin(a), c = Math.cos(a); return tube([[s * 0.045, 0.47 + c * 0.045, 0], [s * 0.088, 0.47 + c * 0.088, 0]], 0.011, 0.003); })), ...gold, h: 0.0085, tris: 140 },
  jewel(0, 0.165, 0.034, 0.017),
]);
