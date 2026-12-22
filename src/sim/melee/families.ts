import type { Content } from '../../core/api.ts';
import { atan2, hypot, turn } from '../../core/math.ts';
import type { Actor, Hit } from '../../core/types.ts';
import { data } from '../../data/index.ts';

const { daggers, scythe, axe } = data.melee;
/** Особенность действует только на сам удар, а не на эхо и взрывы. */
const own = (id: string, hit: Hit): boolean => hit.blow.tag === id && !hit.secondary;
const gap = (hit: Hit, target: Actor): number => hypot(target.x - hit.x, target.z - hit.z);

/**
 * Особенности семейств, которым мало строки таблицы. Остальные целиком в числах: третий удар меча шире, круг молота,
 * линия копья, топор на месте (walk 0), тление кадила (statuses удара).
 */
export const families: Content = {
  perks: {
    'family.daggers': {
      dealing(s, _me, _perk, hit, target) {
        if (!own('daggers', hit)) return;
        // Угол от спины цели до того, кто бьёт.
        const behind = Math.abs(turn(target.face, atan2(target.z - hit.z, target.x - hit.x))) <= daggers.numbers.backArc / 2;
        if (behind || s.combat.has(target, 'stun')) hit.cond += daggers.numbers.bonus;
      },
    },
    'family.scythe': {
      dealing(_s, me, _perk, hit, target) {
        const reach = me.action?.data.reach;
        if (own('scythe', hit) && reach && gap(hit, target) >= reach - scythe.numbers.edge) hit.cond += scythe.numbers.bonus;
      },
    },
    'family.axe': {
      dealing(_s, _me, _perk, hit, target) {
        if (own('axe', hit) && target.weight === 'heavy' && gap(hit, target) > axe.numbers.from) hit.cond += axe.numbers.bonus;
      },
    },
  },
};
