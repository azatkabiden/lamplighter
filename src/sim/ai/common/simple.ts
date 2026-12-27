import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, turn } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const bite = data.attacks['rustle.bite'], pounce = data.attacks['rustle.leap'], spit = data.attacks['spitter.spit'], fan = data.attacks['spitter.fan'], shove = data.attacks['spitter.shove'];

/** Leap bite: the last 0.15 s of windup flies forward, but not past the target and no more than 1.5 m. */
export const rustle: Content = {
  mobs: { rustle: {} },
  attacks: {
    'rustle.bite': {
      windup: bite.windup, tail: bite.tail, seat: bite.seat, warn: bite.warn!, blow: blow({ tag: bite.id, base: bite.damage }),
      windupStep(s, me, act) {
        const t = s.ai.target(me);
        if (act.data.leap || act.windup - act.t > 0.15 || !t) return;
        act.data.leap = 1;
        const ahead = (t.x - me.x) * cos(act.face) + (t.z - me.z) * sin(act.face) - me.r - t.r, d = Math.min(bite.numbers.leap, ahead);
        if (d > 0.1) s.nav.dash(me, me.x + cos(act.face) * d, me.z + sin(act.face) * d, 0.13);
      },
    },
    /** Jump from above: the circle lies where the hero was at windup start, the last dash seconds flies there over heads. */
    'rustle.leap': {
      windup: pounce.windup, tail: pounce.tail, seat: pounce.seat, warn: pounce.warn!, atTarget: true, blow: blow({ tag: pounce.id, base: pounce.damage }),
      windupStep(s, me, act) {
        if (act.data.leap || act.windup - act.t > pounce.numbers.dash) return;
        act.data.leap = 1;
        const t = s.ai.target(me), dx = act.x - me.x, dz = act.z - me.z, far = hypot(dx, dz) || 1;
        // Hero did not leave: lands before them, not on them.
        const k = Math.max(0, far - (t && hypot(t.x - act.x, t.z - act.z) < me.r + t.r ? me.r + t.r : 0)) / far;
        s.nav.dash(me, me.x + dx * k, me.z + dz * k, pounce.numbers.dash, true);
      },
    },
  },
};

const glob = blow({ tag: spit.id, kind: 'ranged', base: spit.damage }), slow = blow({ tag: fan.id, kind: 'ranged', base: fan.damage });
/** Angles of fan spits from straight: middle first. */
const RAYS = [0, 1, -1].map((k) => k * fan.numbers.spread);

/** Projectile. The ground strip shows where it will fly: the first 60% of windup adjusts aim, then direction is fixed. */
export const spitter: Content = {
  mobs: { spitter: {} },
  attacks: {
    'spitter.spit': {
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
    /** Three slow spits in a fan. The strips lie from windup start and do not move: you can stand between them. */
    'spitter.fan': {
      windup: fan.windup, tail: fan.tail, seat: fan.seat, warn: { kind: 'line', len: fan.numbers.range, w: 0.5 },
      start(s, me, act) {
        const hitAt = s.w.time + act.windup;
        for (const turn of RAYS.slice(1)) s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, shape: { kind: 'line', len: fan.numbers.range, w: 0.5 }, hitAt, until: hitAt + 0.1, swing: act.swing });
      },
      touch(s, me, act) {
        for (const turn of RAYS) s.ranged.fire({ def: 'spit', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face + turn, speed: fan.numbers.speed, maxDist: Math.min(fan.numbers.range, s.w.env.shootRange), parry: true, swing: act.swing, mul: act.power, blow: slow });
      },
    },
    /** Hero point-blank: shoves with the belly and hops back. */
    'spitter.shove': {
      windup: shove.windup, tail: shove.tail, seat: shove.seat, warn: shove.warn!, blow: blow({ tag: shove.id, base: shove.damage, push: shove.numbers.push }),
      tailStep(s, me, act) {
        if (act.data.back) return;
        act.data.back = 1;
        s.nav.dash(me, me.x - cos(act.face) * shove.numbers.back, me.z - sin(act.face) * shove.numbers.back, 0.25);
      },
    },
  },
};
