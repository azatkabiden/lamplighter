// Nail Puller: a red crowbar with split claws instead of a bow, a claw in front, a bundle of forged nails on top.
import { at, box, cone, prism, tube, U, type V3 } from '../../kit/index.ts';
import { dark, iron } from '../../melee/parts.ts';
import { lit, mass } from '../melee/deck.ts';
import { cord, crossbow } from './deck.ts';

const RED = '#d2382a', STEEL = '#b9c2d4', side = (f: (s: number) => V3[]): V3[][] => [f(1), f(-1)];
export default crossbow([0.24, 1.04, 0.66], { wood: '#4b4038', leather: '#5a3a2a', trim: iron }, () => [
  mass('crowbar', U(0.01, ...side((s) => [[0.006, 0.6, 0], [0.006, 0.61, s * 0.14], [0.006, 0.585, s * 0.21], [0.006, 0.55, s * 0.255]]).map((p) => tube(p, [0.036, 0.034, 0.032, 0.03], 0.006))), RED, 480, { mat: 'metal', wear: 0.024 }),
  // Claws: spread from the crowbar end and curve to the sky
  mass('paws', U(0.004, ...[1, -1].flatMap((s) => [-1, 1].map((q) => tube([[0.006, 0.55, s * 0.245], [0.012, 0.535 + q * 0.026, s * 0.285], [0.026, 0.53 + q * 0.04, s * 0.322]], [0.027, 0.02, 0.006], 0.005)))), STEEL, 420, { h: 0.009 }),
  cord(0.24, 0.55, '#d8cfc0'),
  mass('claw', U(0.006, at(box(0.03, 0.05, 0.05, 0.01), [0.01, 0.64, 0]), ...[1, -1].map((s) => tube([[0.012, 0.65, s * 0.03], [0.014, 0.69, s * 0.052], [0.022, 0.735, s * 0.046]], [0.03, 0.024, 0.006], 0.006))), STEEL, 420, { h: 0.0095 }),
  { name: 'yoke clamp', n: U(0, at(box(0.044, 0.034, 0.046, 0.01), [0.006, 0.6, 0]), at(box(0.036, 0.015, 0.066, 0.007), [0.074, 0.43, 0]), at(box(0.036, 0.015, 0.066, 0.007), [0.074, 0.545, 0])), ...dark, h: 0.0095, tris: 420 },
  mass('nails', U(0, ...[-0.04, 0, 0.04].map((z, i) => U(0.004, cone([0.085, 0.39, z], [0.085, 0.57, z], 0.0185, 0.016), at(prism(0.07, 0.017, 0.002, 4, 0.002), [0.085, 0.565 + (i % 2) * 0.02, z])))), '#8f9ab0', 420, { h: 0.0085 }),
  lit(U(0, ...[-0.04, 0, 0.04].map((z) => at(prism(0.022, 0.027, 0.024, 8, 0.005), [0.085, 0.372, z]))), '#ff7a2a', 220, 0.42),
]);
