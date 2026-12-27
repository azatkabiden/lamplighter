import type { Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, turn } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['mannequin.slam'], spin = data.attacks['mannequin.spin'], pincer = data.attacks['twins.pincer'];

/** How far the hero is turned away from it. */
const off = (s: Sim, a: Actor): number => { const h = s.hero.actor(); return Math.abs(turn(h.face, atan2(a.z - h.z, a.x - h.x))); };
/** Froze or woke: cue once per change. A frozen one isn't hungry: else others would forever yield it the way to the hero. */
function still(s: Sim, me: Actor, on: boolean): void {
  if (on) { me.move.mode = 'stay'; const mind = s.w.mod.ai.minds[me.id]; if (mind) mind.struckAt = s.w.time; }
  if (!!me.data.still === on) return;
  me.data.still = on ? 1 : 0;
  s.emit('cue', { id: on ? 'mannequin.freeze' : 'mannequin.wake', actor: me.id, x: me.x, z: me.z, value: 0.5 });
}

/** The Mannequin walks while unwatched. Finishes a started hit even under gaze. The Twins: the one the hero looks at more directly stands. */
export const mannequin: Content = {
  mobs: {
    mannequin: {
      spawn(_s, me) { me.data.turn = 7; },
      // Won't spin while watched: must wake for that.
      can: (_s, me, id) => id !== spin.id || !me.data.still,
      think(s, me) { if (!me.action && me.ai.state === 'chase') still(s, me, off(s, me) < data.foes.mannequin.numbers.view / 2 && s.nav.sees(s.hero.actor(), me)); },
    },
    twins: {
      together: [pincer.id],
      spawn(_s, me) { me.data.turn = 6; },
      think(s, me) {
        if (me.action) return;
        const twin = s.w.actors.find((a) => a !== me && !a.dead && (a.body || a.id) === (me.body || me.id)), mine = off(s, me);
        const on = mine < data.guards.twins.numbers.view / 2 && (!twin || mine < off(s, twin));
        me.data.own = on ? 1 : 0;
        still(s, me, on);
      },
    },
  },
  attacks: {
    'mannequin.slam': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 }) },
    'mannequin.spin': { windup: spin.windup, tail: spin.tail, seat: spin.seat, warn: spin.warn!, blow: blow({ tag: spin.id, base: spin.damage, heavy: spin.heavy, area: true, push: spin.numbers.push }) },
    'twins.pincer': { windup: pincer.windup, tail: pincer.tail, seat: 'free', warn: pincer.warn!, atTarget: true, blow: blow({ tag: pincer.id, base: pincer.damage, heavy: pincer.heavy, push: 1 }) },
  },
};
