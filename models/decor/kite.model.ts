// Воздушный змей с хвостом из бантов. Ось внизу верёвки: колышек в нуле, змей на [0.9, 3.4, −0.3].
import { define, rope, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lathe, ROPE, WOOD } from '../common/lib.ts';
import { cloth2, mul, X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [2.2, 4.1, 1], slack: 0.9, tris: 3800, options: {}, parts(): Part[] {
  const C: V3 = [0.9, 3.35, -0.2], F = X(C, [-0.35, -0.15, -0.35]), p: Part[] = [];
  const pt = (x: number, y: number, z = 0): V3 => { const q = mul(F, X([x, y, z])).t; return [q[0], q[1], q[2]]; };
  const half = (s: number, up: number): Part => ({ name: 'полотно', mesh: cloth2((u, v) => { const y = up > 0 ? 0.62 * v : -0.95 * v, w = 0.5 * (1 - v) + 0.006; return pt(s * u * w, y, -0.06 * u * (1 - v)); }, 4, 6), mat: 'cloth', col: (s > 0) === (up > 0) ? '#e0523c' : '#f0b43c', loose: true, tuck: true });
  p.push(half(1, 1), half(-1, 1), half(1, -1), half(-1, -1), batten(pt(0, -0.97, 0.02), pt(0, 0.64, 0.02), 0.018, 0.014, { col: WOOD.light }), batten(pt(-0.52, 0, 0.0), pt(0.52, 0, 0.0), 0.018, 0.014, { z: [0, 1, 0], col: WOOD.light }));
  for (const s of [-1, 1]) p.push({ name: 'глаз', mesh: lathe([[0.09, 0, 1], [0.001, 0.008, 1]], 12, mul(F, X([s * 0.17, 0.14, 0.02], [Math.PI / 2, 0, 0]))), mat: 'cloth', col: '#fdf6e4', loose: true }, { name: 'зрачок', mesh: lathe([[0.045, 0, 1], [0.001, 0.006, 1]], 10, mul(F, X([s * 0.16, 0.13, 0.032], [Math.PI / 2, 0, 0]))), mat: 'plain', col: '#2a1c24', loose: true });
  const cord = (P: V3[], r: number, col: string): Part => ({ name: 'верёвка', mesh: rope(P, 5, (_t, w) => [Math.cos(w) * r, Math.sin(w) * r]), mat: 'leather', col, loose: true });
  p.push(cord(Array.from({ length: 13 }, (_, i): V3 => { const t = i / 12; return [C[0] * t - 0.25 * Math.sin(Math.PI * t) * -1 * 0.4, 0.25 + (C[1] - 0.25) * t, C[2] * t]; }), 0.012, ROPE));
  const tail = Array.from({ length: 12 }, (_, i): V3 => { const t = i / 11, e = pt(0, -0.95); return [e[0] - 1.0 * t + 0.08 * Math.sin(t * 9), e[1] - 0.75 * t + 0.1 * Math.sin(t * 8), e[2] + 0.05 * Math.sin(t * 6)]; }); p.push(cord(tail, 0.01, ROPE));
  for (let i = 2; i < 12; i += 2) for (const s of [-1, 1]) p.push(board(0.085, 0.05, 0.012, X([tail[i][0], tail[i][1] + s * 0.07, tail[i][2]], [0, 0, s * 1.2 + 0.3]), { name: 'бант', mat: 'cloth', col: ['#3fa7a0', '#f4ecd6', '#8f6fe0'][(i / 2) % 3], tuck: true, taper: 0.4 }));
  p.push(batten([0, -0.15, 0], [0, 0.42, 0], 0.045, 0.045, { col: WOOD.mid }), { name: 'катушка', mesh: lathe([[0.1, 0.2, 0.8, 0.6], [0.1, 0.22, 1, 0.6], [0.065, 0.23, 0.8], [0.065, 0.31, 0.8], [0.1, 0.32, 1, 0.6], [0.1, 0.34, 1, 0.6], [0.001, 0.34, 1]], 11), mat: 'wood', col: WOOD.light, loose: true }); return p;
} });
