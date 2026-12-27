// Hook: a three-toed grapnel on a shaft, a ring with a rope coil by the little finger.
import { at, prism, torus, tube, U } from '../kit/index.ts';
import { bands, handle, held, iron, K } from './kit.ts';
export default held([0.27, 0.73, 0.3], () => [
  handle(-0.15, 0.16, { mat: 'wood', col: K.wood }), bands([[-0.14, 0.047], [0.13, 0.047]], iron),
  { name: 'paws', n: U(0.012, at(prism(0.15, 0.036, 0.03, 8, 0.006), [0, 0.15, 0]), ...[0, 1, 2].map((i) => at(tube([[0, 0.26, 0], [0.07, 0.36, 0], [0.15, 0.32, 0], [0.165, 0.22, 0]], [0.026, 0.026, 0.022, 0.009]), [0, 0, 0], [0, i * 2.094, 0]))), ...iron, h: 0.011, tris: 620 },
  { name: 'ring', n: at(torus(0.036, 0.011), [0, -0.185, 0], [Math.PI / 2, 0, 0]), ...iron, h: 0.0095, tris: 120 },
  { name: 'rope', n: U(0, at(torus(0.07, 0.017), [0, -0.255, 0.012], [1.45, 0, 0.12]), at(torus(0.066, 0.017), [0.008, -0.252, -0.018], [1.7, 0, -0.1]), at(torus(0.03, 0.017), [0, -0.2, 0], [0, 0, 1.45])), mat: 'cloth', col: '#d9bd85', h: 0.0095, tris: 620 },
]);
