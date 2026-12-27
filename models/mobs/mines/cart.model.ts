// Minecart the Overseer whistles up: a heavy box on wheels, chunks of vein on top, a bumper in front. Rolls toward +Z.
import { at, box, define, limb, M, node, plank, prism, rng, tint, U, V, type Part, type V3 } from '../../kit/index.ts';
import { gem, slab, STONE, tipped } from './rocks.ts';

function parts(): Part[] {
  const R = rng(7), out: Part[] = [], iron = { mat: 'metal', col: '#5d5a6b' } as const, H = 0.42;
  // sides flare upward
  for (const k of [1, -1]) for (let i = 0; i < 3; i++) { const y = H + 0.14 + i * 0.25, w = 0.52 + i * 0.07; out.push(plank([k * w, y, -0.86 - i * 0.03], [k * w, y, 0.86 + i * 0.03], 0.118, 0.04, { name: 'hem', z: [k, -0.28, 0], col: tint('#7d5a3c', R), tris: 90, seed: i + k })); }
  for (const k of [1, -1]) for (let i = 0; i < 3; i++) { const y = H + 0.14 + i * 0.25, w = 0.55 + i * 0.07; out.push(plank([-w, y, k * (0.86 + i * 0.03)], [w, y, k * (0.86 + i * 0.03)], 0.118, 0.04, { name: 'end face', z: [0, -0.12, k], col: tint('#7d5a3c', R), tris: 90, seed: i + 4 * k })); }
  out.push({ name: 'mirror frame', n: U(0.01, at(box(0.5, 0.07, 1.0, 0.02), [0, H - 0.02, 0]), at(box(0.62, 0.09, 0.08, 0.02), [0, H, 1.06]), at(box(0.62, 0.09, 0.08, 0.02), [0, H, -1.06])), ...iron, h: 0.0245, tris: 300, wear: 0.04 });
  out.push({ name: 'corners', n: U(0.006, ([[1, 1], [1, -1], [-1, 1], [-1, -1]] as const).map(([a, b]) => limb([a * 0.53, H, b * 0.88], [a * 0.75, H + 0.82, b * 0.96], 0.075, 0.075, 6, 0.012))), ...iron, h: 0.0215, tris: 260, wear: 0.03 });
  out.push({ name: 'strapping', n: U(0.006, ...[1, -1].map((k) => limb([k * 0.75, H + 0.8, -0.98], [k * 0.75, H + 0.8, 0.98], 0.05, 0.05, 6, 0.01)), ...[1, -1].map((k) => limb([-0.76, H + 0.8, k * 0.97], [0.76, H + 0.8, k * 0.97], 0.05, 0.05, 6, 0.01))), ...iron, h: 0.0195, tris: 340, wear: 0.03 });
  const wheel = (x: number, z: number): Part[] => { const k = Math.sign(x), X = M.frame([x, 0.25, z], [k, 0, 0]); return [{ name: 'wheels', n: U(0.006, limb([x, 0.25, z], [x + k * 0.09, 0.25, z], 0.25, 0.25, 14, 0.012), limb([x - k * 0.04, 0.25, z], [x, 0.25, z], 0.29, 0.29, 14, 0.01)), X, ...iron, col: '#7a7688', h: 0.0205, tris: 210, wear: 0.03 }, { name: 'hub', n: limb([x, 0.25, z], [x + k * 0.14, 0.25, z], 0.09, 0.07, 8, 0.012), X, mat: 'metal', col: '#b07a3a', h: 0.0155, tris: 80, wear: 0.02 }]; };
  for (const z of [0.6, -0.6]) { for (const x of [0.5, -0.5]) out.push(...wheel(x, z)); out.push({ name: 'axle', n: limb([-0.5, 0.25, z], [0.5, 0.25, z], 0.05, 0.05, 6, 0.01), ...iron, h: 0.0195, tris: 60 }); }
  // bumper: teeth forward, shows that it hits
  out.push({ name: 'bumper', n: U(0.01, [-0.4, 0, 0.4].map((x) => at(prism(0.42, 0.11, 0.02, 5, 0.01), [x, H, 1.08], [1.45, 0, 0]))), mat: 'metal', col: '#8a8498', h: 0.0195, tris: 240, wear: 0.03, cull: 0.03 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.18 + 0.14 * (i % 4), p: V3 = [Math.sin(a) * r * 1.0, H + 0.78 + 0.14 * (1 - r), Math.cos(a) * r * 1.5]; out.push({ name: 'ore', n: slab(p, [0.26, 0.2, 0.26], [i, a, 0], i + 3), mat: 'stone', moss: 0, col: V.mul(tint(STONE, R), 0.9), h: 0.0225, tris: 80, wear: 0.03 }); }
  for (const [p, d, l] of [[[0.1, 1.24, 0.1], [0.2, 1, 0.2], 0.55], [[-0.25, 1.2, -0.3], [-0.5, 1, -0.4], 0.5], [[0.3, 1.18, -0.42], [0.6, 1, -0.2], 0.4], [[-0.2, 1.2, 0.5], [-0.3, 1, 0.5], 0.42]] as const) out.push({ name: 'vein', n: gem([...p], [...d], l), mat: 'gem', shine: 0.35, col: tipped([...p], [...d], l), h: 0.0175, tris: 70, wear: 0.012, cull: 0.03 });
  // no empty light under the bottom needed: closed floor
  out.push({ name: 'riverbed', n: node((x, y, z) => Math.max(Math.abs(x) - 0.52, Math.abs(z) - 0.84, Math.abs(y - H - 0.35) - 0.35), [0, H + 0.35, 0], 1.1), mat: 'wood', col: '#3f2f2a', h: 0.034, tris: 60, cull: 0.05 });
  return out;
}
export default define({ kind: 'prop', size: [1.65, 1.75, 2.6], slack: 0.3, options: { ground: 0 }, parts });
