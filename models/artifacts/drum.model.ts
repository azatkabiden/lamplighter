// Drum: hand-held, on a stick, with two beaters on cords.
import { at, ball, node, prism, smax, torus, tube, U } from '../kit/index.ts';
import { faced, band, gold, handle, held } from './kit.ts';
const flat = [Math.PI / 2, 0, 0] as const;
export default held([0.18, 0.71, 0.49], () => faced([
  handle(-0.17, 0.15), band(-0.165, 0.044),
  { name: 'shell', n: at(prism(0.14, 0.17, 0.17, 18, 0.008), [0, 0.31, -0.07], flat), mat: 'wood', col: '#b0382c', h: 0.0145, tris: 260 },
  { name: 'skins', n: at(prism(0.158, 0.152, 0.152, 20, 0.01), [0, 0.31, -0.079], flat), mat: 'horn', col: '#f0e0bd', h: 0.0145, tris: 240 },
  { name: 'hoops', n: U(0, [1, -1].map((s) => at(torus(0.166, 0.02), [0, 0.31, s * 0.068], flat))), ...gold, h: 0.0095, tris: 700 },
  { name: 'sign', n: U(0, [1, -1].map((s) => at(node((x, y, z) => { const r = Math.hypot(x, y), a = Math.atan2(y, x); return smax(r - 0.05 - 0.028 * Math.abs(Math.cos(a * 4)), Math.abs(z) - 0.008, 0.003) * 0.6; }, [0, 0, 0], 0.09), [0, 0.31, s * 0.078]))), mat: 'plain', col: '#e08a2c', h: 0.0095, tris: 260 },
  { name: 'beaters', n: U(0.004, ...[1, -1].flatMap((s) => [tube([[s * 0.16, 0.33, 0], [s * 0.2, 0.3, 0.01], [s * 0.215, 0.24, 0.02]], 0.0105), at(ball(0.03), [s * 0.218, 0.215, 0.02])])), mat: 'leather', col: '#6d4a30', h: 0.0095, tris: 260 },
]));
