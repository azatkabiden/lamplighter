// Фитиль: толстая свеча на медном блюдце. Воск течёт, на верхушке большое живое пламя.
import { at, ball, node, prism, smax, torus, tube, U } from '../../kit/index.ts';
import { weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass } from '../melee/deck.ts';

/** Язык пламени: капля, верхушка чуть в сторону. */
const flame = (y0: number, h: number, r: number) => node((x, y, z) => { const v = Math.min(1, Math.max(0, (y - y0) / h)), w = r * Math.sin(Math.PI * Math.min(1, v ** 0.62)) ** 0.8, lean = 0.022 * v * v; return smax(Math.hypot(x - lean, z) - w, Math.abs(y - y0 - h / 2) - h / 2, 0.012) * 0.6; }, [0, y0 + h / 2, 0], h / 2 + 0.03);
const drip = (a: number, l: number) => { const s = Math.sin(a) * 0.057, c = Math.cos(a) * 0.057; return U(0.008, tube([[s * 0.9, 0.425, c * 0.9], [s, 0.4 - l, c]], [0.017, 0.014], 0.006), at(ball(0.0185), [s, 0.4 - l, c])); };
export default weapon([0.25, 0.88, 0.25], 0.52, () => [
  HAFT.sword({ wood: '#4a3038', leather: '#7a2f2a' }).map((p) => ({ ...p })),
  { name: 'блюдце', n: U(0.006, at(prism(0.022, 0.075, 0.112, 18, 0.007), [0, 0.158, 0]), at(torus(0.112, 0.011), [0, 0.182, 0]), at(prism(0.05, 0.036, 0.062, 12, 0.008), [0, 0.18, 0])), ...gold, h: 0.0095, tris: 620 },
  mass('воск', U(0.012, at(prism(0.225, 0.058, 0.054, 16, 0.014), [0, 0.205, 0]), drip(0.4, 0.1), drip(1.9, 0.04), drip(3.1, 0.13), drip(4.4, 0.06), drip(5.5, 0.15)), '#f6e6c4', 760, { mat: 'plain', shine: 0.14, wear: 0.008 }),
  { name: 'фитиль', n: tube([[0, 0.42, 0], [0.004, 0.475, 0]], 0.009, 0.004), mat: 'cloth', col: '#33262c', h: 0.0075, tris: 70 },
  lit(flame(0.445, 0.22, 0.056), '#ff7a1e', 320, 0.6),
  lit(at(ball(0.03), [0.002, 0.492, 0]), '#ffe9a0', 60, 0.9),
]);
