import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../../core/math.ts';
import type { Actor, Vec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const blink = data.attacks['shade.blink'], B = blink.numbers, stab = blow({ tag: blink.id, base: blink.damage, push: 0.5 });
const row = data.attacks['shade.strike'], { delay } = data.foes.shade.numbers;
/** Repeats a roll if the hero is within this many meters. Then hits if it reaches: the breather after the last hit is shorter, but there. */
const NEAR = 9;
/** In light it doesn't see the hero this many seconds, and no fight in its piece: goes home. */
const GIVE = 6;
const BREATH = 0.5;

/** Turns from straight behind the hero: behind, then sideways. */
const SIDES = [0, 1, -1, 1.7, -1.7];
/** Where to rise: behind or beside, in shadow, no wall between spot, hero and the Shade. null: nowhere. */
function behind(s: Sim, me: Actor, t: Actor): Vec | null {
  const from = atan2(t.z - me.z, t.x - me.x);
  for (const turn of SIDES) {
    const a = from + turn * (me.id % 2 ? 1 : -1), x = t.x + cos(a) * B.back, z = t.z + sin(a) * B.back;
    if (s.nav.free(x, z, me.r) && !s.level.lit(x, z) && s.nav.ray(x, z, t.x, t.z, true) === 1 && s.nav.ray(me.x, me.z, x, z, true) === 1) return { x, z };
  }
  return null;
}

/** Shade: rolls where the hero rolled and hits. Freezes in any world light: the hero's lantern doesn't count. */
export const shade: Content = {
  mobs: {
    shade: {
      can(s, me, id) { const t = s.ai.target(me); return id !== blink.id || (!me.data.lit && !!t && !!behind(s, me, t)); },
      spawn(s, me) { me.data.turn = 8; s.addPerk(me, 'shade.light'); },
      think(s, me) {
        const h = s.hero.actor(), d = me.data, t = s.ai.target(me), mind = s.w.mod.ai.minds[me.id];
        if (!d.lit || (t && s.nav.sees(me, t))) d.seen = s.w.time;
        if (d.lit) {
          me.move.mode = 'stay';
          // Not hungry: else others would forever yield it the way. Hero went behind bars: doesn't wait forever, but doesn't go home mid-fight.
          if (mind) mind.struckAt = s.w.time;
          if (s.w.time - d.seen > GIVE && !s.ai.besieged(me)) { me.ai.state = 'home'; me.ai.since = s.w.time; }
          return;
        }
        if (!h.data.roll) d.saw = 0;
        else if (!d.saw && h.drive?.mode === 'dash') {
          d.saw = 1;
          const { x, z, x0, z0, time } = h.drive;
          if (!me.action && t === h && me.ai.state === 'chase' && hypot(h.x - me.x, h.z - me.z) < NEAR) s.after(delay - h.drive.t, 'shade.roll', { owner: me.id, x: x - x0, z: z - z0, data: { time } });
        }
        const now = s.w.time;
        if (me.action) d.strikeAt = now + BREATH;
        if (!d.eager || me.action || me.drive || now < (d.strikeAt ?? 0)) return;
        d.eager = 0;
        if (t && hypot(t.x - me.x, t.z - me.z) <= row.warn!.r! + t.r && s.nav.sees(me, t)) { me.restUntil = Math.min(me.restUntil, s.w.time); s.ai.attack(me, row.id); }
      },
    },
  },
  perks: {
    'shade.light': {
      step(s, me) {
        const lit = s.level.lit(me.x, me.z) ? 1 : 0;
        if (lit && !me.data.lit) {
          s.ai.interrupt(me);
          s.emit('cue', { id: 'shade.fade', actor: me.id, x: me.x, z: me.z, value: 0 });
        }
        me.data.lit = lit;
        if (lit) me.restUntil = Math.max(me.restUntil, s.w.time + 0.3);
      },
    },
  },
  timers: {
    'shade.roll'(s, t) {
      const me = s.actor(t.owner);
      if (!me || me.dead || me.action || me.tempo === 0 || me.data.lit) return;
      s.nav.dash(me, me.x + t.x, me.z + t.z, t.data.time, true);
      me.data.eager = 1;
      s.emit('cue', { id: 'shade.roll', actor: me.id, x: me.x + t.x, z: me.z + t.z, value: t.data.time });
    },
  },
  attacks: {
    'shade.strike': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage }) },
    /** Sinks into a puddle, and the strip lies at once from where it'll rise, through the hero. */
    'shade.blink': {
      windup: blink.windup, tail: blink.tail, seat: blink.seat,
      start(s, me, act) {
        const prey = s.ai.target(me), t = prey ?? act, at = (prey && behind(s, me, prey)) ?? { x: me.x, z: me.z }, face = atan2(t.z - at.z, t.x - at.x), hitAt = s.w.time + act.windup;
        Object.assign(act.data, { x: at.x, z: at.z, face });
        s.addZone({ def: 'warn', owner: me.id, team: me.team, x: at.x, z: at.z, face, shape: blink.warn!, hitAt, until: hitAt + 0.3, swing: act.swing, blow: stab, mul: act.power });
        s.emit('cue', { id: 'shade.mark', actor: 0, x: at.x, z: at.z, value: act.windup });
      },
      windupStep(s, me, act) {
        const left = act.windup - act.t;
        if (act.data.gone || left > B.slide) return;
        act.data.gone = 1;
        s.nav.dash(me, act.data.x, act.data.z, Math.max(0.05, left - 0.05), true);
        me.face = act.face = act.data.face;
      },
      touch() {},
    },
  },
};
