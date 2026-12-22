import type { Sim } from '../../core/api.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../core/math.ts';
import { range } from '../../core/rng.ts';
import type { Actor } from '../../core/types.ts';
import { attack, giveTurns, going, leaveQueue, progress, queue, stepEchoes } from './attack.ts';
import { LOST, detour, gather, goTo, scatter, vanish } from './lost.ts';
import { clever, farOf, kitOf, mindOf } from './mind.ts';
import type { Kit, Mind } from './mind.ts';
import { inView, intoView } from './view.ts';

/** Замечает бодрствующий и спящий, крик слышат свои, дальше leash от героя идёт домой, ближе engage просит очередь. */
export const SENSE = { awake: 11, asleep: 5, call: 20, leash: 25, engage: 6, notice: 0.4, forget: 4 };
/** Кто ждёт, кружит на этом расстоянии. */
export const RING = { from: 3.4, to: 4.6 };
const TURN_RATE = { small: 10, normal: 7, heavy: 4 };
const SIGHT_EVERY = 6;

function dir(me: Actor, x: number, z: number, speed: number): void {
  const len = hypot(x, z), m = me.move;
  if (len < 0.05) { m.mode = 'stay'; return; }
  m.mode = 'dir'; m.x = x / len; m.z = z / len; m.speed = speed; m.stop = 0;
}
function to(me: Actor, x: number, z: number, stop = 0, speed = 1): void {
  const m = me.move;
  m.mode = 'to'; m.x = x; m.z = z; m.stop = stop; m.speed = speed;
}

// ───────────── Сон, замечание, дом

/** Тревога: этот враг встаёт сразу, его группа вразнобой следом. */
export function alarm(s: Sim, me: Actor): void {
  if (me.ai.state !== 'idle' && me.ai.state !== 'sleep' && me.ai.state !== 'home') return;
  goTo(s, me, 'notice');
  s.emit('noticed', { actor: me.id });
  for (const a of s.w.actors) {
    if (a === me || a.dead || a.team !== me.team || a.ai.group !== me.ai.group || (a.ai.state !== 'idle' && a.ai.state !== 'sleep')) continue;
    // Без группы слышат только ближние.
    if (hypot(a.x - me.x, a.z - me.z) > (me.ai.group ? SENSE.call : 5)) continue;
    const m = mindOf(s, a);
    if (!m.alertAt) m.alertAt = s.w.time + 0.1 + 0.4 * s.rnd('ai');
  }
}

function rest(s: Sim, me: Actor, m: Mind, target: Actor | null): void {
  const asleep = me.ai.state === 'sleep', now = s.w.time;
  if (m.alertAt && m.alertAt <= now) return alarm(s, me);
  if (target && (s.w.tick + me.id) % SIGHT_EVERY === 0) {
    const r = me.data.notice ?? (asleep ? SENSE.asleep : SENSE.awake);
    if (hypot(target.x - me.x, target.z - me.z) < r && s.nav.sees(me, target)) return alarm(s, me);
  }
  if (asleep) { me.move.mode = 'stay'; return; }
  if (now < m.wanderAt) return;
  m.wanderAt = now + range(s.w.rng.ai, 2, 5);
  const a = s.rnd('ai') * TAU, d = s.rnd('ai') * 3, x = me.ai.homeX + cos(a) * d, z = me.ai.homeZ + sin(a) * d;
  if (s.nav.free(x, z, me.r)) to(me, x, z, 0.2, 0.4);
  else me.move.mode = 'stay';
}

function goHome(s: Sim, me: Actor, m: Mind, target: Actor | null): void {
  const { homeX: x, homeZ: z } = me.ai, d = hypot(x - me.x, z - me.z), gone = s.w.time - me.ai.since;
  to(me, x, z, 0.3);
  // Лечится по 10% каждые полсекунды.
  if (me.hp < me.maxHp && s.w.tick % 30 === me.id % 30) s.combat.heal(me, me.maxHp * 0.1, 'other');
  if (target && gone > 1 && (s.w.tick + me.id) % SIGHT_EVERY === 0 && hypot(target.x - me.x, target.z - me.z) < SENSE.awake * 0.7 && s.nav.sees(me, target)) return alarm(s, me);
  if (d < 0.5) { if (me.hp >= me.maxHp) goTo(s, me, 'idle'); } else if (gone > LOST.scatter) {
    if (d > 2) vanish(s, me, m, { x, z });
    else { me.ai.homeX = me.x; me.ai.homeZ = me.z; }
  }
}

// ───────────── Движение в бою

/** Куда обходить на Ночи: со спины. */
function flank(s: Sim, m: Mind, target: Actor, angle: number): number {
  const rel = turn(target.face, angle);
  if (clever(s) && target.id === s.w.hero.id && Math.abs(rel) < 2.4) m.side = rel >= 0 ? 1 : -1;
  return rel;
}

/** Кружит вокруг цели на расстоянии r, при помехе меняет сторону. */
function circle(s: Sim, me: Actor, m: Mind, target: Actor, r: number, speed: number): void {
  const dx = me.x - target.x, dz = me.z - target.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, now = s.w.time;
  if (now >= m.flipAt && (s.w.tick + me.id) % 8 === 0) {
    flank(s, m, target, atan2(dz, dx));
    const x = me.x - uz * m.side * 0.9, z = me.z + ux * m.side * 0.9;
    let blocked = me.move.stuck > 0.2 || !s.nav.free(x, z, me.r);
    if (!blocked) for (const a of s.near(x, z, me.r)) if (a !== me && a.id !== target.id && a.layer === 'ground') { blocked = true; break; }
    if (blocked) { m.side = -m.side; m.flipAt = now + 0.8; }
    // Уступить дорогу тому, кто идёт бить: отойти от его прямой к цели.
    for (const o of going) {
      const ox = o.x - me.x, oz = o.z - me.z;
      if (ox * ox + oz * oz > 4 || ox * ux + oz * uz < 0) continue;
      m.side = ox * -uz + oz * ux > 0 ? -1 : 1;
      m.flipAt = now + 0.4;
      break;
    }
  }
  const pull = Math.max(-1.5, Math.min(1.5, (r - d) * 1.5));
  dir(me, -uz * m.side + ux * pull, ux * m.side + uz * pull, speed);
}

function approach(s: Sim, me: Actor, m: Mind, target: Actor, stop: number): void {
  if (m.wayUntil > s.w.time) {
    if (hypot(m.wayX - me.x, m.wayZ - me.z) > 0.4) return to(me, m.wayX, m.wayZ, 0.2);
    m.wayUntil = 0;
  }
  const dx = me.x - target.x, dz = me.z - target.z, d = hypot(dx, dz);
  if (m.sees && clever(s) && d > stop + 1 && d < 9 && me.move.stuck < 0.4) {
    const angle = atan2(dz, dx), rel = flank(s, m, target, angle);
    if (Math.abs(rel) < 2) {
      const a = angle + m.side * 0.9, x = target.x + cos(a) * stop, z = target.z + sin(a) * stop;
      if (s.nav.free(x, z, me.r)) return to(me, x, z);
    }
  }
  to(me, target.x, target.z, stop);
}

/** Стрелок держит от near до far. */
function keepRange(s: Sim, me: Actor, m: Mind, target: Actor, near: number, far: number, d: number): void {
  if (!m.sees) return approach(s, me, m, target, 1);
  if (d > far - 0.3) return approach(s, me, m, target, far - 1);
  if (!inView(s, me.x, me.z)) { const p = intoView(s, me); return to(me, p.x, p.z, 0.2); }
  const k = 1.2 / (d || 1), x = me.x + (me.x - target.x) * k, z = me.z + (me.z - target.z) * k;
  if (d < near && s.nav.free(x, z, me.r) && inView(s, x, z)) return dir(me, me.x - target.x, me.z - target.z, clever(s) ? 1 : 0.7);
  circle(s, me, m, target, Math.max(d, Math.min(near, far)), d < near ? 0.7 : 0.35);
}

function fight(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor, far: number, d: number, reached: boolean): void {
  const ready = me.restUntil <= s.w.time, first = kit.attacks[0], visible = inView(s, me.x, me.z);
  if (first && ready && reached && visible) queue(s, m, first.seat);
  else leaveQueue(m);
  const mine = m.turn > s.w.time;
  if (far) return keepRange(s, me, m, target, Math.min(me.data.near ?? kit.near, far - 1), far, d);
  if (mine && first) return approach(s, me, m, target, (first.reach + target.r) * 0.75);
  if (!m.sees || d > RING.to + 1 || m.wayUntil > s.w.time) return approach(s, me, m, target, m.sees ? m.ring : 0.5);
  if (reached && !visible) { const p = intoView(s, me); return to(me, p.x, p.z, 0.2); }
  circle(s, me, m, target, m.ring, 0.55);
}

/** Начать удар, до которого достаёт: право есть, цель видна и перед лицом. */
function strike(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor, d: number): void {
  if (m.turn <= s.w.time || !m.sees || d > kit.reach + target.r - 0.2 || Math.abs(turn(me.face, atan2(target.z - me.z, target.x - me.x))) > 0.4) return;
  // Чуть ближе края зоны: стоящий на месте должен попасть под удар.
  const can = kit.attacks.filter((a) => d <= a.reach + target.r - 0.2);
  attack(s, me, can[can.length > 1 ? Math.floor(s.rnd('ai') * can.length) : 0].id);
}

/** Не достал за 6 с: обход, за 12: рассыпается. Кому дали право, а он не дошёл, тот не достал. Сам приблизился на метр: счёт заново. */
function lost(s: Sim, me: Actor, m: Mind, target: Actor, d: number, reached: boolean): void {
  const now = s.w.time;
  const tired = !reached && now - m.struckAt > LOST.tired;
  if (!tired && ((reached && !m.missed) || (d < m.best - 1 && hypot(me.x - m.fromX, me.z - m.fromZ) > 0.5))) {
    m.best = d; m.reachAt = now; m.fromX = me.x; m.fromZ = me.z;
    return;
  }
  if (me.rank === 'guard') return;
  const gone = now - m.reachAt;
  if (tired || gone >= LOST.scatter) scatter(s, me, m, target);
  else if (gone >= LOST.detour && m.wayUntil <= now && m.wayNext <= now && (!m.sees || me.move.stuck > 1)) detour(s, me, m, target);
}

function chase(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor | null, dt: number): void {
  const now = s.w.time, hero = s.hero.actor(), mob = s.reg.mobs[me.def];
  if (!target) {
    m.lostAt ||= now;
    leaveQueue(m);
    if (now - m.lostAt > SENSE.forget) goTo(s, me, 'home');
    else to(me, m.lastX, m.lastZ, 0.5);
    return;
  }
  if (m.lostAt) { m.lostAt = 0; m.reachAt = now; }
  m.lastX = target.x; m.lastZ = target.z;
  const d = hypot(target.x - me.x, target.z - me.z);
  if (hypot(hero.x - me.x, hero.z - me.z) > SENSE.leash && d > SENSE.engage) return goTo(s, me, 'home');
  if ((s.w.tick + me.id) % SIGHT_EVERY === 0) {
    // Бойцу мало видеть: через низкий забор не достать.
    m.sees = kit.attacks[0]?.seat === 'melee' ? s.nav.ray(me.x, me.z, target.x, target.z, true) === 1 : s.nav.sees(me, target);
  }
  const far = farOf(s, me, kit), reached = m.sees && d <= (far || Math.max(SENSE.engage, (kit.attacks[0]?.reach ?? 0) + 1));
  fight(s, me, m, kit, target, far, d, reached);
  const before = me.move.mode;
  mob?.think?.(s, me, dt);
  if (me.action || me.ai.state !== 'chase') return;
  // Повадка сама поставила stay: стоит намеренно, не бьёт и не считается застрявшим.
  if (me.move.mode === 'stay' && before !== 'stay') { m.reachAt = now; leaveQueue(m); return; }
  strike(s, me, m, kit, target, d);
  if (!me.action) lost(s, me, m, target, d, reached);
}

// ───────────── Шаг

function face(s: Sim, me: Actor, target: Actor | null, dt: number): void {
  const fighting = me.ai.state === 'chase' || me.ai.state === 'notice' || me.ai.state === 'boss';
  let want = me.face;
  if (fighting && target && hypot(target.x - me.x, target.z - me.z) < 10) want = atan2(target.z - me.z, target.x - me.x);
  else if (me.move.mode !== 'stay' && hypot(me.vx, me.vz) > 0.2) want = atan2(me.vz, me.vx);
  const max = (me.data.turn ?? TURN_RATE[me.weight]) * me.tempo * dt;
  me.face = turn(0, me.face + Math.max(-max, Math.min(max, turn(me.face, want))));
}

export function step(s: Sim, dt: number): void {
  stepEchoes(s, dt);
  giveTurns(s);
  for (const me of s.w.actors) {
    if (me.dead || me.id === s.w.hero.id) continue;
    if (me.action) { me.move.mode = 'stay'; progress(s, me, me.action, dt); if (me.dead) continue; }
    if (me.tempo === 0) { me.move.mode = 'stay'; continue; }
    if ((me.drive && me.drive.t < me.drive.time) || me.team !== 'foe') continue;
    const target = s.ai.target(me), state = me.ai.state;
    if (state === 'boss' || me.rank === 'boss') { if (!me.action) face(s, me, target, dt); continue; }
    const m = mindOf(s, me), kit = kitOf(s, me.def);
    if (state === 'scatter') { gather(s, me, m); continue; }
    if (me.action) { s.reg.mobs[me.def]?.think?.(s, me, dt); continue; }
    // Чучело без повадки замечает, но не ходит.
    if (state === 'idle' || state === 'sleep') { if (kit.known || target) rest(s, me, m, target); if (!kit.known) me.move.mode = 'stay'; } else if (!kit.known) continue;
    else if (state === 'notice') { me.move.mode = 'stay'; if (s.w.time - me.ai.since >= SENSE.notice) goTo(s, me, 'chase'); } else if (state === 'home') goHome(s, me, m, target);
    else chase(s, me, m, kit, target, dt);
    if (!me.action) face(s, me, target, dt);
  }
}
