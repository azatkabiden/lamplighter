// Hero in frame: models, items and lantern light. The pose is computed in body.ts.
import type { View } from '../render/index.ts';
import type { Actor, Crowd } from '../render/crowd.ts';
import type { Model } from '../render/model.ts';
import { write } from '../anim/skeleton.ts';
import { quat } from '../anim/vec.ts';
import { Body } from '../anim/chain.ts';
import { guard, type Guard } from './avoid.ts';
import { hatOf } from './hat.ts';
import { makeShade, type Shade } from './shade.ts';
import { Hero, RIG, SWAP, type Held, type HeroInput } from './body.ts';
import { take } from './holds.ts';
import { Bow, strung } from './bow.ts';
import { chained, Flail } from './flail.ts';
import './sword.ts';
import './daggers.ts';
import './axe.ts';
import './censer.ts';
import './gloves.ts';
import './spear.ts';
import './scythe.ts';
import './bow-moves.ts';
import './crossbow.ts';
import './sling.ts';
import './wand.ts';
import './disc.ts';

export { Hero, RIG } from './body.ts';
export type { Act, HeroInput } from './body.ts';
export { ARTIFACT, GESTURES } from './gestures.ts';
export { Drive, faceOf } from './drive.ts';
export { addMoves, moveOf, movesOf } from './moves.ts';
export { familyOf, HOLDS, take } from './holds.ts';

/** head and body on the hero skeleton (rig.ts), the rest are single-bone items. hook is the belt hook, always visible. */
export type HeroModels = { head: Model; body: Model; lantern: Model; hook: Model; weapon: Model | null; /** In the left hand: second dagger, bow. */ offhand?: Model | null; /** In the left hand during a gesture: flask, artifact. */ item?: Model | null };
export type HeroView = {
  readonly hero: Hero;
  /** Censer bowl middle in world; null for other weapons. */
  readonly bowl: ArrayLike<number> | null;
  /** Lantern flame in world: put view.setLantern here. */
  readonly fire: number[];
  update(input: HeroInput, dt: number): void;
  /** Change armor (instead of body) and, if given, head: legendaries have their own hat instead of the hood. */
  dress(body: Model, head?: Model): void;
  /** Take a family's weapon: stance, grip and models. For the bow weapon is empty, the bow itself is in the left hand. whole: thrown whole, the hand is empty while it flies. */
  arm(family: string, weapon: Model | null, offhand?: Model | null, whole?: boolean): void;
  /** Launch point in world: item's end, bow shelf, middle of the sling pouch. null: the item has none. */
  readonly muzzle: ArrayLike<number> | null;
  /** What to take out during a gesture: visible itself when fingers are closed on it. Y axis along a handle of radius GRIP_R, palm at zero. */
  item(model: Model | null): void;
  /** Hit flash 0…1 and visibility. */
  flash(v: number): void; show(v: boolean): void;
  /** Silhouette through foes covering the hero: strength 0…1, hero position and foe crowds. */
  through: Shade['show'];
  /** Remove the hero from the scene entirely: can't be used afterwards. */
  free(): void;
};
/** Light source offset from the flame, m. */
const AWAY = 0.3, FIRE = [0, -0.55, 0], KINDS = ['head', 'body', 'lantern', 'hook', 'weapon', 'offhand', 'item'] as const;
/** Rotation of the whole hero. Numbers passed as a list: one by one they go on the heap. */
const FACE = quat();
/** Weapons and artifacts change in combat, and avoidance points take up to 5 ms to compute: once per model. */
const guards = new WeakMap<Model, Guard>(), guardOf = (m: Model): Guard => { let g = guards.get(m); if (!g) guards.set(m, (g = guard(m))); return g; };
export function createHero(view: View, models: HeroModels): HeroView {
  type Part = { crowd: Crowd; actor: Actor; model: Model };
  const hero = new Hero(), shade = makeShade(view), parts: Partial<Record<keyof HeroModels, Part>> = {}, fire = [0.5, 0.5, 0.5];
  const mouth = [0, 0, 0];
  let seen = true, hasty = false, flail: Flail | null = null, bow: Bow | null = null;
  const shown = (k: keyof HeroModels): boolean => seen && (k === 'offhand' ? hero.armed : k === 'weapon' ? hero.loaded || !hero.whole : k !== 'item' || hero.holding);
  const wear = (k: keyof HeroModels, m: Model | null): void => {
    const old = parts[k];
    if (old?.model === m) return;
    // the old item is removed with its crowd if nobody else wears its model (two daggers are one crowd)
    if (old) { delete parts[k]; old.crowd.remove(old.actor); if (!KINDS.some((n) => parts[n]?.crowd === old.crowd)) { shade.remove(old.crowd); view.removeCrowd(old.crowd); } }
    if (k === 'weapon') { hero.weaponGuard = m && guardOf(m); flail = m && chained(m) ? new Flail() : null; }
    if (k === 'body') { const hat = m && hatOf(m); hero.hat = hat ? new Body(hat) : null; }
    if (k === 'lantern') hero.lanternGuard = m && guardOf(m);
    if (k === 'offhand') { hero.offhandGuard = m && guardOf(m); bow = m && strung(m) ? new Bow() : null; }
    if (k === 'item') hero.itemGuard = m && guardOf(m);
    if (!m) return;
    let c: Crowd | undefined;
    for (const n of KINDS) if (parts[n]?.model === m) c = parts[n].crowd;
    if (!c) shade.add((c = view.addCrowd(m, 'hero', 2)));
    parts[k] = { crowd: c, actor: c.add(), model: m };
    parts[k].actor.visible = shown(k);
  };
  for (const k of KINDS) wear(k, models[k] ?? null);
  const cloth = (p: Part | undefined): void => { if (!p) return; write(RIG, hero.world, p.crowd.bones, p.actor.row); p.actor.position.fromArray(hero.root); p.actor.turn.fromArray(FACE); };
  const place = (p: Part | undefined, h: Held): void => { if (!p) return; p.actor.position.fromArray(h.at); p.actor.turn.fromArray(h.turn); };
  return {
    hero, fire, get bowl() { return flail && flail.nodes[flail.nodes.length - 1]; },
    get muzzle() {
      if (flail) return flail.nodes[flail.nodes.length - 1];
      const [p, h] = parts.weapon ? [parts.weapon, hero.weapon] : [parts.offhand, hero.offhand], o = p?.model.points?.hit; if (!o) return null;
      const q = h.turn, a = 2 * (q[1] * o[2] - q[2] * o[1]), b = 2 * (q[2] * o[0] - q[0] * o[2]), c = 2 * (q[0] * o[1] - q[1] * o[0]);
      mouth[0] = h.at[0] + o[0] + q[3] * a + q[1] * c - q[2] * b; mouth[1] = h.at[1] + o[1] + q[3] * b + q[2] * a - q[0] * c; mouth[2] = h.at[2] + o[2] + q[3] * c + q[0] * b - q[1] * a; return mouth;
    },
    update(input, dt) {
      hasty = hero.rush || (hasty && hero.since < SWAP);
      hero.update(input, dt);
      const x = hero.root[0], z = hero.root[2];
      FACE[1] = Math.sin(hero.face / 2); FACE[3] = Math.cos(hero.face / 2); cloth(parts.head); cloth(parts.body);
      place(parts.weapon, hero.weapon); place(parts.offhand, hero.offhand); place(parts.item, hero.offhand); place(parts.lantern, hero.lantern); place(parts.hook, hero.rack);
      if (flail && parts.weapon) { flail.update(hero, input, dt); flail.write(hero, parts.weapon.crowd.bones, parts.weapon.actor.row); }
      if (bow && parts.offhand) { bow.update(hero, input, dt); bow.write(parts.offhand.crowd.bones, parts.offhand.actor.row); }
      // a new item doesn't appear whole but grows in the fist; almost at once by the shot or hit
      { const g = Math.min(1, hasty ? 0.7 + (0.3 * hero.since) / 0.05 : 0.25 + (0.75 * hero.since) / (SWAP * 0.7)); if (parts.weapon) parts.weapon.actor.scale = g; if (parts.offhand) parts.offhand.actor.scale = g; }
      if (parts.weapon) parts.weapon.actor.visible = shown('weapon');
      if (parts.item) parts.item.actor.visible = shown('item');
      if (parts.offhand) parts.offhand.actor.visible = shown('offhand'); // the second item appears once the hand has given the lantern to the hook
      const f = models.lantern.points?.fire ?? FIRE, q = hero.lantern.turn, qx = q[0], qy = q[1], qz = q[2], qw = q[3], a = 2 * (qy * f[2] - qz * f[1]), b = 2 * (qz * f[0] - qx * f[2]), d = 2 * (qx * f[1] - qy * f[0]);
      fire[0] = hero.lantern.at[0] + f[0] + qw * a + qy * d - qz * b; fire[1] = hero.lantern.at[1] + f[1] + qw * b + qz * a - qx * d; fire[2] = hero.lantern.at[2] + f[2] + qw * d + qx * b - qy * a;
      // source slightly farther from the body than the flame: close up it burns clothes white
      const dx = fire[0] - x, dz = fire[2] - z, l = Math.sqrt(dx * dx + dz * dz) || 1;
      fire[0] += (dx / l) * AWAY; fire[1] += 0.12; fire[2] += (dz / l) * AWAY;
    },
    dress(m, head) { wear('body', m); if (head) wear('head', head); },
    arm(family, weapon, offhand = null, whole = family === 'disc') { take(hero, family); hero.whole = whole; hero.loaded = true; wear('weapon', weapon); wear('offhand', offhand); },
    item(m) { wear('item', m); },
    flash(v) { for (let i = 0; i < KINDS.length; i++) { const p = parts[KINDS[i]]; if (p) p.actor.flash = v; } },
    show(v) { seen = v; for (const k of KINDS) { const p = parts[k]; if (p) p.actor.visible = shown(k); } },
    through: shade.show,
    free() { for (const k of KINDS) wear(k, null); shade.free(); },
  };
}
