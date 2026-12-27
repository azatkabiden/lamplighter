// F2 hand lantern: suspension point at zero, bail grip along X, body hangs down. Flame at point fire.
import { at, ball, box, cone, define, fell, M, prism, TAU, tm, torus, tube, U, type Frame, type Part, type Sdf } from '../kit/index.ts';
import { K } from './palette.ts';

const SIZE = 1.05, N = 6, R = 0.15, PH = TAU / 12;
/** Radius of the bail's wooden grip, m: fingers are curled to it (src/view/hero/hands.ts). */
const BAIL = 0.0285 / SIZE;
const hexagon = (r0: number, r1: number, y0: number, y1: number, k = 0.01): Sdf => at(prism(y1 - y0, r0, r1, N, k, { ph: PH }), [0, y0, 0]);

function parts(): Part[] {
  const X0: Frame = { ...M.id(), s: SIZE }, X: Frame = M.mul(X0, M.euler([0, -0.05, 0])), iron = { mat: 'metal', col: K.iron } as const, gold = { mat: 'metal', col: K.gold } as const, brass = { mat: 'metal', col: K.brass } as const;
  const top = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X0), X: X0 }), body = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X), X });
  const half = [[0.146, -0.262, 0], [0.162, -0.17, 0], [0.163, -0.075, 0], [0.15, -0.025, 0], [0.118, 0, 0]], bail = [...half, ...[...half].reverse().map((q) => [-q[0], q[1], 0])];
  const ribs: Sdf[] = [], posts: Sdf[] = [];
  for (let i = 0; i < N; i++) { const a = PH + (i / N) * TAU, c = Math.cos(a), z = Math.sin(a); ribs.push(cone([c * 0.222, -0.303, z * 0.222], [c * 0.126, -0.224, z * 0.126], 0.0115, 0.009), at(ball(0.0155), [c * 0.226, -0.308, z * 0.226])); posts.push(at(box(0.0115, 0.15, 0.0115, 0.005), [c * R * 1.06, -0.475, z * R * 1.06], [0, -a, 0])); }
  return [
    top(U(0.003, cone([-0.1, 0, 0], [0.1, 0, 0], BAIL, BAIL), at(ball(0.0245), [-0.128, 0, 0]), at(ball(0.0245), [0.128, 0, 0])), { name: 'handle', mat: 'wood', col: K.wood, h: 0.0085, tris: 170, wear: 0.012 }),
    top(tube(bail, 0.0135), { name: 'bail', mat: 'metal', col: '#6b6474', h: 0.0085, tris: 240, wear: 0.01 }),
    body(at(fell(0.03, 0.03, 0.03, 14, 0.008, 2), [0.146, -0.215, 0]), { name: 'lugs', ...brass, h: 0.0085, tris: 50, wear: 0.012, mirror: true }),
    body(U(0.006, hexagon(0.215, 0.12, -0.3, -0.222), hexagon(0.222, 0.215, -0.318, -0.298, 0.007), hexagon(0.1, 0.1, -0.23, -0.185, 0.006), hexagon(0.118, 0.045, -0.19, -0.135, 0.008)), { name: 'hood cap', ...iron, h: 0.0098, tris: 330, wear: 0.016 }),
    body(U(0.006, at(ball(0.026), [0, -0.112, 0]), at(torus(0.107, 0.008), [0, -0.2, 0])), { name: 'finial', ...brass, h: 0.0085, tris: 170, wear: 0.012 }),
    body(U(0, ribs), { name: 'ribs', ...gold, h: 0.0092, tris: 300, wear: 0.012 }),
    body(U(0, posts, at(torus(R, 0.0085, 0.008, 0.004), [0, -0.42, 0])), { name: 'uprights', ...iron, h: 0.0092, tris: 430, wear: 0.01 }),
    body(U(0, hexagon(0.172, 0.172, -0.342, -0.318, 0.006), hexagon(0.176, 0.172, -0.645, -0.618, 0.006)), { name: 'hoops', ...gold, h: 0.0098, tris: 200, wear: 0.014 }),
    body(U(0.006, hexagon(0.2, 0.186, -0.672, -0.642, 0.008), hexagon(0.175, 0.196, -0.695, -0.668, 0.008)), { name: 'riverbed', ...iron, h: 0.0098, tris: 170, wear: 0.016 }),
    body(hexagon(R * 0.98, R * 0.98, -0.615, -0.345, 0.005), { name: 'glass', glow: 'lantern', col: '#ffb14a', group: 'glass', h: 0.014, tris: 60, noAO: true, cull: false }),
    body(at(prism(0.09, 0.052, 0.046, 8, 0.01), [0, -0.63, 0]), { name: 'candle', glow: 'lantern', col: K.bone, h: 0.011, tris: 60, noAO: true, cull: false }),
    body(tube([[0, -0.54, 0], [0, -0.478, 0], [0.004, -0.38, 0]], [0.026, 0.042, 0.004], 0.012), { name: 'fire', glow: 'lantern', col: '#fff0b8', h: 0.0105, tris: 90, noAO: true, cull: false, loose: true }),
  ];
}
export default define({ kind: 'weapon', size: [0.52, 0.81, 0.5], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }], points: { grip: [0, 0, 0], fire: [0, -0.52 * SIZE, 0] }, parts: () => [parts()] });
