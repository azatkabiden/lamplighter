// Волчок-приманка: расписной, на толстом стержне. Он же крутится на земле.
import { at, ball, cone, prism, U } from '../kit/index.ts';
import { band, bands, gold, handle, held, iron } from './kit.ts';
export default held([0.42, 0.65, 0.42], () => [
  handle(-0.15, 0.13), { name: 'шишечка', n: at(ball(0.055), [0, 0.15, 0]), ...gold, h: 0.013, tris: 130 },
  { name: 'плечо', n: at(prism(0.09, 0.2, 0.06, 14, 0.012), [0, -0.22, 0]), mat: 'wood', col: '#c4402e', h: 0.014, tris: 220 },
  { name: 'брюхо', n: at(prism(0.17, 0.045, 0.2, 14, 0.012), [0, -0.385, 0]), mat: 'wood', col: '#2f7f8c', h: 0.014, tris: 240 },
  { name: 'жало', n: cone([0, -0.37, 0], [0, -0.43, 0], 0.035, 0.014), ...iron, h: 0.01, tris: 80 },
  bands([[-0.215, 0.198], [-0.31, 0.135]], gold, 0.013), band(-0.135, 0.056),
  { name: 'глазки', n: U(0, [0, 1, 2, 3, 4, 5].map((i) => at(ball(0.026), [Math.cos(i * 1.047) * 0.128, -0.172, Math.sin(i * 1.047) * 0.128]))), mat: 'gem', col: '#ffd45e', shine: 0.35, h: 0.011, tris: 240 },
]);
