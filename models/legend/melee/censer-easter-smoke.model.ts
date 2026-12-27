// Easter Smoke: an Easter egg bowl. A red egg in white waves and golden dots, smoke comes through flower-shaped slits.
import { hex, node, sub, TAU, torus, U } from '../../kit/index.ts';
import { at, base, ell, flail, gold, lit } from './deck.ts';

const red = hex('#c23a34'), white = hex('#f4e6cc'), blue = hex('#2f6f7c'), yellow = hex('#f0b23c'), C = 0.155;
/** Egg: sharp end toward the chain, blunt end down. */
const radius = (v: number): number => { const t = v / 0.158; return Math.abs(t) >= 1 ? 0 : 0.142 * Math.sqrt(1 - t * t) * (1 + 0.13 * t); };
const egg = (o = 0) => node((x, y, z) => (Math.hypot(x, z) - radius((y - C) / (1 + o * 6)) - o) * 0.72, [0, C, 0], 0.18);
const holes = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * TAU; return at(ell(0.034, 0.034, 0.07), [Math.sin(a) * 0.14, C, Math.cos(a) * 0.14], [0, a, 0]); });
const belts = [-0.078, 0.078].map((v) => at(torus(radius(v) + 0.002, 0.01, 0.009, 0.004), [0, C + v, 0]));
export default flail([0.3, 1.27, 0.3], { wood: '#6a3a2a', leather: '#b0402f' }, gold, (on) => [
  lit(on(at(ell(0.108, 0.115, 0.108), [0, C, 0])), '#ffb765', 260, 0.34),
  { name: 'easter egg', n: on(sub(0.006, egg(), ...holes)), mat: 'horn', h: 0.0095, tris: 2300, wear: 0.012, cull: false,
    col: (x, y, z) => {
      const h = y - base - C, a = Math.atan2(x, z);
      // white flowers around the slits, a white wave on red, golden dots at the ends
      const near = Math.abs(((a / TAU) * 6 + 6.5) % 1 - 0.5) * (TAU / 6) * 0.142, petal = Math.hypot(near, h);
      if (petal < 0.046 + 0.007 * Math.cos(Math.atan2(h, near) * 6)) return white;
      if (Math.abs(h) < 0.068) return blue;
      if (Math.abs(Math.abs(h) - 0.108 - 0.008 * Math.sin(a * 9)) < 0.0075) return white;
      return Math.abs(h) > 0.128 ? yellow : red;
    } },
  { name: 'bands', n: on(U(0, ...belts)), ...gold, h: 0.0085, tris: 460 },
]);
