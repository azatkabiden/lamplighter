// Whisper: a narrow silver sting slit along its full length. Pair to Scream.
import { at, ell, fell, TAU, torus, tube, U } from '../../kit/index.ts';
import { outline, plate, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass } from './deck.ts';

const SILVER = { mat: 'metal', col: '#c4cbd8', wear: 0.014 } as const, w = outline([[0.17, 0.034], [0.3, 0.05], [0.44, 0.03], [0.66, 0.002]]);
const slot = (x: number, y: number): number => Math.hypot(x, Math.max(0, Math.abs(y - 0.315) - 0.075)) - 0.015;
export default weapon([0.26, 0.92, 0.13], 0.42, () => [
  HAFT.daggers({ wood: '#4a4458', leather: '#4d5f86' }, SILVER),
  mass('blade', plate((x, y) => Math.max(Math.abs(x) - w(y), 0.15 - y, y - 0.66, -slot(x, y)) * 0.94, [0, 0.4, 0], 0.3, 0.018, 0.024), '#cdd6e8', 760, { h: 0.008, wear: 0.02 }),
  lit(at(ell(0.02, 0.088, 0.0095), [0, 0.315, 0]), '#9fcbff', 180, 0.34),
  // crescent guard, horns toward the hand: a finger to the lips
  { name: 'guard', n: U(0.012, ...[1, -1].map((s) => tube([[s * 0.02, 0.165, 0], [s * 0.08, 0.16, 0], [s * 0.118, 0.115, 0]], [0.026, 0.02, 0.006], 0.01)), at(fell(0.046, 0.034, 0.044, 16, 0.01, 2), [0, 0.165, 0])), ...SILVER, h: 0.0085, tris: 380 },
  { name: 'guard ring', n: U(0, [1, -1].map((s) => at(torus(0.02, 0.006), [0, 0.168, s * 0.042], [TAU / 4, 0, 0]))), ...SILVER, h: 0.0065, tris: 240 },
]);
