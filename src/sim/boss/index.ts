import type { Module, Sim } from '../../core/api.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { FOES } from '../../data/rules.ts';
import { active, blankFight, calm, engaged, heroNow, peace, repay, restart, settings, start, step } from './core/fight.ts';
import { guards } from './core/guard.ts';

/**
 * Каркас стража и босса. Бой начинает s.boss.start(def, x, z), дальше каркас сам ведёт вступление (один раз за игру),
 * фазы, 1,5 с неуязвимости на смене, исчезновение снарядов, паузы, свойства элитных на Ночи и Тьме, возвращение героя
 * и начало заново после выхода из игры. Герой погиб или вышел с арены: страж неуязвим и ждёт на месте. Двери ведёт level.
 *
 * СТРАЖ готов без кода: атаки из data.guards, урон 12 и 22, удар вблизи, чередование. Нужна только своя атака.
 * Косолап целиком (папка мира, sim/mobs/forest):
 *
 *   const row = data.attacks['kosolap.roar'];
 *   attacks: { 'kosolap.roar': { windup: row.windup, tail: row.tail, seat: 'free', touch(s, me) { s.boss.summon(me, 'shoroh', row.numbers.summon); } } }
 *
 * bosses.<страж> занят каркасом. Добавки идут в mobs.<страж>:
 *   spawn        своё здоровье (учесть foeHealth), размер, скорость, me.data.turn: каркас их не перепишет;
 *   start(s, me, again), resume(s, me)   расставить предметы арены и вернуть их в начало, раз на бой, me — главное тело;
 *   think        зовётся каждый шаг до каркаса, и во время атаки тоже: проверить me.action и me.restUntil. Начал там атаку,
 *                каркас промолчит. me.data.own = 1: каркас не водит совсем, всё решает think;
 *   together     атаки, в которых все тела бьют разом.
 *
 * Два тела с общим здоровьем (numbers.bodies ставит их само, у второго body — id главного). think зовётся для каждого,
 * бьют по очереди, клещи вместе. Близнецы: на кого герой смотрит, тот стоит, второй идёт:
 *
 *   mobs: { bliznetsy: {
 *     together: ['bliznetsy.pincer'],
 *     think(s, me) {
 *       const h = s.hero.actor(), off = (a: Actor) => Math.abs(turn(h.face, atan2(a.z - h.z, a.x - h.x)));
 *       const twin = s.w.actors.find((a) => a !== me && !a.dead && (a.body || a.id) === (me.body || me.id));
 *       me.data.own = off(me) < numbers.view / 2 && (!twin || off(me) < off(twin)) ? 1 : 0;
 *       if (me.data.own) me.move.mode = 'stay';
 *     },
 *   } },
 *   attacks: { 'bliznetsy.pincer': { windup: row.windup, tail: row.tail, seat: 'free', warn: row.warn!, atTarget: true, blow: hurt } }
 *
 * Свой think: Дворник раз в 8 с идёт к горящему фонарю и гасит его, в остальное время дерётся как все:
 *
 *   think(s, me) {
 *     const lamp = s.w.props.find((p) => p.def === 'lamp' && p.light > 0);
 *     me.data.own = lamp && (me.data.snuffAt ??= s.w.time + 8) <= s.w.time ? 1 : 0;
 *     if (!me.data.own || me.action || me.restUntil > s.w.time) return;
 *     if (hypot(lamp!.x - me.x, lamp!.z - me.z) > 2) Object.assign(me.move, { mode: 'to', x: lamp!.x, z: lamp!.z, stop: 1.5, speed: 1 });
 *     // За краем экрана стражу атаку не начать: ждать отказа вечно нельзя.
 *     else me.data.snuffAt = s.w.time + (s.ai.attack(me, 'fonarnik.snuff', lamp!) ? 8 : 3);
 *   }
 *
 * БОСС: bosses.<id> с phases, start, phase, resume и think. think зовётся, когда босс может действовать, но и во время
 * атаки и передышки: проверить me.action и me.restUntil. Помощники лежат в core/arena.ts:
 *
 *   start(s, me) { ring(s, me, 'trunk', 4, 9, { solid: true, r: 1 }); },
 *   think(s, me, phase) {
 *     Object.assign(me.move, { mode: 'stay' });
 *     combo(s, me, phase === 0 ? ['stump.roots', 'stump.fist'] : ['stump.roll']);   // передышка 1,5–2,5 с после связки
 *   },
 *   // в tailStep рывка: врезался в ствол, ствол пропал, босс сидит 4 с
 *   const trunk = crash(s, me, 'trunk', 4); if (trunk) trunk.dead = true;
 *
 * cancel атаки зовётся, когда её сорвали: оглушение, смена фазы, герой погиб или вышел с арены. В нём снять всё, что
 * повесили start и windupStep: свои зоны, флаги me.data, safeUntil, hidden, предметы. После touch cancel не зовётся: что
 * живёт в хвосте и дальше, должно кончаться само (until). Слой under и air, прыжок, связку и s.ai.repeat снимает каркас.
 * Герой вернулся: бой идёт дальше через 1 с с той же фазы, start, phase и resume не зовутся, me.data прежняя.
 *
 * me.data принадлежит боссу, кроме phase, link, acted, order, used, since, helpAt, called, comboAt, outAt и настроек ai (turn, notice, near, far).
 * На resume в ней только эти настройки. me.data.peace = 1: бой кончен миром,
 * свойства элитных молчат.
 */
function summon(s: Sim, a: Actor, def: string, count: number): number {
  const master = a.body || a.id, room = FOES.summoned - s.w.actors.filter((o) => o.master === master && !o.dead).length;
  const n = Math.max(0, Math.min(count, room));
  for (let i = 0; i < n; i++) {
    const turn = (i / n) * TAU, at = s.nav.nearest(a.x + cos(turn) * (a.r + 2.5), a.z + sin(turn) * (a.r + 2.5), 0.6);
    s.ai.spawn(def, at.x, at.z, { master, power: a.power, face: turn, group: a.ai.group }).ai.state = 'chase';
  }
  return n;
}

/** Выйти и вернуться ничего не даёт: бой со стражем и боссом начинается заново, а герой не богаче, чем на входе. */
function resume(s: Sim): void {
  const loose = s.w.actors.filter(engaged);
  if (loose.length || s.w.mod.boss.id) repay(s);
  // Страж, которого поставили без боя: снова цел и стоит на месте.
  for (const a of loose) {
    if (a.dead || a.ai.state === 'boss') continue;
    calm(s, a);
    a.data = settings(a);
    a.ai.state = 'idle';
  }
  restart(s);
  s.w.mod.boss.enter = heroNow(s);
}

export const boss: Module<'boss'> = {
  name: 'boss',
  api: (s) => ({
    start: (def, x, z) => start(s, def, x, z),
    phase: (a) => a.data.phase ?? 0,
    active: () => active(s),
    summon: (a, def, count) => summon(s, a, def, count),
  }),
  start(s) { s.w.mod.boss = blankFight(); },
  steps: { think: step },
  resume,
  on: {
    // Возврат оплачен попыткой: полное здоровье выходом не отнять. Страж за него уже получил своё.
    revive(s) { Object.assign(s.w.mod.boss.enter, { hp: 1, shield: 0 }); },
    kill(s, e) {
      const f = s.w.mod.boss;
      if (e.target !== f.id) return;
      f.id = 0;
      delete f.props[e.def];
      for (const a of s.w.actors) if (a.master === e.target && !a.dead) s.combat.kill(a, 0, 'boss.end');
      peace(s);
      s.emit('bossEnd', { actor: e.target, def: e.def });
    },
  },
  content: guards,
};
