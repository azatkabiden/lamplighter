import type { Content } from '../../../core/api.ts';
import { jam, strand } from '../common/rescue.ts';
import { avalanche, pile } from './avalanche.ts';
import { GONDOLA, gondola } from './gondola.ts';
import { DOOR, iceDoor, mirror, setMirrors } from './mirrors.ts';
import { blast, brazier, EMBER, ember, startStorm, stepStorm } from './storm.ts';

/**
 * Снежный перевал. Всё держится на местах карты, поэтому работает в любом куске, и в Бездне тоже. Числа после @ это взгляд в градусах: 0 вправо, 90 вниз по рисунку.
 * Весь мир, меток не нужно: порыв метели раз в 20–30 с на 3 с толкает всех, на открытом месте копится холод. За стеной или постройкой с подветренной стороны холода нет.
 *   prop x,z pass.brazier solid r=0.7        жаровня: E 1 с, вспышка или огонь зажигают её насовсем; в 4 м снимает холод, оружие горит ещё 8 с. По 2–3 на кусок, у дороги
 *   prop x,z pass.vane r=0.3                 вымпел: рвётся за 2,5 с до порыва. По 1–2 на кусок, чтобы один был виден всегда
 *   земля ice ('*' на карте)                 скользко: разгон и остановка 0,5 с, всем
 * 4-1:
 *   platform x,z gondola a w=4 d=4, path x,z a n=1   вагончик над пропастью ('o'): встал и поехал, всю дорогу лезут враги. Точек пути сколько угодно, 45 с на весь путь
 *   prop x,z pass.rescue solid r=1.5         кабинка Тихона в сугробе; место rescue не дальше 8 м от неё
 * 4-2:
 *   prop x,z@90 pass.avalanche w=24 run=26   лавина. Точка у верхнего края склона посередине, взгляд вниз по склону, w ширина склона, run сколько катится, м.
 *       Герой ступил на склон: вал идёт каждые 8 с, всего 40 с. Спасает любая стена или постройка не дальше 3,5 м выше по склону: block x,z@90 w=4.4 d=2 pass.refuge.
 *       Укрытия шахматкой, между соседними 6–10 м; первое не дальше 8 м от входа на склон. Внизу и по бокам склона нужен обход без лавины
 * 4-3:
 *   prop x,z@ pass.telescope solid r=1       телескоп: из него бьёт луч в ближайшее зеркало, которое он видит
 *   prop x,z pass.mirror solid r=0.8         зеркало, ровно 3. E или удар поворачивает его на следующую цель: другое зеркало или дверь.
 *       По прямой без стен должны видеть друг друга: телескоп и первое, соседние зеркала, последнее и дверь. Между ними не дальше 18 м. Дверь видит только последнее
 *   block x,z w=4 d=0.8 pass.ice-door        ледяная дверь: луч топит её 3 с. За ней короткий путь или награда, не единственная дорога
 */
export const content: Content = {
  levels: { pass: { start(s) { startStorm(s); gondola.moor(s); strand(s, 'pass.rescue'); pile(s); setMirrors(s); }, step(s) { stepStorm(s); gondola.ashore(s); } } },
  platforms: { [GONDOLA]: gondola.behaviour },
  timers: { 'pass.climb': gondola.climb, 'pass.gust': blast },
  perks: { [EMBER]: ember },
  props: { 'pass.brazier': brazier, 'pass.rescue': jam('pass.cabin'), 'pass.avalanche': avalanche, 'pass.mirror': mirror, [DOOR]: iceDoor },
};
