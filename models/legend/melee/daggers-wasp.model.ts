// Wasp Sting: a striped abdomen with a black needle out of it, wings instead of a guard. A venom drop glows at the abdomen tip.
import { at, cone, ell, fell, tube, U, type Part } from '../../kit/index.ts';
import { plate, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass, shape } from './deck.ts';

const DARK = { mat: 'metal', col: '#3a3038', wear: 0.014 } as const, VENOM = '#c9f03a';
const fat = (y: number): number => { const t = (y - 0.17) / 0.24; return t < 0 || t > 1 ? 0 : 0.012 + 0.075 * Math.sin(Math.PI * Math.min(1, t * 1.12 + 0.06)) ** 0.7 * (1 - 0.45 * t); };
const wing = shape([[0.03, 0.17], [0.1, 0.19], [0.165, 0.27], [0.175, 0.35], [0.13, 0.35], [0.08, 0.28]]);
export default weapon([0.36, 0.89, 0.18], 0.44, () => [
  HAFT.daggers({ wood: '#3a2a2a', leather: '#5a3a1c' }, DARK),
  // abdomen rings: each its own part, so the stripes are even
  ...[0, 1, 2, 3, 4].map((i): Part => { const a = 0.172 + i * 0.047, m = a + 0.026; return { name: 'abdomen', n: at(ell(fat(m) + 0.006, 0.0305, fat(m) + 0.006), [0, m, 0]), mat: 'horn', col: i % 2 ? '#2a2026' : '#f0a01c', h: 0.0085, tris: 210, wear: 0.012 }; }),
  mass('stinger', U(0, cone([0, 0.385, 0], [0, 0.63, 0], 0.024, 0.003)), '#39303c', 220, { h: 0.0075, wear: 0.01 }),
  { name: 'wings', n: plate((x, y) => wing(Math.abs(x), y), [0, 0.26, 0], 0.22, 0.008, 0.012), mat: 'gem', col: '#f0c878', shine: 0.05, h: 0.0075, tris: 420, wear: 0.006 },
  { name: 'chest', n: U(0.012, at(fell(0.052, 0.034, 0.05, 16, 0.01, 2), [0, 0.158, 0]), ...[1, -1].map((s) => tube([[s * 0.03, 0.16, 0], [s * 0.085, 0.15, 0], [s * 0.1, 0.115, 0]], [0.016, 0.011, 0.005], 0.006))), ...DARK, h: 0.0085, tris: 320 },
  lit(at(fell(0.03, 0.026, 0.03, 14, 0.005, 2), [0, 0.415, 0]), VENOM, 120, 0.36),
]);
