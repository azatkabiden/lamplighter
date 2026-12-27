// Jar of Thunder: held by the neck, a blue storm and lightning inside.
import { at, ball, ell, node, prism, smax, U } from '../kit/index.ts';
import { bands, handle, held, iron } from './kit.ts';
export default held([0.31, 0.6, 0.31], () => [
  handle(-0.14, 0.1, { mat: 'leather', col: '#5b4a6e' }), { name: 'lid', n: U(0.004, at(prism(0.05, 0.066, 0.058, 10, 0.008), [0, 0.095, 0]), at(ball(0.026), [0, 0.16, 0])), ...iron, h: 0.011, tris: 200 },
  { name: 'thunderstorm', n: at(ell(0.15, 0.145, 0.15), [0, -0.265, 0]), mat: 'gem', col: '#3d5fc4', shine: 0.25, h: 0.017, tris: 300 },
  { name: 'lightning', n: U(0, [0, 2.094, 4.189].map((a) => at(node((x, y, z) => { const q = Math.abs(y) - 0.095, bend = y > 0.02 ? 0.03 : y > -0.03 ? 0.03 - (0.02 - y) * 1.2 : -0.03, w = 0.026 - Math.max(0, -y) * 0.12; return smax(smax(Math.abs(x - bend + y * 0.5) - w, q, 0.004), Math.abs(z) - 0.02, 0.004) * 0.7; }, [0, 0, 0], 0.13), [Math.sin(a) * 0.14, -0.26, Math.cos(a) * 0.14], [0, a, 0]))), mat: 'gem', col: '#fff0a0', shine: 1, h: 0.0105, tris: 330 },
  bands([[-0.14, 0.06], [0.09, 0.052], [-0.4, 0.075]], iron, 0.014),
]);
