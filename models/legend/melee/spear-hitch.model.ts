// Hitching Post: a post with a horseshoe. A forged wedge sticks through the horseshoe, a crossbar and wound rope below.
import { at, box, fell, node, prism, smax, tube, U } from '../../kit/index.ts';
import { dark, iron, outline, slab, sword, weapon } from '../../melee/parts.ts';
import { HAFT, lit, mass } from './deck.ts';

const Y = 1.56, R = 0.185, HOT = '#ff8a30', w = outline([[1.36, 0.034], [1.66, 0.062], [2.02, 0.002]]);
/** Horseshoe horns up: a slightly stretched ring without its top quarter. */
const shoe = (wide: number) => (x: number, y: number): number => { const v = y - Y, s = v > 0 ? 0.82 : 1; return Math.max(Math.abs(Math.hypot(x, v * s) - R) - (wide - 0.05 * Math.max(0, v)), v - 0.21, v > 0.03 ? 0.07 - Math.abs(x) : -1) * 0.95; };
const nails = [-2.35, -1.95, -1.5, 1.5, 1.95, 2.35].map((a) => [Math.sin(a) * R, Y + Math.cos(a) * R] as const);
export default weapon([0.48, 2.46, 0.15], 1.7, () => [
  HAFT.spear({ wood: '#6b5038', leather: '#54301f' }, iron),
  { name: 'rope', n: node((x, y, z) => { const f = ((y / 0.034 + Math.atan2(x, z) / (Math.PI * 2)) % 1 + 1) % 1; return smax(Math.hypot(x, z) - 0.05 - 0.013 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y - 1.05) - 0.085, 0.01) * 0.75; }, [0, 1.05, 0], 0.13), mat: 'cloth', col: '#d3b176', h: 0.0095, tris: 700 },
  mass('crossbar', U(0.01, at(box(0.17, 0.03, 0.03, 0.012), [0, 1.2, 0]), at(prism(0.09, 0.056, 0.05, 8, 0.01), [0, 1.155, 0])), '#7d5a3a', 300, { mat: 'wood' }),
  { name: 'iron binding', n: U(0.004, [1, -1].map((s) => at(box(0.02, 0.038, 0.038, 0.01), [s * 0.16, 1.2, 0]))), ...iron, h: 0.0095, tris: 200 },
  { name: 'socket', n: U(0.012, at(prism(0.16, 0.05, 0.062, 8, 0.01, { ph: 0.3927 }), [0, 1.25, 0]), at(fell(0.07, 0.04, 0.05, 16, 0.01, 2), [0, 1.385, 0])), ...dark, h: 0.0095, tris: 300 },
  mass('horseshoe', slab(shoe(0.05), [0, Y + 0.02, 0], 0.34, 0.032, 0.01), '#aab4cf', 760, { wear: 0.024 }),
  mass('wedge', sword(w, 1.36, 2.02, 0.028, 0.038), '#4f5670', 520, { h: 0.0095 }),
  lit(slab(shoe(0.03), [0, Y + 0.02, 0], 0.34, 0.0335, 0.003), HOT, 320, 0.5),
  lit(U(0, ...nails.map(([x, y]) => at(box(0.018, 0.018, 0.0375, 0.003), [x, y, 0], [0, 0, Math.PI / 4]))), HOT, 220, 0.36),
  lit(slab((x, y) => Math.max(Math.abs(x) - 0.009, 1.44 - y, y - 1.8), [0, 1.59, 0], 0.2, 0.0325, 0.003), HOT, 60, 0.29),
], { grip2: [0, 0.46, 0] });
