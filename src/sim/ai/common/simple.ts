import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, sin, turn } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const bite = data.attacks['shoroh.bite'], spit = data.attacks['plevun.spit'];

/** Прыжок-укус: последние 0,15 с замаха летит вперёд, но не дальше цели и не дальше 1,5 м. */
export const shoroh: Content = {
  mobs: { shoroh: {} },
  attacks: {
    'shoroh.bite': {
      windup: bite.windup, tail: bite.tail, seat: bite.seat, warn: bite.warn!, blow: blow({ tag: bite.id, base: bite.damage }),
      windupStep(s, me, act) {
        const t = s.ai.target(me);
        if (act.data.leap || act.windup - act.t > 0.15 || !t) return;
        act.data.leap = 1;
        const ahead = (t.x - me.x) * cos(act.face) + (t.z - me.z) * sin(act.face) - me.r - t.r, d = Math.min(bite.numbers.leap, ahead);
        if (d > 0.1) s.nav.dash(me, me.x + cos(act.face) * d, me.z + sin(act.face) * d, 0.13);
      },
    },
  },
};

const glob = blow({ tag: spit.id, kind: 'ranged', base: spit.damage });

/** Снаряд. Полоса на земле показывает, куда полетит: первые 60% замаха доводит прицел, потом направление не меняется. */
export const plevun: Content = {
  mobs: { plevun: {} },
  attacks: {
    'plevun.spit': {
      windup: spit.windup, tail: spit.tail, seat: spit.seat, warn: { kind: 'line', len: spit.numbers.range, w: 0.5 },
      windupStep(s, me, act, dt) {
        const t = s.ai.target(me);
        if (!t || act.t > act.windup * 0.6) return;
        const d = turn(act.face, atan2(t.z - me.z, t.x - me.x)), max = 3 * dt * me.tempo;
        me.face = act.face += Math.max(-max, Math.min(max, d));
      },
      touch(s, me, act) {
        s.ranged.fire({ def: 'spit', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: spit.numbers.speed, maxDist: Math.min(spit.numbers.range, s.w.env.shootRange), parry: true, swing: act.swing, mul: act.power, blow: glob });
      },
    },
  },
};
