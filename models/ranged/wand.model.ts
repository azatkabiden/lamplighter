// Жезл искр: ореховая ветка, железные когти держат синий камень.
import { at, fell, tube, U } from '../kit/index.ts';
import { collar, iron, pommel, shaft, weapon } from '../melee/parts.ts';

export default weapon([0.17, 0.82, 0.16], 0.48, () => [
  shaft(-0.17, 0.15, -0.15, 0.115), pommel(-0.18), collar(0.12),
  { name: 'ветка', n: tube([[0, 0.13, 0], [0.012, 0.21, 0.006], [-0.01, 0.3, -0.004], [0, 0.385, 0]], [0.034, 0.03, 0.027, 0.036], 0.008), mat: 'wood', col: '#7c5233', h: 0.0105, tris: 220, wear: 0.02 },
  { name: 'когти', n: U(0.006, [0, 1, 2].map((i) => { const a = (i / 3) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); return tube([[s * 0.02, 0.37, c * 0.02], [s * 0.066, 0.42, c * 0.066], [s * 0.068, 0.485, c * 0.068], [s * 0.04, 0.54, c * 0.04]], [0.016, 0.014, 0.012, 0.008], 0.003); })), ...iron, h: 0.0085, tris: 420 },
  { name: 'камень', n: at(fell(0.05, 0.082, 0.05, 12, 0.004, 5), [0, 0.475, 0]), mat: 'gem', col: '#5cc4ff', shine: 0.55, h: 0.0095, tris: 170 },
]);
