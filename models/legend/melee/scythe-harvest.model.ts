// Harvest: a reaping scythe with wooden fingers under the blade and a sheaf of glowing wheat at the heel.
import { at, ell, fell, tube, U, type V3 } from '../../kit/index.ts';
import { bar, collar, dark, plate, sickle, slab, weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass } from './deck.ts';

const T = 1.3, S = sickle(0.09, T - 0.51, 0.6, 0.2, T - 0.17, 0.62), CORN = '#ffb02e';
/** Rake finger: lower and shorter than the blade, curved the same way. */
const tine = (y: number, l: number): V3[] => [[0, y, 0], [l * 0.45, y + 0.035, 0], [l * 0.8, y - 0.02, 0], [l, y - 0.12, 0]];
const ears: readonly (readonly [number, number])[] = [[-0.62, 0.18], [-0.36, 0.22], [-0.1, 0.25], [0.16, 0.23], [0.4, 0.18]];
export default weapon([0.88, 2.0, 0.13], 1.22, () => [
  HAFT.scythe({ wood: '#a0703c', leather: '#7a4a24' }),
  mass('edge blade', plate(S.d, [0.36, T - 0.25, 0], 0.52, 0.02, 0.05, 0.005), '#d9b45c', 820, { mat: 'metal', h: 0.0105 }),
  { ...lit(slab((x, y) => S.d(x, y) + 0.034, [0.36, T - 0.25, 0], 0.5, 0.0245, 0.003), CORN, 240, 0.22), asym: true },
  { name: 'spine', n: slab(S.back, [0.32, T - 0.15, 0], 0.48, 0.027, 0.008), ...dark, h: 0.0105, tris: 360 },
  mass('fingers', U(0.008, ...[[1.07, 0.44], [1.0, 0.37], [0.93, 0.29]].map(([y, l]) => tube(tine(y, l), [0.022, 0.019, 0.016, 0.009], 0.006)), bar(0.05, 0.11, 0.046, [0, 1.0, 0], 0.016)), '#8a5c30', 620, { h: 0.0095, mat: 'wood', asym: true }),
  { name: 'heel', n: U(0.014, bar(0.06, 0.09, 0.056, [0, T - 0.01, 0], 0.02), at(fell(0.056, 0.03, 0.056, 14, 0.01, 2), [0, T + 0.075, 0])), ...gold, h: 0.0105, tris: 280 },
  mass('stems', U(0.01, ...ears.map(([a, l]) => tube([[0, T + 0.03, 0], [Math.sin(a) * l * 0.7, T + 0.05 + Math.cos(a) * l * 0.7, 0]], [0.02, 0.011]))), '#b98a3a', 240, { mat: 'wood', asym: true }),
  { ...lit(U(0.004, ...ears.flatMap(([a, l]) => [0, 1, 2, 3].flatMap((i) => [1, -1].map((s) => { const q = l * 0.62 + i * 0.034, x = Math.sin(a) * q + Math.cos(a) * s * (i === 3 ? 0 : 0.017), y = T + 0.05 + Math.cos(a) * q - Math.sin(a) * s * (i === 3 ? 0 : 0.017); return at(ell(0.019, 0.033, 0.021), [x, y, 0], [0, 0, -a - s * 0.4]); })))), CORN, 900, 0.1), h: 0.0085, tris: 900, asym: true },
], { grip2: [0, 0.44, 0] });
