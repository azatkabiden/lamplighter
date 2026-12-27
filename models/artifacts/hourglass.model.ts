// Hourglass: the waist fits the fist exactly, the sand glows.
import { at, ell, prism, U } from '../kit/index.ts';
import { bands, gold, handle, held, wood } from './kit.ts';
export default held([0.3, 0.61, 0.3], () => [
  handle(-0.13, 0.13, { mat: 'leather', col: '#8a5a34' }), bands([[0.115, 0.05], [-0.115, 0.05]], gold, 0.013),
  { name: 'bulbs', n: U(0, [1, -1].map((s) => at(ell(0.105, 0.09, 0.105), [0, s * 0.19, 0]))), mat: 'gem', col: '#8fc6d8', h: 0.0145, tris: 420 },
  { name: 'sand', n: U(0, at(prism(0.075, 0.112, 0.085, 14, 0.01), [0, -0.262, 0]), at(prism(0.04, 0.09, 0.111, 14, 0.008), [0, 0.165, 0])), mat: 'gem', col: '#f2b63c', shine: 0.4, h: 0.0125, tris: 380 },
  { name: 'endcaps', n: U(0, at(prism(0.045, 0.14, 0.15, 12, 0.01), [0, 0.258, 0]), at(prism(0.045, 0.15, 0.14, 12, 0.01), [0, -0.303, 0])), ...wood, h: 0.0135, tris: 260 },
  bands([[0.258, 0.142], [-0.258, 0.142]], gold, 0.011),
]);
