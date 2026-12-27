// Daybreaker's wave: a flat crescent of light, short rays stick forward. Flies nose along +Z.
import { at, cone, define, U, type V3 } from '../../kit/index.ts';
import { slab } from '../../melee/parts.ts';
import { lit } from './deck.ts';

const arc = (x: number, y: number): number => Math.max(Math.hypot(x, y + 0.62) - 1.12, 0.98 - Math.hypot(x * 0.82, y + 0.98)) * 0.9;
const rays = [-0.95, -0.63, -0.32, 0, 0.32, 0.63, 0.95].map((a) => { const p = (r: number): V3 => [Math.sin(a) * r, 0, Math.cos(a) * r - 0.62]; return cone(p(1.02), p(1.36 - Math.abs(a) * 0.08), 0.055, 0.014); });
const flat = (f: (x: number, y: number) => number, half: number) => at(slab(f, [0, 0, 0], 1.3, half, 0.012), [0, 0, 0], [Math.PI / 2, 0, 0]);
export default define({ kind: 'prop', size: [2.1, 0.12, 1.1], slack: 0.4, tris: 1400, parts: () => [
  { ...lit(flat(arc, 0.05), '#ffc24a', 700, 0.5), h: 0.02 },
  { ...lit(U(0, ...rays), '#ff9a2a', 500, 0.5), h: 0.016 },
] });
