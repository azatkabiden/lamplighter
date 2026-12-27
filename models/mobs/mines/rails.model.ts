// Rail link, 2 m along Z: the Overseer calls them with a whistle. Crooked ties, rails worn white.
import { at, box, define, plank, rng, tint, U, type Part } from '../../kit/index.ts';

function parts(): Part[] {
  const R = rng(3), rail = (x: number): Part => ({ name: 'rail', n: at(U(0.006, at(box(0.035, 0.028, 1.0, 0.008), [0, 0.15, 0]), at(box(0.014, 0.04, 1.0, 0.004), [0, 0.11, 0]), at(box(0.06, 0.012, 1.0, 0.004), [0, 0.075, 0])), [x, 0, 0]), mat: 'metal', col: (_x, y) => (y > 0.16 ? [0.5, 0.5, 0.58] : [0.14, 0.11, 0.13]), h: 0.0135, tris: 90, wear: 0.016 });
  return [rail(0.5), rail(-0.5), ...[-0.72, -0.24, 0.24, 0.72].map((z, i) => plank([-0.78 + R.r(-0.05, 0.05), 0.035, z + R.r(-0.05, 0.05)], [0.78 + R.r(-0.05, 0.05), 0.035, z + R.r(-0.05, 0.05)], 0.11, 0.045, { name: 'sleeper', z: [0, 1, 0], col: tint('#5b4334', R, 0.2), tris: 60, seed: i }))];
}
export default define({ kind: 'prop', size: [1.65, 0.19, 2.0], slack: 0.12, tris: 900, options: { ground: 0 }, parts });
