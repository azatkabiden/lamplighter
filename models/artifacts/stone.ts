// The Warm Stone itself: the same in the hand and on the ground.
import { fell, tube, U, type Part, type Sdf, type V3 } from '../kit/index.ts';

const body = fell(0.155, 0.125, 0.14, 18, 0.025, 4);
export const pebble = (put: (n: Sdf) => Sdf): Part => ({ name: 'stone', n: put(body), mat: 'stone', col: '#8d6f63', h: 0.0155, tris: 320 });
/** Surface point toward (latitude, longitude). */
const skin = (up: number, a: number): V3 => { const d = [Math.cos(up) * Math.sin(a), Math.sin(up), Math.cos(up) * Math.cos(a)]; let r = 0.2; for (let k = 0; k < 30; k++) r -= body.f(d[0] * r, d[1] * r, d[2] * r) * 0.9; return d.map((v) => v * r); };
/** Glowing veins: polylines over the surface from the crown down. */
export const cracks = (put: (n: Sdf) => Sdf): Part => ({
  name: 'veins', n: put(U(0.004, [0, 1, 2, 3, 4].map((i) => { const a = i * 1.257; return tube([skin(1.25, a), skin(0.8, a + 0.3), skin(0.4, a - 0.12), skin(0, a + 0.25), skin(-0.45, a)], [0.013, 0.017, 0.017, 0.016, 0.01]); }))),
  mat: 'gem', col: '#ff8a2e', shine: 0.55, h: 0.0095, tris: 640,
});
