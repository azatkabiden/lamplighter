import type { Sim } from '../../core/api.ts';
import type { EventMap } from '../../core/events.ts';
import { buttons } from '../../core/make.ts';
import type { Actor, Vec } from '../../core/types.ts';
import { FOES, HERO } from '../../data/rules.ts';
import { dropUse, endRoll, halt } from './move.ts';

/** Неуязвимость после возврата, с: враги могли собраться у привала. */
const REVIVE_SAFE = 2;
/** Враг ещё не заметил героя, спит или уже потерял его и идёт домой. */
const UNAWARE = ['idle', 'sleep', 'home'];

/** Прервать всё, что герой делал: сбит с ног или погиб. */
function drop(s: Sim, me: Actor): void {
  halt(me);
  dropUse(s);
  // Законченный drive снимет nav.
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

/** Пока хоть один враг видит героя, бой идёт. Страж, от которого герой ушёл, ждёт дома и не в счёт. Запас 0,1 с: команды следующего шага идут раньше этой проверки. */
export function watch(s: Sim): void {
  const h = s.w.hero;
  if (s.w.actors.some((a) => a.team === 'foe' && !a.dead && !UNAWARE.includes(a.ai.state) && !(a.ai.state === 'boss' && s.w.mod.boss?.away))) h.combatUntil = Math.max(h.combatUntil, s.w.time + 0.1);
}

/** Гибель, ожидание и возврат. true: герой лежит, ввод не действует. */
export function dead(s: Sim, me: Actor): boolean {
  const { hero: h, run, time: now } = s.w;
  if (me.hp > 0 && !h.reviveAt) return false;
  // Лечение, пришедшее после гибели, не поднимает.
  me.hp = 0;
  if (!h.reviveAt) {
    h.reviveAt = now + HERO.reviveDelay;
    h.downUntil = 0;
    drop(s, me);
    // Маяк горит или вылазка кончилась: попытка не тратится, победа остаётся победой.
    if (!run.done && !run.over) s.emit('heroDown', { triesLeft: --run.tries });
  } else if (now >= h.reviveAt) {
    if (run.done || run.over === 'win' || (!run.over && run.tries > 0)) revive(s, me);
    else if (!run.over) s.campaign.over('lost');
  }
  return true;
}

/** Последний привал, без него вход. Этаж Бездны всегда с начала. */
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

/** Вылазку продолжили из меню: герой на привале, здоровье и всё остальное как были. */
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
  // После маяка бояться нечего: встаёт, где упал, и гуляет дальше.
  if (run.done || run.over) stand(s, me, { x: me.safeX, z: me.safeZ });
  else toRest(s, me);
  h.reviveAt = 0;
  s.combat.cleanse(me);
  me.hp = me.maxHp;
  me.shield = 0;
  for (const a of s.w.actors) {
    // Общее здоровье лечится один раз, у главного тела.
    if (a.team !== 'foe' || a.dead || a.body) continue;
    if (a.rank === 'elite') s.combat.heal(a, a.maxHp, 'other');
    else if (a.rank !== 'plain') s.combat.heal(a, a.maxHp * FOES.boss.reviveHeal, 'other');
  }
  s.emit('revive', { x: me.x, z: me.z });
}
