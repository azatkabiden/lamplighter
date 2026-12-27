// Campfire rest: a post with a big lantern, a fire in a ring of stones, a log to sit on, a pot. Flame is separate: fire, at [0.85, 0.1, 0.35].
import { at, define, fell, limb, M, prism, rng, sub, tube, type Part } from '../kit/index.ts';
import { barked, footing, hangLamp, hewn, iron, lashing, wood } from './lib.ts';

function parts(): Part[] {
  const R = rng(71), p: Part[] = [footing(0.3, 6)], L = M.euler([-0.35, 0.05, -0.2], [0.01, 0.35, -0.025]), Q = Math.PI / 2;
  p[0].n = at(p[0].n!, [-0.35, 0, -0.2]);
  p.push(wood(at(hewn(0.075, 1.3, 0.075, R), [0, 1.3, 0]), L, { name: 'post', tris: 170 }), wood(hewn(0.055, 0.42, 0.05, R), M.mul(L, M.euler([0.24, 2.42, 0], [0, 0, Q])), { name: 'crossbar', tris: 110, col: '#8a5a36' }), wood(hewn(0.036, 0.24, 0.034, R), M.mul(L, M.euler([0.2, 2.2, 0], [0, 0, -0.78])), { name: 'strut', tris: 80 }), lashing(0.075, 0.075, M.mul(L, M.euler([0, 2.28, 0])), 3), wood(at(fell(0.12, 0.06, 0.12, 12, 0.016, 3), [0, 2.62, 0]), L, { name: 'beanie', tris: 80 }));
  p.push(iron(tube([[0.55, 2.43, 0], [0.55, 2.3, 0]], 0.013, 0), L, { name: 'hook', tris: 40 }), ...hangLamp(M.mul(L, M.euler([0.55, 2.29, 0], [0, 0.2, 0], 1.05)), true, 1.2));
  // fire pit
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + R.r(-0.1, 0.1), r = R.r(0.1, 0.14); p.push({ name: 'hearth', n: at(fell(r, r * 0.8, r * 0.9, 11, 0.022, i + 3, 0.5), [0.85 + Math.cos(a) * 0.42, 0.05, 0.35 + Math.sin(a) * 0.42], [0, R.r(0, 6), 0]), mat: 'stone', col: R.pick(['#8a8c9c', '#757889', '#6d6772']), h: 0.022, tris: 80, wear: 0.03 }); }
  p.push({ name: 'embers', n: at(fell(0.34, 0.07, 0.34, 18, 0.02, 8, 0.5), [0.85, 0.01, 0.35]), mat: 'stone', col: '#2b2326', h: 0.025, tris: 110, moss: 0 }, { name: 'heat', n: at(fell(0.19, 0.06, 0.19, 16, 0.012, 9, 0.5), [0.85, 0.05, 0.35]), glow: 'fire', col: '#ff6a2a', h: 0.022, tris: 60 });
  for (let i = 0; i < 5; i++) { const a = i * 1.256 + 0.3, c = Math.cos(a), s = Math.sin(a), A = [0.85 + c * 0.3, 0.05, 0.35 + s * 0.3], B = [0.85 - c * 0.05, 0.3, 0.35 - s * 0.05]; const X = M.frame(A as never, [B[0] - A[0], B[1] - A[1], B[2] - A[2]], [0, 1, 0]); p.push(wood(limb([0, 0, 0], [0, 0.42, 0], 0.045, 0.036, 7, 0.01), X, { name: 'log', col: i % 2 ? '#4a3226' : '#6a4632', tris: 70 })); }
  // log bench and pot
  const S = M.euler([0.75, 0.2, -0.55], [0, 0.12, Q]);
  p.push(wood(barked(limb([0, -0.55, 0], [0, 0.55, 0], 0.17, 0.155, 9, 0.02)), S, { name: 'long bench', col: (_x: number, _y: number, _z: number, up: number) => (up > 0.86 ? [0.42, 0.24, 0.11] : [0.15, 0.075, 0.04]), tris: 220, h: 0.022 }));
  for (const x of [0.4, 1.1]) p.push(wood(hewn(0.06, 0.08, 0.13, R), M.euler([x, 0.05, -0.55 + (0.75 - x) * 0.12]), { name: 'stand', tris: 60 }));
  p.push(iron(sub(0.008, at(prism(0.2, 0.12, 0.15, 10, 0.02), [0, 0, 0]), at(prism(0.2, 0.1, 0.128, 10, 0.01), [0, 0.03, 0])), M.euler([0.2, 0, 0.55], [0, 0.4, 0]), { name: 'kettle', tris: 200, h: 0.0135 }), iron(tube([[-0.145, 0.17, 0], [-0.1, 0.27, 0], [0, 0.31, 0], [0.1, 0.27, 0], [0.145, 0.17, 0]], 0.009, 0), M.euler([0.2, 0, 0.55], [0, 0.4, 0]), { name: 'bail', tris: 90, h: 0.0085 }));
  return p;
}
export default define({ kind: 'prop', size: [2, 2.75, 1.7], slack: 0.3, tris: 5000, options: { ground: 0 }, points: { fire: [0.85, 0.1, 0.35], lamp: [0.18, 1.85, -0.38] }, parts });
