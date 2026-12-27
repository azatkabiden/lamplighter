// Snowman: red cap and scarf, a lantern on a twig, a carrot nose, snowballs nearby.
import { at, cone, define, ell, limb, rng, type Part, type V3 } from '../kit/index.ts';
import { batten, lathe, WOOD } from '../common/lib.ts';
import { lampAt, sphere, X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [2, 2.1, 1.9], slack: 0.5, tris: 6000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(5), snow = '#eef2fb', ball = (r: number, q: V3, tris: number): Part => ({ name: 'lump', n: at(ell(r, r * 0.92, r), q), mat: 'plain', col: (_x, _y, _z, up) => [0.78 + 0.1 * up, 0.84 + 0.08 * up, 0.96], h: r * 0.12, tris, wear: 0.03, loose: true });
  const p: Part[] = [{ name: 'snowdrift', mesh: lathe([[0.95, 0, 1], [0.7, 0.07, 1, 0.2], [0.001, 0.12, 1]], 16), mat: 'plain', col: snow, loose: true }, ball(0.52, [0, 0.5, 0], 420), ball(0.38, [0, 1.12, 0.02], 340), ball(0.29, [0, 1.6, 0.05], 300)];
  for (const s of [-1, 1]) p.push(sphere(0.037, X([s * 0.1, 1.68, 0.315]), { name: 'eye', mat: 'gem', col: '#241a22' })); for (let i = 0; i < 5; i++) p.push(sphere(0.02, X([(i - 2) * 0.052, 1.5 + Math.abs(i - 2) * 0.016, 0.315]), { name: 'smile', mat: 'gem', col: '#241a22' })); for (let i = 0; i < 3; i++) p.push(sphere(0.04, X([0, 1.3 - i * 0.16, 0.37 + (i === 1 ? 0.03 : 0)]), { name: 'button', mat: 'gem', col: '#241a22' }));
  p.push({ name: 'carrot', n: cone([0, 1.6, 0.3], [0.03, 1.57, 0.58], 0.052, 0.01), mat: 'horn', col: '#e8782a', h: 0.014, tris: 90, loose: true });
  p.push({ name: 'scarf', mesh: lathe([[0.2, 1.29, 0.7, 0.3], [0.3, 1.32, 1, 0.3], [0.31, 1.39, 1, 0.3], [0.2, 1.44, 0.8, 0.2]], 18, X([0, 0, 0.03])), mat: 'knit', col: '#c0392b', loose: true }, { name: 'scarf end', n: at(ell(0.075, 0.23, 0.035), [0.17, 1.15, 0.36], [-0.12, 0.2, 0.12]), mat: 'knit', col: '#c0392b', h: 0.022, tris: 110, loose: true });
  p.push({ name: 'hood cap', mesh: lathe([[0.27, 1.75, 0.7, 0.5], [0.285, 1.79, 1, 0.5], [0.2, 1.96, 1, 0.2], [0.09, 2.16, 1, 0.2], [0.001, 2.22, 1]], 14, X([0.02, 0, 0.03], [0, 0, -0.03])), mat: 'cloth', col: '#c23a2c', loose: true, tuck: true }, sphere(0.075, X([0.09, 2.24, 0.04]), { name: 'pompom', mat: 'fur', col: '#f4ecd6' }));
  for (const s of [-1, 1]) { const e: V3 = [s * 0.98, 1.42, 0.1]; p.push(batten([s * 0.3, 1.18, 0.05], e, 0.024, 0.024, { col: WOOD.old }), batten([s * 0.75, 1.34, 0.08], [s * 0.86, 1.56, 0.14], 0.015, 0.015, { col: WOOD.old })); }
  return [...p, ...lampAt(X([-0.9, 1.42, 0.12]), 0.7), ...[0, 1, 2].map((i) => ball(0.12, [0.72 + (i % 2) * 0.2, 0.12 + (i === 2 ? 0.17 : 0), 0.35 - (i === 2 ? 0 : 0.02)], 70))];
} });
