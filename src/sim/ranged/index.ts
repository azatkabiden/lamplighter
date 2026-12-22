import type { Module, RangedApi, Sim } from '../../core/api.ts';
import { blow, shape, takePress } from '../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../core/math.ts';
import type { Actor, Shot } from '../../core/types.ts';
import { data } from '../../data/index.ts';

const arrow = blow({ tag: 'bow', kind: 'ranged', scale: 'ranged', base: data.ranged.bow.damage, hitsAir: true, push: 0.2 });
const KEY = 'ranged:shot';

function shoot(s: Sim): void {
  const h = s.w.hero, me = s.hero.actor(), item = s.hero.weapon('ranged');
  if (!item || me.hp <= 0) return;
  const f = data.ranged[item.family];
  if (h.ammo < h.ammoMax && h.ammoRefillAt <= s.w.time) { h.ammo = Math.min(h.ammoMax, h.ammo + 1); h.ammoRefillAt = s.w.time + 6; }
  if (me.action || me.drive || h.ammo < 1 || !s.ready(KEY) || !(takePress(h, 'ranged', s.w.time) || h.held.ranged)) return;
  const cost = { amount: 1 };
  s.fire(me, 'ammoSpend', cost);
  if (h.ammo >= h.ammoMax) h.ammoRefillAt = s.w.time + 6;
  h.ammo -= cost.amount;
  s.cooldown(KEY, f.time / (1 + Math.min(0.5, me.mods.shotSpeed)));
  me.face = atan2(h.aimZ - me.z, h.aimX - me.x);
  s.ranged.fire({ def: f.id, owner: me.id, team: me.team, x: me.x, z: me.z, face: me.face, speed: f.speed, maxDist: f.range, blow: arrow });
}

function hit(s: Sim, shot: Shot, a: Actor): void {
  const team = shot.team;
  s.fire(a, 'shotMeet', shot);
  if (shot.team !== team || shot.dead) return;
  shot.hits.push(a.id);
  s.combat.hit(a, shot.blow, { source: shot.owner, team: shot.team, x: shot.x - shot.vx, z: shot.z - shot.vz, via: shot.id, swing: shot.swing, mul: shot.mul });
  s.reg.shots[shot.def]?.hit?.(s, shot, a);
  const owner = s.actor(shot.owner);
  if (owner) s.fire(owner, 'shotHit', shot, a);
  if (shot.pierce-- <= 0) end(s, shot, 'hit');
}

function end(s: Sim, shot: Shot, why: 'hit' | 'wall' | 'range' | 'caught' | 'landed'): void {
  if (shot.dead) return;
  s.reg.shots[shot.def]?.end?.(s, shot, why);
  const owner = s.actor(shot.owner);
  if (owner) s.fire(owner, why === 'caught' ? 'shotReturn' : 'shotEnd', shot);
  // end мог развернуть снаряд обратно.
  if (shot.returning && why !== 'caught') return;
  shot.dead = true;
  s.emit('shotEnd', { shot: shot.id, def: shot.def, why, x: shot.x, z: shot.z });
}

function fly(s: Sim, step: number): void {
  for (const shot of s.w.shots) {
    if (shot.dead) continue;
    const dt = step * shot.tempo * (shot.team === 'foe' ? s.w.env.foeTempo : 1);
    shot.t += dt;
    s.reg.shots[shot.def]?.step?.(s, shot, dt);
    const nx = shot.x + shot.vx * dt, nz = shot.z + shot.vz * dt;
    if (shot.total > 0) {
      shot.x = nx; shot.z = nz;
      if (shot.t < shot.total) continue;
      shot.x = shot.tx; shot.z = shot.tz;
      s.combat.strike(shape({ r: Math.max(shot.r, shot.data.area ?? 0) }), shot.x, shot.z, 0, shot.blow, { source: shot.owner, team: shot.team, x: shot.x, z: shot.z, via: shot.id, swing: shot.swing, mul: shot.mul });
      end(s, shot, 'landed');
      continue;
    }
    if (!shot.ghost && s.nav.ray(shot.x, shot.z, nx, nz, false) < 1) {
      s.reg.shots[shot.def]?.wall?.(s, shot);
      if (shot.bounce-- <= 0) { end(s, shot, 'wall'); continue; }
      const n = s.nav.normal(), k = 2 * (shot.vx * n.x + shot.vz * n.z);
      shot.vx -= k * n.x; shot.vz -= k * n.z;
      continue;
    }
    shot.dist += hypot(nx - shot.x, nz - shot.z);
    shot.x = nx; shot.z = nz;
    for (const a of s.near(nx, nz, shot.r)) {
      if (shot.hits.includes(a.id) || !s.combat.canHit(shot.team, a, shot.blow)) continue;
      hit(s, shot, a);
      break;
    }
    for (const p of s.w.props) {
      if (shot.dead) break;
      const react = s.reg.props[p.def]?.hit;
      if (!react || p.dead || shot.hits.includes(p.id) || hypot(p.x - nx, p.z - nz) > p.r + shot.r) continue;
      shot.hits.push(p.id);
      s.combat.strike(shape({ r: shot.r }), nx, nz, 0, { ...shot.blow, base: 0 }, { source: shot.owner, team: shot.team, x: nx, z: nz, via: shot.id, swing: shot.swing });
      if (p.solid) end(s, shot, 'wall');
    }
    if (shot.returning) {
      const o = s.actor(shot.owner), v = hypot(shot.vx, shot.vz);
      if (!o) { shot.dead = true; continue; }
      const dx = o.x - shot.x, dz = o.z - shot.z, d = hypot(dx, dz);
      if (d < o.r + 0.3) { end(s, shot, 'caught'); continue; }
      shot.vx = (dx / d) * v; shot.vz = (dz / d) * v;
    } else if (shot.dist >= shot.maxDist) end(s, shot, 'range');
  }
}

function api(s: Sim): RangedApi {
  return {
    fire({ face, speed, ...o }) {
      const shot = s.addShot(o);
      shot.swing ||= shot.id;
      if (shot.total > 0) { shot.vx = (shot.tx - shot.x) / shot.total; shot.vz = (shot.tz - shot.z) / shot.total; }
      else { shot.vx = cos(face) * speed; shot.vz = sin(face) * speed; }
      s.emit('shot', { shot: shot.id, def: shot.def, owner: shot.owner, x: shot.x, z: shot.z });
      const owner = s.actor(shot.owner);
      if (owner) s.fire(owner, 'shotFire', shot);
      return shot;
    },
    addAmmo(amount) {
      const ctx = { amount }, h = s.w.hero;
      s.fire(s.hero.actor(), 'ammoGain', ctx);
      h.ammo = Math.min(h.ammoMax, h.ammo + ctx.amount);
    },
    cancel() {},
    reflect(shot, by) {
      shot.team = by.team; shot.owner = by.id;
      shot.vx = -shot.vx; shot.vz = -shot.vz;
      shot.dist = 0; shot.hits.length = 0;
      s.emit('blocked', { source: shot.owner, target: by.id, why: 'mirror', x: shot.x, z: shot.z });
    },
  };
}

/** Заглушка T13: все семейства стреляют одиночной стрелой. */
export const ranged: Module<'ranged'> = { name: 'ranged', api, steps: { act: shoot, shots: fly } };
