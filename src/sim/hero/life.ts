import type { Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import { buttons } from '../../core/make.ts';
import type { Actor, Vec } from '../../core/types.ts';
import { FOES, HERO } from '../../data/rules.ts';
import { dropUse, endRoll, halt } from './move.ts';

/** Invulnerability after return, s: foes may have gathered at the campfire. */
const REVIVE_SAFE = 2;
/** A foe hasn't noticed the hero yet, sleeps, or already lost them and walks home. */
const UNAWARE = ['idle', 'sleep', 'home'];

/** Abort everything the hero was doing: knocked down or died. */
function drop(s: Sim, me: Actor): void {
  halt(me);
  dropUse(s);
  // nav removes a finished drive.
  if (me.drive && me.drive.mode !== 'leap') me.drive.t = me.drive.time;
  endRoll(s, me);
  s.melee.cancel('down');
  s.ranged.cancel();
}

export function onHit(s: Sim, e: EventMap['hit']): void {
  const h = s.w.hero, now = s.w.time;
  if ((e.target === h.id || e.source === h.id) && e.amount + e.absorbed > 0) h.combatUntil = now + HERO.combatTime;
  if (e.target !== h.id || !e.heavy || h.downAgainAt > now) return;
  const me = s.hero.actor();
  if (me.hp <= 0 || me.mods.steady) return;
  h.downUntil = now + HERO.downTime;
  h.downAgainAt = now + HERO.downEvery;
  drop(s, me);
}

/** Combat lasts while any foe sees the hero. A guardian the hero left waits at home and doesn't count. 0.1 s margin: next tick's commands run before this check. */
export function watch(s: Sim): void {
  const h = s.w.hero;
  if (s.w.actors.some((a) => a.team === 'foe' && !a.dead && !UNAWARE.includes(a.ai.state) && !(a.ai.state === 'boss' && s.w.mod.boss?.away))) h.combatUntil = Math.max(h.combatUntil, s.w.time + 0.1);
}

/** Death, wait and return. true: the hero is down, input has no effect. */
export function dead(s: Sim, me: Actor): boolean {
  const { hero: h, run, time: now } = s.w;
  if (me.hp > 0 && !h.reviveAt) return false;
  // Healing that arrives after death doesn't revive.
  me.hp = 0;
  if (!h.reviveAt) {
    h.reviveAt = now + HERO.reviveDelay;
    h.downUntil = 0;
    drop(s, me);
    // Beacon lit or run over: no attempt spent, a win stays a win.
    if (!run.done && !run.over) s.emit('heroDown', { triesLeft: --run.tries });
  } else if (now >= h.reviveAt) {
    if (run.done || run.over === 'win' || (!run.over && run.tries > 0)) revive(s, me);
    else if (!run.over) s.campaign.over('lost');
  }
  return true;
}

/** Last campfire, otherwise the entrance. An Abyss floor always from the start. */
function toRest(s: Sim, me: Actor): void {
  const { rest, kind } = s.w.run;
  stand(s, me, (kind !== 'abyss' && rest && s.level.spot(rest)[0]) || s.level.spot('start')[0] || { x: 0, z: 0 });
}
function stand(s: Sim, me: Actor, spot: Vec): void {
  const h = s.w.hero, at = s.nav.nearest(spot.x, spot.z, me.r);
  s.place(me, at.x, at.z);
  me.wardUntil = s.w.time + REVIVE_SAFE;
  h.downUntil = h.downAgainAt = 0;
  h.buffered = buttons(-1);
}

/** Run resumed from the menu: hero at the campfire, health and everything else as before. */
export function resume(s: Sim): void {
  const me = s.hero.actor();
  drop(s, me);
  me.action = null;
  me.layer = 'ground';
  me.platform = 0;
  me.vx = me.vz = 0;
  s.w.hero.held = buttons(false);
  toRest(s, me);
}

function revive(s: Sim, me: Actor): void {
  const { hero: h, run } = s.w;
  // After the beacon there's nothing to fear: gets up where fallen and strolls on.
  if (run.done || run.over) stand(s, me, { x: me.safeX, z: me.safeZ });
  else toRest(s, me);
  h.reviveAt = 0;
  s.combat.cleanse(me);
  me.hp = me.maxHp;
  me.shield = 0;
  for (const a of s.w.actors) {
    // Shared health is healed once, at the main body.
    if (a.team !== 'foe' || a.dead || a.body) continue;
    if (a.rank === 'elite') s.combat.heal(a, a.maxHp, 'other');
    else if (a.rank !== 'plain') s.combat.heal(a, a.maxHp * FOES.boss.reviveHeal, 'other');
  }
  s.emit('revive', { x: me.x, z: me.z });
}
