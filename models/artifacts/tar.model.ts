// Бочонок смолы: за пробку, из-под крышки потёки.
import { at, ell, node, smax, U } from '../kit/index.ts';
import { bands, handle, held, iron, wood } from './kit.ts';
export default held([0.35, 0.63, 0.35], () => [
  handle(-0.15, 0.13, { mat: 'wood', col: '#a87b4a' }),
  { name: 'бочонок', n: at(node((x, y, z) => { const a = Math.atan2(z, x) * 9, r = 0.165 - 0.7 * y * y + 0.004 * Math.abs(Math.sin(a / 2)); return smax(Math.hypot(x, z) - r, Math.abs(y) - 0.165, 0.012) * 0.8; }, [0, 0, 0], 0.25), [0, -0.3, 0]), ...wood, h: 0.0145, tris: 460 },
  bands([[-0.2, 0.163], [-0.4, 0.163]], iron, 0.014),
  { name: 'смола', n: U(0.02, at(ell(0.12, 0.022, 0.12), [0, -0.135, 0]), ...[[0.4, 0.16], [2.2, 0.11], [3.6, 0.19], [5.1, 0.12]].map(([a, l]) => at(ell(0.032, l / 2, 0.022), [Math.cos(a) * 0.158, -0.145 - l / 2, Math.sin(a) * 0.158], [0, Math.PI / 2 - a, 0]))), mat: 'gem', col: '#2c2030', h: 0.0125, tris: 460 },
]);
