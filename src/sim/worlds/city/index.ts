import type { Content } from '../../../core/api.ts';
import { hand } from './hand.ts';
import { ignat, IGNAT } from './ignat.ts';
import { crew, portal, raise } from './portals.ts';
import { TRAM, tram, tramLight } from './tram.ts';
import { ECHO, haunt, SHADOW, shadow, pane } from './windows.ts';

/**
 * Город погасших окон. Всё держится на местах карты, поэтому работает в любом куске, и в Бездне тоже. Числа после @ это взгляд в градусах: 0 вправо, 90 вниз по рисунку.
 * Весь мир, меток не нужно: живая тень через 1,5 с повторяет последний удар серии героя на том же месте и ранит только его. В свете окна тени нет, а враги бьют на 15% слабее.
 *   prop x,z@90 city.window r=0.5            окно спиной к стене, лицом во двор: E 1 с или вспышка, горит 20 с, свет 5 м. По 2–4 на кусок
 * 5-1:
 *   platform x,z tram a w=6 d=2.8, path x,z a n=1   трамвай на земле rail во весь путь. Стоит, пока темно; зажёг свет и встал — поехал, по дороге лезут враги. 40 с на весь путь.
 *       Вдоль пути по 2 м с каждой стороны без стен и построек; рельсы только прямые, вдоль w
 *   prop x,z city.tram-light r=0.5           его свет: у каждой остановки, не дальше 6 м от неё и не на рельсах
 * 5-2:
 *   prop x,z@0 city.hand r=0.6               стрелка часов, ось в точке, длина 7 м. Раз в 6 с метёт четверть площади, полоса видна за 1,5 с, сбивает всех.
 *       Вокруг круг 8 м без стен и предметов; decor city.plaza в той же точке
 * 5-3:
 *   prop x,z@90 city.portal.forest r=1.2, … .swamp, .mines, .pass   рамы прежних миров, все четыре в одном куске, перед каждой 4 м пусто.
 *       Горит одна: подошёл — вышли враги её мира. Повержены — рама гаснет, загорается следующая
 *   block x,z w=4 d=0.8 city.tower-gate      ворота: открываются, когда погасли все рамы куска. За ними награда или короткий путь, не единственная дорога
 *   prop x,z city.ignat r=0.4                Игнат наверху винтовой лестницы, в той же точке, что block city.stairs, в одном куске с рамами. Говорит дважды и уходит;
 *       в Бездне и когда он уже живёт в лагере, его нет
 */
export const content: Content = {
  levels: { city: { start(s) { tram.moor(s); raise(s); }, step(s) { haunt(s); tram.ashore(s); } } },
  platforms: { [TRAM]: tram.behaviour },
  timers: { 'city.climb': tram.climb, 'city.crew': crew },
  perks: { [SHADOW]: shadow },
  zones: { [ECHO]: {} },
  props: { 'city.window': pane, 'city.tram-light': tramLight, 'city.hand': hand, [IGNAT]: ignat, 'city.portal.forest': portal, 'city.portal.swamp': portal, 'city.portal.mines': portal, 'city.portal.pass': portal },
};
