import type { Module, Sim } from '../../core/api.ts';
import { blow, shape, takePress } from '../../core/make.ts';
import { atan2 } from '../../core/math.ts';
import type { Action, Actor, Blow, Shape } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { MeleeFamily } from '../../data/types.ts';

// Из данных собирается один раз: это не состояние мира.
const built = new Map<string, { blow: Blow; shape: Shape }[]>();
function hitsOf(f: MeleeFamily) {
  let list = built.get(f.id);
  if (!list) {
    list = f.hits.map((h, i) => ({
      blow: blow({ tag: f.id, scale: 'melee', base: h.damage, area: true, step: i, last: i === f.hits.length - 1, push: 0.3, heavy: h.damage >= 25 }),
      shape: shape({ kind: h.shape, r: h.reach, arc: h.arc, len: h.reach, w: 0.8 }),
    }));
    built.set(f.id, list);
  }
  return list;
}

function swing(s: Sim, me: Actor, f: MeleeFamily): void {
  const h = s.w.hero;
  if (h.comboUntil < s.w.time) h.combo = 0;
  const step = h.combo % f.hits.length, time = f.hits[step].time;
  const act: Action = {
    id: f.id, step, phase: 'windup', t: 0, windup: time * f.touch, total: time, speed: 1 + Math.min(0.5, me.mods.attackSpeed), held: 0, area: 1, power: 1, swing: s.newId(),
    face: atan2(h.aimZ - me.z, h.aimX - me.x), x: h.aimX, z: h.aimZ, zone: 0, data: {},
  };
  me.action = act;
  me.face = act.face;
  s.fire(me, 'swingStart', act);
  s.emit('swing', { actor: me.id, id: act.id, step, windup: act.windup, total: act.total, face: act.face });
}

function touch(s: Sim, me: Actor, act: Action, f: MeleeFamily): void {
  const hit = hitsOf(f)[act.step];
  act.phase = 'tail';
  s.fire(me, 'swingTouch', act);
  const grow = Math.sqrt((1 + me.mods.area) * act.area);
  const wide = grow === 1 ? hit.shape : { ...hit.shape, r: hit.shape.r * grow, len: hit.shape.len * grow };
  act.data.targets = s.combat.strike(wide, me.x, me.z, act.face, hit.blow, { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power });
  if (act.data.targets > 0) s.ranged.addAmmo(data.ranged[s.hero.weapon('ranged')?.family ?? '']?.ammoPerSwing ?? 0);
  s.emit('touch', { actor: me.id, id: act.id, step: act.step, targets: act.data.targets });
  s.fire(me, 'swingDone', act);
}

function step(s: Sim, dt: number): void {
  const h = s.w.hero, me = s.hero.actor(), item = s.hero.weapon('melee');
  if (!item || me.hp <= 0) return;
  const f = data.melee[item.family], act = me.action;
  if (act && act.id === f.id) {
    act.t += dt * act.speed * me.tempo;
    if (act.phase === 'windup' && h.held.melee) { act.held += dt; s.fire(me, 'swingHold', act); }
    if (act.phase === 'windup' && act.t >= act.windup) touch(s, me, act, f);
    if (act.t >= act.total && me.action === act) {
      me.action = null;
      h.combo = act.step + 1;
      h.comboUntil = s.w.time + 0.8;
      s.fire(me, 'swingEnd', act);
      if (act.step === f.hits.length - 1) s.fire(me, 'comboEnd', { id: f.id, steps: act.step + 1, hits: act.data.targets ?? 0 });
    }
  }
  if (!me.action && !me.drive && h.downUntil <= s.w.time && (takePress(h, 'melee', s.w.time) || h.held.melee)) swing(s, me, f);
}

/** Заглушка T12. */
export const melee: Module<'melee'> = {
  name: 'melee',
  api: (s) => ({
    cancel(why) { const me = s.hero.actor(); if (me.action && data.melee[me.action.id]) me.action = null; if (why !== 'flash') s.w.hero.combo = 0; },
    busy: () => !!data.melee[s.hero.actor().action?.id ?? ''],
  }),
  steps: { act: step },
};
