// Сиденье качелей на верёвках: ось подвеса в нуле, висит вниз.
import { define, rng, rope, type Part } from '../kit/index.ts';
import { board, ROPE, WOOD } from '../common/lib.ts';
import { X } from '../camp/kit.ts';
export default define({ kind: 'prop', size: [1.1, 1.85, 0.4], slack: 0.4, tris: 1200, options: {}, parts(): Part[] {
  const R = rng(2);
  return [board(0.5, 0.035, 0.18, X([0, -1.78, 0]), { name: 'сиденье', col: WOOD.light, R, skew: 0.008 }), board(0.36, 0.05, 0.15, X([0, -1.71, 0]), { name: 'подушка', mat: 'cloth', col: '#c0492f', b: 0.03, tuck: true }), ...[-1, 1].map((s): Part => ({ name: 'верёвка', mesh: rope(Array.from({ length: 9 }, (_, i) => [s * 0.44, -i * 0.226, 0]), 6, (t, w) => { const q = 0.02 + 0.003 * Math.sin(w * 3 + t * 60); return [Math.cos(w) * q, Math.sin(w) * q]; }, { up: [0, 0, 1] }), mat: 'leather', col: ROPE, loose: true }))];
} });
