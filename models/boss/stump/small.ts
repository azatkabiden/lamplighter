// Fight small stuff: a root from the ground, a cone, a young shoot, a split trunk.
import { at, bez, cone, define, disp, ell, fell, hex, limb, M, rng, ss, strip, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { join } from '../../kit/sheet.ts';
import { logPart } from '../../forest/timber.ts';

/** Root claw: sticks out of the ground, bent forward, toward +Z. */
export const root = define({ kind: 'prop', size: [0.62, 1.25, 0.85], slack: 0.5, tris: 700, options: { ground: 0 }, parts: () => [
  { name: 'root', n: disp(U(0.05, tube(bez([[0, -0.3, -0.18], [0, 0.5, -0.32], [0.03, 1.1, -0.06], [0, 1.2, 0.46]], 8), [0.21, 0.2, 0.185, 0.165, 0.14, 0.112, 0.08, 0.05, 0.012], 0.03), tube(bez([[0.02, 0.2, -0.2], [0.26, 0.4, -0.14], [0.3, 0.62, 0.14]], 5), [0.12, 0.11, 0.09, 0.07, 0.045, 0.012], 0.02), tube(bez([[-0.02, 0.05, -0.2], [-0.28, 0.2, -0.1], [-0.3, 0.42, 0.12]], 5), [0.12, 0.1, 0.085, 0.065, 0.04, 0.012], 0.02)), (x, y, z) => 0.013 * Math.sin(y * 24 + (x + z) * 14), 0.016), asym: true, mat: 'wood', h: 0.027, tris: 430, wear: 0.05, col: (_x, y) => V.mix(hex('#3d2d52'), hex('#b08a92'), ss(0.1, 1.15, y)) },
  { name: 'ground', n: U(0.02, [0, 1, 2, 3, 4].map((i) => at(fell(0.11, 0.08, 0.1, 9, 0.02, i + 2), [Math.sin(i * 1.26) * 0.25, 0.02, Math.cos(i * 1.26) * 0.23 - 0.14], [0, i, 0]))), asym: true, loose: true, mat: 'plain', h: 0.026, tris: 170, col: '#5b4038' },
] });
/** Cone as big as a head, flies tumbling. */
export const pinecone = define({ kind: 'prop', size: [0.6, 0.8, 0.6], slack: 0.5, tris: 900, options: {}, parts: () => {
  const scales = Array.from({ length: 46 }, (_, i) => { const t = (i + 0.5) / 46, a = i * 2.39996, y = -0.34 + t * 0.66, r = 0.23 * Math.sin(Math.PI * (0.16 + 0.78 * t)) ** 0.8, d: V3 = [Math.sin(a), 0, Math.cos(a)]; return strip([[d[0] * r * 0.7, y - 0.03, d[2] * r * 0.7], [d[0] * (r + 0.05), y + 0.05, d[2] * (r + 0.05)], [d[0] * (r + 0.07), y + 0.14, d[2] * (r + 0.07)]], 0.13, V.norm([d[0], 0.5, d[2]]), { prof: (k) => [0.7, 1, 0.25][Math.round(k * 2)], fold: 0.25, ao: 0.5 }); });
  return [{ name: 'core', n: ell(0.21, 0.36, 0.21), asym: true, mat: 'wood', h: 0.035, tris: 130, col: '#4a2a22' }, { name: 'scales', mesh: join(...scales), asym: true, loose: true, mat: 'leaf', col: (_x, y) => V.mix(hex('#7a4526'), hex('#e2a35c'), ss(-0.35, 0.4, y)) }];
} });
/** Young shoot: a light sprout with two large leaves and a bud, you hit it. */
export const sprout = define({ kind: 'prop', size: [1.5, 1.85, 0.8], slack: 0.6, tris: 1500, options: { ground: 0 }, parts: () => {
  const leaf = (s: number, y: number, l: number, turn: number): Part => ({ name: 'leaves', mesh: strip([[0, 0, 0], [0.32, 0.26, 0.02], [0.66, 0.3, 0.04], [0.96, 0.08, 0.05]].map(([a, b, c]) => M.pt(M.euler([0, y, 0], [0, turn, 0], l), [a * s, b, c])), 0.5 * l, [0, 1, 0.2], { prof: (t) => [0.2, 0.95, 0.85, 0.04][Math.round(t * 3)], fold: 0.3, ao: 0.8 }), asym: true, loose: true, mat: 'leaf', shine: 0.12, col: (x) => V.mix(hex('#7fd13a'), hex('#d8f27a'), ss(0.1, 0.8, Math.abs(x))) });
  return [
    { name: 'stem', n: tube(bez([[0, -0.1, 0], [0.12, 0.5, 0.05], [-0.1, 1.0, 0], [0.02, 1.5, 0.06]], 8), [0.15, 0.13, 0.115, 0.1, 0.09, 0.08, 0.07, 0.06, 0.05], 0.02), asym: true, mat: 'plain', shine: 0.08, h: 0.026, tris: 300, col: (_x, y) => V.mix(hex('#5b9a34'), hex('#b7e65a'), ss(0, 1.4, y)) },
    leaf(1, 0.95, 0.85, 0.2), leaf(-1, 1.12, 0.78, -0.25), leaf(1, 0.5, 0.5, -0.8), leaf(-1, 0.42, 0.48, 0.9),
    { name: 'bud', n: U(0.02, at(fell(0.17, 0.25, 0.17, 12, 0.03, 4), [0.02, 1.62, 0.07]), cone([0.02, 1.72, 0.07], [0.04, 1.95, 0.09], 0.09, 0.01)), asym: true, mat: 'plain', glow: 'fire', noAO: true, h: 0.026, tris: 160, col: (_x, y) => V.mix(hex('#fff2a0'), hex('#ffb84a'), ss(1.5, 1.85, y)) },
    { name: 'ground', n: U(0.03, [0, 1, 2, 3, 4, 5].map((i) => at(fell(0.18, 0.11, 0.16, 9, 0.03, i + 2), [Math.sin(i * 1.05) * 0.28, 0.02, Math.cos(i * 1.05) * 0.28], [0, i, 0]))), asym: true, loose: true, mat: 'plain', h: 0.03, tris: 220, col: '#5b4038' },
  ];
} });
/** Trunk after the strike: two halves apart, a light splintered break. burnt: charred, embers in the break. */
export const log = (burnt: boolean) => define({ kind: 'prop', size: [3.4, 1.05, 1.9], slack: 0.7, tris: 4000, options: { ground: 0, ao: 1.1 }, parts: () => {
  const R = rng(6), out: Part[] = [];
  for (const s of [-1, 1]) {
    const X = M.euler([s * 1.02, 0, s * 0.28], [0, s * 0.42, s * 0.1]), half = logPart(0.68, s < 0 ? 0.56 : 0.5, 0.52, { y: 0.42, h: 0.032, tris: 1000, hollow: false }), move = (n: NonNullable<Part['n']>): NonNullable<Part['n']> => ({ ...at(n, [s * 1.02, 0, s * 0.28], [0, s * 0.42, s * 0.1]) });
    const spikes = Array.from({ length: 9 }, (_, i) => { const a = i * 0.7 + 0.2, r = i ? 0.34 : 0.1, y = 0.42 + Math.sin(a) * r, z = Math.cos(a) * r; return limb([-s * 0.55, y, z], [-s * (0.8 + R.r(0, 0.42)), y + R.r(-0.05, 0.08), z * 1.08], 0.13, 0.012, 5, 0.012); });
    out.push({ ...half, n: move(half.n!), X, asym: true, loose: true, ...(burnt ? { col: (_x: number, y: number): V3 => V.mix(hex('#17121c'), hex('#4a3a40'), ss(0.2, 0.95, y)) } : {}) });
    out.push({ name: 'breakage', n: move(U(0.015, spikes)), asym: true, loose: true, mat: burnt ? 'plain' : 'wood', h: 0.02, tris: 760, wear: 0.03, ...(burnt ? { glow: 'fire' as const, noAO: true } : {}), col: (x) => (burnt ? V.mix(hex('#ff8a2a'), hex('#7a1c08'), ss(0.15, 0.7, Math.abs(x))) : V.mix(hex('#f0c98a'), hex('#a8703c'), ss(0.1, 0.7, Math.abs(x)))) });
  }
  return out;
} });
