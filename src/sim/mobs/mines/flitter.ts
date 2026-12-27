import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { cos, sin, TAU } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['flitter.dive'];
/** Thrashes in light this many seconds, then tolerates it as long and may attack. Changes course every turn seconds. */
export const PANIC = { time: 1.8, brave: 2, turn: 0.22 };

/** Flitter: dives through the hero and goes behind them. In crystal or lantern light or marked with light it thrashes and doesn't attack. */
export const flitter: Content = {
  mobs: {
    flitter: {
      spawn(_s, me) { me.data.turn = 9; },
      think(s, me) {
        const d = me.data, now = s.w.time;
        if (me.action) return;
        if (now >= (d.braveUntil ?? 0) && (s.level.lit(me.x, me.z) || s.combat.has(me, 'light'))) {
          Object.assign(d, { panicUntil: now + PANIC.time, braveUntil: now + PANIC.time + PANIC.brave });
          s.emit('cue', { id: 'flitter.panic', actor: me.id, x: me.x, z: me.z, value: PANIC.time });
        }
        if (now >= (d.panicUntil ?? 0)) return;
        me.restUntil = Math.max(me.restUntil, now + 0.1);
        if (now >= (d.veerAt ?? 0)) { d.veerAt = now + PANIC.turn; d.veer = s.rnd('ai') * TAU; }
        Object.assign(me.move, { mode: 'dir', x: cos(d.veer), z: sin(d.veer), speed: 1, stop: 0 });
      },
    },
  },
  attacks: {
    'flitter.dive': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage }),
      windupStep(s, me, act) {
        // The hit falls mid-dive: that's when it passes the hero.
        const time = row.numbers.dash, len = row.warn!.len!;
        if (act.data.dive || act.windup - act.t > time / 2) return;
        act.data.dive = 1;
        s.nav.dash(me, me.x + cos(act.face) * len, me.z + sin(act.face) * len, time, true);
      },
    },
  },
};
