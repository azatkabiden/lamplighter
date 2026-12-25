import type { Sim } from '../../core/api.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { attack, full, giveTurns, going, jam, leaveQueue, progress, queue, stepEchoes } from './attack.ts';
import { choose } from './common/choose.ts';
import { LOST, detour, gather, goTo, hide, scatter, trapped, vanish } from './lost.ts';
import { besieged, clever, farOf, kitOf, mindOf, ringOf, short } from './mind.ts';
import type { Kit, Mind } from './mind.ts';
import { inView, intoView, watched } from './view.ts';

/** Замечает бодрствующий и спящий, крик слышат свои, дальше leash от героя идёт домой, ближе engage просит очередь. */
export const SENSE = { awake: 11, asleep: 5, call: 20, leash: 25, engage: 6, notice: 0.4, forget: 4 };
/** Дальше этого ждущий подходит, ближе кружит. */
const RING = 5.6;
/** Голодный прорывается быстрее, но не быстрее героя (5,2 м/с): от бегущего отстают все. */
const HURRY = { after: 6, times: 1.3, top: 4.9 };
/** Кто бил позже застрявшего хотя бы на столько, отступает от героя на far метров. */
const SATED = { by: 3, far: 2.6 };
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
    if (!m.alertAt) m.alertAt = short(s.w.time + 0.1 + 0.4 * s.rnd('ai'));
  }
}

function rest(s: Sim, me: Actor, m: Mind | undefined, target: Actor | null): void {
  const asleep = me.ai.state === 'sleep', now = s.w.time;
  if (m?.alertAt && m.alertAt <= now) return alarm(s, me);
  if (target && (s.w.tick + me.id) % SIGHT_EVERY === 0) {
    const r = me.data.notice ?? (asleep ? SENSE.asleep : SENSE.awake);
    if (hypot(target.x - me.x, target.z - me.z) < r && s.nav.sees(me, target)) return alarm(s, me);
  }
  if (asleep) { me.move.mode = 'stay'; return; }
  // Раз в 2–5 с, у каждого свой срок.
  if ((s.w.tick + me.id * 37) % (120 + (me.id % 10) * 20) !== 0) return;
  const a = s.rnd('ai') * TAU, d = s.rnd('ai') * 3, x = me.ai.homeX + cos(a) * d, z = me.ai.homeZ + sin(a) * d;
  if (s.nav.free(x, z, me.r)) to(me, x, z, 0.2, 0.4);
  else me.move.mode = 'stay';
}

function goHome(s: Sim, me: Actor, m: Mind, target: Actor | null): void {
  const { homeX: x, homeZ: z } = me.ai, d = hypot(x - me.x, z - me.z), gone = s.w.time - me.ai.since;
  to(me, x, z, 0.3);
  // Лечится по 10% каждые полсекунды.
  if (me.hp < me.maxHp && s.w.tick % 30 === me.id % 30) s.combat.heal(me, me.maxHp * 0.1, 'other');
  if (target && gone > 1 && besieged(s, me)) return alarm(s, me);
  if (target && gone > 1 && (s.w.tick + me.id) % SIGHT_EVERY === 0 && hypot(target.x - me.x, target.z - me.z) < SENSE.awake * 0.7 && s.nav.sees(me, target)) return alarm(s, me);
  if (d < 0.5) { if (me.hp >= me.maxHp) goTo(s, me, 'idle'); } else if (gone > LOST.scatter) {
    if (d > 2 && gone < LOST.watched && watched(s, me.x, me.z) && me.move.stuck < LOST.jam) return;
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

/** Встать сюда нельзя: стена или чужое тело. Сама цель не помеха. */
function closed(s: Sim, me: Actor, target: Actor, x: number, z: number): boolean {
  if (!s.nav.free(x, z, me.r)) return true;
  for (const a of s.near(x, z, me.r)) if (a !== me && a.id !== target.id && a.layer === 'ground') return true;
  return false;
}

/** Кружит вокруг цели на расстоянии r, при помехе меняет сторону. */
function circle(s: Sim, me: Actor, m: Mind, target: Actor, r: number, speed: number): void {
  const dx = me.x - target.x, dz = me.z - target.z, d = hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, now = s.w.time;
  if (now >= m.flipAt && (s.w.tick + me.id) % 8 === 0) {
    flank(s, m, target, atan2(dz, dx));
    if (me.move.stuck > 0.2 || closed(s, me, target, me.x - uz * m.side * 0.9, me.z + ux * m.side * 0.9)) { m.side = -m.side; m.flipAt = short(now + 0.8); }
    // Уступить дорогу тому, кто идёт бить: отойти от его прямой к цели.
    for (const o of going) {
      if (o === me) continue;
      const ox = o.x - me.x, oz = o.z - me.z;
      if (ox * ox + oz * oz > 4 || ox * ux + oz * uz < 0) continue;
      m.side = ox * -uz + oz * ux > 0 ? -1 : 1;
      m.flipAt = short(now + 0.4);
      break;
    }
  }
  const pull = Math.max(-1.5, Math.min(1.5, (r - d) * 1.5));
  // Сменил сторону или уступает дорогу: быстрым шагом.
  dir(me, -uz * m.side + ux * pull, ux * m.side + uz * pull, m.flipAt > now ? Math.max(speed, 0.9) : speed);
}

function approach(s: Sim, me: Actor, m: Mind, target: Actor, stop: number): void {
  const way = m.way;
  if (way && way.until > s.w.time) {
    if (hypot(way.x - me.x, way.z - me.z) > 0.4) return to(me, way.x, way.z, 0.2);
    way.until = 0;
  }
  const dx = me.x - target.x, dz = me.z - target.z, d = hypot(dx, dz);
  // Крюк за спину. Давно не бил: идёт прямо, иначе в толпе крюку нет конца.
  if (m.sees && clever(s) && d > stop + 1 && d < 9 && me.move.stuck < 0.4 && s.w.time - m.struckAt < 8) {
    const angle = atan2(dz, dx), rel = flank(s, m, target, angle);
    if (Math.abs(rel) < 2) {
      const a = angle + m.side * 0.9, x = target.x + cos(a) * stop, z = target.z + sin(a) * stop;
      if (s.nav.free(x, z, me.r)) return to(me, x, z);
    }
  }
  to(me, target.x, target.z, stop);
}

/** Где ждать. Рядом кто-то раз за разом не доходит до героя, а этот недавно бил: отступить и освободить проход. */
const berth = (s: Sim, me: Actor, m: Mind): number => ringOf(s, me, m) + (m.struckAt - jam.since > SATED.by ? SATED.far : 0);

/** Войти в кадр. По прямой направлением, а не к точке: иначе встал бы в хвост за теми, кто уже стоит на краю. */
function enter(s: Sim, me: Actor, m: Mind, target: Actor): void {
  const p = intoView(s, me);
  // К краю кадра здесь не пройти или он внутри стены: идёт к самой цели, так в кадр попадёт наверняка.
  if (me.move.stuck > 1 || !s.nav.free(p.x, p.z, me.r)) m.way = { x: short(target.x), z: short(target.z), until: short(s.w.time + 2), next: short(s.w.time + 2), home: false };
  if (m.way && m.way.until > s.w.time) return approach(s, me, m, target, 1);
  // Луч тонкий: плечо может упереться, поэтому шаг вперёд проверяется телом.
  const k = 0.5 / (hypot(p.x - me.x, p.z - me.z) || 1), clear = s.nav.free(me.x + (p.x - me.x) * k, me.z + (p.z - me.z) * k, me.r) && s.nav.ray(me.x, me.z, p.x, p.z, true) === 1;
  if (me.move.stuck < 0.4 && clear) dir(me, p.x - me.x, p.z - me.z, 1);
  else to(me, p.x, p.z, 0.2);
}

/** Стрелок держит от near до far. */
function keepRange(s: Sim, me: Actor, m: Mind, target: Actor, near: number, far: number, d: number): void {
  if (!m.sees) return approach(s, me, m, target, 1);
  if (d > far - 0.3) return approach(s, me, m, target, far - 1);
  if (!inView(s, me.x, me.z)) { return enter(s, me, m, target); }
  const k = 1.2 / (d || 1), x = me.x + (me.x - target.x) * k, z = me.z + (me.z - target.z) * k;
  if (d < near && s.nav.free(x, z, me.r) && inView(s, x, z)) return dir(me, me.x - target.x, me.z - target.z, clever(s) ? 1 : 0.7);
  // Зажат в углу: назад некуда, значит, только вбок. Тяга наружу держала бы его у стены столбом.
  circle(s, me, m, target, d, d < near ? 0.7 : 0.35);
}

function fight(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor, far: number, d: number, reached: boolean): void {
  const ready = me.restUntil <= s.w.time, visible = inView(s, me.x, me.z);
  m.pick = kit.attacks.length ? choose(s, me, m, kit, d) : -1;
  const next = kit.attacks[m.pick];
  // Передумал с дальнего на ближний: в той очереди и встаёт.
  if (next && m.seat && m.seat !== next.seat) leaveQueue(m);
  // Голодный за углом в двух шагах встаёт в очередь, хоть и не видит: иначе места вечно достаются тем, кто уже на виду.
  const corner = !far && !m.sees && d <= SENSE.engage && s.w.time - m.struckAt > HURRY.after;
  if (next && ready && (reached || corner) && visible) queue(s, m, next.seat);
  // Уже получил право: доведёт дело, даже если героя отбросило.
  else if (m.turn <= s.w.time || !ready || !(m.sees || corner)) leaveQueue(m);
  const mine = m.turn > s.w.time;
  if (far) return keepRange(s, me, m, target, Math.min(me.data.near ?? kit.near, far - 1), far, d);
  if (mine && next) {
    // Достаёт, но стоит за краем кадра: оттуда бить нельзя, а место он занимал бы вечно.
    if (reached && !visible) return enter(s, me, m, target);
    const stop = m.sees ? (next.reach + target.r) * 0.75 : 0.5;
    // Дошёл, а трое ещё бьют: ждёт на ходу, вплотную.
    if (m.sees && d <= next.reach + target.r + 0.3 && full(s, me, next.seat)) return circle(s, me, m, target, stop, 0.55);
    approach(s, me, m, target, stop);
    if (s.w.time - m.struckAt > HURRY.after) me.move.speed = Math.max(1, Math.min(HURRY.times, HURRY.top / me.speed));
    return;
  }
  const ring = berth(s, me, m);
  if (!m.sees || d > Math.max(RING, ring + 0.6) || (m.way && m.way.until > s.w.time)) return approach(s, me, m, target, m.sees ? ring : 0.5);
  if (reached && !visible) { return enter(s, me, m, target); }
  circle(s, me, m, target, ring, ring > RING ? 0.9 : 0.55);
}

/** Начать удар, до которого достаёт: право есть, цель видна и перед лицом. */
function strike(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor, d: number): void {
  const next = kit.attacks[m.pick];
  // Чуть ближе края зоны: стоящий на месте должен попасть под удар.
  if (!next || m.turn <= s.w.time || !m.sees || d > next.reach + target.r - 0.2 || Math.abs(turn(me.face, atan2(target.z - me.z, target.x - me.x))) > 0.4) return;
  attack(s, me, next.id);
}

/** Не достал за 6 с: обход, за 12: рассыпается. Кому дали право, а он не дошёл, тот не достал. Сам приблизился на метр: счёт заново. */
function lost(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor, d: number, reached: boolean): void {
  const now = s.w.time;
  // Поддержка сама не бьёт: ей хватает быть рядом.
  if (reached && !kit.attacks.length) m.struckAt = short(now);
  // Подошёл ближе, но так и не ударил: стена и толпа считаются с последнего удара, бегущий герой ещё дольше.
  const tired = me.rank !== 'guard' && (!reached || m.missed > 0) && now - m.struckAt > (m.sees && !m.missed ? LOST.tired : LOST.scatter);
  if (!tired && ((reached && !m.missed) || (d < m.best - 1 && hypot(me.x - m.fromX, me.z - m.fromZ) > 0.5))) {
    // Раз в четверть секунды: точнее не нужно, а врагов сорок.
    if (reached && now - m.reachAt < 0.25) return;
    m.hideAt = 0;
    m.best = short(d); m.reachAt = short(now); m.fromX = short(me.x); m.fromZ = short(me.z);
    return;
  }
  if (me.rank === 'guard') return;
  const gone = now - m.reachAt;
  if (tired || gone >= LOST.scatter) {
    if (!watched(s, me.x, me.z)) return scatter(s, me, m, kit, target);
    // На виду: сначала уходит из кадра, и только потом рассыпается где стоит.
    if (m.hideAt) {
      if (now - m.hideAt > LOST.hide) scatter(s, me, m, kit, target);
      // Дошёл, а герой пришёл следом: срок кончился вместе с уходом, иначе рассыплется перед ним посреди погони.
      else if (m.way?.until === 0) m.hideAt = 0;
      return;
    }
    const stuck = trapped(s, me, m, target);
    if (stuck || now - m.struckAt > LOST.watched) return hide(s, me, m, kit, target, stuck);
  }
  if (gone >= LOST.detour && (!m.way || (m.way.until <= now && m.way.next <= now)) && (!m.sees || me.move.stuck > 1)) detour(s, me, m, target);
}

/** Проход к цели занял тот, кто сам не сойдёт (замерший Манекен): постоял still секунд, столько ищет обход вбок, а в узком месте отступает. Только рядом с целью и на виду у неё: дальше в толпе разводит сам путь, и мешать ему нельзя. */
const ASIDE = { still: 1.5, time: 0.8, near: 6, /** Вбок не пройти (стена, вода, сосед): пробует наискось к цели, под такими углами. */ lean: [0, 0.5, 0.9] };
function restless(s: Sim, me: Actor, m: Mind, target: Actor, dt: number): void {
  const now = s.w.time, d = hypot(target.x - me.x, target.z - me.z) || 1;
  if (!m.sees || d > ASIDE.near) { if (m.still || m.asideUntil) m.still = m.asideUntil = 0; return; }
  if (hypot(me.x - m.stillX, me.z - m.stillZ) > 0.15) { m.still = 0; m.stillX = short(me.x); m.stillZ = short(me.z); } else m.still = short(m.still + dt);
  if (m.still > ASIDE.still) { m.still = 0; m.asideUntil = short(now + ASIDE.time); }
  if (m.asideUntil <= now) return;
  const ux = (me.x - target.x) / d, uz = (me.z - target.z) / d;
  for (const lean of ASIDE.lean) for (const side of [m.side, -m.side]) {
    const c = cos(lean) * side, n = sin(lean), dx = -uz * c - ux * n, dz = ux * c - uz * n, x = me.x + dx * 0.5, z = me.z + dz * 0.5;
    if (closed(s, me, target, x, z) || hypot(x - target.x, z - target.z) < me.r + target.r) continue;
    m.side = side;
    return dir(me, dx, dz, 0.8);
  }
  // Заперт со всех сторон: идёт как шёл, навигация протиснет.
  if (!closed(s, me, target, me.x + ux * 0.5, me.z + uz * 0.5)) dir(me, ux, uz, 0.8);
}

function chase(s: Sim, me: Actor, m: Mind, kit: Kit, target: Actor | null, dt: number): void {
  const now = s.w.time, hero = s.hero.actor(), mob = s.reg.mobs[me.def];
  if (!target) {
    m.lost ??= { at: short(now), x: short(hero.x), z: short(hero.z) };
    leaveQueue(m);
    if (now - m.lost.at > SENSE.forget) goTo(s, me, 'home');
    else to(me, m.lost.x, m.lost.z, 0.5);
    return;
  }
  if (m.lost) { m.lost = null; m.reachAt = short(now); }
  const d = hypot(target.x - me.x, target.z - me.z);
  if (hypot(hero.x - me.x, hero.z - me.z) > SENSE.leash && d > SENSE.engage && !besieged(s, me)) return goTo(s, me, 'home');
  if ((s.w.tick + me.id) % SIGHT_EVERY === 0) {
    // Бойцу мало видеть: через низкий забор не достать.
    m.sees = kit.attacks[0]?.seat === 'melee' ? s.nav.ray(me.x, me.z, target.x, target.z, true) === 1 : s.nav.sees(me, target);
    if (m.sees) m.blindAt = 0; else m.blindAt ||= short(now);
  }
  const far = farOf(s, me, kit), reached = m.sees && d <= (far || Math.max(SENSE.engage, kit.reach + 1));
  fight(s, me, m, kit, target, far, d, reached);
  const before = me.move.mode;
  mob?.think?.(s, me, dt);
  if (me.action || me.ai.state !== 'chase') return;
  // Повадка сама поставила stay: стоит намеренно, не бьёт и не считается застрявшим.
  if (me.move.mode === 'stay' && before !== 'stay') { m.reachAt = short(now); leaveQueue(m); return; }
  if (me.rank !== 'guard' && me.rank !== 'boss') restless(s, me, m, target, dt);
  strike(s, me, m, kit, target, d);
  if (!me.action) lost(s, me, m, kit, target, d, reached);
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
    const kit = kitOf(s, me.def);
    if (state === 'scatter') { gather(s, me, mindOf(s, me), kit); continue; }
    if (me.action) { s.reg.mobs[me.def]?.think?.(s, me, dt); continue; }
    // Чучело без повадки замечает, но не ходит.
    if (state === 'idle' || state === 'sleep') { if (kit.known || target) rest(s, me, s.w.mod.ai.minds[me.id], target); if (!kit.known) me.move.mode = 'stay'; } else if (!kit.known) continue;
    else if (state === 'notice') { me.move.mode = 'stay'; if (s.w.time - me.ai.since >= SENSE.notice) goTo(s, me, 'chase'); } else if (state === 'home') goHome(s, me, mindOf(s, me), target);
    else chase(s, me, mindOf(s, me), kit, target, dt);
    if (!me.action) face(s, me, target, dt);
  }
}
