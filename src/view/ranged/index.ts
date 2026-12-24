// Дальнее оружие: у семейства обычный и редкий облик, хват и выстрел общие. Лук в левой руке, остальное в правой. Здесь же снаряды в полёте.
import { combat } from '../fx/book/combat.ts';
import type { V3, ViewContent, WeaponLook } from '../stage/types.ts';

/** Огонь вещи: где, какой и какой силы, у обычной и редкой. Камень жезла горит всегда. */
const FIRE: Readonly<Record<string, readonly [V3, string, number, number]>> = {
  wand: [[0, 0.475, 0], '#8fd3ff', 2.5, 4], bow: [[0, 0.2, 0], '#ff9a3c', 0, 2.5], crossbow: [[0.08, 0.3, 0], '#ff9a3c', 0, 2.5], disc: [[0, 0, 0.19], '#ffb45c', 1.4, 3],
};
function dressed(family: string, rare: boolean): WeaponLook {
  const model = `ranged/${family}${rare ? '-rare' : ''}`, f = FIRE[family], power = f ? f[rare ? 3 : 2] : 0;
  return { ...(family === 'bow' ? { model: null, offhand: model } : { model }), family, ...(power ? { lamp: { at: f[0], color: f[1], power, range: 2.6 } } : {}) };
}
const { 'bow.drawn': DRAWN, sling: BOMB, 'ricochet-bomb': SPLIT } = combat.shots!;
/** Высота полёта и дуга моделей, м: как в src/view/stage/shots.ts. */
const HIGH = 1.05, ARC = 2;
const FAMILIES = ['bow', 'crossbow', 'sling', 'wand', 'disc'];
export const look: ViewContent = {
  weapons: Object.fromEntries(FAMILIES.flatMap((f) => [[f, dressed(f, false)], [`${f}.rare`, dressed(f, true)]])),
  // с высоты камеры снаряд мелок, поэтому в полёте он на четверть крупнее, чем в руке
  shots: {
    bow: { model: 'ranged/arrow', scale: 1.25 }, crossbow: { model: 'ranged/bolt', scale: 1.25 },
    sling: { model: 'ranged/bomb', scale: 1.35, spin: { how: 'tumble', speed: 1.6 } },
    disc: { model: 'ranged/disc-shot', scale: 1.25, spin: { how: 'flat', speed: 3.2 } },
    'ricochet-bomb': { model: 'ranged/bomb', scale: 0.9, spin: { how: 'tumble', speed: 2.4 } },
  },
  // снаряд теперь виден сам: от эффекта остаются хвост и искры, без светлой головки, на высоте и дуге модели
  fx: [{ shots: {
    bow: { ink: 'steel', tail: 1.5, width: 0.09, y: HIGH }, crossbow: { ink: 'ember', tail: 0.85, width: 0.07, y: HIGH }, disc: { ink: 'gold', tail: 0.95, width: 0.3, y: HIGH },
    'bow.drawn': { ...DRAWN, y: HIGH }, sling: { ...BOMB, head: undefined, arc: ARC }, 'ricochet-bomb': { ...SPLIT, head: undefined, arc: ARC },
  } }],
};
