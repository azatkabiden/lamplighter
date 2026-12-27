// Woodcutter: a broad painted splitting axe, a cut face with live rings on the poll, a sprout pushing out of the eye.
import { at, box, ell, fell, hex, node, smax, TAU, torus, tube, U } from '../../kit/index.ts';
import { bar, iron, plate, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass, shape } from './deck.ts';

const Y = 0.62, SAP = '#a6f05a', red = hex('#b5402c'), steel = hex('#c3cad8');
const wedge = shape([[0.02, Y - 0.075], [0.14, Y - 0.09], [0.25, Y - 0.2], [0.31, Y - 0.27], [0.352, Y - 0.12], [0.36, Y + 0.02], [0.335, Y + 0.17], [0.3, Y + 0.24], [0.22, Y + 0.13], [0.02, Y + 0.085]]);
const S = -0.142;
export default weapon([0.61, 1.17, 0.24], Y, () => [
  HAFT.axe({ wood: '#b07a42', leather: '#54301f' }, iron),
  mass('splittingAxe', plate(wedge, [0.19, Y, 0], 0.36, 0.04, 0.11, 0.006), '#b5402c', 900, { asym: true, mat: 'steel', col: (x, y) => (Math.hypot(x + 0.12, (y - Y) * 0.8) > 0.415 ? steel : red) }),
  { name: 'axe eye', n: U(0.01, bar(0.066, 0.1, 0.062, [0, Y, 0], 0.018)), ...iron, col: '#5b6274', h: 0.0105, tris: 220 },
  { name: 'saw cut', n: node((x, y, z) => smax(Math.hypot(x - S, y - Y) - 0.108 - 0.006 * Math.sin(Math.atan2(y - Y, x - S) * 9), Math.abs(z) - 0.095, 0.012) * 0.9, [S, Y, 0], 0.17), mat: 'wood', col: (x, y, z) => (Math.hypot(x - S, y - Y) > 0.094 ? hex('#5a4030') : Math.abs(z) > 0.08 ? hex('#d9ac6c') : hex('#5a4030')), h: 0.0105, tris: 460, asym: true },
  { ...lit(U(0, ...[1, -1].flatMap((s) => [0.074, 0.047].map((r) => at(torus(r, 0.0075), [S, Y, s * 0.094], [TAU / 4, 0, 0]))), at(ell(0.02, 0.02, 0.1), [S, Y, 0])), SAP, 620, 0.34), h: 0.0065, tris: 900, asym: true },
  mass('wedges', U(0, [1, -1].map((s) => at(box(0.03, 0.016, 0.008, 0.004), [0, Y + 0.05, s * 0.064]))), '#c3cad8', 60),
  { name: 'sprout', n: tube([[0, 0.74, 0], [0.012, 0.81, 0], [-0.004, 0.86, 0]], [0.015, 0.011, 0.007], 0.004), mat: 'wood', col: '#5f7a34', h: 0.0085, tris: 90, asym: true },
  { ...lit(U(0.002, at(fell(0.062, 0.024, 0.014, 16, 0.004, 2), [0.055, 0.855, 0], [0, 0, 0.55]), at(fell(0.055, 0.022, 0.013, 16, 0.004, 3), [-0.05, 0.87, 0], [0, 0, -0.6])), '#7fd84a', 260, 0.14), asym: true },
]);
