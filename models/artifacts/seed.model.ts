// Little Seed: a large acorn with a sprout already pushing out. Held by the stalk.
import { at, ell, fell, tube, U } from '../kit/index.ts';
import { handle, held } from './kit.ts';
export default held([0.28, 0.75, 0.26], () => [
  handle(-0.14, 0.13, { mat: 'wood', col: '#6d4a30' }),
  { name: 'cap', n: at(fell(0.135, 0.09, 0.135, 34, 0.012, 5), [0, -0.175, 0]), mat: 'leather', col: '#7a5232', h: 0.0135, tris: 340 },
  { name: 'acorn', n: at(ell(0.115, 0.16, 0.115), [0, -0.27, 0]), mat: 'horn', col: '#c98f3c', h: 0.0145, tris: 260 },
  { name: 'sprout', n: U(0.006, tube([[0, 0.11, 0], [0.01, 0.19, 0], [-0.01, 0.26, 0]], [0.026, 0.018, 0.013]), at(ell(0.036, 0.085, 0.014), [0.075, 0.255, 0], [0, 0, -1]), at(ell(0.032, 0.075, 0.014), [-0.075, 0.27, 0.01], [0.2, 0, 0.9])), mat: 'leaf', col: '#6cc04a', h: 0.0095, tris: 380 },
  { name: 'spark', n: at(ell(0.022, 0.03, 0.022), [-0.01, 0.285, 0]), mat: 'gem', col: '#ffe27a', shine: 0.8, h: 0.0095, tris: 80 },
]);
