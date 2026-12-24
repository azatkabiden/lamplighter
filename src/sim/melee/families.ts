import type { Content } from '../../core/api.ts';
import { atan2, hypot, turn } from '../../core/math.ts';
import type { Actor, Hit } from '../../core/types.ts';
import { data } from '../../data/index.ts';

const { daggers, scythe, axe } = data.melee, { crossbow, sling: bomb } = data.ranged;
/** Особенность действует только на сам удар, а не на эхо и взрывы. */
const own = (id: string, hit: Hit): boolean => hit.blow.tag === id && !hit.secondary;
const gap = (hit: Hit, target: Actor): number => hypot(target.x - hit.x, target.z - hit.z);

/**
 * Особенности семейств, которым мало строки таблицы. Остальные целиком в числах: третий удар меча шире, круг молота,
 * линия копья, топор на месте (walk 0), тление кадила (statuses удара). Здесь же осколки арбалета и край взрыва пращи.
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
      // Стоит под ударами, поэтому держит их лучше.
      taking(_s, me, _perk, hit) { if (me.action?.id === 'axe' && hit.blow.kind !== 'status') hit.mul *= 1 - axe.numbers.steady; },
      dealing(_s, _me, _perk, hit, target) {
        if (own('axe', hit) && target.weight === 'heavy' && gap(hit, target) > axe.numbers.from) hit.cond += axe.numbers.bonus;
      },
    },
    'family.crossbow': {
      // Третий болт очереди: осколки достают тех, кто стоит рядом с раненым.
      shotHit(s, me, _perk, shot, target) {
        if (!shot.data.splash || shot.def !== 'crossbow' || shot.blow.secondary) return;
        shot.data.splash = 0;
        for (const a of s.near(target.x, target.z, crossbow.numbers.splash)) {
          if (a.id === target.id || shot.hits.includes(a.id) || !s.combat.canHit(me.team, a, shot.blow)) continue;
          s.combat.hit(a, shot.blow, { source: me.id, team: me.team, x: target.x, z: target.z, via: shot.id, swing: shot.swing, mul: shot.mul * crossbow.numbers.share, secondary: true, ...(shot.grown ? { grown: shot.grown, add: shot.add } : null) });
        }
      },
    },
    'family.sling': {
      // Осколки и отскоки взрываются по тому же правилу: у каждого свой радиус.
      dealing(s, _me, _perk, hit, target) {
        if (hit.blow.tag !== 'bomb' || !hit.via) return;
        const shot = s.w.shots.find((it) => it.id === hit.via), area = shot?.data.area;
        if (area && gap(hit, target) - target.r > area * bomb.numbers.core) hit.mul *= bomb.numbers.edge;
      },
    },
  },
};
