// Лук: рукоять из кожи, гнутые плечи, тетива из двух половин и стрела на своих костях. Обычный и редкий на одних размерах.
import { BOW_BONES } from '../../src/view/hero/bow.ts';
import { at, cone, define, tube, U, type Part, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { jewel, ring as band, shaft } from '../melee/parts.ts';
import { arrow, BOW, limb, trim } from './parts.ts';

export function longbow(rare: boolean): Defined {
  const [tx, ty] = BOW.tip, on = (n: Sdf): Sdf => at(n, [0, 0, 0], [0, BOW.turn, 0]), T = trim(rare), wood = rare ? '#4a3038' : '#8a5a34';
  const curve = [[0.004, 0.1], [0.03, 0.2], [0.035, 0.31], [0.005, 0.43], [-0.055, 0.52], [tx, ty], [-0.085, 0.605], [-0.045, 0.635]] as const;
  const bend = curve.map(([x, y]) => [x, y] as const), half = (up: 1 | -1): Part[] => {
    const own = { bone: up > 0 ? 'limb.T' : 'limb.B', loose: true }, flip = (n: Sdf): Sdf => (up > 0 ? n : at(n, [0, 0, 0], [Math.PI, 0, 0]));
    return [
      { name: 'плечо', n: on(flip(limb(bend, [0.042, 0.019], [0.025, 0.014]))), mat: 'wood', col: wood, h: 0.0095, tris: 420, wear: 0.02, ...own },
      { name: 'обойма', n: on(flip(U(0.004, at(limb([[0.012, 0.13], [0.03, 0.19]], [0.047, 0.045], [0.031, 0.029]), [0, 0, 0]), rare ? at(limb([[0.03, 0.29], [0.024, 0.34]], [0.04, 0.038], [0.027, 0.026]), [0, 0, 0]) : at(limb([[0.034, 0.3], [0.03, 0.325]], [0.039, 0.037], [0.027, 0.026]), [0, 0, 0])))), ...T, h: 0.0085, tris: 300, ...own },
      { name: 'рог', n: on(flip(rare ? tube([[-0.085, 0.6, 0], [-0.03, 0.65, 0], [0.035, 0.64, 0], [0.06, 0.6, 0]], [0.018, 0.016, 0.011, 0.005], 0.004) : tube([[-0.07, 0.61, 0], [-0.03, 0.645, 0], [0.005, 0.64, 0]], [0.015, 0.014, 0.008], 0.004))), ...T, h: 0.0075, tris: rare ? 180 : 110, ...own },
      { name: 'тетива', n: on(cone([tx, ty * up, 0], [-BOW.brace, BOW.rest, 0], 0.0078, 0.0078)), mat: 'cloth', col: rare ? '#ffd9a0' : '#e9dfc8', ...(rare ? { shine: 0.35 } : {}), h: 0.0055, tris: 60, bone: up > 0 ? 'string.T' : 'string.B', loose: true },
    ];
  };
  return define({
    kind: 'weapon', size: [0.66, 1.33, 0.48], reach: 0.8, points: { grip: [0, 0, 0], hit: [0, BOW.rest, 0] },
    bones: [{ name: 'root', parent: -1, at: [0, 0, 0] }, ...BOW_BONES.map((name) => ({ name, parent: 0, at: [0, 0, 0] as [number, number, number] }))],
    parts: () => [
      shaft(-0.13, 0.115, -0.115, 0.085, rare ? { wood, leather: '#7a2f2a' } : { wood }).map((p) => ({ ...p, tris: 260 })),
      { name: 'кольца', n: U(0, band(-0.138, -0.118, 0.046), band(0.09, 0.11, 0.046)), ...T, h: 0.0085, tris: 260 },
      half(1), half(-1),
      ...(rare ? [jewel(0, 0, 0.034, 0.02).map((p) => ({ ...p, n: on(at(p.n!, [0.028, 0.16, 0])), bone: 'limb.T', loose: true })), jewel(0, 0, 0.034, 0.02).map((p) => ({ ...p, n: on(at(p.n!, [0.028, -0.16, 0])), bone: 'limb.B', loose: true }))] : []),
      arrow(BOW.long, 'ammo', (n) => on(at(n, [-BOW.brace, BOW.rest, 0], [0, Math.PI / 2, 0]))),
    ],
  });
}
