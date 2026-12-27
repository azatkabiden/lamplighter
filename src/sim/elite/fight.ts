import type { Content, Sim } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../core/math.ts';
import { range } from '../../core/rng.ts';
import type { Actor, Id } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { FOES } from '../../data/rules.ts';
import { foeOf, isBig } from './common.ts';

const N = Object.fromEntries(Object.values(data.elites).map((e) => [e.id, e.numbers]));
const { fast, thrower, vampire, teleport, magnet, mirror } = N, trail = N['fire-trail'], light = N['light-shield'];

/** Not in the table: first time not at once, fire tick. */
const FIRST = 2, TICK = 0.5, EPS = 1e-6;

const ball = blow({ tag: 'elite.throw', kind: 'ranged', base: thrower.damage, area: true });
const fire = blow({ tag: 'elite.fire-trail', kind: 'zone', element: 'fire', base: trail.damage * TICK });

/** No more than two shooters at once, the thrower counts with them. */
const crowded = (s: Sim): boolean =>
  s.w.actors.filter((a) => a.team === 'foe' && !a.dead && a.action && (a.action.id === ball.tag || s.reg.attacks[a.action.id]?.seat === 'ranged')).length >= FOES.seats.ranged;

/** New spot near the target: visible, reachable in a straight line and not where it stood. */
function landing(s: Sim, me: Actor, t: Actor): { x: number; z: number } | null {
  for (let i = 0; i < 10; i++) {
    const a = s.rnd('ai') * TAU, d = range(s.w.rng.ai, me.r + t.r + 1.5, teleport.distance), x = t.x + cos(a) * d, z = t.z + sin(a) * d;
    if (hypot(x - me.x, z - me.z) > 3 && s.nav.free(x, z, me.r) && s.nav.ray(x, z, t.x, t.z, true) === 1) return { x, z };
  }
  return null;
}

export const fight: Content = {
  perks: {
    'elite.fast': { mods: (_s, _me, _p, m) => { m.move += fast.rate; m.attackSpeed += fast.rate; } },
    // The module's step hands the bonus to neighbors: their mods are gathered after the leader's hooks.
    'elite.leader': {},
    'elite.fire-trail': {
      step(s, me, p) {
        const d = p.data;
        if (!foeOf(s, me)) { d.on = 0; return; }
        const gone = d.on ? hypot(me.x - d.x, me.z - d.z) : 9;
        if (gone < 1) return;
        // Farther means teleport or return: no strip.
        if (gone < 2.5) s.addZone({ def: 'elite.fire', owner: me.id, team: me.team, x: d.x, z: d.z, face: atan2(me.z - d.z, me.x - d.x), shape: { kind: 'line', len: gone, w: trail.width }, until: s.w.time + trail.time, data: { at: s.w.time + 0.3 } });
        d.on = 1; d.x = me.x; d.z = me.z;
      },
    },
    'elite.light-shield': {
      // An intact shield doesn't refresh, the time to a new one runs from breaking: so weak weapons break it too.
      step(s, me, p) {
        if (p.data.on && me.shield <= 0) { p.data.on = 0; p.data.at = s.w.time + (isBig(me) ? light.bossEvery : light.every); }
        if (p.data.on || (p.data.at ?? 0) > s.w.time || !foeOf(s, me)) return;
        p.data.on = 1;
        s.combat.shield(me, me.maxHp * (isBig(me) ? light.bossShield : light.shield), 1e6);
        s.emit('shield', { target: me.id, amount: me.shield, broken: false });
      },
    },
    'elite.thrower': {
      step(s, me, p) {
        const t = foeOf(s, me), now = s.w.time;
        if (!t) return;
        p.data.at ??= now + FIRST;
        if (now < p.data.at || me.action || me.drive || me.restUntil > now || crowded(s)) return;
        if (s.ai.attack(me, ball.tag)) p.data.at = now + thrower.every;
      },
    },
    'elite.vampire': {
      dealt(s, me, _p, hit, target) {
        const { kind } = hit.blow;
        if (hit.secondary || kind === 'zone' || kind === 'status' || target.team === me.team || hit.amount + hit.absorbed <= 0) return;
        s.combat.heal(me, me.maxHp * (isBig(me) ? vampire.bossHeal : vampire.heal), 'hit');
      },
    },
    'elite.teleport': {
      step(s, me, p) {
        const t = foeOf(s, me), now = s.w.time;
        if (!t) return;
        p.data.at ??= now + FIRST;
        // Doesn't jump from or onto a raft.
        if (now < p.data.at || me.action || me.drive || me.platform || t.platform) return;
        const at = landing(s, me, t);
        p.data.at = now + (at ? teleport.every : 1);
        if (!at) return;
        const hitAt = now + teleport.windup;
        me.restUntil = Math.max(me.restUntil, hitAt + 0.3);
        s.addZone({ def: 'elite.blink', owner: me.id, team: me.team, ...at, shape: { r: me.r + 0.3 }, hitAt, until: hitAt + 0.1 });
      },
    },
    'elite.magnet': {
      step(s, me, p) {
        const t = foeOf(s, me), now = s.w.time, z = p.data.zone ? s.zone(p.data.zone) : null;
        // Before the pull starts combat doesn't move the zone, and the circle must be where it'll pull from.
        if (z && now < z.from) { if (t) { z.x = me.x; z.z = me.z; } else z.dead = true; }
        if (!t) return;
        p.data.at ??= now + FIRST;
        if (now < p.data.at || hypot(t.x - me.x, t.z - me.z) > magnet.radius) return;
        p.data.at = now + magnet.every;
        const from = now + magnet.windup;
        p.data.zone = s.addZone({ def: 'elite.magnet', owner: me.id, team: me.team, x: me.x, z: me.z, follow: me.id, shape: { r: magnet.radius }, pull: magnet.pull, from, until: from + magnet.time }).id;
      },
    },
    'elite.mirror': {
      swingTouch(s, me, p) {
        p.data.until = s.w.time + mirror.time;
        s.emit('cue', { id: 'elite.mirror', actor: me.id, x: me.x, z: me.z, value: mirror.time });
      },
      shotMeet(s, me, p, shot) {
        if ((p.data.until ?? 0) <= s.w.time || me.tempo === 0) return;
        s.ranged.reflect(shot, me);
        // Otherwise a drawn arrow would take two thirds of the hero's health.
        if (shot.blow.base * shot.mul > mirror.damage) shot.mul = mirror.damage / shot.blow.base;
      },
    },
  },
  attacks: {
    [ball.tag]: { windup: thrower.windup, tail: 0.4, seat: 'free', warn: { kind: 'circle', r: thrower.radius }, atTarget: true, blow: ball },
  },
  zones: {
    /** Overlapping strips burn as one: each at most once per tick. */
    'elite.fire': {
      step(s, z) {
        const now = s.w.time + EPS;
        if (now < z.data.at) return;
        z.data.at += TICK;
        const hits: Id[] = s.near(z.x, z.z, z.shape.len + z.shape.w).filter((a) => (a.data.trailAt ?? 0) > now).map((a) => a.id), old = hits.length;
        s.combat.strike(z.shape, z.x, z.z, z.face, fire, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, hits });
        for (const id of hits.slice(old)) { const a = s.actor(id); if (a) a.data.trailAt = s.w.time + TICK; }
      },
    },
    'elite.blink': {
      hit(s, z) {
        const me = s.actor(z.owner);
        if (!me || me.dead || me.action || me.drive || !foeOf(s, me) || !s.nav.free(z.x, z.z, me.r)) return;
        s.emit('cue', { id: 'elite.blink', actor: me.id, x: me.x, z: me.z, value: 0 });
        s.place(me, z.x, z.z);
        s.emit('cue', { id: 'elite.blink', actor: me.id, x: me.x, z: me.z, value: 1 });
      },
    },
    // Stunned, burrowed or changed phase: stopped pulling.
    'elite.magnet': { step(s, z) { const me = s.actor(z.owner); if (!me || !foeOf(s, me)) z.dead = true; } },
  },
};

/** A leader's neighbors hit harder. Two leaders don't stack. */
export function lead(s: Sim): void {
  const { damage, radius } = N.leader;
  let done: Id[] | null = null;
  for (const me of s.w.actors) {
    if (me.rank === 'plain' || me.dead || !me.perks.some((p) => p.id === 'elite.leader')) continue;
    for (const a of s.near(me.x, me.z, radius)) {
      if (a === me || a.team !== me.team || done?.includes(a.id)) continue;
      a.mods.damage += damage;
      (done ??= []).push(a.id);
    }
  }
}
