// Молот F2. Рукоять по Y, ладонь в нуле, центр бойка на высоте HEAD, хвост вниз. Так ставится любое оружие: см. docs/MODELS.md.
import { GRIP_R } from '../../src/view/hero/rig.ts';
import { at, ball, box, define, fell, M, node, poly, prism, rng, smax, sub, TAU, tm, torus, U, type Frame, type Part, type Sdf } from '../kit/index.ts';
import { K } from '../hero/palette.ts';

const HEAD = 0.7, TAIL = 0.2, S = 0.92, Q = 0.17, GRIP_TOP = 0.225;
const ring = (y0: number, y1: number, r: number, k = 0.008): Sdf => at(prism(y1 - y0, r, r, 12, k), [0, y0, 0]);
/** Восьмигранник вдоль X: половина длины a, радиус r, срез углов q. */
const octagon = (a: number, r: number, k: number, q = 1.76): Sdf => poly([[1, 0, 0, a], [-1, 0, 0, a], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].map(([y, z]) => [0, y, z, r]), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([y, z]) => [0, y, z, (r * q) / Math.SQRT2])], k, Math.hypot(a, r * 1.42));

function handle(): Part[] {
  const wrap = GRIP_TOP + TAIL - 0.03, mid = (GRIP_TOP - TAIL + 0.03) / 2, gold = { mat: 'metal', col: K.gold } as const;
  return [
    { name: 'рукоять', n: at(node((x, y, z) => smax(Math.hypot(x, z) - 0.0385 - 0.0015 * Math.cos(y * 7), Math.abs(y) - (HEAD + TAIL) / 2 + 0.03, 0.01), [0, 0, 0], (HEAD + TAIL) / 2), [0, (HEAD - TAIL) / 2 - 0.05, 0]), mat: 'wood', col: K.wood, h: 0.0115, tris: 260, wear: 0.02 },
    // кожаная обмотка: витки не толще ладони
    { name: 'обмотка', n: at(node((x, y, z) => { const f = (((y / 0.034 + Math.atan2(x, z) / TAU) % 1) + 1) % 1; return smax(Math.hypot(x, z) - (GRIP_R - 0.0055) - 0.0055 * Math.sqrt(Math.max(0, 1 - (2 * f - 1) ** 2)), Math.abs(y) - wrap / 2, 0.01) * 0.8; }, [0, 0, 0], wrap / 2 + 0.05), [0, mid, 0]), mat: 'leather', col: K.leaD, h: 0.0085, tris: 760, wear: 0.012 },
    { name: 'навершие', n: U(0.01, ring(-TAIL - 0.02, -TAIL + 0.045, 0.047), at(fell(0.056, 0.048, 0.056, 18, 0.014, 3), [0, -TAIL - 0.045, 0]), at(torus(0.046, 0.01), [0, -TAIL + 0.045, 0])), ...gold, h: 0.009, tris: 230, wear: 0.016 },
    { name: 'кольцо', n: U(0.004, at(torus(0.043, 0.011, 0.02, 0.006), [0, GRIP_TOP, 0]), at(torus(0.045, 0.013, 0.007, 0.004), [0, GRIP_TOP, 0])), ...gold, h: 0.0075, tris: 170, wear: 0.012 },
    { name: 'шейка', n: U(0.02, at(prism(0.1, 0.05, 0.085, 8, 0.012, { ph: 0.3927 }), [0, HEAD - 0.27, 0]), at(torus(0.052, 0.013), [0, HEAD - 0.275, 0])), ...gold, h: 0.0095, tris: 200, wear: 0.016 },
  ];
}
function head(): Part[] {
  const X: Frame = { ...M.euler([0, HEAD, 0]), s: S }, on = (n: Sdf, o: Part): Part => ({ ...o, n: tm(n, X), X, asym: true }), gold = { mat: 'metal', col: K.gold } as const, out: Part[] = [];
  const pocket = (s: number): Sdf => at(box(0.1, 0.1, 0.05, 0.02), [0, 0, s * (Q + 0.022)], [0, 0, TAU / 8]);
  out.push(on(sub(0.01, octagon(0.17, Q, 0.016), pocket(1), pocket(-1)), { name: 'сердечник', mat: 'steel', local: true, col: '#737d92', h: 0.0125, tris: 330, wear: 0.026 }));
  for (const s of [-1, 1]) {
    const R = rng(s + 7), chips = Array.from({ length: 7 }, () => { const a = R.r(0, TAU); return at(ball(R.r(0.02, 0.045)), [s * (0.425 + R.r(0, 0.012)), Math.sin(a) * R.r(0.19, 0.25), Math.cos(a) * R.r(0.19, 0.25)]); });
    const face = U(0.014, at(octagon(0.05, Q * 0.93, 0.014), [s * 0.215, 0, 0]), at(octagon(0.088, Q * 1.2, 0.028, 1.72), [s * 0.325, 0, 0]), at(octagon(0.02, Q * 0.93, 0.012, 1.72), [s * 0.412, 0, 0]));
    out.push(
      on(sub(0.01, face, ...chips), { name: 'боёк', mat: 'steel', local: true, col: K.steel, h: 0.0125, tris: 620, wear: 0.03 }),
      on(U(0.004, at(octagon(0.03, Q * 1.13, 0.012, 1.72), [s * 0.178, 0, 0]), at(octagon(0.012, Q * 1.19, 0.008, 1.72), [s * 0.178, 0, 0])), { name: 'обойма', ...gold, h: 0.0115, tris: 380, wear: 0.02 }),
      on(at(sub(0.006, box(0.092, 0.092, 0.016, 0.01), box(0.066, 0.066, 0.05, 0.006)), [0, 0, s * (Q - 0.006)], [0, 0, TAU / 8]), { name: 'оправа', ...gold, h: 0.0085, tris: 220, wear: 0.014 }),
      on(at(poly([[0, 0, 1, 0.03], [0, 0, -1, 0.03], ...[[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([x, y]) => [[x, y, 0.75, 0.056], [x, y, -0.1, 0.066]])].map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0], q[1], q[2], q[3] * l]; }), 0.004, 0.1), [0, 0, s * (Q - 0.01)], [0, s < 0 ? Math.PI : 0, TAU / 8]), { name: 'самоцвет', mat: 'gem', col: '#ff8a2a', shine: 0.16, h: 0.009, tris: 90, wear: 0.012 }),
      on(U(0, [0, 1, 2, 3].map((i) => at(fell(0.017, 0.017, 0.014, 10, 0.005, 2), [Math.cos((i * TAU) / 4) * 0.125, Math.sin((i * TAU) / 4) * 0.125, s * (Q + 0.008)]))), { name: 'заклёпки', mat: 'metal', col: K.brass, h: 0.0075, tris: 136, wear: 0.01 }),
    );
  }
  out.push(on(U(0.008, at(prism(0.035, 0.075, 0.06, 8, 0.008, { ph: 0.3927 }), [0, Q - 0.008, 0]), at(prism(0.07, 0.04, 0.012, 8, 0.008, { ph: 0.3927 }), [0, Q + 0.02, 0])), { name: 'шпиль', ...gold, h: 0.009, tris: 120, wear: 0.016 }));
  return out;
}

export default define({
  kind: 'weapon', size: [0.8, 1.23, 0.41], bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }],
  points: { grip: [0, 0, 0], grip2: [0, 0.3, 0], hit: [0, HEAD, 0] },
  parts: () => [handle(), head()],
});
