// The cable car cabin where Tikhon was found: hangs on a trestle by the fire, windows lit, pass snow on the roof, skis at the side.
import { define, rng, type Part, type V3 } from '../kit/index.ts';
import { batten, board, BRASS, GOLD, WOOD } from '../common/lib.ts';
import { cabin } from '../pass/built.ts';
import { caps, FLAGS } from '../pass/snow.ts';
import { bunting, garland, lampAt, sphere, X } from './kit.ts';
export default define({ kind: 'house', size: [3.4, 3.7, 2.4], slack: 1, tris: 9000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(37), p: Part[] = [...cabin(X([0, 0.18, 0], [0, 0, 0], 1.12), rng(5), ['#c8402e', '#a8322a'], true)], top = 3.42;
  // trestle: two pairs of legs and a beam, the cabin hangs from it
  for (const s of [-1, 1]) {
    for (const z of [-1, 1]) p.push(batten([s * 1.42, 0, z * 0.85], [s * 1.2, top, z * 0.08], 0.075, 0.075, { name: 'leg', col: WOOD.mid, R, skew: 0.01 }));
    p.push(batten([s * 1.33, 1.3, -0.55], [s * 1.33, 1.3, 0.55], 0.05, 0.05, { name: 'spacer', col: WOOD.dark }), sphere(0.1, X([s * 1.62, top + 0.02, 0]), { name: 'ball', mat: 'metal', col: GOLD }));
  }
  p.push(batten([-1.6, top, 0], [1.6, top, 0], 0.09, 0.1, { name: 'beam', col: WOOD.light, z: [0, 1, 0] }), batten([0, top - 0.35, 0], [0, top + 0.12, 0], 0.05, 0.05, { name: 'hanger', mat: 'metal', col: BRASS }));
  // skis by the leg, a bench before the door
  for (const [x, a] of [[1.62, 0.1], [1.78, 0.16]] as const) p.push(board(0.055, 0.86, 0.016, X([x, 0.86, 0.42], [-0.16, 0, a]), { name: 'ski', col: '#2f8f94', b: 0.012 }), board(0.057, 0.09, 0.02, X([x - a * 0.72, 1.55, 0.3], [-0.16, 0, a]), { name: 'toe', col: '#f0c65c' }));
  p.push(board(0.6, 0.035, 0.17, X([-0.1, 0.42, 1.12]), { name: 'stall', col: WOOD.light, R, skew: 0.008 })); for (const s of [-1, 1]) p.push(board(0.04, 0.2, 0.14, X([-0.1 + s * 0.46, 0.2, 1.12]), { name: 'small leg', col: WOOD.dark }));
  p.push(caps([[-0.9, top + 0.06, 0, 0.55, 0.1, 0.12], [0.85, top + 0.06, 0, 0.45, 0.09, 0.12], [-1.45, 0, 0.7, 0.42, 0.2, 0.4], [1.4, 0, -0.6, 0.5, 0.26, 0.42], [-0.3, 0, -0.95, 0.9, 0.22, 0.35]], 220, 0.07));
  const f = (x: number): V3 => [x, top - 0.12, 0.12];
  return [...p, ...bunting(f(-1.25), f(1.25), 0.2, 9, FLAGS, 0.14), ...garland([-1.25, top - 0.08, 0.16], [1.25, top - 0.08, 0.16], 0.42, 7), ...lampAt(X([-1.62, top - 0.22, 0.05]), 0.9)];
} });
