import type { ShotSpec, Sim } from '../../core/api.ts';
import { blow, takePress } from '../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../core/math.ts';
import type { Action, Actor, Blow, Button, Shot } from '../../core/types.ts';
import { DT, FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { AMMO, HERO } from '../../data/rules.ts';
import type { RangedFamily } from '../../data/types.ts';
import { beam, chain } from './flight.ts';

/** burst: burst bolts not yet flown, burstAt: when the next. turn: until when melee yields its turn to the shot. */
export interface RangedState { burst: number; burstAt: number; turn: number }
declare module '../../core/types.ts' { interface ModuleState { ranged: RangedState } }
export const blank = (): RangedState => ({ burst: 0, burstAt: 0, turn: 0 });

/** Tempo shared by all ranged weapons: swapping items can't bypass it. */
const KEY = 'ranged:shot';
/** Time and charges add up from fractions. */
const EPS = 1e-6;

// Built from data once: not world state. The Toad King's mouth looks for a bomb under this name.
const blows: Record<string, { plain: Blow; drawn: Blow }> = {};
for (const f of Object.values(data.ranged)) {
  const lob = f.mode === 'lob', base = { tag: lob ? 'bomb' : f.id, kind: 'ranged', scale: 'ranged', hitsAir: !lob, area: lob } as const;
  blows[f.id] = { plain: blow({ ...base, base: f.damage }), drawn: blow({ ...base, base: f.drawnDamage }) };
}

// ───────────── Stock

const costOf = (f: RangedFamily): number => (f.mode === 'beam' ? f.time : 1);

/** How many charges can be stocked: flying discs still return. */
function room(s: Sim): number {
  const h = s.w.hero;
  if (data.ranged[s.hero.weapon('ranged')?.family ?? '']?.mode !== 'disc') return h.ammoMax;
  let out = 0;
  for (const o of s.w.shots) if (!o.dead && o.owner === h.id && o.data.part) out += o.data.part * h.ammoMax;
  return Math.max(0, h.ammoMax - out);
}

export function addAmmo(s: Sim, amount: number): void {
  const ctx = { amount }, h = s.w.hero;
  s.fire(s.hero.actor(), 'ammoGain', ctx);
  h.ammo = Math.max(h.ammo, Math.min(room(s), h.ammo + ctx.amount));
}

/** A charge returns itself every 6 s. A disc returns so only if lost: a boss phase change erased it or it was reflected. */
function refill(s: Sim): void {
  const h = s.w.hero, now = s.w.time;
  if (h.ammo >= room(s) - EPS) h.ammoRefillAt = 0;
  else if (!h.ammoRefillAt) h.ammoRefillAt = now + AMMO.refill;
  else if (now >= h.ammoRefillAt - EPS) { h.ammoRefillAt += AMMO.refill; addAmmo(s, 1); }
}

function pay(s: Sim, me: Actor, amount: number): number {
  const ctx = { amount }, h = s.w.hero;
  s.fire(me, 'ammoSpend', ctx);
  h.ammo -= ctx.amount;
  if (h.ammo < EPS) h.ammo = 0;
  // The clock runs from this tick, not the next.
  refill(s);
  return ctx.amount;
}

// ───────────── Shot

const live = (s: Sim, b: Button): boolean => s.w.hero.buffered[b] >= 0 && s.w.time - s.w.hero.buffered[b] <= HERO.buffer;
const rate = (me: Actor): number => (1 + me.mods.shotSpeed) * me.tempo;

function aim(s: Sim, me: Actor): number {
  const dx = s.w.hero.aimX - me.x, dz = s.w.hero.aimZ - me.z;
  return hypot(dx, dz) > 0.1 ? atan2(dz, dx) : me.face;
}

/** Hand busy with a shot: no new one, no hit. The last tick's remainder isn't lost, or tempo would depend on how it falls on ticks. */
function rest(s: Sim, me: Actor, time: number): void {
  const now = s.w.time, last = s.w.cooldowns[KEY]?.ready ?? 0, left = (now - last < DT ? last - now : 0) + time;
  s.cooldown(KEY, left - EPS);
  me.restUntil = now + left - EPS;
}

function loose(s: Sim, me: Actor, f: RangedFamily, o: Partial<ShotSpec> = {}): Shot {
  me.face = o.face ?? aim(s, me);
  return s.ranged.fire({ def: f.id, owner: me.id, team: me.team, x: me.x, z: me.z, face: me.face, speed: f.speed, maxDist: f.range, blow: blows[f.id].plain, ...o });
}

function action(s: Sim, me: Actor, f: RangedFamily, phase: Action['phase'], total: number, t: number): Action {
  const h = s.w.hero, face = aim(s, me);
  me.face = face;
  return (me.action = {
    id: f.id, step: 0, phase, t, windup: f.drawTime, total, speed: 1 + me.mods.shotSpeed, held: 0, area: 1, power: 1, swing: s.newId(),
    face, x: h.aimX, z: h.aimZ, zone: 0, data: {},
  });
}

function shootBow(s: Sim, me: Actor, f: RangedFamily, full: boolean): void {
  me.action = null;
  pay(s, me, 1);
  loose(s, me, f, full ? { blow: blows[f.id].drawn, pierce: f.numbers.targets - 1 } : {});
  if (!full) rest(s, me, f.time);
}

/** Released early: normal shot. Drawn full: flies itself, holding draws the next. */
function draw(s: Sim, me: Actor, act: Action, f: RangedFamily, dt: number): void {
  const h = s.w.hero;
  // A new attack press wins, the arrow stays in stock.
  if (live(s, 'melee')) { me.action = null; return; }
  act.speed = 1 + me.mods.shotSpeed;
  act.t += dt * rate(me);
  act.held += dt * me.tempo;
  act.x = h.aimX;
  act.z = h.aimZ;
  me.face = act.face = aim(s, me);
  if (act.t >= act.windup - EPS) {
    shootBow(s, me, f, true);
    // Both buttons held: attack's turn.
    if (h.held.ranged && !h.held.melee && h.ammo >= 1 - EPS && !me.action) action(s, me, f, 'windup', f.drawTime, Math.max(0, act.t - act.windup));
  } else if (!h.held.ranged) shootBow(s, me, f, false);
}

function bolts(s: Sim, me: Actor, f: RangedFamily): void {
  const st = s.w.mod.ranged;
  while (st.burst > 0 && s.w.time >= st.burstAt - EPS) {
    st.burst--;
    st.burstAt += f.numbers.gap / rate(me);
    const wide = hypot(me.move.x, me.move.z) > 0.1 ? f.spreadMoving : f.spread, face = aim(s, me);
    loose(s, me, f, { face: face + (s.rnd('combat') - 0.5) * wide, pierce: f.numbers.targets - 1, data: { splash: st.burst ? 0 : 1 } });
    me.face = face;
  }
}

function lob(s: Sim, me: Actor, f: RangedFamily): void {
  const face = aim(s, me), d = Math.min(f.range, hypot(s.w.hero.aimX - me.x, s.w.hero.aimZ - me.z));
  loose(s, me, f, { face, total: f.numbers.flight, tx: me.x + cos(face) * d, tz: me.z + sin(face) * d, data: { area: f.area } });
}

/** A beam tick is a projectile living one instant: charms and items see it like an arrow. */
function tick(s: Sim, me: Actor, act: Action, f: RangedFamily): void {
  pay(s, me, costOf(f));
  const shot = loose(s, me, f, { face: act.face, speed: 1 }), n = f.numbers, main = beam(s, shot);
  const near = main ? chain(s, shot, main, n.chain, n.share, n.radius) : [];
  // For the art: where the beam ended and to whom it jumped.
  act.x = shot.x;
  act.z = shot.z;
  act.data.main = main?.id ?? 0;
  act.data.near1 = near[0] ?? 0;
  act.data.near2 = near[1] ?? 0;
}

function shine(s: Sim, me: Actor, act: Action, f: RangedFamily, dt: number): void {
  const h = s.w.hero;
  act.speed = 1 + me.mods.shotSpeed;
  act.t += dt * rate(me);
  act.held += dt * me.tempo;
  me.face = act.face = aim(s, me);
  const wait = act.data.next - act.t;
  if (live(s, 'melee') || !h.held.ranged || (wait <= EPS && h.ammo < costOf(f) - EPS)) {
    me.action = null;
    if (wait > EPS) rest(s, me, wait / rate(me));
    return;
  }
  if (wait > EPS) return;
  act.data.next += f.time;
  tick(s, me, act, f);
}

function begin(s: Sim, me: Actor, f: RangedFamily): void {
  const h = s.w.hero, st = s.w.mod.ranged;
  if (f.mode === 'draw') {
    action(s, me, f, 'windup', f.drawTime, 0);
    if (!h.held.ranged) shootBow(s, me, f, false);
  } else if (f.mode === 'beam') {
    const act = action(s, me, f, 'hold', FOREVER, 0);
    act.data.next = f.time;
    tick(s, me, act, f);
  } else {
    const paid = pay(s, me, 1);
    rest(s, me, f.time / rate(me));
    if (f.mode === 'burst') { st.burst = f.burst; st.burstAt = s.w.time; bolts(s, me, f); }
    else if (f.mode === 'lob') lob(s, me, f);
    else if (f.mode === 'disc') loose(s, me, f, { bounce: f.numbers.bounce, data: { back: 1, full: 2, clean: f.numbers.bounce, radius: f.numbers.radius, seek: f.numbers.seek, part: paid / h.ammoMax, paid } });
    else loose(s, me, f);
  }
}

export function shoot(s: Sim, dt: number): void {
  const h = s.w.hero, me = s.hero.actor(), item = s.hero.weapon('ranged'), st = (s.w.mod.ranged ??= blank()), now = s.w.time;
  if (!item) return;
  const f = data.ranged[item.family];
  refill(s);
  // Down, frozen or dead: what's started is cut off, not waiting.
  if (me.hp <= 0 || me.tempo === 0 || h.downUntil > now) { if (st.burst || data.ranged[me.action?.id ?? '']) cancel(s); return; }
  const act = me.action, rolling = me.drive !== null && me.drive.t < me.drive.time;
  if (act?.id === f.id) { if (f.mode === 'beam') shine(s, me, act, f, dt); else draw(s, me, act, f, dt); return; }
  // A roll frees the hand from its own pause, leaves others'.
  if (rolling) { if (Math.abs(me.restUntil - (s.w.cooldowns[KEY]?.ready ?? 0)) < EPS) me.restUntil = 0; return; }
  if (!act && st.burst > 0) { bolts(s, me, f); return; }
  const pressed = live(s, 'ranged'), enough = h.ammo >= costOf(f) - EPS;
  if (act) {
    // The shot waits for the hit to end. Attack held: the series yields one tick, or the press would be lost.
    if (pressed && enough && (me.restUntil <= now || me.restUntil === st.turn)) me.restUntil = st.turn = now + DT * 1.5;
    return;
  }
  if ((!pressed && !h.held.ranged) || !s.ready(KEY) || (me.restUntil > now && me.restUntil !== st.turn)) return;
  takePress(h, 'ranged', now);
  if (enough) begin(s, me, f);
  else if (pressed) s.emit('denied', { what: 'ammo' });
}

/** Roll, fall, item swap: draw, burst and beam break off. Tempo stays, or swapping to the same item would clear it. */
export function cancel(s: Sim): void {
  const me = s.hero.actor(), act = me.action, f = data.ranged[act?.id ?? ''];
  if (act && f) {
    if (f.mode === 'beam' && act.data.next > act.t) rest(s, me, (act.data.next - act.t) / act.speed);
    me.action = null;
  }
  if (s.w.mod.ranged) s.w.mod.ranged.burst = 0;
}
