// Daybreaker: a sun rises from the grip, rays instead of a guard, the blade glows from heel to tip.
import { at, fell, TAU, torus, U } from '../../kit/index.ts';
import { outline, plate, slab, sword, weapon } from '../../melee/parts.ts';
import { disc, gold, HAFT, lit, mass, shape } from './deck.ts';

const Y = 0.235, SUN = '#ffae38';
const w = outline([[0.3, 0.052], [0.55, 0.058], [0.86, 0.092], [0.94, 0.082], [1.12, 0.002]]), core = outline([[0.3, 0.034], [0.6, 0.038], [0.87, 0.066], [0.95, 0.056], [1.06, 0.004]]);
const rays = [-2, -1, 0, 1, 2, 3, 4].map((i) => { const a = ((i - 1) / 6) * TAU * 0.62, long = i === 1 ? 0.1 : i % 2 ? 0.27 : 0.21, s = Math.sin(a), c = Math.cos(a), q = 0.032; return shape([[s * 0.1 + c * q, Y + c * 0.1 - s * q], [s * long, Y + c * long], [s * 0.1 - c * q, Y + c * 0.1 + s * q]]); });
export default weapon([0.52, 1.36, 0.13], 0.8, () => [
  HAFT.sword({ wood: '#8a5a34', leather: '#b5532c' }),
  mass('blade', sword(w, 0.26, 1.12, 0.022, 0.036), '#b98a4e', 900, { h: 0.0095 }),
  lit(slab((x, y) => Math.max(Math.abs(x) - core(y), 0.3 - y, y - 1.05) * 0.95, [0, 0.66, 0], 0.4, 0.0265, 0.004), '#ffa83a', 260, 0.34),
  { name: 'rays', n: plate((x, y) => Math.min(...rays.map((r) => r(x, y))), [0, Y, 0], 0.32, 0.017, 0.022), ...gold, h: 0.0075, tris: 1000, asym: true },
  { name: 'sun', n: U(0.004, slab(disc(0, Y, 0.112), [0, Y, 0], 0.15, 0.03, 0.01), ...[1, -1].map((s) => at(torus(0.1, 0.013), [0, Y, s * 0.03], [TAU / 4, 0, 0]))), ...gold, h: 0.0095, tris: 520 },
  lit(U(0, [1, -1].map((s) => at(fell(0.084, 0.084, 0.026, 22, 0.006, 5), [0, Y, s * 0.032]))), SUN, 300, 0.24),
]);
