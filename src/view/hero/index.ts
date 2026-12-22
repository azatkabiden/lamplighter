// Герой в кадре: модели, вещи и свет фонаря. Поза считается в body.ts.
import type { View } from '../render/index.ts';
import type { Actor, Crowd } from '../render/crowd.ts';
import type { Model } from '../render/model.ts';
import { write } from '../anim/skeleton.ts';
import { guard } from './avoid.ts';
import { Hero, RIG, type Held, type HeroInput } from './body.ts';
import { take } from './holds.ts';

export { Hero, RIG } from './body.ts';
export type { Act, HeroInput } from './body.ts';
export { addMoves, moveOf, movesOf } from './moves.ts';
export { familyOf, HOLDS, take } from './holds.ts';

/** head и body на скелете героя (rig.ts), остальное вещи с одной костью. hook виден, пока фонарь за спиной. */
export type HeroModels = { head: Model; body: Model; lantern: Model; hook: Model; weapon: Model | null; /** В левой руке: второй кинжал, лук. */ offhand?: Model | null };
export type HeroView = {
  readonly hero: Hero;
  /** Огонь фонаря в мире: сюда ставить view.setLantern. */
  readonly fire: number[];
  update(input: HeroInput, dt: number): void;
  /** Сменить броню (вместо body). */
  dress(body: Model): void;
  /** Взять оружие семейства: стойка, хват и модели. У лука weapon пустой, сам он в левой руке. */
  arm(family: string, weapon: Model | null, offhand?: Model | null): void;
  /** Вспышка попадания 0…1 и видимость. */
  flash(v: number): void; show(v: boolean): void;
};
/** Отступ источника света от огня, м. */
const AWAY = 0.3;
export function createHero(view: View, models: HeroModels): HeroView {
  type Part = { crowd: Crowd; actor: Actor; model: Model };
  const hero = new Hero(), crowds = new Map<Model, Crowd>(), parts: Partial<Record<keyof HeroModels, Part>> = {}, fire = [0, 0, 0];
  let seen = true;
  const wear = (k: keyof HeroModels, m: Model | null): void => {
    const old = parts[k];
    if (old?.model === m) return;
    if (old) old.crowd.remove(old.actor);
    delete parts[k];
    if (k === 'weapon') hero.weaponGuard = m && guard(m);
    if (k === 'lantern') hero.lanternGuard = m && guard(m);
    if (!m) return;
    let c = crowds.get(m);
    if (!c) crowds.set(m, (c = view.addCrowd(m, 'hero', 2)));
    parts[k] = { crowd: c, actor: c.add(), model: m };
  };
  for (const k of Object.keys(models) as (keyof HeroModels)[]) wear(k, models[k] ?? null);
  const place = (p: Part | undefined, h: Held): void => { if (!p) return; p.actor.position.set(h.at[0], h.at[1], h.at[2]); p.actor.turn.set(h.turn[0], h.turn[1], h.turn[2], h.turn[3]); };
  return {
    hero, fire,
    update(input, dt) {
      hero.update(input, dt);
      const [x, y, z] = hero.root, s = Math.sin(hero.face / 2), c = Math.cos(hero.face / 2);
      for (const k of ['head', 'body'] as const) { const p = parts[k]; if (!p) continue; write(RIG, hero.world, p.crowd.bones, p.actor.row); p.actor.position.set(x, y, z); p.actor.turn.set(0, s, 0, c); }
      place(parts.weapon, hero.weapon); place(parts.offhand, hero.offhand); place(parts.lantern, hero.lantern); place(parts.hook, hero.rack);
      if (parts.hook) parts.hook.actor.visible = seen && hero.hook > 0.15;
      const f = models.lantern.points?.fire ?? [0, -0.55, 0], [qx, qy, qz, qw] = hero.lantern.turn, a = 2 * (qy * f[2] - qz * f[1]), b = 2 * (qz * f[0] - qx * f[2]), d = 2 * (qx * f[1] - qy * f[0]);
      fire[0] = hero.lantern.at[0] + f[0] + qw * a + qy * d - qz * b; fire[1] = hero.lantern.at[1] + f[1] + qw * b + qz * a - qx * d; fire[2] = hero.lantern.at[2] + f[2] + qw * d + qx * b - qy * a;
      // источник чуть дальше от тела, чем огонь: вплотную он выжигает одежду добела
      const dx = fire[0] - x, dz = fire[2] - z, l = Math.hypot(dx, dz) || 1;
      fire[0] += (dx / l) * AWAY; fire[1] += 0.12; fire[2] += (dz / l) * AWAY;
    },
    dress(m) { wear('body', m); },
    arm(family, weapon, offhand = null) { take(hero, family); wear('weapon', weapon); wear('offhand', offhand); for (const k of ['weapon', 'offhand'] as const) if (parts[k]) parts[k].actor.visible = seen; },
    flash(v) { for (const p of Object.values(parts)) p.actor.flash = v; },
    show(v) { seen = v; for (const p of Object.values(parts)) p.actor.visible = v; },
  };
}
