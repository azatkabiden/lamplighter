// The Fan: the bow has two open red fans with golden spokes. The arrow passes between them.
import { node, smax, tube, U } from '../../kit/index.ts';
import { gold, lit } from '../melee/deck.ts';
import { bow } from './deck.ts';

const Y = 0.12, IN = 0.075, OUT = 0.315, FROM = 0.14, TO = 1.45, RIBS = 5, SPAN = TO - FROM;
const angle = (x: number, y: number): number => Math.atan2(y - Y, x);
const ray = (i: number, r: number, z = 0): [number, number, number] => { const a = FROM + (i / (RIBS - 1)) * SPAN; return [Math.cos(a) * r, Y + Math.sin(a) * r, z]; };
const sheet = (a: number, b: number, t: number) => node((x, y, z) => {
  const r = Math.hypot(x, y - Y), q = angle(x, y), fold = ((q - FROM) / SPAN) * (RIBS - 1) * 2, zig = Math.cos(fold * Math.PI) * 0.006 * (r / OUT);
  return smax(Math.max(a - r, r - b, (FROM - q) * r, (q - TO) * r), Math.abs(z - zig) - t, 0.009) * 0.7;
}, [0.17, Y + 0.17, 0], 0.27, 1.5);
export default bow([0.66, 1.33, 0.5], { wood: '#4a2430', leather: '#8f2b28', string: '#ffe0a8' }, () => [
  { name: 'fan', n: sheet(IN + 0.045, OUT - 0.03, 0.009), mat: 'plain', col: '#d3241e', h: 0.0085, tris: 480, wear: 0.012 },
  lit(sheet(OUT - 0.08, OUT - 0.045, 0.0145), '#ffb347', 240, 0.25),
  { name: 'lining', n: sheet(OUT - 0.038, OUT, 0.015), ...gold, h: 0.0085, tris: 260 },
  { name: 'spokes', n: U(0.003, ...Array.from({ length: RIBS }, (_, i) => tube([ray(i, 0.04), ray(i, 0.21), ray(i, OUT + 0.045)], [0.015, 0.0135, 0.009], 0.008))), ...gold, h: 0.0072, tris: 600 },
]);
