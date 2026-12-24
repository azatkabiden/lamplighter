import type { Sim } from '../../../core/api.ts';
import type { Actor, Id } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { blankActor } from '../../../core/make.ts';
import { range } from '../../../core/rng.ts';
import { data } from '../../../data/index.ts';
import { foeHealth, foeLead } from '../../../data/formulas.ts';
import { FOES } from '../../../data/rules.ts';
import { within } from '../../../data/worlds/place.ts';

export interface Fight {
  /** Главное тело; 0 — боя нет. */
  id: Id;
  introUntil: number;
  /** Герой погиб или вышел с арены: страж ждёт на своём месте. */
  away: boolean;
  /** Герой на входе в бой: здоровье и щит долями, заряд вспышки. */
  enter: Enter;
  /** Свойства элитных выпадают раз на бой: выходом из игры их не перебросить. */
  props: Record<string, string[]>;
}
export interface Enter { hp: number; shield: number; flash: number }
declare module '../../../core/types.ts' {
  interface ModuleState { boss: Fight }
  /** met — с кем бой уже начинали: вступление показывают один раз. */
  interface ProfileParts { boss?: { met: string[] } }
}
export const blankFight = (): Fight => ({ id: 0, introUntil: 0, away: false, enter: { hp: 1, shield: 0, flash: 0 }, props: {} });

/** Секунд: вступление босса, стража и повторного боя; между атаками одной связки; после возвращения героя. */
export const TIME = { boss: 3, guard: 1.5, again: 0.6, gap: 0.35, back: 1 };

export const heroNow = (s: Sim): Enter => { const h = s.hero.actor(); return { hp: h.hp / h.maxHp, shield: h.shield / h.maxHp, flash: s.w.hero.flash }; };
/** Страж, поставленный без s.boss.start, в бою: заметил героя или ранен. */
export const engaged = (a: Actor): boolean => a.rank === 'guard' && a.hp > 0 && ((a.ai.state !== 'idle' && a.ai.state !== 'sleep') || a.hp < a.maxHp);

/** Бой начнётся заново, поэтому набранное в нём не остаётся: у героя не больше, чем было на входе. */
export function repay(s: Sim): void {
  const h = s.hero.actor(), { hp, shield, flash } = s.w.mod.boss.enter;
  h.hp = Math.min(h.hp, hp * h.maxHp);
  h.shield = Math.min(h.shield, shield * h.maxHp);
  s.w.hero.flash = Math.min(s.w.hero.flash, flash);
}
/** Пока боя нет, вход это «сейчас». */
export function remember(s: Sim): void {
  if (!s.w.actors.some((a) => !a.dead && engaged(a))) s.w.mod.boss.enter = heroNow(s);
}

export const active = (s: Sim): Actor | null => {
  const a = s.w.mod.boss.id ? s.actor(s.w.mod.boss.id) : null;
  return a && !a.dead ? a : null;
};
/** Все тела боя: у Хора три, у Близнецов два, здоровье у главного. */
export const bodies = (s: Sim, main: Actor): Actor[] => s.w.actors.filter((a) => !a.dead && (a === main || a.body === main.id));

export function bounds(s: Sim, a: Actor): void {
  const at = s.reg.bosses[a.def].phases, n = a.data.phase;
  // Последнюю фазу босс может ограничить сам в phase().
  a.hpFloor = n < at.length ? at[n] * a.maxHp : 0;
  a.hpCap = n > 0 ? at[n - 1] * a.maxHp : FOREVER;
}

const FRESH = blankActor();
/** Размер, скорость и здоровье из таблиц. Прибавка Ночи и Тьмы у босса только в уроне: с ней бой длился бы больше трёх минут. Что mobs.<страж>.spawn поставил сам, остаётся. */
export function fit(s: Sim, a: Actor): void {
  const guard = data.guards[a.def], row = guard ?? data.bosses[a.def];
  const base = guard ? data.foes[guard.base].speed : 4;
  a.weight = 'heavy';
  if (a.r === FRESH.r) a.r = row?.r ?? 1.5;
  if (a.speed === FRESH.speed) a.speed = Math.max(3, Math.min(4.5, base));
  const own = a.maxHp !== FRESH.maxHp ? a.maxHp : a.hp !== FRESH.hp ? a.hp : 0;
  a.hp = a.maxHp = own || (row?.hp ?? 3800) * foeHealth(a.power - (guard ? 0 : foeLead(s.w.run)));
}

/** Настройки поворота и чутья из spawn переживают начало заново, остальное в data нажито боем. */
export const settings = (a: Actor): Record<string, number> =>
  Object.fromEntries(Object.entries(a.data).filter(([k]) => k === 'turn' || k === 'notice' || k === 'near' || k === 'far'));

/** Бой выигран: всё вражеское на поле больше не ранит, чьё бы оно ни было, и с героя сходит вред. */
export function peace(s: Sim): void {
  const foe = (id: Id): boolean => { const a = s.actor(id); return id !== 0 && (!a || a.team === 'foe'); };
  for (const list of [s.w.shots, s.w.zones]) for (const o of list) if (o.team === 'foe' || (o.team === 'none' && foe(o.owner))) o.dead = true;
  for (const o of s.w.timers) if (foe(o.owner)) o.dead = true;
  s.combat.cleanse(s.hero.actor());
}

/** Снять с существа всё, что нажил бой: замах, призванных, снаряды, зоны, состояния. */
export function calm(s: Sim, a: Actor): void {
  const { w } = s, gone = new Set([a.id]);
  s.ai.interrupt(a);
  for (const o of w.actors) if (o.master === a.id) { o.dead = true; gone.add(o.id); }
  for (const list of [w.shots, w.zones, w.timers, w.walls]) for (const o of list) if (gone.has(o.owner) || ('follow' in o && gone.has(o.follow))) { if (list === w.walls) s.level.dropWall(o.id); else o.dead = true; }
  s.place(a, a.ai.homeX, a.ai.homeZ);
  a.move.mode = 'stay';
  Object.assign(a, { hp: a.maxHp, hpFloor: 0, hpCap: FOREVER, shield: 0, shieldUntil: 0, layer: 'ground', restUntil: 0, safeUntil: 0, wardUntil: 0, target: 0, lure: 0, hidden: false });
  a.statuses.length = 0;
  for (const p of a.perks) if (p.id.startsWith('elite.')) p.data = {};
}

/** Кусок карты, на котором стоит страж. Без куска-арены (проба) его нет. */
const arenaOf = (s: Sim, x: number, z: number): number => s.map.pieces.findIndex((p) => p.role === 'arena' && within(p, x, z));
/** Группа куска, та же, что у level: по ней он, закрыв ворота, возвращает внутрь оставшихся снаружи. */
const groupAt = (s: Sim, x: number, z: number): number => { const room = arenaOf(s, x, z); return room < 0 ? 0 : 10 + room; };

export function start(s: Sim, def: string, x: number, z: number): Actor {
  const guard = data.guards[def], rank = guard ? 'guard' : 'boss', row = s.reg.bosses[def];
  if (!row) throw new Error(`Нет босса ${def}`);
  const met = (s.w.profile.parts.boss ??= { met: [] }).met, again = met.includes(def);
  if (!again) met.push(def);
  if (!active(s)) remember(s);
  const group = groupAt(s, x, z), a = s.ai.spawn(def, x, z, { rank, group });
  fit(s, a);
  const props = (s.w.mod.boss.props[def] ??= s.elite.roll(-1, rank));
  s.elite.make(a, props);
  const crowd = [a];
  for (let i = 1; i < (guard?.numbers.bodies ?? 1); i++) {
    const at = s.nav.nearest(x + (i % 2 ? 3 : -3), z, 1), b = s.ai.spawn(def, at.x, at.z, { rank, group });
    fit(s, b);
    b.body = a.id;
    // Щит, ком и магнит только у главного: втроём их было бы втрое больше.
    s.elite.make(b, props.filter((p) => ['elite.fast', 'elite.fire-trail', 'elite.vampire', 'elite.mirror'].includes(p)));
    crowd.push(b);
  }
  Object.assign(s.w.mod.boss, { id: a.id, introUntil: s.w.time + (again ? TIME.again : TIME[rank]), away: false });
  a.data.phase = 0;
  bounds(s, a);
  for (const b of crowd) { b.ai.state = 'boss'; if (guard) s.addPerk(b, 'boss.guard'); }
  row.start?.(s, a, again);
  s.emit('bossStart', { actor: a.id, def, again });
  return a;
}

/** Бой с начала: вылазку продолжили посреди него. */
export function restart(s: Sim): void {
  const f = s.w.mod.boss, a = active(s);
  if (!f.id) return;
  // Арену уже убрал генератор: он позовёт start, когда герой войдёт.
  if (!a) { f.id = 0; return; }
  for (const b of bodies(s, a)) { calm(s, b); b.data = settings(b); b.ai.state = 'boss'; }
  a.data.phase = 0;
  bounds(s, a);
  Object.assign(f, { introUntil: s.w.time + TIME.again, away: false });
  s.reg.bosses[a.def].resume?.(s, a);
  s.emit('bossStart', { actor: a.id, def: a.def, again: true });
}

/** Из-под земли и из воздуха на землю. Сорванный прыжок сажает nav, он знает, откуда прыгали. */
function rise(s: Sim, a: Actor): void {
  if (a.data.leap) { if (a.drive?.mode === 'leap') a.drive = null; return; }
  if (a.layer === 'ground') return;
  a.layer = 'ground';
  if (!s.nav.free(a.x, a.z, a.r)) { const at = s.nav.nearest(a.x, a.z, a.r); s.place(a, at.x, at.z); }
  s.emit('layer', { actor: a.id, layer: 'ground' });
}
/** Замах, связка и отложенные повторы (s.ai.repeat) сорваны. */
function hush(s: Sim, a: Actor): void {
  s.ai.interrupt(a);
  const { ai } = s.w.mod;
  for (const e of ai.echoes) if (e.owner === a.id && e.go) { a.action = e.act; s.ai.interrupt(a); }
  ai.echoes = ai.echoes.filter((e) => e.owner !== a.id);
  a.data.acted = a.data.link = a.data.comboAt = 0;
}
function free(s: Sim, a: Actor): void {
  for (const id of ['stun', 'frozen'] as const) {
    if (!s.combat.has(a, id)) continue;
    a.statuses = a.statuses.filter((st) => st.id !== id);
    s.emit('status', { target: a.id, status: id, stacks: 0, on: false });
  }
}

function nextPhase(s: Sim, a: Actor): void {
  const f = s.w.mod.boss, until = s.w.time + FOES.boss.phaseSafe;
  a.data.phase++;
  f.introUntil = 0;
  for (const b of bodies(s, a)) {
    hush(s, b);
    b.wardUntil = b.restUntil = until;
    b.move.mode = 'stay';
    rise(s, b);
    free(s, b);
    for (const z of s.w.zones) if (z.owner === b.id && z.pull) z.dead = true;
  }
  bounds(s, a);
  for (const shot of s.w.shots) shot.dead = true;
  s.emit('phase', { actor: a.id, phase: a.data.phase });
  s.reg.bosses[a.def].phase?.(s, a, a.data.phase);
}

/** Герой не на арене. Без куска-арены (проба) он всегда на ней. */
function left(s: Sim, a: Actor): boolean {
  const h = s.hero.actor(), room = s.map.pieces[arenaOf(s, a.ai.homeX, a.ai.homeZ)];
  return !!room && (h.hp <= 0 || !within(room, h.x, h.z));
}

function waitHome(s: Sim, f: Fight, all: Actor[]): void {
  for (const b of all) {
    if (!f.away) hush(s, b);
    rise(s, b);
    // Из дверей его не расстрелять.
    b.wardUntil = Math.max(b.wardUntil, s.w.time + 0.1);
    if (b.rank === 'boss') b.ai.state = 'idle';
    Object.assign(b.move, { mode: 'to', x: b.ai.homeX, z: b.ai.homeZ, stop: 0.3, speed: 1 });
  }
  f.away = true;
}

/** Тело вынесло за ворота, а герой внутри: само идёт домой, а если ворота закрылись, там и окажется. */
function strayed(s: Sim, a: Actor, me: Actor): boolean {
  const room = s.map.pieces[arenaOf(s, a.ai.homeX, a.ai.homeZ)], d = me.data, now = s.w.time;
  if (!room || within(room, me.x, me.z)) { if (d.outAt) d.outAt = 0; return false; }
  if (me.action) return false;
  d.outAt ||= now;
  Object.assign(me.move, { mode: 'to', x: me.ai.homeX, z: me.ai.homeZ, stop: 0.3, speed: 1 });
  if (now - d.outAt < 1.5) return true;
  const at = s.nav.nearest(me.ai.homeX, me.ai.homeZ, me.r);
  s.place(me, at.x, at.z);
  return true;
}

/** После атаки: внутри связки (data.link) короткая пауза, после неё передышка. Паузу, которую босс назначил себе сам (длинную или никакой), не трогаем. */
function rest(s: Sim, me: Actor): void {
  const d = me.data, now = s.w.time;
  if (me.action) { if (!me.action.id.startsWith('elite.')) d.acted = 1; return; }
  if (!d.acted) return;
  d.acted = 0;
  const more = d.link ?? 0;
  d.link = Math.max(0, more - 1);
  if (me.restUntil > now && me.restUntil <= now + FOES.rest[1] + 0.01) me.restUntil = now + (more > 0 ? TIME.gap : pause(s, me));
}
export function pause(s: Sim, me: Actor): number {
  const { rest: [lo, hi], darkRest } = FOES.boss;
  return (range(s.w.rng.boss, lo, hi) * (s.difficulty.rules() === 'dark' ? darkRest : 1)) / (1 + Math.max(0, me.mods.attackSpeed));
}

export function step(s: Sim, dt: number): void {
  const f = s.w.mod.boss, a = active(s), now = s.w.time;
  if (!a) { remember(s); return; }
  const b = s.reg.bosses[a.def], all = bodies(s, a);
  if (a.data.phase < b.phases.length && a.hp <= a.hpFloor) nextPhase(s, a);
  if (now < f.introUntil) {
    for (const it of all) { it.wardUntil = Math.max(it.wardUntil, f.introUntil); it.move.mode = 'stay'; }
    return;
  }
  if (left(s, a)) { waitHome(s, f, all); return; }
  if (f.away) {
    f.away = false;
    // Оплаченное здоровье записал крючок revive. Пришёл обратно раненым: вход считается отсюда.
    f.enter.hp = Math.min(f.enter.hp, heroNow(s).hp);
    for (const it of all) { it.ai.state = 'boss'; it.restUntil = now + TIME.back; }
    s.emit('bossStart', { actor: a.id, def: a.def, again: true });
  }
  for (const me of all) {
    rest(s, me);
    if (me.dead || me.tempo === 0 || me.wardUntil > now || a.wardUntil > now || (me.drive && me.drive.t < me.drive.time)) continue;
    if (strayed(s, a, me)) continue;
    if (s.ai.target(me)) b.think(s, me, a.data.phase, dt);
    else if (!me.action) me.move.mode = 'stay';
  }
}
