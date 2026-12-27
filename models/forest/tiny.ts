// Tiny things, hundreds per frame: a pebble and a flower are three to seven pixels on screen, so they have five to eight faces.
import { bez, define, hex, M, rng, V, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { Bunch, lathe, ribbon, shade, SLATE } from '../common/lib.ts';

export const pebbles = (k: number): Defined => define({ kind: 'prop', size: [0.6, 0.12, 0.6], slack: 0.25, tris: 110, options: { ground: 0 }, parts() {
  const R = rng(k + 900);
  return Array.from({ length: 7 }, (_, i): Part => { const a = i * 2.4, r = 0.05 + 0.033 * i, s = R.r(0.03, 0.075); return { name: 'shingle', mesh: lathe([[s * 1.02, -0.01, 0.6, 0.3], [s * 0.92, s * 0.5, 0.95, 0.5], [0.001, s * 0.9, 1, 0.2]], 5, M.euler([Math.cos(a) * r, 0, Math.sin(a) * r], [R.r(-0.2, 0.2), R.r(0, 6), R.r(-0.2, 0.2)])), mat: 'stone', col: SLATE[(i + k) % 6], loose: true, moss: 0.2 }; });
} });
export const bells = (k: number): Defined => define({ kind: 'prop', size: [0.4, 0.36, 0.4], slack: 0.4, tris: 130, options: { ground: -0.5 }, parts() {
  const R = rng(k + 250), stalk = new Bunch(), cup = new Bunch(), c = hex(['#6f8df2', '#c98bf0'][k]);
  for (let s = 0; s < 3; s++) {
    const a = s * 2.1 + 0.4, x = Math.cos(a) * 0.05, z = Math.sin(a) * 0.05, h = R.r(0.26, 0.38), t: V3 = [x + Math.cos(a) * 0.09, h, z + Math.sin(a) * 0.09], P = bez([[x, -0.02, z], [x, h * 0.8, z], t], 3);
    stalk.add(ribbon(P, 0.01, [0, 0.2, 1], { prof: () => 1 }), hex('#2f6434'), hex('#5b8f3d'));
    for (let i = 0; i < 4; i++) { const q = V.mix(P[1 + (i >> 1)], P[2 + (i >> 1)] ?? t, (i % 2) * 0.5 + 0.4), w = a + i * 2.3; cup.add(lathe([[0.03, -0.046, 1, 0.5], [0.006, 0.01]], 4, M.euler([q[0] + Math.cos(w) * 0.025, q[1] - 0.012, q[2] + Math.sin(w) * 0.025], [Math.sin(w) * 0.5, 0, Math.cos(w) * 0.5])), c, shade(c, 0.55)); }
  }
  return [stalk.part({ name: 'stems' }), cup.part({ name: 'handbells', mat: 'plain' })];
} });
