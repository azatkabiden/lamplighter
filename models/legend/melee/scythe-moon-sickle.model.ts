// Moon Sickle: a blade of a whole crescent moon, glows pale. A star on the shaft tip, a second swings in the gap.
import { at, fell, tube, U } from '../../kit/index.ts';
import { bar, collar, plate, slab, weapon } from '../../melee/parts.ts';
import { disc, HAFT, lit, mass, star } from './deck.ts';

const T = 1.3, A = 0.27, B = 1.17, R = 0.37, SILVER = { mat: 'metal', col: '#b9c3da', wear: 0.014 } as const, MOON = '#b9ccff';
const outer = disc(A, B, R), hollow = disc(A - 0.02, B - 0.13, 0.2), inner = disc(A - 0.012, B - 0.105, 0.305);
export default weapon([0.72, 2.03, 0.15], 1.22, () => [
  HAFT.scythe({ wood: '#3a3f5e', leather: '#4a4f86' }, SILVER), collar(0.88, SILVER),
  { ...mass('crescent', plate((x, y) => Math.max(outer(x, y), -hollow(x, y)), [A, B, 0], R + 0.05, 0.022, 0.05, 0.005), '#aebbe0', 1200, { h: 0.0105, asym: true }) },
  { ...lit(slab((x, y) => Math.max(disc(A, B, R - 0.045)(x, y), -inner(x, y) - 0.012 + 0.03), [A, B, 0], R, 0.0275, 0.003), MOON, 420, 0.2), asym: true },
  { name: 'heel', n: U(0.014, bar(0.056, 0.1, 0.054, [0, T - 0.02, 0], 0.02), at(fell(0.05, 0.04, 0.05, 14, 0.01, 2), [0, T + 0.09, 0]), tube([[0, T + 0.1, 0], [0, T + 0.2, 0]], [0.026, 0.012], 0.008)), ...SILVER, h: 0.0105, tris: 340 },
  lit(slab(star(0, T + 0.245, 5, 0.085, 0.036), [0, T + 0.245, 0], 0.1, 0.017, 0.006), '#ffd98a', 260, 0.34),
], { grip2: [0, 0.44, 0] });
