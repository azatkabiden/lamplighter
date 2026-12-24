// Рукоять рычага: ось в нуле, смотрит вверх. Наклон вперёд и назад 0,6 рад.
import { at, define, ell, fell, limb, M, tube, U } from '../kit/index.ts';
import { BRASS, iron, lashing, wood } from './lib.ts';

export default define({ kind: 'prop', size: [0.13, 0.86, 0.12], slack: 0.05, tris: 700, parts: () => [
  iron(U(0.01, at(ell(0.034, 0.05, 0.05), [0, 0, 0]), tube([[0, 0, 0], [0, 0.42, 0]], [0.024, 0.02], 0)), M.id(), { name: 'стержень', tris: 130 }),
  wood(limb([0, 0.36, 0], [0, 0.72, 0], 0.036, 0.042, 7, 0.01), M.id(), { name: 'рукоять', col: '#8a3f2c', tris: 110 }),
  lashing(0.03, 0.03, M.euler([0, 0.4, 0]), 2),
  iron(at(fell(0.062, 0.062, 0.062, 14, 0.01, 6), [0, 0.76, 0]), M.id(), { name: 'шар', col: BRASS, tris: 90 }),
] });
