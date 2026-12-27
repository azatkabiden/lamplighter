import type { Content, ShotSpec, Sim } from '../../../core/api.ts';
import type { PerkBehaviour } from '../../../core/hooks.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import { DT } from '../../../core/types.ts';
import type { Actor, Id, Shot, Zone } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { cue, foes, mine, name, numbers, second, zone } from '../melee/kit.ts';

const fan = numbers('fan'), thread = numbers('thread'), clock = numbers('clockmaker'), nail = numbers('nail-puller'), pumpkin = numbers('pumpkin');
const firefly = numbers('firefly'), wick = numbers('wick'), wire = numbers('north-wire'), moon = numbers('moon-pair'), galka = numbers('galka-boomerang');
const { crossbow, sling, wand, disc } = data.ranged;

const EVERY = 0.5;
const RANGED = { kind: 'echo', scale: 'ranged', area: false, hitsAir: true } as const;
const link = second('thread', { ...RANGED, scale: 'raw' }), burst = second('nail-puller', { ...RANGED, base: crossbow.damage * nail.share });
const ground = second('wick', { kind: 'zone', scale: 'ranged', element: 'fire', base: wick.damage * EVERY });
/** Share of damage the beam deals per second. */
const bolt = second('north-wire', { ...RANGED, element: 'shock', base: (wand.damage / wand.time) * wire.damage });
const spin = second('moon-pair', { kind: 'ranged', scale: 'ranged', base: disc.damage, hitsAir: true });

/** The item's own shot, not its shard. */
const own = (id: string, shot: Shot): boolean => shot.blow.kind === 'ranged' && !shot.blow.secondary && shot.data.second !== 1 && (shot.def === data.legends[id].family || shot.def === name(id));
const light = (a: Actor): boolean => a.weight === 'small' && a.rank === 'plain';
const from = (me: Actor, at: Actor) => ({ source: me.id, team: me.team, x: at.x, z: at.z });

/** Same shot the other way: growth, bonuses and the "at most 120%" count are shared. */
const twin = (shot: Shot, o: Partial<ShotSpec>): ShotSpec => ({
  def: shot.def, owner: shot.owner, team: shot.team, x: shot.x, z: shot.z, face: 0, speed: hypot(shot.vx, shot.vz), maxDist: shot.maxDist, pierce: shot.pierce,
  swing: shot.swing, mul: shot.mul, grown: shot.grown, add: shot.add, blow: shot.blow, ...o,
});
/** The zone sticks to a foe and remembers a number about it. */
const tag = (s: Sim, me: Actor, id: string, target: Actor, time: number): Zone => {
  const old = mine(s, me, id).find((z) => z.follow === target.id);
  if (old) { old.until = s.w.time + time; return old; }
  return zone(s, me, id, time, { x: target.x, z: target.z, follow: target.id, shape: { r: target.r } });
};
/** The projectile has its own look, but flight charms recognize the family by def. So the name changes next tick, after they've run. */
const rename = (id: string): PerkBehaviour => ({
  step(s, me) { const { family } = data.legends[id]; for (const o of s.w.shots) if (o.def === family && o.owner === me.id && own(id, o)) o.def = name(id); },
});

const perks: Record<string, PerkBehaviour> = {
  // ───────────── Bows
  // Aim decides, not flight: visible before the shot.
  fan: {
    shotFire(s, me, _perk, shot) {
      if (!own('fan', shot) || shot.data.fan) return;
      shot.data.fan = 1;
      if (hypot(s.w.hero.aimX - me.x, s.w.hero.aimZ - me.z) > fan.from) { shot.add = (shot.add ?? 0) + fan.damage; cue(s, 'fan.far', me); return; }
      shot.mul *= fan.share;
      const face = atan2(shot.vz, shot.vx), rest = twin(shot, { data: { fan: 1 } });
      for (let i = 0; i < fan.arrows; i++) {
        const turn = (i / (fan.arrows - 1) - 0.5) * fan.spread;
        // The middle one is already flying.
        if (turn) s.ranged.fire({ ...rest, face: face + turn });
      }
      cue(s, 'fan', me);
    },
  },
  // Hit one, then another: linked. No second found: the thread reaches to the nearest.
  thread: {
    unequip(s, me) { for (const z of mine(s, me, 'thread')) z.dead = true; },
    shotHit(s, me, perk, shot, target) {
      if (!own('thread', shot) || target.hp <= 0) return;
      const d = perk.data, near = foes(s, me, target.x, target.z, thread.radius, link).filter((a) => a.id !== target.id), far = (a: Actor): number => hypot(a.x - target.x, a.z - target.z);
      const last = s.w.time - (d.at ?? -thread.time) < thread.time ? near.find((a) => a.id === d.last) : undefined, other = last ?? near.sort((a, b) => far(a) - far(b) || a.id - b.id)[0];
      d.last = target.id;
      d.at = s.w.time;
      if (!other) return;
      for (const z of mine(s, me, 'thread')) z.dead = true;
      zone(s, me, 'thread', thread.time, { x: target.x, z: target.z, follow: target.id, shape: { r: target.r }, data: { to: other.id, x: other.x, z: other.z } });
      cue(s, 'thread', target, other.id);
    },
    dealt(s, me, _perk, hit, target) {
      if (hit.secondary || hit.amount + hit.absorbed <= 0) return;
      for (const z of mine(s, me, 'thread')) {
        const other = z.follow === target.id ? s.actor(z.data.to) : z.data.to === target.id ? s.actor(z.follow) : null;
        if (other && s.combat.canHit(me.team, other, link)) s.combat.hit(other, link, { ...from(me, target), swing: hit.swing, mul: (hit.amount + hit.absorbed) * thread.share });
      }
    },
  },

  // ───────────── Crossbows
  clockmaker: {
    ammoSpend(s, me, perk, ctx) {
      const d = perk.data, now = s.w.time;
      d.count = now - (d.at ?? -clock.window) < clock.window ? d.count + 1 : 1;
      d.at = now;
      if (d.count < clock.every) { cue(s, `clockmaker.${d.count}`, me); return; }
      d.count = 0;
      ctx.amount = 0;
      cue(s, 'clockmaker', me);
    },
  },
  'nail-puller': {
    unequip(s, me) { for (const z of mine(s, me, 'nail-puller')) z.dead = true; },
    shotHit(s, me, _perk, shot, target) {
      if (!own('nail-puller', shot) || target.hp <= 0) return;
      const z = tag(s, me, 'nail-puller', target, nail.time);
      z.data.count = Math.min(nail.max, (z.data.count ?? 0) + 1);
    },
    dealt(s, me, _perk, hit, target) {
      if (hit.blow.kind !== 'melee' || hit.secondary) return;
      const z = mine(s, me, 'nail-puller').find((o) => o.follow === target.id);
      if (!z) return;
      z.dead = true;
      cue(s, 'nail-puller', target, z.data.count);
      s.combat.hit(target, burst, { ...from(me, me), mul: z.data.count });
    },
  },

  // ───────────── Slings
  pumpkin: {
    ...rename('pumpkin'),
    shotEnd(s, _me, _perk, shot) {
      if (!own('pumpkin', shot)) return;
      const face = atan2(shot.vz, shot.vx), rest = twin(shot, { def: name('pumpkin.seed'), mul: shot.mul * pumpkin.share, total: sling.numbers.flight / 2, data: { area: pumpkin.radius } });
      cue(s, 'pumpkin', shot);
      for (let i = 0; i < pumpkin.count; i++) {
        const a = face + ((i + 0.5) / pumpkin.count) * TAU;
        s.ranged.fire({ ...rest, tx: shot.x + cos(a) * pumpkin.distance, tz: shot.z + sin(a) * pumpkin.distance });
      }
    },
  },
  // Landed, the bomb lies and waits: it's the same projectile, so blast charms work as usual.
  firefly: rename('firefly'),

  // ───────────── Wands
  wick: {
    shotFire(_s, _me, _perk, shot) { if (own('wick', shot)) { shot.data.x = shot.x; shot.data.z = shot.z; } },
    shotEnd(s, me, _perk, shot) {
      if (!own('wick', shot)) return;
      // The beam ends at the target edge but burns under it too.
      const { x, z } = shot.data, len = hypot(shot.x - x, shot.z - z) + wick.width / 2, face = atan2(shot.z - z, shot.x - x), all = mine(s, me, 'wick'), old = all[all.length - 1];
      // The beam stays put: the same strip burns, not ten on top of each other.
      if (old && hypot(old.x - x, old.z - z) < 0.3 && Math.abs(sin(old.face - face)) < 0.05 && Math.abs(old.shape.len - len) < 0.5) { old.until = s.w.time + wick.time; old.shape.len = Math.max(old.shape.len, len); return; }
      if (!old) cue(s, 'wick', me);
      zone(s, me, 'wick', wick.time, { x, z, face, shape: { kind: 'line', len, w: wick.width }, blow: ground, hitAt: s.w.time + EVERY / 2 });
    },
  },
  // Beam held on one foe: it builds charge. Slipped to another: starts over.
  'north-wire': {
    unequip(s, me) { for (const z of mine(s, me, 'north-wire')) z.dead = true; },
    shotHit(s, me, _perk, shot, target) {
      if (!own('north-wire', shot) || shot.data.wire) return;
      shot.data.wire = 1;
      const now = s.w.time;
      for (const z of mine(s, me, 'north-wire')) if (z.follow !== target.id) z.dead = true;
      if (target.hp <= 0) return;
      const z = tag(s, me, 'north-wire', target, wand.time * 2);
      z.data.since ??= now;
      if (now - z.data.since < wire.hold - 1e-6) return;
      z.data.since = now;
      const far = (a: Actor): number => hypot(a.x - target.x, a.z - target.z), near = foes(s, me, target.x, target.z, wire.radius, bolt).sort((a, b) => far(a) - far(b) || a.id - b.id);
      for (const a of near.slice(0, wire.targets)) { cue(s, 'north-wire', target, a.id); s.combat.hit(a, bolt, from(me, target)); }
    },
  },

  // ───────────── Discs
  'moon-pair': {
    ...rename('moon-pair'),
    shotFire(s, me, _perk, shot) {
      if (!own('moon-pair', shot) || !shot.data.back) return;
      shot.maxDist = Math.min(shot.maxDist, Math.max(0.5, hypot(s.w.hero.aimX - me.x, s.w.hero.aimZ - me.z)));
      shot.data.wait = moon.time;
      // Flies at the aim, not at neighbors.
      shot.bounce = 0;
    },
    shotEnd(s, me, _perk, shot) {
      if (!own('moon-pair', shot) || !shot.data.back || shot.returning) return;
      const now = s.w.time;
      zone(s, me, 'moon-pair', moon.time + 0.01, { x: shot.x, z: shot.z, shape: { r: moon.radius }, every: moon.every, nextTick: now + moon.every, blow: spin, mul: shot.mul * moon.share, swing: shot.swing, grown: shot.grown, add: shot.add });
      cue(s, 'moon-pair', shot);
    },
  },
  // The disc carries the bonus itself: caught, it's 10% fiercer in hand. Several discs, the last caught flies first.
  'galka-boomerang': {
    ...rename('galka-boomerang'),
    shotFire(s, me, perk, shot) {
      const d = perk.data, n = d.count ?? 0;
      if (!own('galka-boomerang', shot) || !shot.data.back || !n) return;
      d.count = n - 1;
      shot.data.galka = d[`disc${n}`];
      delete d[`disc${n}`];
      shot.add = (shot.add ?? 0) + shot.data.galka;
      cue(s, 'galka-boomerang', me, shot.data.galka);
    },
    shotReturn(s, me, perk, shot) {
      if (!own('galka-boomerang', shot)) return;
      const d = perk.data, more = Math.min(galka.max, (shot.data.galka ?? 0) + galka.damage), step = Math.floor(more / galka.damage + 0.5);
      d.count = Math.min(disc.ammo, (d.count ?? 0) + 1);
      d[`disc${d.count}`] = more;
      cue(s, `galka-boomerang.${step}`, me);
    },
  },
};

/** Burns once per EVERY however many strips overlap: a foe remembers when it was burned. */
function scorch(s: Sim, z: Zone): void {
  const now = s.w.time, burnt: Id[] = [];
  z.hitAt = now + EVERY;
  for (const a of s.near(z.x, z.z, z.shape.len + z.shape.w)) if (a.data.wick > now) burnt.push(a.id);
  const known = burnt.length;
  s.combat.strike(z.shape, z.x, z.z, z.face, ground, { source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing, mul: z.mul, grown: z.grown, add: z.add, hits: burnt });
  for (const id of burnt.slice(known)) { const a = s.actor(id); if (a) a.data.wick = now + EVERY - DT / 2; }
}
/** Small ones flock to light: from circle edge to middle in half the duration. */
function gather(s: Sim, z: Zone): void {
  const speed = (firefly.radius / firefly.time) * 2;
  for (const a of s.near(z.x, z.z, firefly.radius)) {
    if (a.team === z.team || a.layer !== 'ground' || !light(a)) continue;
    const dx = z.x - a.x, dz = z.z - a.z, d = hypot(dx, dz) || 1, k = (speed * Math.min(1, d / 0.5)) / d;
    a.fx += dx * k;
    a.fz += dz * k;
  }
}

export const content: Content = {
  perks: Object.fromEntries(Object.entries(perks).map(([id, perk]) => [name(id), perk])),
  zones: {
    [name('wick')]: { hit: scorch },
    [name('firefly')]: { step: gather },
    [name('thread')]: {
      step(s, z) {
        const to = s.actor(z.data.to);
        if (!to || to.dead || hypot(to.x - z.x, to.z - z.z) > thread.radius * 1.5) { z.dead = true; return; }
        z.data.x = to.x;
        z.data.z = to.z;
      },
    },
  },
  shots: {
    [name('firefly')]: {
      step(s, shot, dt) {
        if (shot.data.lit || shot.t < shot.total - dt / 2 || shot.team !== 'hero') return;
        const me = s.actor(shot.owner);
        shot.data.lit = 1;
        shot.x = shot.tx;
        shot.z = shot.tz;
        shot.vx = shot.vz = 0;
        shot.total += firefly.time;
        if (!me) return;
        zone(s, me, 'firefly', firefly.time, { x: shot.x, z: shot.z, shape: { r: firefly.light }, light: true });
        cue(s, 'firefly', shot);
      },
    },
  },
};
