// Редкий кинжал: клинок-пламя волной, гарда полумесяцем, камень в пяте.
import { at, fell, tube, U } from '../kit/index.ts';
import { dark, ember, gold, jewel, outline, plate, pommel, collar, shaft, slab, weapon } from './parts.ts';

const w = outline([[0.16, 0.064], [0.26, 0.05], [0.4, 0.05], [0.6, 0.002]]), bend = (y: number): number => 0.022 * Math.sin((y - 0.16) * 19);
export default weapon([0.26, 0.86, 0.12], 0.42, () => [
  shaft(-0.15, 0.16, -0.14, 0.12, { leather: '#7a2f2a' }), pommel(-0.165, gold, 0.052), collar(0.12, gold),
  { name: 'клинок', n: plate((x, y) => Math.max(Math.abs(x - bend(y)) - w(y), 0.15 - y, y - 0.6) * 0.86, [0, 0.37, 0], 0.27, 0.02, 0.032), ...dark, col: '#66718f', h: 0.008, tris: 780, wear: 0.022 },
  ember(slab((x, y) => Math.max(Math.abs(x - bend(y)) - 0.0115, 0.25 - y, y - 0.47) * 0.9, [0, 0.38, 0], 0.16, 0.0255, 0.002), 220),
  { name: 'гарда', n: U(0.014, ...[1, -1].map((s) => tube([[s * 0.02, 0.155, 0], [s * 0.085, 0.165, 0], [s * 0.115, 0.225, 0]], [0.03, 0.023, 0.007], 0.01)), at(fell(0.052, 0.04, 0.046, 18, 0.01, 2), [0, 0.158, 0])), ...gold, h: 0.0085, tris: 420 },
  jewel(0, 0.16, 0.042, 0.021),
]);
