// Burrow: a ring of loose earth around a dark hole, roots and pebbles.
import { at, define, ell, fell, node, smax, tube, U } from '../kit/index.ts';
export default define({ kind: 'prop', size: [1.44, 0.3, 1.46], tris: 2200, options: { ground: 0 }, parts: () => [[
  { name: 'mound', n: node((x, y, z) => { const a = Math.atan2(z, x), R = 0.5 + 0.02 * Math.sin(a * 5 + 1), q = Math.hypot(x, z) - R, h = 0.2 + 0.045 * Math.sin(a * 3) + 0.02 * Math.sin(a * 7 + 2); return smax(Math.hypot(q / 0.2, y / h) * 0.17 - 0.17, -y, 0.01) * 0.8; }, [0, 0.1, 0], 0.78), mat: 'plain', col: '#6b4630', h: 0.03, tris: 720 },
  { name: 'hole', n: at(ell(0.42, 0.02, 0.42), [0, 0.018, 0]), mat: 'plain', col: '#120a12', h: 0.0145, tris: 200, loose: true },
  { name: 'clods', n: U(0, [0.3, 1.1, 2, 2.9, 3.7, 4.6, 5.5].map((a, i) => at(fell(0.075, 0.055, 0.07, 9, 0.014, i + 1), [Math.cos(a) * (0.6 + (i % 2) * 0.07), 0.06, Math.sin(a) * (0.6 + (i % 2) * 0.07)], [0, a, 0]))), mat: 'plain', col: '#83583a', h: 0.022, tris: 420, loose: true },
  { name: 'rootlets', n: U(0, [0.7, 2.6, 4.2].map((a) => tube([[Math.cos(a) * 0.56, 0.16, Math.sin(a) * 0.56], [Math.cos(a) * 0.42, 0.22, Math.sin(a) * 0.42], [Math.cos(a + 0.15) * 0.3, 0.12, Math.sin(a + 0.15) * 0.3]], [0.024, 0.02, 0.012]))), mat: 'wood', col: '#a87b4a', h: 0.0125, tris: 220, loose: true },
]] });
