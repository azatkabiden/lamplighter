// Ember Fists: mittens of caked coal. Black lumps on the knuckles, heat in the cracks, flame tongues above the fist.
import { at, fell, tube, U } from '../../kit/index.ts';
import { shell } from '../../melee/fist.ts';
import { weapon } from '../../melee/parts.ts';
import { lit, mass } from './deck.ts';

const base = shell(false).parts(0).flat().filter((p) => p.name !== 'knuckles'), LAVA = '#ff5a1e', ys = [-0.081, -0.027, 0.027, 0.081];
export default weapon([0.27, 0.26, 0.31], 0.02, () => [
  base.map((p) => ({ ...p, ...(p.name === 'border' ? { mat: 'metal' as const, col: '#a5562c' } : { mat: 'stone' as const, moss: 0, col: '#39323c' }) })),
  lit(U(0.006, ...ys.map((y) => at(fell(0.036, 0.034, 0.05, 12, 0.006, 3), [0.112, y, 0])), ...[1, -1].map((s) => at(fell(0.05, 0.075, 0.016, 16, 0.006, 3), [0.0, 0, s * 0.128]))), LAVA, 420, 0.24),
  mass('chunks', U(0.002, ...ys.flatMap((y, i) => [1, -1].map((s) => at(fell(0.03, 0.026, 0.028, 11, 0.007, i * 2 + s + 4), [0.128, y + s * 0.004, s * 0.026]))), ...[1, -1].flatMap((s) => [[-0.026, 0.045], [0.026, 0.03], [-0.02, -0.03], [0.03, -0.045]].map(([x, y], i) => at(fell(0.029, 0.035, 0.018, 11, 0.007, i + 9), [x, y, s * 0.137])))), '#2c2730', 900, { mat: 'stone', moss: 0, asym: true }),
  // tongues grow from the knuckles forward and up, clear of the sleeve
  { ...lit(U(0.006, ...ys.map((y, i) => tube([[0.12, y, 0], [0.13, y * 1.06, 0.012 * (i % 2 ? 1 : -1)], [0.14 - (i % 3) * 0.004, y * 1.05 + 0.01, 0], [0.152 - (i % 2) * 0.008, y * 1.1 + 0.018, 0]], [0.022, 0.026, 0.014, 0.003], 0.008))), '#ff7a1e', 520, 0.24), asym: true },
], { hit: [0.12, 0, 0] });
