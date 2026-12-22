import type { Module, Sim } from '../../core/api.ts';
import { cos, sin, TAU } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { FOES } from '../../data/rules.ts';
import { active, blankFight, calm, engaged, heroNow, repay, restart, start, step } from './core/fight.ts';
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
 * bosses.<страж> занят каркасом. Добавки идут в mobs.<страж>: spawn, died и think. think зовётся до каркаса: начал там
 * атаку, каркас промолчит. me.data.own = 1: каркас не водит совсем, всё решает think. Тела с общим здоровьем (Хор,
 * Близнецы) ставятся по numbers.bodies, think зовётся для каждого, бьют по очереди.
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
 * me.data принадлежит боссу, кроме phase, link, acted. На resume она пуста. me.data.peace = 1: бой кончен миром,
 * свойства элитных молчат.
 */
function summon(s: Sim, a: Actor, def: string, count: number): number {
  const master = a.body || a.id, room = FOES.summoned - s.w.actors.filter((o) => o.master === master && !o.dead).length;
  const n = Math.max(0, Math.min(count, room));
  for (let i = 0; i < n; i++) {
    const turn = (i / n) * TAU, at = s.nav.nearest(a.x + cos(turn) * (a.r + 2.5), a.z + sin(turn) * (a.r + 2.5), 0.6);
    s.ai.spawn(def, at.x, at.z, { master, power: a.power, face: turn }).ai.state = 'chase';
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
    a.data = {};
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
    kill(s, e) {
      if (e.target !== s.w.mod.boss.id) return;
      s.w.mod.boss.id = 0;
      for (const a of s.w.actors) if (a.master === e.target && !a.dead) s.combat.kill(a, 0, 'boss.end');
      s.emit('bossEnd', { actor: e.target, def: e.def });
    },
  },
  content: guards,
};
