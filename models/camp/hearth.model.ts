// Camp fire: a ring of big stones, logs in a cone, a pot on a tripod, a kettle by the fire. Flame is separate: common/fire.
import { at, define, fell, limb, M, prism, rng, sub, tube, type Part, type V3 } from '../kit/index.ts';
import { batten, iron, SLATE, WOOD, wood } from '../common/lib.ts';
import { rubble } from '../common/stones.ts';

function parts(): Part[] {
  const R = rng(12), p: Part[] = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + R.r(-0.07, 0.07), r = R.r(0.16, 0.21); p.push({ name: 'hearth', n: at(fell(r, r * 0.85, r * 0.9, 13, 0.026, i + 3, 0.45), [Math.cos(a) * 0.68, 0.08, Math.sin(a) * 0.68], [R.r(-0.2, 0.2), -a, 0]), mat: 'stone', col: R.pick(SLATE), h: 0.026, tris: 130, wear: 0.034, loose: true }); }
  p.push({ name: 'embers', n: at(fell(0.55, 0.09, 0.55, 22, 0.026, 8, 0.5), [0, 0.02, 0]), mat: 'stone', col: '#2b2326', h: 0.034, tris: 160, moss: 0 }, { name: 'heat', n: at(fell(0.34, 0.09, 0.34, 20, 0.016, 9, 0.5), [0, 0.075, 0]), glow: 'fire', col: '#ff5f24', h: 0.03, tris: 100, loose: true });
  for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.2, c = Math.cos(a), s = Math.sin(a), A: V3 = [c * 0.46, 0.08, s * 0.46]; p.push(wood(limb([0, 0, 0], [0, 0.68, 0], 0.066, 0.05, 8, 0.012), M.frame(A, [-c * 0.5, 0.5, -s * 0.5], [0, 1, 0]), { name: 'log', col: (_x, y) => (y > 0.36 ? [0.05, 0.03, 0.028] : i % 2 ? [0.3, 0.16, 0.08] : [0.42, 0.24, 0.12]), tris: 90, loose: true })); }
  // tripod over the fire, pot beside the flame above the fire
  const top: V3 = [0, 1.95, -0.05];
  for (const [x, z] of [[-0.86, 0.5], [0.9, 0.42], [0, -0.98]]) p.push(batten([x, -0.05, z], [-x * 0.1, 2.1, -0.05 - z * 0.08], 0.036, 0.036, { col: WOOD.mid, R, skew: 0.006 }));
  p.push(iron(tube([[0, 1.95, -0.05], [0, 1.5, -0.05]], 0.012, 0), M.id(), { name: 'chain', tris: 50, loose: true }), iron(tube([[-0.25, 1.2, -0.05], [-0.19, 1.42, -0.05], [0, 1.5, -0.05], [0.19, 1.42, -0.05], [0.25, 1.2, -0.05]], 0.013, 0), M.id(), { name: 'bail', tris: 110, h: 0.0115, loose: true }));
  p.push(iron(sub(0.01, at(prism(0.32, 0.19, 0.265, 11, 0.04), [top[0], 0.92, top[2]]), at(prism(0.3, 0.17, 0.235, 11, 0.02), [top[0], 0.99, top[2]])), M.id(), { name: 'cauldron', tris: 300, h: 0.02, loose: true }), { name: 'stew', n: at(prism(0.02, 0.22, 0.225, 11, 0.006), [0, 1.16, -0.05]), mat: 'horn', col: '#b8662e', h: 0.02, tris: 50, loose: true });
  return [...p, ...rubble(12, 9, [-1.1, 1.1], [0.75, 1.1])];
}
export default define({ kind: 'prop', size: [2, 2.1, 2.1], slack: 0.5, tris: 6500, options: { ground: 0, ao: 1.2 }, parts });
