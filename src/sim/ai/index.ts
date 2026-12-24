import type { AiApi, Module, Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { foeHealth, foeLead } from '../../data/formulas.ts';
import { attack, drop, flinch, interrupt, repeat } from './attack.ts';
import { alarm, step } from './brain.ts';
import { besieged } from './mind.ts';

/**
 * Каркас повадок. Врагу мира обычно хватает строки data.foes, строк data.attacks и удара: сон, замечание, путь,
 * кружение, очередь, замах с зоной, передышку, прерывание и возврат домой ведёт каркас.
 *
 * Состояния me.ai.state: sleep, idle (бродит) → notice → chase; home, scatter (рассыпался). 'boss': каркас не вмешивается.
 * numbers.far в таблице делает врага стрелком: держит near…far. numbers.reach: с какого расстояния бьёт, иначе по зоне.
 * Атаки с местом melee и ranged каркас начинает сам. Атаки free (поддержка) зовёт think.
 * think идёт после движения каркаса и может его переписать. Поставил move.mode = 'stay': враг намеренно стоит и не бьёт.
 * Настройка под себя в spawn: me.data.notice (на каком расстоянии замечает), near, far, turn (поворот, рад/с).
 * near без far не действует: расстояние держит только стрелок.
 * Засада (Кустарь в кусте): в spawn поставить me.ai.state = 'sleep' и me.data.notice = 4, иначе часть бродит и выдаёт себя.
 * Связка (Ледоруб): end первого удара зовёт s.ai.attack(me, 'ledorub.second'), второму в data.attacks стоит numbers.follow: 1.
 * Место в очереди остаётся за врагом, передышка одна, после последнего. Без follow каркас начнёт второй удар и сам по себе.
 * blow не бьёт сквозь стену, даже выросшую во время замаха. Удару по земле, которому она не помеха, поставить ground: true.
 * ground стоит у того, что вылезает из-под земли: stump.fist, drill.surface, snuffer.burrow. У kamenschik.slam его нет, стена закрывает.
 * В touch и tailStep стену проверяет сама атака.
 * died срабатывает от любой гибели, и от самоподрыва через s.combat.kill тоже: взрыв писать в одном месте, а не в двух.
 * Нужна новая волна сразу в бой: s.ai.spawn(…).ai.state = 'chase'.
 *
 * Пример: Рогач целиком.
 *
 *   const row = data.attacks['rogach.charge'];
 *   const hurt = blow({ tag: row.id, base: row.damage, heavy: row.heavy, push: 1.5 });
 *   export const content: Content = {
 *     mobs: { rogach: { spawn(_s, me) { me.data.turn = 2.5; } } },
 *     attacks: {
 *       'rogach.charge': {
 *         windup: row.windup, tail: row.tail, seat: 'melee', warn: row.warn!,
 *         touch(s, me, act) {
 *           s.nav.dash(me, me.x + cos(act.face) * 9, me.z + sin(act.face) * 9, row.numbers.dash);
 *         },
 *         tailStep(s, me, act) {
 *           if (!me.drive) return;
 *           const from = { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, hits: me.drive.passed };
 *           s.combat.strike(shape({ r: me.r + 0.2 }), me.x, me.z, 0, hurt, from);
 *           if (me.drive.hitWall) s.combat.status(me, status({ id: 'stun', time: 2.5, scripted: true }), me.id, 0);
 *         },
 *       },
 *     },
 *   };
 */

function api(s: Sim): AiApi {
  const it: AiApi = {
    spawn(def, x, z, o = {}) {
      const foe = data.foes[def], a = s.addActor(def, x, z);
      const power = o.power ?? s.w.run.power + foeLead(s.w.run);
      if (foe) Object.assign(a, { weight: foe.weight, r: foe.r, speed: foe.speed, hp: foe.hp * foeHealth(power) });
      a.maxHp = a.hp;
      Object.assign(a, { power, team: o.team ?? 'foe', rank: o.rank ?? 'plain', master: o.master ?? 0, face: o.face ?? 0, layer: o.layer ?? 'ground' });
      a.pface = a.face;
      a.ai.group = o.group ?? 0;
      a.ai.since = s.w.time;
      a.charge = a.master ? 0.5 : 1;
      a.reward = a.master ? 0 : 1;
      if (a.team === 'foe') {
        if (foe && s.rnd('ai') < 0.4) a.ai.state = 'sleep';
        s.addPerk(a, 'ai.flinch');
      }
      if (o.elite) s.elite.make(a, o.elite);
      s.reg.mobs[def]?.spawn?.(s, a);
      s.fire(a, 'spawned');
      s.emit('spawn', { actor: a.id, def, rank: a.rank, x, z });
      return a;
    },
    attack: (me, id, at) => attack(s, me, id, at),
    interrupt: (me) => interrupt(s, me),
    repeat: (me, act, delay) => repeat(s, me, act, delay),
    lure(by, r, time, bosses = false) {
      for (const a of [...s.near(by.x, by.z, r)]) {
        if (a.team === by.team || a.id === by.id || a.id === s.w.hero.id || (!bosses && a.rank === 'boss')) continue;
        a.lure = by.id;
        a.lureUntil = s.w.time + time;
        alarm(s, a);
      }
    },
    target(me) {
      const lure = me.lure && me.lureUntil > s.w.time ? s.actor(me.lure) : null;
      const seen = (a: Actor | null): Actor | null => (a && !a.dead && a.hp > 0 && (!a.hidden || a.revealUntil > s.w.time) ? a : null);
      return seen(lure) ?? seen(me.target ? s.actor(me.target) : null) ?? seen(s.hero.actor());
    },
    besieged: (me) => besieged(s, me),
    alive: (group) => s.w.actors.filter((a) => a.team === 'foe' && !a.dead && (group === undefined || a.ai.group === group)).length,
  };
  return it;
}

/** Куст прячет стоящих внутри. Чужую невидимость не трогает. */
function hide(s: Sim): void {
  const m = s.w.mod.ai, cover = s.w.zones.filter((z) => z.cover && !z.dead);
  if (!cover.length && !m.covered.length) return;
  const now = s.w.actors.filter((a) => cover.some((z) => hypot(z.x - a.x, z.z - a.z) < z.shape.r)).map((a) => a.id);
  for (const id of m.covered) if (!now.includes(id)) { const a = s.actor(id); if (a) a.hidden = false; }
  for (const id of now) s.actor(id)!.hidden = true;
  m.covered = now;
}

const reveal = (s: Sim, a: Actor | null, time: number): void => { if (a) a.revealUntil = Math.max(a.revealUntil, s.w.time + time); };

export const ai: Module<'ai'> = {
  name: 'ai', api,
  start(s) { s.w.mod.ai = { minds: {}, covered: [], searched: 0, echoes: [] }; },
  // Продолжение вылазки: герой уже на привале, начатые замахи сняты.
  resume(s) {
    for (const a of s.w.actors) if (a.id !== s.w.hero.id) interrupt(s, a);
    for (const e of s.w.mod.ai.echoes) { const a = s.actor(e.owner); if (a && e.go) drop(s, a, e.act); }
    s.w.mod.ai.echoes = [];
  },
  steps: { think(s, dt) { hide(s); step(s, dt); } },
  on: {
    hit(s, e) {
      const a = s.actor(e.target), by = s.actor(e.source);
      if (a?.team === 'foe') alarm(s, a);
      if (by?.hidden) reveal(s, by, 2);
    },
    status(s, e) {
      const a = e.on && (e.status === 'stun' || e.status === 'frozen') ? s.actor(e.target) : null;
      if (!a || a.id === s.w.hero.id || a.action?.phase !== 'windup') return;
      // Стража и босса заморозка не сбивает, только оглушение.
      if (e.status === 'frozen' && (a.rank === 'guard' || a.rank === 'boss')) return;
      interrupt(s, a);
    },
    swing(s, e) { const a = s.actor(e.actor); if (a?.hidden) reveal(s, a, 2); },
    shot(s, e) { const a = s.actor(e.owner); if (a?.hidden) reveal(s, a, 2); },
    flash(s, e) {
      for (const a of [...s.near(e.x, e.z, e.r)]) {
        if (a.team !== 'foe') continue;
        reveal(s, a, 4);
        // Теневой щит простых врагов гаснет. Щит элитного ломает его свойство.
        if (a.rank === 'plain' && a.shield > 0) { a.shield = 0; a.shieldUntil = 0; s.emit('shield', { target: a.id, amount: 0, broken: true }); }
      }
    },
    kill(s, e) {
      const a = s.actor(e.target);
      if (a?.action) { drop(s, a, a.action); a.action = null; }
      delete s.w.mod.ai.minds[e.target];
    },
  },
  content: { perks: { 'ai.flinch': flinch } },
};
