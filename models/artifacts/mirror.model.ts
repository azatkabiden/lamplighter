// Pocket Mirror: round glass in a golden frame.
import { at, ell, fell, prism, torus, U } from '../kit/index.ts';
import { faced, band, gold, handle, held } from './kit.ts';
const flat = [Math.PI / 2, 0, 0] as const;
export default held([0.11, 0.74, 0.39], () => faced([
  handle(-0.17, 0.13, { mat: 'wood', col: '#7d3a4c' }), band(-0.165, 0.044), band(0.125, 0.046),
  { name: 'mirror frame', n: U(0.01, at(torus(0.148, 0.026), [0, 0.32, 0], flat), at(prism(0.07, 0.035, 0.045, 8, 0.008), [0, 0.125, 0]), at(prism(0.02, 0.14, 0.14, 24, 0.004), [0, 0.32, -0.018], flat)), ...gold, h: 0.0125, tris: 560 },
  { name: 'glass', n: U(0, [1, -1].map((s) => at(ell(0.128, 0.128, 0.016), [0, 0.32, s * 0.012]))), mat: 'gem', col: '#8fc4dc', shine: 0.08, h: 0.0105, tris: 260 },
  { name: 'stones', n: U(0, [[0, 0.495], [0.16, 0.36], [-0.16, 0.36]].map(([x, y]) => at(fell(0.03, 0.03, 0.03, 10, 0.004, 2), [x, y, 0]))), mat: 'gem', col: '#d8433a', shine: 0.2, h: 0.0115, tris: 200 },
]));
