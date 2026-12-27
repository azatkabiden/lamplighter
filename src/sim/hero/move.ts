import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { atan2, clamp, cos, hypot, sin, turn } from '../../core/math.ts';
import { takePress } from '../../core/make.ts';
import type { Actor, Prop, Vec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';

const ROLL = HERO.dodge;
/** Turn, rad/s; to an object under E, m edge to edge. */
const TURN = 18, USE_REACH = 1.2;
/** After an attack or shot the face holds the aim this long, s; then turning to run accelerates over EASE, s. */
const KEEP = 0.6, EASE = 0.3;
/** A roll shorter than this, m, didn't happen. */
const ROLL_MISS = 0.3;

export function halt(me: Actor): void {
  me.move.mode = 'stay';
  me.move.x = me.move.z = 0;
}

/** Acceleration and stop over env.accel seconds. */
export function walk(s: Sim, me: Actor, i: Input, dt: number): void {
  const m = me.move, len = hypot(i.moveX, i.moveZ), k = len > 1 ? 1 / len : 1;
  const x = i.moveX * k, z = i.moveZ * k, left = hypot(x - m.x, z - m.z), max = dt / s.w.env.accel;
  m.mode = 'dir';
  m.x = left > max ? m.x + ((x - m.x) / left) * max : x;
  m.z = left > max ? m.z + ((z - m.z) / left) * max : z;
  m.speed = me.action ? (data.melee[me.action.id]?.walk ?? HERO.attackWalk) + me.mods.attackMove : 1;

  // Out of combat the hero runs facing forward but attacks and shoots at the aim: looks there between hits and bolts.
  const now = s.w.time, h = s.w.hero, st = (s.w.mod.hero ??= { wait: null, at: 0 }), was = st.aim ?? -1;
  if (me.action || h.held.melee || h.held.ranged || me.restUntil > now) st.aim = now + KEEP;
  else if (s.hero.inCombat()) st.aim = Math.max(was, now);
  // During an attack and roll they control facing.
  if (me.action || me.drive) return;
  const until = st.aim ?? -1, fight = until >= now, dx = fight ? h.aimX - me.x : x, dz = fight ? h.aimZ - me.z : z, most = TURN * dt * (fight ? 1 : clamp((now - until) / EASE, 0, 1));
  if (hypot(dx, dz) > 0.1) me.face += clamp(turn(me.face, atan2(dz, dx)), -most, most);
}

export const dodgeMax = (me: Actor): number => ROLL.charges + me.mods.dodgeFlat;
const refillTime = (me: Actor): number => ROLL.refill / (1 + me.mods.dodgeRate);

/** Charges return one at a time. refillAt = 0: all present. */
export function refill(s: Sim, me: Actor): void {
  const d = s.w.hero.dodge, max = dodgeMax(me), now = s.w.time;
  if (d.charges < max && d.refillAt && now >= d.refillAt) { d.charges++; d.refillAt = 0; }
  if (d.charges >= max) { d.charges = max; d.refillAt = 0; } else if (!d.refillAt) d.refillAt = now + refillTime(me);
}

export function dodge(s: Sim, me: Actor, i: Input): void {
  const h = s.w.hero, d = me.drive;
  // A roll breaks out of a grab and hook.
  if ((d && d.mode !== 'pull' && d.t < d.time) || h.dodge.charges < 1 || !takePress(h, 'dodge', s.w.time)) return;
  let dx = i.moveX, dz = i.moveZ;
  if (hypot(dx, dz) < 0.1) { dx = h.aimX - me.x; dz = h.aimZ - me.z; }
  if (hypot(dx, dz) < 0.1) { dx = cos(me.face); dz = sin(me.face); }
  const len = hypot(dx, dz);
  dx /= len;
  dz /= len;
  h.dodge.charges--;
  h.dodge.refillAt ||= s.w.time + refillTime(me);
  s.melee.cancel('dodge');
  s.ranged.cancel();
  me.data.rollSafe = me.safeUntil;
  s.nav.dash(me, me.x + dx * ROLL.distance, me.z + dz * ROLL.distance, ROLL.time, true);
  me.safeUntil = Math.max(me.safeUntil, s.w.time + ROLL.safe);
  // The dodgeStart and dodgeEnd pair relies on this mark: a wall, hook or death can take over drive.
  me.data.roll = 1;
  s.emit('dodge', { actor: me.id, dirX: dx, dirZ: dz });
  s.fire(me, 'dodgeStart');
}

export function endRoll(s: Sim, me: Actor): void {
  if (!me.data.roll) return;
  me.data.roll = 0;
  s.fire(me, 'dodgeEnd');
}

/** After movement: whom the roll passed through and whether it ended. */
export function rolled(s: Sim, me: Actor): void {
  const d = me.drive;
  if (!me.data.roll || me.hp <= 0) return;
  if (d?.mode === 'dash') for (const a of [...s.near(me.x, me.z, me.r)]) {
    if (a.team !== 'foe' || a.layer !== 'ground' || d.passed.includes(a.id)) continue;
    d.passed.push(a.id);
    s.fire(me, 'dodgePass', a);
  }
  if (d?.mode !== 'dash' || d.t >= d.time) {
    // Didn't move, at a wall or in a corner: the roll didn't happen. Protection goes with the charge, or the hero would be invulnerable at a wall for free.
    if (d?.mode === 'dash' && hypot(me.x - d.x0, me.z - d.z0) < ROLL_MISS) {
      s.w.hero.dodge.charges = Math.min(dodgeMax(me), s.w.hero.dodge.charges + 1);
      if (me.safeUntil <= s.w.time + ROLL.safe) me.safeUntil = Math.max(me.data.rollSafe, 0);
    }
    endRoll(s, me);
  }
}

/** Whether there's no wall between the hero and an object point of radius r. The wall the object stands in doesn't block from the hero's side. */
function reach(s: Sim, me: Actor, q: Vec, r: number): boolean {
  const dx = me.x - q.x, dz = me.z - q.z, d = hypot(dx, dz);
  if (d <= r) return true;
  const edge = r / d, out = 0.05 / d;
  if (s.nav.ray(me.x, me.z, q.x + dx * edge, q.z + dz * edge, true) === 1) return true;
  // A door and lever in a wall: a ray from inside the wall outward isn't blocked by it. Shift: the door middle lies exactly on the wall axis.
  return s.nav.ray(q.x + dx * out, q.z + dz * out, me.x, me.z, true) === 1;
}

/** Where E aims: a long object (data.ax, data.az: half its axis), nearest axis point; a round one, its center. */
function aim(p: Prop, me: Actor): Vec {
  const { ax = 0, az = 0 } = p.data, len = ax * ax + az * az;
  if (!len) return p;
  const t = clamp(((me.x - p.x) * ax + (me.z - p.z) * az) / len, -1, 1);
  return { x: p.x + ax * t, z: p.z + az * t };
}

/** E gap from hero to object edge, m. Infinity: farther than most or behind a wall. */
export function useGap(s: Sim, me: Actor, p: Prop, most = USE_REACH): number {
  const q = aim(p, me), d = hypot(q.x - me.x, q.z - me.z) - p.r - me.r;
  return d < most && reach(s, me, q, p.r) ? d : Infinity;
}

/** E action: nearest available object. useLeft < 0: hold already spent, wait for release or a new press. */
export function use(s: Sim, me: Actor, dt: number): void {
  const h = s.w.hero, fresh = h.buffered.use === s.w.time;
  let best = 0, dist = USE_REACH;
  for (const p of s.w.props) {
    const b = s.reg.props[p.def];
    if (!b?.use || p.dead) continue;
    if (b.usable && !b.usable(s, p)) continue;
    const d = useGap(s, me, p, dist);
    if (d < dist) { dist = d; best = p.id; }
  }
  const p = s.prop(best), act = p && s.reg.props[p.def], hold = act?.hold ?? 0;
  if (h.useLeft < 0 && (fresh || !h.held.use)) h.useLeft = h.useTime;
  if (best !== h.useProp) {
    const spent = h.useLeft < 0 || (h.held.use && !fresh && h.useLeft < h.useTime);
    h.useProp = best;
    h.useTime = hold;
    h.useLeft = spent ? -1 : hold;
  }
  if (!p || !act) return;
  if (hold) {
    if (h.useLeft < 0) return;
    if (!h.held.use || me.data.roll) { h.useLeft = hold; return; }
    h.buffered.use = -1;
    h.useLeft = Math.max(0, h.useLeft - dt);
    // A sum of 1/60 ticks doesn't land exactly on zero.
    if (h.useLeft > 1e-9) return;
  } else if (!takePress(h, 'use', s.w.time)) return;
  h.useLeft = -1;
  act.use!(s, p, me);
}

export function dropUse(s: Sim): void {
  const h = s.w.hero;
  h.useProp = h.useTime = 0;
  if (h.useLeft > 0 || !h.held.use) h.useLeft = 0;
}
