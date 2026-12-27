// Ice Bell: handle in the fist, skirt of ice, frost along the edge.
import { at, ball, ell, node, prism, smax, sub, U } from '../kit/index.ts';
import { bands, handle, held, iron, K } from './kit.ts';
export default held([0.37, 0.63, 0.38], () => [
  handle(-0.13, 0.12, { mat: 'wood', col: K.wood }), { name: 'pommel', n: at(ball(0.052), [0, 0.135, 0]), ...iron, h: 0.012, tris: 120 },
  { name: 'bell', n: at(sub(0.008, node((x, y, z) => { const t = Math.min(1, Math.max(0, -y / 0.26)), r = 0.085 + 0.045 * t + 0.055 * t ** 5; return smax(Math.hypot(x, z) - r, Math.abs(y + 0.13) - 0.13, 0.02) * 0.8; }, [0, -0.13, 0], 0.24), at(ell(0.125, 0.16, 0.125), [0, -0.29, 0])), [0, -0.13, 0]), mat: 'gem', col: '#7cc8ee', shine: 0.1, h: 0.0125, tris: 640 },
  { name: 'tongue', n: U(0.004, at(prism(0.18, 0.016, 0.016, 6, 0.004), [0, -0.38, 0]), at(ball(0.045), [0, -0.4, 0])), ...iron, h: 0.012, tris: 150 },
  bands([[-0.135, 0.075], [-0.3, 0.131]], iron, 0.013),
  { name: 'rime', n: U(0, [0, 1, 2, 3, 4, 5, 6].map((i) => at(ell(0.026, 0.05, 0.026), [Math.cos(i * 0.898) * 0.168, -0.38, Math.sin(i * 0.898) * 0.168]))), mat: 'gem', col: '#c4e6f8', shine: 0.05, h: 0.0095, tris: 420 },
]);
