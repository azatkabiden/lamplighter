// Конец боя. Гасильщик опускает гасило и ждёт. Герой подносит фонарь, маска трескается, лампы зажигаются одна за другой, и под маской Игнат.
import type { Content, PropBehaviour, Sim } from '../../../core/api.ts';
import { atan2, hypot } from '../../../core/math.ts';
import type { Actor } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { settle, things } from '../core/arena.ts';
import { peace } from '../core/fight.ts';
import { LAMP, light } from './lamps.ts';

const N = data.bosses.snuffer.numbers;
export const OFFER = 'snuffer.offer';
/** Секунды сцены от поднесённого фонаря: первая лампа, шаг между лампами, конец. Вид идёт по тем же часам. */
export const SCENE = { lamp: 2.6, step: 0.3, end: 6.4 };
const R = 1.6, ASLEEP = 0.6, HOME = 0.9;

/** Опустил гасило. Больше не нападает, и ранить его уже нельзя. */
export function ask(s: Sim, me: Actor): void {
  const d = me.data;
  if (d.peace) return;
  s.ai.interrupt(me);
  Object.assign(d, { peace: 1, askAt: s.w.time, link: 0, comboAt: 0, offer: 0 });
  me.move.mode = 'stay';
  me.wardUntil = FOREVER;
  me.shield = 0;
  for (const a of s.w.actors) if (a.master === me.id && !a.dead) s.combat.kill(a, 0, OFFER);
  peace(s);
  const h = s.hero.actor();
  me.face = atan2(h.z - me.z, h.x - me.x);
  // Отступает на середину зала, на мозаику: там его видно со всех сторон.
  s.nav.leap(me, me.ai.homeX, me.ai.homeZ, HOME);
  const to = me.drive ?? me;
  s.level.prop(OFFER, to.x, to.z, { r: R });
  s.emit('say', { who: 'snuffer', id: 'snuffer.end' });
  s.emit('cue', { id: 'snuffer.ask', actor: me.id, x: to.x, z: to.z, value: 0 });
}

export const offer: PropBehaviour = {
  hold: N.hold,
  // Фонарь протянут: чем дольше, тем сильнее трещит маска.
  step(s, p, dt) { const a = s.boss.active(); if (a) a.data.offer = Math.max(0, Math.min(1, a.data.offer + (s.w.hero.useProp === p.id ? dt / N.hold : -dt * 2))); },
  use(s, p) {
    const me = s.boss.active(), h = s.hero.actor();
    p.dead = true;
    if (!me) return;
    me.data.offer = 1;
    me.data.freeAt = s.w.time;
    h.wardUntil = s.w.time + SCENE.end + 1;
    s.emit('cue', { id: 'snuffer.offer', actor: me.id, x: me.x, z: me.z, value: SCENE.end });
    // Свет идёт от ближней лампы к дальней.
    const all = things(s, LAMP).sort((a, b) => hypot(a.x - me.x, a.z - me.z) - hypot(b.x - me.x, b.z - me.z));
    all.forEach((q, i) => s.after(SCENE.lamp + i * SCENE.step, 'snuffer.lamp', { owner: me.id, data: { id: q.id } }));
    s.after(SCENE.end, 'snuffer.free', { owner: me.id });
  },
};

export const part = {
  timers: {
    'snuffer.lamp'(s, t) { const p = s.prop(t.data.id); if (p) light(s, p); },
    'snuffer.free'(s, t) { const me = s.actor(t.owner); if (me && !me.dead) s.combat.kill(me, s.w.hero.id, OFFER); },
  } satisfies Content['timers'],
  /** Зал светел. На месте боя сидит Игнат, а от Тени Бездны не остаётся ничего. */
  died(s: Sim, me: Actor): void {
    s.w.env.dark = false;
    for (const p of things(s, OFFER)) p.dead = true;
    for (const p of things(s, LAMP)) light(s, p);
    if (!s.abyss.memory()) settle(s, me, ASLEEP);
  },
};
