import type { Sim } from '../../../core/api.ts';
import { shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Action, Actor, Blow, Prop, Vec } from '../../../core/types.ts';
import { sweep } from '../../../core/lane.ts';
import { TIME } from './fight.ts';

/** Place count objects in a ring around the arena center: trunks, bells, braziers. */
export function ring(s: Sim, me: Actor, def: string, count: number, r: number, o: Partial<Prop> = {}): Prop[] {
  return Array.from({ length: count }, (_, i) => {
    const a = ((i + 0.5) / count) * TAU;
    return s.level.prop(def, me.ai.homeX + cos(a) * r, me.ai.homeZ + sin(a) * r, { face: a, ...o });
  });
}
export const things = (s: Sim, def: string): Prop[] => s.w.props.filter((p) => p.def === def && !p.dead);

/** A charge hit an arena object: the boss sits stunned for stun seconds. Returns the object, the boss decides its fate. */
export function crash(s: Sim, me: Actor, def: string, stun: number): Prop | null {
  if (!me.drive?.hitWall) return null;
  const p = things(s, def).find((it) => hypot(it.x - me.x, it.z - me.z) < it.r + me.r + 0.3);
  if (p) s.combat.status(me, status({ id: 'stun', time: stun, scripted: true }), me.id, 0);
  return p ?? null;
}

/** Start a combo: the next attacks follow 0.35 s apart, the breather comes after the last. ids[0] starts now. */
export function combo(s: Sim, me: Actor, ids: readonly string[]): boolean {
  const d = me.data;
  if (me.action || me.restUntil > s.w.time) return false;
  const at = d.comboAt ?? 0;
  if (!s.ai.attack(me, ids[at % ids.length])) return false;
  d.comboAt = (at + 1) % ids.length;
  d.link = ids.length - 1 - at;
  return true;
}

/** Keeps near meters from the target: approaches from afar, backs around when close. Never stands like a post, and its body doesn't block its own side. */
export function prowl(s: Sim, me: Actor, t: Vec, near: number, speed: number, slow = speed): void {
  if (hypot(t.x - me.x, t.z - me.z) >= near) { Object.assign(me.move, { mode: 'to', x: t.x, z: t.z, stop: near - 0.5, speed }); return; }
  const from = atan2(me.z - t.z, me.x - t.x), spot = (side: number): Vec => ({ x: t.x + cos(from + side * 0.5) * near, z: t.z + sin(from + side * 0.5) * near });
  const side = me.data.aside || 1;
  let at = spot(side);
  // Water or wall there: backs the other way, and leaves a corner toward the middle.
  if (!s.nav.free(at.x, at.z, me.r)) {
    at = spot(-side);
    if (s.nav.free(at.x, at.z, me.r)) me.data.aside = -side; else at = { x: me.ai.homeX, z: me.ai.homeZ };
  }
  Object.assign(me.move, { mode: 'to', x: at.x, z: at.z, stop: 0.3, speed: slow });
}

/** Fight objects are intact again and at their map spots: tag on arena prop spots. No such spots (trial): a ring of count. */
export function restock(s: Sim, me: Actor, def: string, o: { tag: string; arena: number; count: number; at: number; prop: Partial<Prop> }): void {
  const spots = s.map.spots.filter((p) => p.kind === 'prop' && p.tags.includes(o.tag) && hypot(p.x - me.ai.homeX, p.z - me.ai.homeZ) < o.arena / 2 + 1), whole = things(s, def);
  for (const p of spots) if (!whole.some((it) => hypot(it.x - p.x, it.z - p.z) < 1)) s.level.prop(def, p.x, p.z, { face: p.face, ...o.prop });
  if (spots.length) return;
  for (const p of whole) p.dead = true;
  ring(s, me, def, o.count, o.at, o.prop);
}

/** Fight start: the view needs to know whether the intro is long or short. Kindly sleep from last time is removed. */
export function wake(s: Sim, me: Actor, again: boolean): void {
  me.data.wakeAt = s.w.time;
  me.data.wake = again ? TIME.again : TIME.boss;
  for (const p of things(s, `${me.def}.asleep`)) p.dead = true;
  s.emit('cue', { id: `${me.def}.wake`, actor: me.id, x: me.x, z: me.z, value: me.data.wake });
}
/** A phase change longer than the usual 1.5 s: the boss is invulnerable and busy with itself all that time. */
export function change(s: Sim, me: Actor, time: number): void {
  me.data.changeAt = s.w.time;
  me.wardUntil = me.restUntil = s.w.time + time;
}
/** Anger gone: a gentle beast remains on the spot. Called from died. */
export const settle = (s: Sim, me: Actor, r: number): Prop => s.level.prop(`${me.def}.asleep`, me.x, me.z, { face: me.face, solid: true, r });

/**
 * Body charge, every tick of the tail: hits its drawn strip.
 * Once per charge reports what stopped it: 'wall' hit, 'pinned' trapped the hero between itself and an object (stops though no wall touched).
 */
export function ram(s: Sim, me: Actor, act: Action, blow: Blow): 'wall' | 'pinned' | null {
  if (!me.drive) return null;
  sweep(s, me, act, blow);
  const pinned = act.data.ran === 1 && hypot(me.x - act.data.fromX, me.z - act.data.fromZ) < 0.02;
  Object.assign(act.data, { ran: 1, fromX: me.x, fromZ: me.z });
  if (!(me.drive.hitWall || pinned) || act.data.stopped) return null;
  act.data.stopped = 1;
  return pinned ? 'pinned' : 'wall';
}
/** Object def the charge hit. */
export const rammed = (s: Sim, me: Actor, def: string, how: 'wall' | 'pinned'): Prop | undefined => things(s, def).find((it) => hypot(it.x - me.x, it.z - me.z) < it.r + me.r + (how === 'pinned' ? 1.3 : 0.3));
