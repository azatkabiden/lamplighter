// Moon and Crescent: a crescent hugs a full moon. The horns meet at the handle: that is where it is held.
import type { Defined } from '../../kit/define.ts';
import { at, ball, ell, fell, node, smax, tube, U } from '../../kit/index.ts';
import { gold, lit, mass } from '../melee/deck.ts';
import { DISC, flat } from './deck.ts';

const OUT = 0.235, near = (x: number, z: number): number => Math.hypot(x, z + 0.03) - 0.19;
const crescent = (x: number, z: number): number => smax(Math.hypot(x, z - 0.03) - OUT, -near(x, z), 0.03);
/** Handle arc: from horn to horn around the rim circle. */
const handle = (r: number, wide: number) => tube(Array.from({ length: 9 }, (_, i): [number, number, number] => { const a = -Math.PI / 2 + ((i - 4) / 4) * wide; return [Math.cos(a) * DISC, 0, Math.sin(a) * DISC]; }), r, 0.004);
export const moon = (held: boolean): Defined => flat(held, held ? [0.1, 0.48, 0.49] : [0.48, 0.1, 0.49], [0, 0.02], [
  mass('crescent', node((x, y, z) => { const d = crescent(x, z); return smax(d, Math.abs(y) - 0.015 - Math.min(0.016, Math.max(0, -d) * 0.34), 0.012) * 0.8; }, [0, 0, 0.03], OUT + 0.02), '#f0c25a', 760, { mat: 'metal', shine: 0.14, h: 0.0095 }),
  { name: 'grip', n: handle(0.0285, 0.8), mat: 'leather', col: '#3b4a86', h: 0.0095, tris: 260 },
  { name: 'grip ends', n: U(0, ...[1, -1].map((s) => { const a = -Math.PI / 2 + s * 0.8; return at(ball(0.036), [Math.cos(a) * DISC, 0, Math.sin(a) * DISC]); })), ...gold, h: 0.009, tris: 220 },
  mass('moon', at(ell(0.098, 0.044, 0.098), [0, 0, 0.066]), '#bccbf2', 420, { mat: 'plain', shine: 0.3, wear: 0 }),
  // Seas on the moon
  mass('seas', U(0, ...([[-0.03, 0.08, 0.024], [0.035, 0.05, 0.018], [-0.012, 0.02, 0.014], [0.03, 0.1, 0.012]] as const).flatMap(([x, z, r]) => [1, -1].map((s) => at(fell(r, 0.012, r, 12, 0.003, 3), [x, s * 0.036, z])))), '#8ea6dc', 300, { mat: 'plain', shine: 0.3, h: 0.0075 }),
  lit(U(0, ...[[0.207, 0.02], [0.196, 0.115], [0.137, 0.2]].flatMap(([x, z]) => [1, -1].map((s) => at(ell(0.019, 0.026, 0.019), [s * x, 0, z])))), '#fff2c0', 300, 0.25),
]);
