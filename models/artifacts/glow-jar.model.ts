// Банка светлячков: за горло, крышка из тряпицы, внутри зелёно-золотой рой.
import { at, ball, node, prism, smax, U } from '../kit/index.ts';
import { bands, gold, handle, held } from './kit.ts';
const flies = [[0.1, -0.19, 0.095], [-0.115, -0.24, 0.075], [0.02, -0.3, 0.142], [0.135, -0.3, -0.03], [-0.13, -0.33, -0.05], [-0.03, -0.2, -0.135], [0.06, -0.35, -0.12]] as const;
export default held([0.31, 0.55, 0.32], () => [
  handle(-0.15, 0.08, { mat: 'gem', col: '#a8d8b8' }),
  { name: 'тряпица', n: U(0.01, at(prism(0.055, 0.072, 0.05, 10, 0.012), [0, 0.085, 0]), at(node((x, y, z) => { const a = Math.atan2(z, x), r = 0.066 + 0.012 * Math.cos(a * 7); return smax(Math.hypot(x, z) - r - (0.02 - y) * 0.3, Math.abs(y) - 0.022, 0.006) * 0.7; }, [0, 0, 0], 0.11), [0, 0.085, 0])), mat: 'cloth', col: '#c4402e', h: 0.0115, tris: 320 },
  { name: 'банка', n: at(prism(0.27, 0.142, 0.13, 16, 0.045), [0, -0.415, 0]), mat: 'gem', col: '#5fae72', shine: 0.12, h: 0.0165, tris: 340 },
  { name: 'светлячки', n: U(0, flies.map((p) => at(ball(0.024), p))), mat: 'gem', col: '#fff08a', shine: 1, h: 0.0105, tris: 340 },
  bands([[-0.15, 0.075], [0.075, 0.066]], gold, 0.012), 
]);
