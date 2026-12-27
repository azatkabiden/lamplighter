// Firefly: a burning abdomen, dark back, a head with antennae and wings. Head toward −Y.
import { at, ball, ell, node, tube, U, type Part } from '../../kit/index.ts';
import { dark } from '../../melee/parts.ts';
import { gold, lit, mass } from '../melee/deck.ts';

export const bug = (open: number): Part[] => {
  const belly = ell(0.082, 0.1, 0.078);
  return [
    lit(at(belly, [0, 0.03, 0]), '#d4ff4a', 420, 0.34),
    { name: 'bands', n: U(0, ...[0, 0.05, 0.095].map((v) => node((x, y, z) => Math.max(Math.abs(belly.f(x, y - 0.03, z)) - 0.0065, Math.abs(y - 0.03 - v) - 0.0085) * 0.8, [0, 0.03 + v, 0], 0.1))), ...gold, h: 0.0065, tris: 560 },
    mass('backrest', U(0.01, at(ell(0.066, 0.042, 0.06), [0, -0.066, 0]), at(ball(0.043), [0, -0.112, 0])), '#4b3a5e', 320, { mat: 'plain', h: 0.0095 }),
    { name: 'antennae', n: U(0, ...[1, -1].map((s) => tube([[s * 0.018, -0.14, 0], [s * 0.05, -0.175, 0.01], [s * 0.085, -0.17, 0.02]], [0.009, 0.0075, 0.0085], 0.003))), ...dark, h: 0.0065, tris: 130 },
    lit(U(0, ...[1, -1].flatMap((s) => [1, -1].map((q) => at(ball(0.0135), [s * 0.026, -0.128, q * 0.03])))), '#fff3b0', 130, 0.6),
    { name: 'wings', n: U(0, ...[1, -1].map((s) => at(ell(0.05, 0.1, 0.0105), [s * (0.075 + open * 0.05), 0.02, 0], [0, 0, s * (0.35 + open)]))), mat: 'plain', col: '#a9d8d0', shine: 0.1, h: 0.0085, tris: 320 },
  ];
};
