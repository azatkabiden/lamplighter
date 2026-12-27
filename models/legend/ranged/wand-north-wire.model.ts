// North Wire: a small line pylon. Porcelain insulators on the crossbar, a shining wire strung between them, frost on top.
import { at, box, fell, prism, torus, tube, U } from '../../kit/index.ts';
import { dark, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass } from '../melee/deck.ts';

const ICE = '#7de8ff', AURORA = '#62ffb4', W = 0.135;
/** Insulator: three skirts one above another. */
const bell = (x: number, y: number) => U(0.004, ...[0, 0.03, 0.06].map((d, i) => at(prism(0.02, 0.042 - i * 0.006, 0.028 - i * 0.005, 12, 0.005), [x, y + d, 0])), at(prism(0.1, 0.016, 0.014, 8, 0.004), [x, y - 0.01, 0]));
export default weapon([0.38, 0.96, 0.13], 0.5, () => [
  HAFT.sword({ wood: '#46505f', leather: '#2f4a66' }, { mat: 'steel', col: '#c3d3e6', wear: 0.014 }),
  mass('post', at(prism(0.42, 0.034, 0.024, 8, 0.006), [0, 0.13, 0]), '#6b5240', 200, { mat: 'wood' }),
  mass('crossbars', U(0.006, at(box(W + 0.03, 0.02, 0.023, 0.006), [0, 0.385, 0]), at(box(0.08, 0.016, 0.02, 0.006), [0, 0.265, 0]), tube([[-0.095, 0.38, 0], [0, 0.29, 0]], 0.011, 0.004), tube([[0.095, 0.38, 0], [0, 0.29, 0]], 0.011, 0.004)), '#7d6048', 420, { mat: 'wood' }),
  mass('insulators', U(0, bell(-W, 0.41), bell(W, 0.41), bell(0, 0.545)), '#eef4fb', 760, { mat: 'plain', shine: 0.12, h: 0.0085, wear: 0.008 }),
  // Wire sags from the edges to the top and down to the lower crossbar
  lit(U(0, ...[1, -1].flatMap((s) => [tube([[s * W, 0.505, 0], [s * 0.085, 0.51, 0], [s * 0.03, 0.56, 0], [0, 0.625, 0]], 0.0095, 0.004), tube([[s * W, 0.5, 0], [s * 0.15, 0.4, 0.012], [s * 0.125, 0.3, 0.014], [s * 0.075, 0.268, 0.012]], 0.0085, 0.004)])), AURORA, 460, 0.45),
  lit(U(0, ...[0.17, 0.195, 0.22].map((y) => at(torus(0.038, 0.0125), [0, y, 0]))), ICE, 380, 0.4),
  lit(at(fell(0.036, 0.062, 0.036, 8, 0.003, 4), [0, 0.68, 0]), ICE, 150, 0.35),
  { name: 'yoke clamp', n: at(box(0.036, 0.03, 0.032, 0.007), [0, 0.385, 0]), ...dark, h: 0.0085, tris: 90 },
]);
