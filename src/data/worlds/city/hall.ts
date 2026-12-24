import { cos, PI, sin } from '../../../core/math.ts';
import { piece } from '../format.ts';

const X = 20, Z = 16, R = 15.9, at = (a: number, r: number): string => `${(X + cos(a) * r).toFixed(1)},${(Z + sin(a) * r).toFixed(1)}`;
/** Стена по кругу; слева разрыв, куда входит коридор. */
const ring = Array.from({ length: 31 }, (_, i) => at(((-156 + i * 11.2) * PI) / 180, R)).join(' ');
/** Рёбра фонарной комнаты через 22,5°, лицом в зал. У входа ребра нет. */
const ribs = Array.from({ length: 16 }, (_, i) => i).filter((i) => i !== 8 && i !== 9).map((i) => `${at((i * PI) / 8, R)}@${i * 22.5 + 180}`).join(' ');
/** За стеной пусто: пропасть полосами по 2 м вокруг круга. */
const drop = Array.from({ length: 16 }, (_, i) => i * 2).flatMap((z) => {
  const dz = Math.max(0, Math.abs(z + 1 - Z) - 1), w = Math.floor(X - Math.sqrt(Math.max(0, (R + 0.3) * (R + 0.3) - dz * dz)));
  return w < 1 ? [] : [...(z >= 7 && z < 17 ? [] : [`pit 0,${z} ${w},2`]), `pit ${40 - w},${z} ${w},2`];
});

/** Зал фонарей на вершине башни: место под бой с Гасильщиком. Круг 30 м чист, по краю рёбра фонарной комнаты, восемь ламп, за стеклом город далеко внизу. */
export const hall = piece('city', {
  id: 'city.hall', role: 'arena', size: [40, 32], exits: 'w2',
  map: Array<string>(16).fill(''),
  walls: [`${ring} 1`, '0.6,8.4 5.6,8.4 1', '0.6,15.6 4.2,15.6 1'],
  grounds: drop,
  spots: ['boss 20,16', 'beacon 29,9'],
  layouts: [['prop 28.5,21.7 22.0,26.0 14.3,24.5 10.0,18.0 11.5,10.3 18.0,6.0 25.7,7.5 30.0,14.0 city.lamp solid r=0.6', 'decor 20,16 city.hall-floor', 'decor 20,16 city.mosaic', `decor ${ribs} city.rib`]],
});
