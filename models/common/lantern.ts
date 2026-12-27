// Road lanterns: a post with a crossbar and a separate hanging lantern, so the view can swap dark for lit.
import { at, define, fell, M, rng, tube, type Frame, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { footing, hangLamp, hewn, iron, lashing, wood } from './lib.ts';

const LEAN: Frame = M.euler([0, 0.1, 0], [0.02, 0, 0.035]);
/** Post hook: the lantern hangs here. */
export const HOOK: V3 = M.pt(LEAN, [0.64, 2.045, 0]) as unknown as V3;
export function post(broken = false): Part[] {
  const R = rng(3), bar = M.mul(LEAN, M.euler([0.3, 2.2, 0], [0, 0, 1.5708])), brace = M.mul(LEAN, M.euler([0.2, 1.99, 0], [0, 0, -0.76]));
  const p: Part[] = [footing(0.27, 4), wood(at(hewn(0.066, 1.16, 0.066, R), [0, 1.17, 0]), LEAN, { name: 'post', tris: 170, col: broken ? '#5d4636' : '#7b4d30' }), wood(hewn(0.05, 0.44, 0.048, R), bar, { name: 'crossbar', tris: 120, col: broken ? '#6b5140' : '#8a5a36' }), wood(hewn(0.034, 0.23, 0.034, R), brace, { name: 'strut', tris: 90 })];
  for (const y of [2.13, 2.27]) p.push(lashing(0.066, 0.066, M.mul(LEAN, M.euler([0, y - 0.11, 0])), 2));
  p.push(wood(at(fell(0.1, 0.05, 0.1, 12, 0.014, 3), [0, 2.36, 0]), LEAN, { name: 'beanie', tris: 80 }));
  p.push(iron(tube([[0.64, 2.21, 0], [0.64, 2.12, 0], [0.665, 2.075, 0], [0.64, 2.04, 0], [0.61, 2.055, 0]], 0.0125, 0), LEAN, { name: 'hook', h: 0.0095, tris: 90 }));
  return p;
}
export const postModel = (broken: boolean): Defined => define({ kind: 'prop', size: [1.02, 2.72, 0.5], slack: 0.12, tris: 2200, options: { ground: 0 }, points: { hook: HOOK }, parts: () => post(broken) });
/** Hanging lantern: suspension at zero. */
export const hung = (lit: boolean): Defined => define({ kind: 'prop', size: [0.47, 0.6, 0.43], slack: 0.04, tris: 1100, points: { flame: [0, -0.42, 0] }, parts: () => hangLamp(M.id(), lit).map((p) => ({ ...p, loose: true })) });
