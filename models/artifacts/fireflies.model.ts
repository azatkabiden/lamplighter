// Светлячки: еловая веточка, на ней сидят четыре огонька.
import { at, ball, ell, tube, U } from '../kit/index.ts';
import { held, wound, handle, K, THIN } from './kit.ts';
const seat = [[-0.11, 0.24, 0.05], [0.1, 0.29, -0.04], [-0.05, 0.38, -0.05], [0.05, 0.43, 0.06]] as const;
export default held([0.39, 0.69, 0.18], () => [
  handle(-0.17, 0.15, { mat: 'wood', col: '#6d4a30' }, THIN), wound(-0.11, 0.11, '#d8c39a'),
  { name: 'ветка', n: U(0.012, tube([[0, 0.12, 0], [0.01, 0.24, 0], [0, 0.4, 0.02]], [0.032, 0.022, 0.013]), ...seat.map(([x, y, z]) => tube([[0, y - 0.09, 0], [x * 0.6, y - 0.04, z * 0.6], [x, y, z]], 0.0125))), mat: 'wood', col: '#6d4a30', h: 0.0095, tris: 420 },
  { name: 'листья', n: U(0, [[-0.13, 0.17, 0, 0.9], [0.14, 0.2, 0.02, -0.9], [0.12, 0.38, 0, -0.7], [-0.12, 0.34, 0.03, 0.8]].map(([x, y, z, r]) => at(ell(0.034, 0.075, 0.012), [x, y, z], [0, 0, r]))), mat: 'leaf', col: '#4f9a45', h: 0.0095, tris: 340, loose: true },
  { name: 'огоньки', n: U(0, seat.map((p) => at(ell(0.034, 0.042, 0.034), p))), mat: 'gem', col: '#ffd54a', shine: 1, h: 0.012, tris: 260 },
  { name: 'спинки', n: U(0, seat.map(([x, y, z]) => at(ball(0.024), [x, y + 0.04, z]))), mat: 'leather', col: K.leaD, h: 0.0105, tris: 160 },
]);
