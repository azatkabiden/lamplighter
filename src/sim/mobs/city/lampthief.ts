import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape } from '../../../core/make.ts';
import { atan2, hypot, turn } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['lampthief.strike'], toss = data.attacks['lampthief.toss'], snuff = data.attacks['lampthief.snuff'], sweep = data.attacks['sweeper.sweep'];
const { dark, damage } = data.foes.lampthief.numbers;
/** Notices fire within this many meters, snuffs no more often than once per this many seconds. Didn't get there in that long: gives up. */
const SEEK = { r: 14, every: 6, guard: 8, give: 5 };

/** Snuffs whatever is lit temporarily, and any lamps with windows. Leaves beacons, campfires and secret lanterns. */
const burning = (p: Prop): boolean => !p.dead && p.light > 0 && p.def !== 'deadlamp' && (p.until < FOREVER || /lamp|window/.test(p.def));
/** Snuff as if time ran out: the object knows how it goes out. */
function out(s: Sim, p: Prop): void {
  const own = s.reg.props[p.def]?.expire;
  p.until = FOREVER;
  if (own) own(s, p); else { p.light = 0; s.level.setProp(p, 'idle'); }
  p.light = 0;
  s.emit('cue', { id: 'lampthief.out', actor: 0, x: p.x, z: p.z, value: 0 });
}
function nearest(s: Sim, me: Actor): Prop | null {
  let best: Prop | null = null, d = SEEK.r;
  for (const p of s.w.props) { const at = hypot(p.x - me.x, p.z - me.z); if (at < d && burning(p)) { best = p; d = at; } }
  return best;
}
/** Walks to fire and snuffs. true: busy with this, no time to fight now. */
function hunt(s: Sim, me: Actor, every: number): boolean {
  const d = me.data, now = s.w.time, p = now >= (d.snuffAt ??= now + 1) ? nearest(s, me) : null;
  if (!p) { d.goUntil = 0; return false; }
  if (me.action) return true;
  d.goUntil ||= now + SEEK.give;
  if (hypot(p.x - me.x, p.z - me.z) > snuff.numbers.reach + p.r && now < d.goUntil) { Object.assign(me.move, { mode: 'to', x: p.x, z: p.z, stop: snuff.numbers.reach + p.r - 0.4, speed: 1 }); return true; }
  // Off screen or didn't arrive: another time.
  d.snuffAt = now + (hypot(p.x - me.x, p.z - me.z) <= snuff.numbers.reach + p.r && s.ai.attack(me, snuff.id, p) ? every : 3);
  d.goUntil = 0;
  return true;
}

/** In whose darkness it stands: a Lampthief nearby or swept darkness. No darkness in light. */
function gloomy(s: Sim, me: Actor): boolean {
  return s.w.zones.some((z) => {
    if (z.dead || z.owner === me.id || (z.def !== 'lampthief.dark' && z.def !== 'sweeper.dark')) return false;
    const at = hypot(me.x - z.x, me.z - z.z);
    return at <= z.shape.r && (z.shape.kind !== 'sector' || at < 1 || Math.abs(turn(z.face, atan2(me.z - z.z, me.x - z.x))) <= z.shape.arc / 2);
  }) && !s.level.lit(me.x, me.z);
}
/** Hangs a hit trait on neighbors in darkness. It checks where the owner stands itself. */
function shroud(s: Sim, z: { x: number; z: number; owner: number }, r: number): void {
  for (const a of s.near(z.x, z.z, r)) if (a.team === 'foe' && a.id !== z.owner && !a.perks.some((p) => p.id === 'lampthief.gloom')) s.addPerk(a, 'lampthief.gloom');
}

/** Lampthief and Street Sweeper: snuff world fires, foe fists hit harder in their darkness. The Sweeper also sweeps dark in an arc that snuffs all it covers. */
export const lampthief: Content = {
  mobs: {
    lampthief: {
      spawn(s, me) { me.data.gloom = s.addZone({ def: 'lampthief.dark', owner: me.id, team: 'none', x: me.x, z: me.z, follow: me.id, shape: shape({ r: dark }), until: FOREVER }).id; },
      think(s, me) { if (me.ai.state === 'chase') hunt(s, me, SEEK.every); },
    },
    sweeper: {
      spawn(_s, me) { me.data.turn = 3.2; },
      think(s, me) { me.data.own = hunt(s, me, SEEK.guard) ? 1 : 0; },
    },
  },
  perks: { 'lampthief.gloom': { dealing(s, me, _p, hit) { if (gloomy(s, me)) hit.mul *= 1 + damage; } } },
  attacks: {
    'lampthief.strike': { windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.5 }) },
    /** A dark lantern flies the second half of the windup and shatters in the circle. */
    'lampthief.toss': { windup: toss.windup, tail: toss.tail, seat: toss.seat, warn: toss.warn!, atTarget: true, blow: blow({ tag: toss.id, kind: 'ranged', base: toss.damage, area: true, push: 0.5 }) },
    'lampthief.snuff': {
      windup: snuff.windup, tail: snuff.tail, seat: 'free',
      touch(s, me, act) { for (const p of s.w.props) if (burning(p) && hypot(p.x - act.x, p.z - act.z) < 0.5 && hypot(p.x - me.x, p.z - me.z) <= snuff.numbers.reach + p.r + 0.5) out(s, p); },
    },
    'sweeper.sweep': {
      windup: sweep.windup, tail: sweep.tail, seat: 'free', warn: sweep.warn!, blow: blow({ tag: sweep.id, base: sweep.damage, heavy: sweep.heavy, area: true, push: 2 }),
      tailStep(s, me, act) {
        if (act.data.swept) return;
        act.data.swept = 1;
        const { r, arc } = sweep.warn!;
        s.addZone({ def: 'sweeper.dark', owner: me.id, team: 'none', x: me.x, z: me.z, face: act.face, shape: shape({ kind: 'sector', r: r!, arc: arc! }), until: s.w.time + sweep.numbers.dark });
        for (const p of s.w.props) if (burning(p) && hypot(p.x - me.x, p.z - me.z) < r! && Math.abs(turn(act.face, atan2(p.z - me.z, p.x - me.x))) < arc! / 2) out(s, p);
        s.emit('cue', { id: 'sweeper.dark', actor: 0, x: me.x, z: me.z, value: act.face });
      },
    },
  },
  zones: {
    'lampthief.dark': { step(s, z) { const me = s.actor(z.owner); if (!me || me.dead) z.dead = true; else shroud(s, z, dark); } },
    'sweeper.dark': { step(s, z) { shroud(s, z, z.shape.r); } },
  },
};
