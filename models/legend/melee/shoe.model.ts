// Hitching Post horseshoe: lies around the pinned foe's feet, heat runs down its middle, six nails hold it in the ground.
import { at, cone, define, U } from '../../kit/index.ts';
import { slab } from '../../melee/parts.ts';
import { lit, mass } from './deck.ts';

const R = 0.8, HOT = '#ff8a30';
const shoe = (wide: number) => (x: number, y: number): number => Math.max(Math.abs(Math.hypot(x, y * (y > 0 ? 0.84 : 1)) - R) - (wide - 0.07 * Math.max(0, y)), y - 0.84, y > 0.2 ? 0.34 - Math.abs(x) : -1) * 0.94;
const nails = [-2.3, -1.85, -1.35, 1.35, 1.85, 2.3].map((a) => [Math.sin(a) * R, -Math.cos(a) * R] as const);
export default define({ kind: 'prop', size: [1.9, 0.4, 1.85], slack: 0.3, tris: 2200, parts: () => [
  mass('horseshoe', at(slab(shoe(0.17), [0, 0, 0], 1.2, 0.05, 0.03), [0, 0.06, 0], [-Math.PI / 2, 0, 0]), '#aab4cf', 900, { h: 0.024, wear: 0.05 }),
  ...nails.map(([x, z]) => mass('nail', U(0.01, cone([x, 0.06, z], [x * 1.05, 0.26, z * 1.05], 0.045, 0.045), cone([x * 1.05, 0.25, z * 1.05], [x * 1.06, 0.31, z * 1.06], 0.09, 0.075)), '#4f5670', 90, { h: 0.02 })),
  { ...lit(at(slab(shoe(0.095), [0, 0, 0], 1.2, 0.03, 0.01), [0, 0.095, 0], [-Math.PI / 2, 0, 0]), HOT, 500, 0.5), h: 0.018 },
] });
