import type { AiApi, Module, Sim } from '../../core/api.ts';
import { atan2, hypot } from '../../core/math.ts';
import type { Action, Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { foeHealth } from '../../data/formulas.ts';
import { attacks, mobs } from './common/mobs.ts';

const SEATS = { melee: 3, ranged: 2, free: 99 };

function progress(s: Sim, me: Actor, act: Action, dt: number): void {
  const a = s.reg.attacks[act.id];
  act.t += dt * me.tempo * act.speed;
  if (act.phase === 'windup') {
    a.windupStep?.(s, me, act, dt);
    if (act.t < act.windup) return;
    act.phase = 'tail';
    const zone = s.zone(act.zone);
    if (a.touch) a.touch(s, me, act);
    else if (a.blow && zone) s.combat.strike(zone.shape, zone.x, zone.z, zone.face, a.blow, { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power });
    if (zone) zone.dead = true;
    s.emit('touch', { actor: me.id, id: act.id, step: act.step, targets: 0 });
  } else {
    a.tailStep?.(s, me, act, dt);
    if (act.t < act.total) return;
    a.end?.(s, me, act);
    if (me.action === act) me.action = null;
    me.restUntil = Math.max(me.restUntil, s.w.time + 0.8 + 0.8 * s.rnd('ai'));
  }
}

function step(s: Sim, dt: number): void {
  for (const me of s.w.actors) {
    if (me.dead || me.id === s.w.hero.id) continue;
    if (me.action) progress(s, me, me.action, dt);
    const busy = me.drive && me.drive.t < me.drive.time;
    if (busy || me.tempo === 0 || me.team !== 'foe') { if (me.tempo === 0) me.move.mode = 'stay'; continue; }
    const target = s.ai.target(me);
    if (me.ai.state === 'idle' && target && hypot(target.x - me.x, target.z - me.z) < 14) {
      me.ai.state = 'chase';
      me.ai.since = s.w.time;
      s.emit('noticed', { actor: me.id });
    }
    if (me.rank !== 'boss' && me.ai.state !== 'idle') s.reg.mobs[me.def]?.think?.(s, me, dt);
  }
}

function api(s: Sim): AiApi {
  const it: AiApi = {
    spawn(def, x, z, o = {}) {
      const foe = data.foes[def], a = s.addActor(def, x, z);
      const power = o.power ?? s.w.run.power;
      if (foe) Object.assign(a, { weight: foe.weight, r: foe.r, speed: foe.speed, hp: foe.hp * foeHealth(power) });
      a.maxHp = a.hp;
      Object.assign(a, { power, team: o.team ?? 'foe', rank: o.rank ?? 'plain', master: o.master ?? 0, face: o.face ?? 0, layer: o.layer ?? 'ground' });
      a.pface = a.face;
      a.ai.group = o.group ?? 0;
      a.charge = a.master ? 0.5 : 1;
      a.reward = a.master ? 0 : 1;
      if (o.elite) s.elite.make(a, o.elite);
      s.reg.mobs[def]?.spawn?.(s, a);
      s.fire(a, 'spawned');
      s.emit('spawn', { actor: a.id, def, rank: a.rank, x, z });
      return a;
    },
    attack(me, id, at) {
      const a = s.reg.attacks[id], target = at ?? it.target(me);
      if (!a) throw new Error(`Нет атаки ${id}`);
      if (me.action || !target || (a.seat !== 'free' && me.restUntil > s.w.time)) return false;
      if (s.w.actors.filter((o) => o.action && s.reg.attacks[o.action.id]?.seat === a.seat).length >= SEATS[a.seat]) return false;
      const face = atan2(target.z - me.z, target.x - me.x);
      const act: Action = { id, step: 0, phase: 'windup', t: 0, windup: a.windup * (1 + me.mods.windup), total: a.windup + a.tail, speed: 1, held: 0, area: 1, power: 1, swing: s.newId(), face, x: target.x, z: target.z, zone: 0, data: {} };
      me.action = act;
      me.face = face;
      me.move.mode = 'stay';
      if (a.warn) {
        const p = a.atTarget ? target : me;
        const until = s.w.time + act.windup;
        act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: p.x, z: p.z, face, shape: a.warn, hitAt: until, until: until + 0.1 }).id;
      }
      a.start?.(s, me, act);
      s.emit('windup', { actor: me.id, def: me.def, id, time: act.windup, x: me.x, z: me.z });
      return true;
    },
    interrupt(me) {
      if (!me.action) return;
      const zone = s.zone(me.action.zone);
      if (zone) zone.dead = true;
      s.emit('interrupted', { actor: me.id, id: me.action.id });
      me.action = null;
    },
    lure(by, r, time, bosses = false) {
      for (const a of s.near(by.x, by.z, r)) if (a.team !== by.team && a.id !== by.id && (bosses || a.rank !== 'boss')) { a.lure = by.id; a.lureUntil = s.w.time + time; }
    },
    target(me) {
      const lure = me.lure && me.lureUntil > s.w.time ? s.actor(me.lure) : null;
      const a = lure ?? (me.target ? s.actor(me.target) : null) ?? s.hero.actor();
      return a.hp > 0 && (!a.hidden || a.revealUntil > s.w.time) ? a : null;
    },
    alive: (group) => s.w.actors.filter((a) => a.team === 'foe' && !a.dead && (group === undefined || a.ai.group === group)).length,
  };
  return it;
}

/** Куст прячет стоящих внутри. */
function hide(s: Sim): void {
  const cover = s.w.zones.filter((z) => z.cover && !z.dead);
  if (!cover.length) return;
  for (const a of s.w.actors) a.hidden = cover.some((z) => hypot(z.x - a.x, z.z - a.z) < z.shape.r);
}

/** Заглушка T15: Шорох и Плевун, очередь атак. */
export const ai: Module<'ai'> = { name: 'ai', api, steps: { think: (s, dt) => { hide(s); step(s, dt); } }, content: { mobs, attacks } };
