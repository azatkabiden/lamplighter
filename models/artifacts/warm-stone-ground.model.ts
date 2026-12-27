// Warm Stone on the ground: lies in a ring of small pebbles.
import { at, define, fell, U } from '../kit/index.ts';
import { cracks, pebble } from './stone.ts';
export default define({ kind: 'prop', size: [0.82, 0.43, 0.83], tris: 2000, options: { ground: 0 }, parts: () => [[
  pebble((n) => at(n, [0, 0.17, 0], [0, 0, 0], 1.5)), cracks((n) => at(n, [0, 0.17, 0], [0, 0, 0], 1.5)),
  { name: 'pebbles', n: U(0, [0, 1, 2, 3, 4, 5, 6].map((i) => at(fell(0.075, 0.055, 0.06, 10, 0.012, i + 1), [Math.cos(i * 0.898) * 0.35, 0.035, Math.sin(i * 0.898) * 0.35], [0, i, 0]))), mat: 'stone', col: '#97929c', h: 0.02, tris: 420, loose: true },
]] });
