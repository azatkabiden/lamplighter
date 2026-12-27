// Flags of five worlds: tall pennants on three poles. Each flag hangs from a crossbar with its own emblem.
import { define, rng, type Part, type V3 } from '../kit/index.ts';
import { batten, board, GOLD, lathe, WOOD } from '../common/lib.ts';
import { bunting, cloth2, post, Q, sphere, X } from '../camp/kit.ts';
const FLAGS: readonly (readonly [number, number, number, string, string])[] = [[-1.5, 0.25, 2.9, '#3f7a4a', '#f2c84f'], [0, 0, 3.7, '#b8432f', '#f4e4c4'], [1.5, 0.25, 2.9, '#4a4f96', '#9fe0f0']];
export default define({ kind: 'prop', size: [4.2, 4, 0.9], slack: 0.7, tris: 6000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(3), p: Part[] = [];
  for (const [x, z, h, a, b] of FLAGS) {
    const F = (u: number, v: number): V3 => { const w = 0.42 * (1 - 0.1 * v), tail = v > 0.8 ? (1 - Math.abs(2 * u - 1)) * (v - 0.8) * 1.4 : 0; return [x + (2 * u - 1) * w, h - 0.12 - v * 1.7 + tail, z + 0.12 + 0.07 * Math.sin(v * 5 + u * 3 + x) * v]; };
    p.push(...post(x, z, h + 0.2, R, 0.055), sphere(0.09, X([x, h + 0.28, z]), { mat: 'metal', col: GOLD }), batten([x - 0.52, h - 0.08, z + 0.1], [x + 0.52, h - 0.08, z + 0.1], 0.03, 0.03, { z: [0, 1, 0], col: WOOD.light }));
    p.push({ name: 'flag', mesh: cloth2(F, 9, 14), mat: 'cloth', col: a, loose: true, tuck: true });
    const m = F(0.5, 0.42); p.push({ name: 'sign', mesh: lathe([[0.2, 0, 1, 0.3], [0.19, 0.012, 1, 0.3], [0.001, 0.02, 1]], x ? 4 : 16, X([m[0], m[1], m[2] + 0.02], [Q, 0, 0])), mat: 'cloth', col: b, loose: true }, board(0.36, 0.035, 0.008, X([x, F(0.5, 0.72)[1], F(0.5, 0.72)[2] + 0.02]), { name: 'border', mat: 'cloth', col: b, tuck: true }));
  }
  return [...p, ...bunting([-1.5, 2.95, 0.25], [0, 3.3, 0], 0.18, 8), ...bunting([0, 3.3, 0], [1.5, 2.95, 0.25], 0.18, 8)];
} });
