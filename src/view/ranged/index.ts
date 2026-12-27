// Ranged weapons: family has common and rare looks, grip and shot shared. Bow in left hand, the rest in right. Also projectiles in flight.
import { combat } from '../fx/book/combat.ts';
import type { V3, ViewContent, WeaponLook } from '../stage/types.ts';

/** Item's flame: where, what and how strong, for common and rare. The wand stone always burns. */
const FIRE: Readonly<Record<string, readonly [V3, string, number, number]>> = {
  wand: [[0, 0.475, 0], '#8fd3ff', 2.5, 4], bow: [[0, 0.2, 0], '#ff9a3c', 0, 2.5], crossbow: [[0.08, 0.3, 0], '#ff9a3c', 0, 2.5], disc: [[0, 0, 0.19], '#ffb45c', 1.4, 3],
};
function dressed(family: string, rare: boolean): WeaponLook {
  const model = `ranged/${family}${rare ? '-rare' : ''}`, f = FIRE[family], power = f ? f[rare ? 3 : 2] : 0;
  return { ...(family === 'bow' ? { model: null, offhand: model } : { model }), family, ...(power ? { lamp: { at: f[0], color: f[1], power, range: 2.6 } } : {}) };
}
const { 'bow.drawn': DRAWN, sling: BOMB, 'ricochet-bomb': SPLIT } = combat.shots!;
/** Flight height and arc of models, m: as in src/view/stage/shots.ts. */
const HIGH = 1.05, ARC = 2;
const FAMILIES = ['bow', 'crossbow', 'sling', 'wand', 'disc'];
export const look: ViewContent = {
  weapons: Object.fromEntries(FAMILIES.flatMap((f) => [[f, dressed(f, false)], [`${f}.rare`, dressed(f, true)]])),
  // from camera height the projectile is small, so in flight it's a quarter bigger than in hand
  shots: {
    bow: { model: 'ranged/arrow', scale: 1.25 }, crossbow: { model: 'ranged/bolt', scale: 1.25 },
    sling: { model: 'ranged/bomb', scale: 1.35, spin: { how: 'tumble', speed: 1.6 } },
    disc: { model: 'ranged/disc-shot', scale: 1.25, spin: { how: 'flat', speed: 3.2 } },
    'ricochet-bomb': { model: 'ranged/bomb', scale: 0.9, spin: { how: 'tumble', speed: 2.4 } },
  },
  // projectile is now visible itself: the effect keeps tail and sparks, without bright head, at model's height and arc
  fx: [{ shots: {
    bow: { ink: 'steel', tail: 1.5, width: 0.09, y: HIGH }, crossbow: { ink: 'ember', tail: 0.85, width: 0.07, y: HIGH }, disc: { ink: 'gold', tail: 0.95, width: 0.3, y: HIGH },
    'bow.drawn': { ...DRAWN, y: HIGH }, sling: { ...BOMB, head: undefined, arc: ARC }, 'ricochet-bomb': { ...SPLIT, head: undefined, arc: ARC },
  } }],
};
