// Ready plant patches for map marks: ferns, mushrooms, flowers, reeds, water lilies. Built from the same tufts as the scatter.
import { define, M, placed, rng, tm, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';

type Pick = readonly [Defined, number, number, number, number];
/** Kind, count, radius from and to, size. */
export const patch = (seed: number, size: V3, tris: number, picks: readonly Pick[], sink = 0): Defined => define({
  kind: 'prop', size, slack: 0.9, tris, lods: picks.some(([w]) => (w.lods ?? 1) > 1) ? 2 : 1, options: { ground: -0.5 },
  parts(lod) {
    const R = rng(seed), out: Part[] = [];
    for (const [what, n, r0, r1, s] of picks) {
      const bits = what.parts(Math.min(lod, (what.lods ?? 1) - 1)).flat();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 6.283 + R.r(-0.4, 0.4), r = Math.sqrt(R.r(r0 * r0, r1 * r1)), k = s * R.r(0.8, 1.2), X = M.euler([Math.cos(a) * r, sink, Math.sin(a) * r], [0, R.r(0, 6), 0], k);
        for (const b of bits) if (b.n) out.push({ ...b, n: tm(b.n, X), X: M.mul(X, b.X ?? M.id()), h: (b.h ?? 0.02) * Math.max(0.75, k), loose: true }); else if (b.mesh) { const m = placed(b.mesh, X); m.paint = b.mesh.paint; out.push({ ...b, mesh: m, loose: true, sway: b.group === 'leaf' ? (_x, y) => Math.max(0, y) * 0.08 : undefined }); }
      }
    }
    return out;
  },
});
