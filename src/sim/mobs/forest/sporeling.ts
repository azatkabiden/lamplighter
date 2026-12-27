import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Action, Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['sporeling.cloud'], ring = data.attacks['mother.ring'], { near } = data.foes.sporeling.numbers;
const puff = blow({ tag: row.id, base: row.damage, area: true }), seed = blow({ tag: ring.id, base: ring.damage, area: true });
const radius = row.warn!.r!;

/** The cloud hurts everyone but its releaser. */
function burst(s: Sim, me: Actor, act: Action | null): void {
  s.combat.strike(shape({ r: radius }), me.x, me.z, 0, puff, { source: me.id, team: 'none', x: me.x, z: me.z, swing: act?.swing, mul: act?.power, hits: [me.id] });
  s.emit('cue', { id: 'sporeling.cloud', actor: me.id, x: me.x, z: me.z, value: radius });
}

/** Sporeling and Spore Mother. A plain Sporeling bursts after releasing a cloud, an elite and the Mother just deflate. */
export const sporeling: Content = {
  mobs: {
    sporeling: {
      // The framework would stop it at the cloud edge where the hero is out of reach: it walks right up.
      think(s, me) {
        const t = s.ai.target(me), mind = s.w.mod.ai.minds[me.id];
        if (me.action || !t || !mind) return;
        const turn = mind.turn > s.w.time;
        if (turn && mind.sees && me.move.mode === 'to') me.move.stop = Math.min(me.move.stop, near * 0.8);
        // Doesn't inflate early: a one-tick refusal, keeps its queue slot.
        if (hypot(t.x - me.x, t.z - me.z) > near + 0.2) me.restUntil = Math.max(me.restUntil, s.w.time + 1e-3);
      },
      died(s, me, hit) {
        if (hit.blow.tag === row.id && hit.source === me.id) return;
        // Doesn't burst at once: the cloud shows the same 0.9 s.
        const hitAt = s.w.time + row.windup;
        s.addZone({ def: 'warn', owner: me.id, team: 'none', x: me.x, z: me.z, shape: { r: radius }, hitAt, until: hitAt + 0.3, blow: puff });
        s.after(row.windup, 'sporeling.cloud', { owner: me.id, x: me.x, z: me.z });
        s.emit('cue', { id: 'sporeling.swell', actor: me.id, x: me.x, z: me.z, value: row.windup });
      },
    },
    mother: { spawn(_s, me) { me.data.turn = 3; } },
  },
  timers: { 'sporeling.cloud': (s, t) => { s.emit('cue', { id: 'sporeling.cloud', actor: t.owner, x: t.x, z: t.z, value: radius }); } },
  attacks: {
    'sporeling.cloud': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!,
      touch(s, me, act) {
        burst(s, me, act);
        if (me.def === 'sporeling' && me.rank === 'plain') s.combat.kill(me, me.id, row.id);
      },
    },
    /** Ring of spores around the Mother: one falls where the hero stands, a meter gap between them. */
    'mother.ring': {
      windup: ring.windup, tail: ring.tail, seat: 'free',
      start(s, me, act) {
        const { spores, radius: r, distance } = ring.numbers, hitAt = s.w.time + act.windup, turn = atan2(act.z - me.z, act.x - me.x);
        for (let i = 0; i < spores; i++) {
          const a = turn + (i / spores) * TAU, x = me.x + cos(a) * distance, z = me.z + sin(a) * distance;
          s.addZone({ def: 'warn', owner: me.id, team: me.team, x, z, shape: { r }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: seed, mul: act.power });
          s.emit('cue', { id: 'mother.spore', actor: me.id, x, z, value: act.windup });
        }
      },
      touch() {},
    },
  },
};
