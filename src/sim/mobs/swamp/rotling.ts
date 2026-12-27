import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { hypot } from '../../../core/math.ts';
import type { Zone } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['rotling.puddle'], slap = data.attacks['rotling.slap'], N = row.numbers, r = row.warn!.r!;
/** Puddle tick, s. Burns this many seconds. */
const EVERY = 0.5, BURN = 3;
const splash = blow({ tag: row.id, base: row.damage, element: 'poison', area: true });
const pool = blow({ tag: 'rotling.pool', kind: 'zone', element: 'poison', base: N.puddle * EVERY, statuses: [status({ id: 'poison' })] });
const flame = blow({ tag: 'rotling.fire', kind: 'zone', element: 'fire', base: N.puddle * EVERY, area: true, statuses: [status({ id: 'fire' })] });
const air = blow({ tag: 'rotling.glob', base: 0 });

/** Poison flares and burns everyone, own side too. A neighboring puddle catches from it. */
function ignite(s: Sim, z: Zone): void {
  if (z.dead || z.def !== 'rotling.pool') return;
  Object.assign(z, { def: 'rotling.fire', blow: flame, team: 'none', from: s.w.time, until: s.w.time + BURN, nextTick: s.w.time + EVERY });
  s.emit('cue', { id: 'rotling.fire', actor: 0, x: z.x, z: z.z, value: r });
}

/** Rotling: a rot ball flies half a second, the circle shows from windup start. The puddle poisons, and burns from fire. */
export const rotling: Content = {
  mobs: { rotling: {} },
  attacks: {
    /** Hero near: slams rotten palms on the ground, splashes poison. */
    'rotling.slap': { windup: slap.windup, tail: slap.tail, seat: slap.seat, warn: slap.warn!, blow: blow({ tag: slap.id, base: slap.damage, element: 'poison', area: true, push: slap.numbers.push, statuses: [status({ id: 'poison' })] }) },
    'rotling.puddle': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, atTarget: true,
      windupStep(s, me, act) {
        if (act.data.thrown || act.windup - act.t > N.flight) return;
        act.data.thrown = 1;
        // A thrown ball can't be stopped: the warning lives apart from the windup, on the world clock.
        const old = s.zone(act.zone), hitAt = s.w.time + N.flight;
        if (old) old.dead = true;
        s.addZone({ def: 'warn', owner: me.id, team: me.team, x: act.x, z: act.z, shape: { r }, from: old?.from ?? s.w.time, hitAt, until: hitAt + 0.3, blow: splash, mul: act.power });
        s.ranged.fire({ def: 'rotling.glob', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed: 1, total: N.flight, tx: act.x, tz: act.z, blow: air });
        s.after(N.flight, 'rotling.land', { owner: me.id, x: act.x, z: act.z, data: { mul: act.power } });
      },
      touch() {},
    },
  },
  timers: {
    'rotling.land'(s, t) {
      const z = s.addZone({ def: 'rotling.pool', owner: t.owner, team: 'foe', x: t.x, z: t.z, shape: shape({ r }), every: EVERY, nextTick: s.w.time + EVERY, until: s.w.time + N.time, blow: pool, mul: t.data.mul });
      z.data.prop = s.level.prop('rotling.pool', t.x, t.z, { r, data: { zone: z.id } }).id;
      s.emit('cue', { id: 'rotling.splash', actor: t.owner, x: t.x, z: t.z, value: r });
    },
  },
  shots: { 'rotling.glob': {} },
  zones: {
    'rotling.pool': {
      step(s, z) { if (s.near(z.x, z.z, r).some((a) => s.combat.has(a, 'fire'))) ignite(s, z); },
      end(s, z) { const p = s.prop(z.data.prop); if (p) p.dead = true; },
    },
    'rotling.fire': {
      step(s, z) { for (const o of s.w.zones) if (o.def === 'rotling.pool' && hypot(o.x - z.x, o.z - z.z) < 2 * r) ignite(s, o); },
      end(s, z) { const p = s.prop(z.data.prop); if (p) p.dead = true; },
    },
  },
  // Zones don't hear hits: an object at the same spot catches the fire.
  props: {
    'rotling.pool': {
      hit(s, p, hit) {
        const z = s.zone(p.data.zone);
        if (z && (hit.blow.element === 'fire' || hit.blow.statuses.some((it) => it.id === 'fire'))) ignite(s, z);
      },
    },
  },
};
