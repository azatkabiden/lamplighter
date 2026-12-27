import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['bushling.lunge'], spin = data.attacks['bushling.spin'], { reach } = data.foes.bushling.numbers;
/** Closer than this a sleeping bush trembles and cracks its eyes, once per this many seconds. */
export const RUSTLE = { near: 7.5, every: 1.3 };
/** Neighbors raised the alarm: lies in ambush this many more seconds, then comes out itself. */
export const PATIENCE = 8;

/** Poses as a bush: waits in place, gives itself away by trembling leaves and eyes, leaps 4 m and lands right into a hit. */
export const bushling: Content = {
  mobs: { bushling: { spawn(s, me) { me.ai.state = 'sleep'; me.data.notice = reach; s.addPerk(me, 'bushling.ambush'); } } },
  perks: {
    'bushling.ambush': {
      step(s, me, p) {
        // Returned home: a bush again, doesn't wander.
        if (me.ai.state === 'idle') { me.ai.state = 'sleep'; me.move.mode = 'stay'; }
        if (me.ai.state !== 'sleep') { p.data.called = 0; return; }
        const mind = s.w.mod.ai.minds[me.id];
        if (mind?.alertAt && !p.data.called) { p.data.called = 1; mind.alertAt = s.w.time + PATIENCE; }
        if ((p.data.at ?? 0) > s.w.time) return;
        const h = s.hero.actor();
        if (hypot(h.x - me.x, h.z - me.z) > RUSTLE.near) return;
        p.data.at = s.w.time + RUSTLE.every;
        s.emit('cue', { id: 'bushling.rustle', actor: me.id, x: me.x, z: me.z, value: 0.7 });
      },
    },
  },
  attacks: {
    'bushling.spin': { windup: spin.windup, tail: spin.tail, seat: spin.seat, warn: spin.warn!, blow: blow({ tag: spin.id, base: spin.damage, push: 1 }) },
    'bushling.lunge': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.8 }),
      windupStep(s, me, act) {
        const t = s.ai.target(me);
        if (act.data.leap || act.windup - act.t > row.numbers.dash) return;
        act.data.leap = 1;
        // No farther than the target while still on the line. Stepped aside: flies the whole strip and exposes its back.
        const c = cos(act.face), n = sin(act.face), dx = t ? t.x - me.x : 0, dz = t ? t.z - me.z : 0, ahead = dx * c + dz * n;
        const inWay = t && ahead > 0 && Math.abs(dz * c - dx * n) < row.warn!.w! / 2 + t.r, d = Math.min(row.warn!.len!, inWay ? ahead - me.r - t.r : 99);
        if (d > 0.1) s.nav.dash(me, me.x + c * d, me.z + n * d, row.numbers.dash);
      },
    },
  },
};
