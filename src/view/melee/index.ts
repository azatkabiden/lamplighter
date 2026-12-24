// Ближнее оружие: у каждого семейства обычный и редкий облик, хват и удары общие. Редкий светится, где у модели огонь.
import type { V3, ViewContent, WeaponLook } from '../stage/types.ts';

type Ink = NonNullable<WeaponLook['trail']>['ink'];
/** Лезвие для следа: ближний и дальний край в осях вещи. У тычка поперёк острия, иначе след был бы линией. */
const EDGE: Readonly<Record<string, readonly [V3, V3]>> = {
  sword: [[0, 0.35, 0], [0, 1, 0]], daggers: [[0, 0.14, 0], [0, 0.53, 0]], hammer: [[0, 0.5, 0], [0, 0.92, 0]], axe: [[0.1, 0.5, 0], [0.32, 0.76, 0]],
  spear: [[-0.08, 1.4, 0], [0.08, 1.78, 0]], scythe: [[0.12, 1.28, 0], [0.6, 1.16, 0]], gloves: [[0.14, -0.08, 0], [0.14, 0.08, 0]],
  // чаша на цепи: сцена сама ведёт след за ней
  censer: [[0, 0.7, 0], [0, 1, 0]],
};
/** Огонь редкой вещи: где и какой силы. */
const FIRE: Readonly<Record<string, readonly [V3, number]>> = { sword: [[0, 0.16, 0], 2.5], hammer: [[0, 0.7, 0], 5], axe: [[0.06, 0.62, 0], 2.5], spear: [[0, 1.36, 0], 2.5], scythe: [[0.06, 1.18, 0], 3.5], gloves: [[0.12, 0, 0], 2.5] };

function dressed(family: string, rare: boolean): WeaponLook {
  const model = `melee/${family}${rare ? '-rare' : ''}`, edge = EDGE[family], fire = rare ? FIRE[family] : undefined, ink: Ink = rare ? 'gold' : family === 'gloves' ? 'ember' : 'steel';
  return {
    model, family,
    ...(family === 'daggers' || family === 'gloves' ? { offhand: model } : {}),
    ...(edge ? { trail: { from: edge[0], to: edge[1], ink } } : {}),
    ...(fire ? { lamp: { at: fire[0], color: '#ff9a3c', power: fire[1], range: 2.6 } } : {}),
  };
}
const FAMILIES = ['sword', 'daggers', 'hammer', 'spear', 'scythe', 'axe', 'censer', 'gloves'];
export const look: ViewContent = { weapons: Object.fromEntries(FAMILIES.flatMap((f) => [[f, dressed(f, false)], [`${f}.rare`, dressed(f, true)]])) };
