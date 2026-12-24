// Тёплый камень: в верёвочной петле, трещины светятся.
import { at, torus, tube, U } from '../kit/index.ts';
import { cracks, pebble } from './stone.ts';
import { held, wound, handle, THIN } from './kit.ts';
export default held([0.33, 0.59, 0.32], () => [
  handle(-0.15, 0.12, { mat: 'wood', col: '#8a5a34' }, THIN), wound(-0.12, 0.12, '#d9bd85'),
  pebble((n) => at(n, [0, -0.29, 0])), cracks((n) => at(n, [0, -0.29, 0])),
  { name: 'петля', n: U(0.006, at(torus(0.05, 0.02), [0, -0.15, 0]), ...[0, 1, 2].map((i) => at(tube([[0.03, -0.15, 0], [0.115, -0.19, 0], [0.165, -0.29, 0], [0.1, -0.39, 0], [0, -0.425, 0]], 0.0125), [0, 0, 0], [0, i * 2.094 + 0.5, 0]))), mat: 'cloth', col: '#d9bd85', h: 0.0105, tris: 620 },
]);
