import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Action, Actor, Zone } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['blizzard.field'], r = row.warn!.r!, { every, stacks, time, rest } = row.numbers;
const cold = data.attacks['blizzard.icicles'], I = cold.numbers, icicle = blow({ tag: cold.id, kind: 'ranged', element: cold.element, base: cold.damage, area: true });
const frost = blow({ tag: row.id, kind: 'zone', element: row.element, base: row.damage, statuses: [status({ id: 'cold', stacks })] });
/** Opens the field when the hero is this many meters away. Fallen this far behind: closes it itself. Doesn't come closer than STOP but drifts around: else it covers the hero from its own side. */
const OPEN = 6.5, FAR = 13, STOP = 3.2;

const fieldOf = (s: Sim, me: Actor): Zone | null => (me.data.field ? s.zone(me.data.field) : null);
function calm(s: Sim, me: Actor): void {
  const z = fieldOf(s, me);
  me.data.field = 0;
  if (!z || z.dead) return;
  z.dead = true;
  me.data.openAt = me.data.calmAt = s.w.time + rest;
  s.emit('cue', { id: 'blizzard.calm', actor: 0, x: me.x, z: me.z, value: r });
}

/** An older field already freezes the hero: one cold however many Blizzards flock. */
const covered = (s: Sim, z: Zone): boolean => { const h = s.hero.actor(); return s.w.zones.some((o) => o.def === row.id && !o.dead && o.id < z.id && hypot(o.x - h.x, o.z - h.z) <= r + h.r); };

/** Neighbor's field: nearby ones breathe together, or one's windows would be closed by another. */
const mate = (s: Sim, me: Actor): Zone | undefined => s.w.zones.find((o) => o.def === row.id && !o.dead && o.owner !== me.id && hypot(o.x - me.x, o.z - me.z) <= 2 * r);

/** Icicle shows falling this many seconds. */
const FALL = 0.25;
/** Time for the next: the circle goes where the hero will be if they don't turn. Windup broken: the rest won't fall. */
function rain(s: Sim, me: Actor, act: Action): void {
  const n = act.data.n ?? 0, t = s.ai.target(me);
  if (!t || n >= I.count || act.t < n * I.gap) return;
  act.data.n = n + 1;
  const hitAt = s.w.time + act.windup, lead = n ? I.lead : 0, x = t.x + t.vx * lead, z = t.z + t.vz * lead;
  const zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x, z, shape: { r: I.r }, hitAt, until: hitAt + 0.3, swing: act.swing, blow: icicle, mul: act.power }).id;
  s.after(act.windup - FALL, 'blizzard.fall', { owner: me.id, x, z, data: { zone } });
}

/** Drifts slowly toward the hero, around them when near. */
function drift(s: Sim, me: Actor, t: Actor, d: number): void {
  const speed = data.foes.blizzard.numbers.drift, side = (me.data.side ??= me.id % 2 ? 1 : -1);
  // Blocked: drifts the other way.
  if (d <= STOP && me.move.stuck > 0.4) { me.data.side = -side; me.move.stuck = 0; }
  if (d > STOP) Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: STOP - 0.2, speed });
  else Object.assign(me.move, { mode: 'dir', x: ((me.z - t.z) / (d || 1)) * side, z: ((t.x - me.x) / (d || 1)) * side, stop: 0, speed });
}

/** Blizzard: drops three icicles from afar, up close opens a cold field for time seconds and drifts slowly to the hero, then rests rest seconds: the window to hit. Stun and freeze end the field early. */
export const blizzard: Content = {
  mobs: {
    blizzard: {
      think(s, me) {
        const t = s.ai.target(me);
        if (me.action || !t || me.ai.state !== 'chase') return;
        const d = hypot(t.x - me.x, t.z - me.z);
        if (fieldOf(s, me)) {
          if (d > FAR) calm(s, me);
          drift(s, me, t, d);
        } else if (s.w.time < (me.data.openAt ?? 0)) {
          // Field gone: stands near the hero, or a standing hit won't reach it. After icicles the field isn't allowed yet, but it drifts.
          if (d <= STOP) { if (s.w.time < (me.data.calmAt ?? 0)) me.move.mode = 'stay'; else drift(s, me, t, d); }
        } else if (d > I.from) {
          // Neighbors have different first timings: they don't pelt in unison.
          me.data.iceAt ??= s.w.time + I.rest * 0.4 * ((me.id * 0.618) % 1);
          if (d <= I.to && s.w.time >= Math.max(me.restUntil, me.data.iceAt) && s.nav.sees(me, t) && s.ai.attack(me, cold.id)) { me.data.iceAt = s.w.time + I.rest; me.data.openAt = s.w.time + I.pause; }
        } else if (d <= OPEN && s.nav.sees(me, t) && (mate(s, me)?.data.end ?? FOREVER) > s.w.time + time / 2) s.ai.attack(me, row.id);
      },
      died: calm,
    },
  },
  attacks: {
    'blizzard.icicles': { windup: cold.windup, tail: cold.tail, seat: cold.seat, start: rain, windupStep: rain, tailStep: rain, touch() {} },
    'blizzard.field': {
      windup: row.windup, tail: row.tail, seat: 'free', warn: row.warn!,
      touch(s, me, act) {
        calm(s, me);
        const end = mate(s, me)?.data.end ?? s.w.time + time;
        me.data.field = s.addZone({ def: row.id, owner: me.id, team: me.team, x: me.x, z: me.z, follow: me.id, shape: shape({ r }), every, nextTick: s.w.time, until: FOREVER, blow: frost, mul: act.power, data: { end } }).id;
      },
    },
  },
  timers: { 'blizzard.fall'(s, t) { const z = s.zone(t.data.zone); if (!z || z.dead) return; s.emit('cue', { id: 'blizzard.icicle', actor: 0, x: t.x, z: t.z, value: FALL }); /* the icicle itself: visual only, the circle hits */ s.addZone({ def: 'blizzard.icicle', owner: t.owner, team: z.team, x: t.x, z: t.z, shape: { r: 0.3 }, until: s.w.time + FALL }); } },
  zones: {
    'blizzard.field': {
      step(s, z) {
        const me = s.actor(z.owner);
        if (!me || me.dead) z.dead = true;
        else if (me.tempo === 0 || s.w.time >= z.data.end || me.ai.state === 'home' || me.ai.state === 'scatter') calm(s, me);
        else if (covered(s, z)) z.nextTick = s.w.time + every;
      },
    },
  },
};
