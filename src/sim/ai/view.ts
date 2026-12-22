import type { Sim } from '../../core/api.ts';
import type { Actor } from '../../core/types.ts';

/**
 * Где враг заведомо виден игроку, в метрах от героя: за этой границей атаку не начинают.
 * Счёт по камере F2-0: наклон 34,6°, поле зрения 36,5°, 21,2 м до героя в центре кадра, экран 16:10.
 * Видно 8,3 м к игроку, 11,2 м вбок на линии героя, у нижнего края вбок меньше, вверх больше 20 м.
 * Из этого вычтены сдвиг к курсору 1,5 м и полметра на тело. Камера изменилась (T22): менять только здесь.
 */
export const VIEW = { up: 14, down: 6, side: 9, /** Сужение вбок на метр к игроку. */ narrow: 0.43 };

const sideAt = (dz: number): number => VIEW.side - VIEW.narrow * Math.max(0, dz);

export function inView(s: Sim, x: number, z: number): boolean {
  const h = s.hero.actor(), dz = z - h.z;
  return dz >= -VIEW.up && dz <= VIEW.down && Math.abs(x - h.x) <= sideAt(dz);
}

/** Наоборот, где враг может оказаться в кадре: с тем же запасом наружу и на экране 16:9. Здесь прячутся и появляются только за стеной. */
const EDGE = { up: 24, down: 10.5, side: 14.5, /** Вдаль видно шире, на метр. */ widen: 0.5 };
export function mayShow(s: Sim, x: number, z: number): boolean {
  const h = s.hero.actor(), dz = z - h.z;
  return dz >= -EDGE.up && dz <= EDGE.down && Math.abs(x - h.x) <= EDGE.side + EDGE.widen * Math.max(0, -dz);
}

/** Глаз камеры над полом и позади героя (к игроку). Числа из src/view/camera, совпадение проверяет тест. */
export const EYE = { up: 12.954, back: 17.475 };
/** Верх сплошной стены и пояс врага: ниже пояса закрыт, значит спрятан. */
const WALL = 1.7, BELT = 0.6;
/** Видит ли игрок это место: оно в кадре, и луч от пояса к камере не упирается в стену, пока не поднялся над ней. */
export function watched(s: Sim, x: number, z: number): boolean {
  if (!mayShow(s, x, z)) return false;
  const h = s.hero.actor(), k = (WALL - BELT) / (EYE.up - BELT);
  return s.nav.ray(x, z, x + (h.x - x) * k, z + (h.z + EYE.back - z) * k, false) === 1;
}

/** Ближайшее видимое место для me. */
export function intoView(s: Sim, me: Actor): { x: number; z: number } {
  const h = s.hero.actor(), dz = Math.max(0.5 - VIEW.up, Math.min(VIEW.down - 0.5, me.z - h.z)), side = sideAt(dz) - 0.5;
  return { x: h.x + Math.max(-side, Math.min(side, me.x - h.x)), z: h.z + dz };
}
