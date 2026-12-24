import type { Content, Sim } from '../../../core/api.ts';
import { data } from '../../../data/index.ts';
import { jam, strand } from '../common/rescue.ts';
import { CAGE, cage, crew, hang } from './cage.ts';
import { cart, points, signal } from './carts.ts';
import { crystal } from './crystals.ts';
import { singer, stepSongs, tune } from './singers.ts';

/** Темно: видно на sight м вокруг героя и на свету. */
function darken(s: Sim): void {
  const { env } = s.w;
  env.dark = true;
  env.sight = Math.min(env.sight, data.worlds.mines.numbers.sight);
}

/**
 * Кристальные штольни. Всё держится на местах карты, поэтому работает в любом куске, и в Бездне тоже.
 *   prop x,z mines.crystal solid r=0.8       кристалл: от удара светит 12 с
 *   prop x,z mines.cart solid r=0.9          вагонетка на земле rail (и .ore, .gem): едет прямо, пока рельсы не кончатся, и назад
 *   prop x,z mines.signal r=0.3              её лампа, рядом с путём: зелёная перед поездкой, E пускает сразу
 *   prop x,z mines.switch r=0.4, prop x,z mines.fork   рычаг и стрелка на рельсах: включена — вагонетка сворачивает на боковую ветку rail
 *   prop x,z mines.cavein solid r=2.3        завал в конце ветки: вагонетка его пробивает, проход свободен
 *   platform x,z cage a w=4 d=4, path x,z a n=1…3   клеть: у каждой точки бой, дальше едет, когда все повержены
 *   prop x,z mines.rescue solid r=1.3        клеть Искры; место rescue не дальше 8 м от неё
 *   prop x,z mines.singer.0 solid r=0.6 … mines.singer.3   поющие кристаллы одного куска
 *       мелодия открывает block x,z w=4 mines.song-gate (короткий путь) и дверь тайника куска
 */
export const content: Content = {
  levels: { mines: { start(s) { darken(s); hang(s); strand(s, 'mines.rescue'); tune(s); }, step: stepSongs } },
  platforms: { [CAGE]: cage },
  timers: { 'mines.crew': crew },
  props: {
    'mines.crystal': crystal, 'mines.rescue': jam('mines.lift'),
    'mines.cart': cart, 'mines.cart.ore': cart, 'mines.cart.gem': cart, 'mines.signal': signal, 'mines.switch': points,
    'mines.singer.0': singer, 'mines.singer.1': singer, 'mines.singer.2': singer, 'mines.singer.3': singer,
  },
};
