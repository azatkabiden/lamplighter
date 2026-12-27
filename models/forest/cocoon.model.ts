// Spore web cocoon: threads wrap the bottom and stretch to the ground, the captive shows through.
import { define, M, rng, TAU, type Part, type V3 } from '../kit/index.ts';
import { Bunch, lathe, linear, ribbon } from '../common/lib.ts';
export default define({ kind: 'prop', size: [2.1, 1.4, 2.1], slack: 0.8, tris: 2600, options: { ground: 0 }, parts() {
  const R = rng(91), b = new Bunch(), g = new Bunch(), C = linear('#ece9ff'), p: Part[] = [];
  const P = (a: number, y: number): V3 => { const r = 0.62 * Math.sin(Math.min(1, (1.35 - y) / 1.1) * 1.45) + 0.05; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  for (let i = 0; i < 11; i++) { const a = (i / 11) * TAU + R.r(-0.1, 0.1), foot = R.r(0.85, 1.05); b.add(ribbon([[Math.cos(a) * foot, 0, Math.sin(a) * foot], P(a, 0.4), P(a + 0.25, 0.8), P(a + 0.5, 1.15), [0, 1.36, 0]], 0.024, [Math.cos(a), 0, Math.sin(a)], { prof: () => 1 }), C); }
  for (let k = 0; k < 9; k++) { const y0 = 0.22 + k * 0.115, a0 = R.r(0, TAU), n = 14; b.add(ribbon(Array.from({ length: n }, (_, i) => P(a0 + (i / (n - 1)) * TAU * 0.92, y0 + 0.07 * Math.sin(i * 1.3 + k))), 0.02, [0, 1, 0], { prof: () => 1 }), C); }
  p.push(b.part({ name: 'threads', mat: 'plain', group: 'leaf', shine: 0.12, sway: (_x, y) => 0.01 * y }));
  for (let i = 0; i < 16; i++) { const q = P(R.r(0, TAU), R.r(0.2, 1.2)), r = R.r(0.025, 0.055); g.add(lathe([[0.001, -r], [r, 0], [0.001, r]], 6, M.euler(q)), linear('#ffffff')); }
  p.push(g.part({ name: 'spores', glow: 'spot', group: 'solid', sway: undefined }));
  return p;
} });
