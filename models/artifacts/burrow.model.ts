// Molehill: a carved mole paw on a stick, also used for digging.
import { at, ell, tube, U } from '../kit/index.ts';
import { bands, gold, handle, held, wound, THIN } from './kit.ts';
export default held([0.27, 0.68, 0.13], () => [
  handle(-0.17, 0.14, { mat: 'wood', col: '#6d4a30' }, THIN), wound(-0.11, 0.11), bands([[-0.155, 0.046], [0.13, 0.048]], gold),
  { name: 'paw', n: U(0.03, at(ell(0.05, 0.06, 0.05), [0, 0.16, 0]), at(ell(0.12, 0.1, 0.055), [0, 0.255, 0])), mat: 'fur', col: '#584a63', h: 0.0145, tris: 320 },
  { name: 'palm', n: at(ell(0.09, 0.075, 0.022), [0, 0.262, 0.047]), mat: 'skin', col: '#e8a18c', h: 0.0115, tris: 160 },
  { name: 'claws', n: U(0, [-2, -1, 0, 1, 2].map((i) => tube([[i * 0.046, 0.3 - Math.abs(i) * 0.016, 0], [i * 0.058, 0.4 - Math.abs(i) * 0.026, 0.014], [i * 0.062, 0.475 - Math.abs(i) * 0.034, 0.05]], [0.024, 0.02, 0.008]))), mat: 'horn', col: '#f0e4c4', h: 0.0105, tris: 520 },
]);
