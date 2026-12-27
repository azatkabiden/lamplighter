// Scream: a maw blade. Two toothed jaws with rusty light between them. Pair to Whisper.
import { at, fell, tube, U } from '../../kit/index.ts';
import { plate, weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass, shape } from './deck.ts';

const jaw = shape([[0.03, 0.17], [0.09, 0.2], [0.125, 0.33], [0.115, 0.46], [0.06, 0.61], [0.066, 0.5], [0.032, 0.475], [0.07, 0.44], [0.03, 0.405], [0.066, 0.37], [0.03, 0.335], [0.05, 0.3], [0.02, 0.27], [0, 0.26], [0, 0.17]]);
export default weapon([0.27, 0.87, 0.12], 0.42, () => [
  HAFT.daggers({ wood: '#5b3a2a', leather: '#a63a22' }),
  mass('jaws', plate((x, y) => jaw(Math.abs(x), y), [0, 0.38, 0], 0.28, 0.02, 0.018), '#6a5f74', 1000, { h: 0.008, wear: 0.02 }),
  lit(U(0.006, at(fell(0.03, 0.12, 0.012, 18, 0.004, 3), [0, 0.38, 0]), at(fell(0.045, 0.03, 0.028, 14, 0.004, 3), [0, 0.225, 0])), '#ff7a26', 220, 0.36),
  { name: 'guard', n: U(0.012, ...[1, -1].map((s) => tube([[s * 0.02, 0.16, 0], [s * 0.09, 0.158, 0], [s * 0.125, 0.19, 0]], [0.03, 0.022, 0.008], 0.01)), at(fell(0.05, 0.034, 0.044, 16, 0.01, 2), [0, 0.158, 0])), ...gold, h: 0.0085, tris: 380 },
]);
