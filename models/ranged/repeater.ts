// Self-loading crossbow: straight stock along Y, a three-bolt box on top (+X), bow across. Held by the stock with both hands, shoots where the axis looks.
import { at, box, cone, define, prism, torus, tube, U, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { bar, collar, ember, jewel, rivet, shaft } from '../melee/parts.ts';
import { limb, metal, trim } from './parts.ts';

export function repeater(rare: boolean): Defined {
  const T = trim(rare), I = metal(rare), wood = rare ? '#4a3038' : '#7c5233', side = (n: Sdf): Sdf => at(n, [0, 0, 0], [0, -Math.PI / 2, 0]), W = rare ? 0.36 : 0.32;
  // the bow lies in the YZ plane: drawn in the XY plane and rotated
  const bow = (s: 1 | -1): Sdf => side(limb([[0, 0.6], [s * 0.12, 0.615], [s * 0.24, 0.575], [s * W, 0.49]], [0.036, 0.022], [0.025, 0.016]));
  return define({
    kind: 'weapon', size: [0.23, 1.04, rare ? 0.75 : 0.67], points: { grip: [0, 0, 0], grip2: [0, 0.3, 0], hit: [0.05, 0.62, 0] }, bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }],
    parts: () => [
      shaft(-0.17, 0.42, -0.14, 0.12, rare ? { wood, leather: '#7a2f2a' } : { wood }), collar(0.125, T), collar(0.4, T),
      { name: 'forend', n: at(prism(0.2, 0.0405, 0.0405, 14, 0.008), [0, 0.195, 0]), mat: 'leather', col: rare ? '#7a2f2a' : '#6b4630', h: 0.01, tris: 170 },
      { name: 'buttstock', n: U(0.012, at(box(0.034, 0.075, 0.026, 0.012), [-0.012, -0.2, 0]), at(box(0.055, 0.02, 0.032, 0.01), [-0.012, -0.27, 0])), mat: 'wood', col: wood, h: 0.0115, tris: 260, wear: 0.02 },
      { name: 'stock', n: U(0.01, at(box(0.03, 0.13, 0.034, 0.01), [0.008, 0.52, 0])), mat: 'wood', col: wood, h: 0.0115, tris: 200, wear: 0.02 },
      { name: 'arc', n: U(0, bow(1), bow(-1)), ...I, h: 0.0095, tris: 620, wear: 0.022 },
      { name: 'yoke clamp', n: bar(0.045, 0.03, 0.044, [0.006, 0.6, 0], 0.01), ...T, h: 0.0095, tris: 160 },
      { name: 'bowstring', n: U(0, [1, -1].map((s) => cone([0.05, 0.49, s * W], [0.05, 0.37, s * 0.012], 0.0062, 0.0062))), mat: 'cloth', col: rare ? '#ffd9a0' : '#e9dfc8', h: 0.0055, tris: 130, loose: true },
      { name: 'crate', n: U(0.006, at(box(0.052, 0.105, 0.03, 0.01), [0.1, 0.43, 0]), at(box(0.012, 0.115, 0.037, 0.006), [0.155, 0.43, 0])), mat: 'wood', col: rare ? '#5b3a48' : '#99693f', h: 0.011, tris: 300, wear: 0.02 },
      { name: 'iron binding', n: U(0, [0.35, 0.51].map((y) => bar(0.056, 0.012, 0.035, [0.1, y, 0], 0.005))), ...T, h: 0.0085, tris: 280 },
      { name: 'lever', n: U(0.006, tube([[0.1, 0.345, 0.04], [0.13, 0.27, 0.05], [0.15, 0.2, 0.045]], [0.012, 0.011, 0.012], 0.003), tube([[0.1, 0.345, -0.04], [0.13, 0.27, -0.05], [0.15, 0.2, -0.045]], [0.012, 0.011, 0.012], 0.003), cone([0.15, 0.2, 0.055], [0.15, 0.2, -0.055], 0.017, 0.017)), ...I, h: 0.0085, tris: 420 },
      { name: 'stirrup', n: at(torus(0.05, 0.011), [0, 0.69, 0], [0, 0, Math.PI / 2]), ...I, h: 0.0085, tris: 200 },
      rivet([[0.1, 0.43, 0.034], [0.1, 0.43, -0.034]], 0.014, T),
      ...(rare ? [jewel(0.006, 0.6, 0.05, 0.022), ember(U(0, [1, -1].map((s) => side(limb([[s * 0.12, 0.604], [s * 0.22, 0.572]], [0.033, 0.026], [0.006, 0.005])))), 160)] : []),
    ],
  });
}
