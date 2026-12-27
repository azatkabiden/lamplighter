// Scythe: long snath, sickle blade with a spine, iron heel on wedges. Two wrappings for two palms.
import { U } from '../kit/index.ts';
import { bar, brass, collar, iron, plate, pommel, rivet, shaft, sickle, slab, weapon } from './parts.ts';

const T = 1.3, S = sickle(0.08, T - 0.485, 0.56, 0.17, T - 0.13, 0.6);
export default weapon([0.7, 1.78, 0.14], 1.24, () => [
  shaft(-0.36, 1.32, -0.15, 0.59), pommel(-0.37, brass, 0.045), collar(-0.16), collar(0.6),
  { name: 'edge blade', n: plate(S.d, [0.33, T - 0.24, 0], 0.48, 0.02, 0.05, 0.005), ...iron, col: '#98a2b2', h: 0.0105, tris: 820, wear: 0.03 },
  { name: 'spine', n: slab(S.back, [0.3, T - 0.15, 0], 0.44, 0.027, 0.008), ...iron, col: '#5d6577', h: 0.0105, tris: 420 },
  { name: 'heel', n: U(0.012, bar(0.056, 0.085, 0.054, [0, T - 0.01, 0], 0.016), bar(0.05, 0.03, 0.035, [0.07, T + 0.02, 0], 0.01)), ...iron, col: '#626a7c', h: 0.0105, tris: 300 },
  rivet([[0, T + 0.035, 0.054], [0, T - 0.055, 0.054], [0, T + 0.035, -0.054], [0, T - 0.055, -0.054]], 0.015),
], { grip2: [0, 0.44, 0] });
