import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, clamp, cos, hypot, sin } from '../../../core/math.ts';
import type { Actor, Zone } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['candlesnuff.thread'], gust = data.attacks['candlesnuff.gust'], { every, shield, heal, elite, radius, targets, time } = data.foes.candlesnuff.numbers;
const share = (a: Actor): number => a.hp / a.maxHp;

/** Neighbors needing help: most wounded first. Does not help guardians and bosses. */
function wards(s: Sim, me: Actor): Actor[] {
  const near = s.near(me.x, me.z, radius).filter((a) => a.id !== me.id && a.team === me.team && a.layer === 'ground' && a.id !== s.w.hero.id && (a.rank === 'plain' || a.rank === 'elite'));
  const hurt = near.filter((a) => share(a) < 0.8);
  return (hurt.length ? hurt : near.filter((a) => a.shield <= 0)).sort((a, b) => share(a) - share(b) || a.id - b.id).slice(0, targets);
}

function stretch(z: Zone, me: Actor, to: Actor): void {
  z.x = me.x; z.z = me.z;
  z.face = atan2(to.z - me.z, to.x - me.x);
  z.shape.len = hypot(to.x - me.x, to.z - me.z);
}
const threads = (s: Sim, swing: number): Zone[] => s.w.zones.filter((z) => z.def === 'thread' && z.swing === swing && !z.dead);

/** Stays behind, once per 6 s draws up to three threads: heals the wounded, shields the whole. */
export const candlesnuff: Content = {
  mobs: {
    candlesnuff: {
      spawn(s, me) { me.data.near = 6; me.data.far = 9; me.data.next = s.w.time + 2; },
      think(s, me) {
        if (me.action) return;
        const t = s.ai.target(me);
        if (t && s.w.time >= Math.max(me.restUntil, me.data.gust ?? 0) && hypot(t.x - me.x, t.z - me.z) < gust.numbers.near && s.nav.sees(me, t) && s.ai.attack(me, gust.id)) { me.data.gust = s.w.time + gust.numbers.rest; return; }
        if (s.w.time < me.data.next) return;
        const list = wards(s, me);
        if (list.length && s.ai.attack(me, 'candlesnuff.thread', { x: list[0].x, z: list[0].z })) me.data.next = s.w.time + every;
      },
    },
  },
  attacks: {
    /** Approached point-blank: blows from the pole, barely wounding. */
    'candlesnuff.gust': { windup: gust.windup, tail: gust.tail, seat: gust.seat, warn: gust.warn!, blow: blow({ tag: gust.id, base: gust.damage, push: gust.numbers.push }) },
    'candlesnuff.thread': {
      windup: row.windup, tail: row.tail, seat: row.seat,
      start(s, me, act) {
        const list = wards(s, me), healing = list.some((a) => share(a) < 0.8) ? 1 : 0;
        const hitAt = s.w.time + act.windup;
        for (const a of list) stretch(s.addZone({ def: 'thread', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { kind: 'line', w: 0.2 }, hitAt, until: hitAt + 0.5, swing: act.swing, data: { to: a.id, heal: healing } }), me, a);
      },
      windupStep(s, me, act) { if (!threads(s, act.swing).length) s.ai.interrupt(me); },
      touch(s, _me, act) {
        for (const z of threads(s, act.swing)) {
          const a = s.actor(z.data.to);
          z.dead = true;
          if (!a || a.dead) continue;
          // An elite has three times the health: the whole share would be a wall.
          const k = a.maxHp * (a.rank === 'elite' ? elite : 1);
          if (z.data.heal) s.combat.heal(a, k * heal, 'other');
          else { s.combat.shield(a, k * shield, time); s.emit('shield', { target: a.id, amount: a.shield, broken: false }); }
        }
      },
    },
  },
  zones: {
    thread: {
      step(s, z) {
        const me = s.actor(z.owner), a = s.actor(z.data.to);
        if (!me || !a || a.dead) { z.dead = true; return; }
        stretch(z, me, a);
        // A flash tears a thread if it grazes it.
        for (const e of s.events) {
          if (e.type !== 'flash') continue;
          const c = cos(z.face), n = sin(z.face), t = clamp((e.x - z.x) * c + (e.z - z.z) * n, 0, z.shape.len);
          if (hypot(z.x + c * t - e.x, z.z + n * t - e.z) <= e.r) { z.dead = true; s.emit('cue', { id: 'candlesnuff.cut', actor: me.id, x: a.x, z: a.z, value: 0 }); }
        }
      },
      // The thread itself does not hit.
      hit() {},
    },
  },
};
