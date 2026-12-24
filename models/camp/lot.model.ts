// Размеченное место под будущее украшение: колышки, верёвка с лоскутками, табличка и воткнутая лопата. 3,6 × 2,8 м.
import { define, rng, rope, type Part, type V3 } from '../kit/index.ts';
import { batten, board, lathe, WOOD } from '../common/lib.ts';
import { flag, paving, X } from './kit.ts';
import { Bunch, linear } from '../common/lib.ts';
export default define({ kind: 'prop', size: [3.8, 1.1, 3], slack: 0.5, tris: 2600, options: { ground: 0 }, parts(): Part[] {
  const R = rng(23), p: Part[] = [], soil = new Bunch(), P: V3[] = [[-1.72, 0.44, -1.3], [0, 0.46, -1.38], [1.72, 0.44, -1.3], [1.78, 0.44, 0], [1.72, 0.46, 1.3], [0, 0.44, 1.38], [-1.72, 0.45, 1.3], [-1.78, 0.44, 0]];
  P.forEach((a, i) => {
    const b = P[(i + 1) % P.length], line = Array.from({ length: 7 }, (_, k): V3 => { const t = k / 6; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 0.36 * t * (1 - t), a[2] + (b[2] - a[2]) * t]; });
    p.push(batten([a[0], -0.05, a[2]], [a[0] + R.r(-0.03, 0.03), 0.56, a[2] + R.r(-0.03, 0.03)], 0.042, 0.042, { name: 'колышек', col: R.pick([WOOD.light, WOOD.plain]), R, skew: 0.006 }), { name: 'верёвка', mesh: rope(line, 5, (_t, w) => [Math.cos(w) * 0.018, Math.sin(w) * 0.018]), mat: 'leather', col: '#d8b676', loose: true });
    p.push(board(0.05, 0.075, 0.01, X([line[3][0], line[3][1] - 0.07, line[3][2]], [0, i * 0.8, 0.06]), { name: 'лоскут', mat: 'cloth', col: ['#d8503c', '#f0b440'][i % 2] }));
  });
  // вскопанная земля пятнами: место ждёт работы
  for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.24 * Math.sqrt(i + 0.4); flag(Math.cos(a) * r * 1.3, Math.sin(a) * r, R.r(0.13, 0.24), 0.035, R, linear(R.pick(['#5d3d28', '#6b4830', '#523422'])), soil); }
  p.push({ ...paving(soil, 'земля'), mat: 'moss', moss: 0 });
  p.push(batten([0.95, 0, -0.75], [0.95, 0.78, -0.75], 0.035, 0.035, { name: 'столбик', col: WOOD.dark }), board(0.34, 0.19, 0.025, X([0.95, 0.78, -0.71], [-0.12, 0, 0.05]), { name: 'табличка', col: WOOD.light, R, skew: 0.01 }), ...[-1, 1].map((s) => board(0.13, 0.018, 0.008, X([0.95, 0.78 + s * 0.055, -0.678], [-0.12, 0, 0.05]), { name: 'надпись', col: WOOD.dark })));
  p.push(batten([-0.75, 0.12, 0.1], [-0.55, 1.0, -0.12], 0.024, 0.024, { name: 'черенок', col: WOOD.mid }), board(0.11, 0.15, 0.014, X([-0.77, 0.1, 0.12], [-0.24, 0, -0.2]), { name: 'лопата', mat: 'metal', col: '#8a93a8' }), { name: 'кучка', mesh: lathe([[0.42, 0, 0.8], [0.3, 0.12, 1, 0.2], [0.12, 0.22, 1, 0.2], [0.001, 0.24, 1]], 11, X([-1.05, 0, 0.45])), mat: 'moss', moss: 0, col: '#5a3a26', loose: true });
  return p;
} });
