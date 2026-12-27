import type { Content } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { cos, hypot, sin } from '../../../core/math.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['tadpole.leap'], { land } = data.foes.tadpole.numbers;
/** Closer than this is one school; circling distance, m. */
const SHOAL = 9, RING = 3.2;

/** Tadpole: twice as slow on land, lively in water. The school circles the hero one way, like fish. */
export const tadpole: Content = {
  mobs: {
    tadpole: {
      spawn(s, me) { s.addPerk(me, 'tadpole.land'); },
      // The framework says wait and circle. The school does it at full speed and all the leader's way.
      think(s, me) {
        const t = s.ai.target(me), m = me.move;
        if (!t || m.mode !== 'dir') return;
        const head = s.w.actors.find((a) => a.def === me.def && !a.dead && s.w.mod.ai.minds[a.id] && hypot(a.x - me.x, a.z - me.z) < SHOAL) ?? me;
        if (head === me && m.stuck > 0.3) me.data.side = -(me.data.side ?? 1);
        const side = head.data.side ?? 1, dx = me.x - t.x, dz = me.z - t.z, d = hypot(dx, dz) || 1;
        const pull = Math.max(-1, Math.min(1, RING + 0.6 * (me.id % 3) - d)), x = -dz * side + dx * pull, z = dx * side + dz * pull, len = hypot(x, z) || 1;
        Object.assign(m, { x: x / len, z: z / len, speed: 1 });
      },
    },
  },
  perks: { 'tadpole.land': { mods(s, me, _p, m) { if (me.layer === 'ground' && s.nav.ground(me.x, me.z) !== 'shallow') m.move += land - 1; } } },
  attacks: {
    'tadpole.leap': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage }),
      // The jump ends right in the bite: no farther than the target, not to overshoot.
      windupStep(s, me, act) {
        const t = s.ai.target(me), time = act.windup * 0.4;
        if (act.data.leap || act.windup - act.t > time) return;
        act.data.leap = 1;
        const gap = t ? hypot(t.x - me.x, t.z - me.z) - me.r - t.r - 0.2 : row.numbers.leap, d = Math.max(0, Math.min(row.numbers.leap, gap));
        if (d > 0.05) s.nav.dash(me, me.x + cos(act.face) * d, me.z + sin(act.face) * d, time);
      },
    },
  },
};
