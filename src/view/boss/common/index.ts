// Shared by boss views: long scenes (intro, form change, death), phase overlays on a bone, things from underground, kindly sleep.
import * as THREE from 'three';
import { Mob, type MobAct, type MobKind } from '../../anim/clips.ts';
import type { Bone } from '../../render/model.ts';
import type { Copy, Foe, Frame, Kit, LampLook, Own, Thing, ThingLook } from '../../stage/types.ts';

export const UP = new THREE.Vector3(0, 1, 0);
const q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), m1 = new THREE.Matrix4();

/** Model skeleton and motions built once. */
export function kindOf(make: (bones: readonly Bone[]) => MobKind): (kit: Kit, model: string) => MobKind {
  const kinds = new WeakMap<readonly Bone[], MobKind>();
  return (kit, model) => { const bones = kit.model(model).bones!; let k = kinds.get(bones); if (!k) kinds.set(bones, (k = make(bones))); return k; };
}

/** An overlay in body axes rides its bone and is slightly bigger: the body stretches, the overlay doesn't sink. grow scales from point from. */
export function wear(over: Copy, body: Copy, mob: Mob, bone: string, grow = 1, from: readonly [number, number, number] = [0, 0, 0]): void {
  const s = mob.kind.skeleton, i = s.index[bone], r = i * 12, k = i * 3, w = mob.world, a = over.actor;
  const size = 1.02 * Math.max(1, Math.hypot(w[r + 1], w[r + 5], w[r + 9])) * grow;
  m1.set(w[r], w[r + 1], w[r + 2], 0, w[r + 4], w[r + 5], w[r + 6], 0, w[r + 8], w[r + 9], w[r + 10], 0, 0, 0, 0, 1);
  q1.setFromRotationMatrix(m1).normalize();
  v1.set(from[0] * (1 - grow) - s.rest[k] * size, from[1] * (1 - grow) - s.rest[k + 1] * size, from[2] * (1 - grow) - s.rest[k + 2] * size).applyQuaternion(q1);
  a.position.set(w[r + 3] + v1.x, w[r + 7] + v1.y, w[r + 11] + v1.z).multiplyScalar(body.actor.scale).applyQuaternion(body.actor.turn).add(body.actor.position);
  a.turn.copy(body.actor.turn).multiply(q1);
  a.scale = size * body.actor.scale; a.visible = body.actor.visible; a.flash = body.actor.flash;
}

/** A thing climbs from the ground. out: 0 hidden, 1 fully out. deep: how far it goes down. */
export function stick(c: Copy, x: number, y: number, z: number, turn: number, out: number, size: number, deep = 1.3): void {
  const a = c.actor;
  a.visible = out > 0.02;
  if (!a.visible) return;
  a.scale = size; a.position.set(x, y - deep * size * (1 - out), z); a.turn.setFromAxisAngle(UP, turn);
}

/** Scene lengths [to peak, total]. A repeat intro (0.6 s) plays motion rouse. */
export interface SceneTimes { wake: number; change: readonly [number, number]; death: readonly [number, number] }
/** Boss scenes by fight clock: sim writes me.data.wakeAt, wake and changeAt (core/arena.ts). Each frame step first. */
export function makeScenes(o: SceneTimes) {
  const act: MobAct = { id: '', t: 0, touch: 1, total: 1 };
  let gone = 0, half = 0, was = 0;
  const go = (id: string, t: number, touch: number, total: number): MobAct => { act.id = id; act.t = t; act.touch = touch; act.total = total; return act; };
  const changing = (a: Foe, f: Frame): number => f.time - (a.data.changeAt ?? -99);
  return {
    go, get gone(): number { return gone; },
    step(a: Foe, f: Frame): void { if (a.dead) gone += f.dt; },
    round: (id: string, f: Frame, breath: number): MobAct => go(id, f.clock, breath, 2 * breath),
    /** Death and intro: most important. */
    first(a: Foe, f: Frame, twin = false): MobAct | null {
      const d = a.data, age = f.time - (d.wakeAt ?? -99);
      if (gone) return go('death', gone, o.death[0], o.death[1]);
      if (twin || !(age < d.wake)) return null;
      return d.wake > 1 ? go('wake', age, o.wake, d.wake) : go('rouse', age, d.wake * 0.5, d.wake);
    },
    change: (a: Foe, f: Frame): MobAct | null => (changing(a, f) < o.change[1] ? go('change', changing(a, f), o.change[0], o.change[1]) : null),
    stunned(a: Foe, f: Frame, breath = 0.9): MobAct | null { for (const s of a.statuses) if (s.id === 'stun' || s.id === 'frozen') return go('stun', f.clock, breath, 2 * breath); return null; },
    /** Which look to wear: the new one appears when the form change reaches its peak. */
    phase: (a: Foe, f: Frame): number => (a.data.phase ?? 0) - (changing(a, f) < o.change[0] ? 1 : 0),
    /** A long scene began ('begin') or peaked ('peak') in this frame. */
    mark(now: MobAct | null): 'begin' | 'peak' | null {
      was = half;
      half = now && (now.id === 'wake' || now.id === 'change' || now.id === 'rouse' || now.id === 'death') ? (now.t >= now.touch ? 2 : 1) : 0;
      return half === 1 && was !== 1 ? 'begin' : half === 2 && was === 1 ? 'peak' : null;
    },
  };
}
export type Scenes = ReturnType<typeof makeScenes>;

/** Kind beast at the fight spot: sleeps with motion kind, something grew or lit on it. */
export function sleeper(o: {
  model: string; kind: (kit: Kit, model: string) => MobKind; breath: number; death: number; lamp: LampLook; tint?: number;
  /** What appears on it over 2.6 s and on which bone. */
  bloom?: { model: string; bone: string; from: readonly [number, number, number] };
  /** What was on it in the fight too. */
  wears?: { model: string; bone: string; tint: number };
  /** Snuffles: an effect every every seconds, this far ahead. */
  snore: { fx: string; every: number; ahead: number };
}): ThingLook {
  return {
    uses: [o.model, ...[o.bloom, o.wears].flatMap((q) => (q ? [q.model] : []))], lamp: o.lamp,
    make(kit, t: Thing): Own<Thing> {
      const body = kit.copy(o.model, 'mob'), top = o.bloom ? kit.copy(o.bloom.model, 'prop') : null, worn = o.wears ? kit.copy(o.wears.model, 'prop') : null, mob = new Mob(o.kind(kit, o.model), t.id), act: MobAct = { id: 'kind', t: 0, touch: o.breath, total: 2 * o.breath };
      // same clock as the death (f.dt): at another game speed body and sleep swap exactly
      let snore = 0, age = NaN;
      return {
        update(it, at, f) {
          const a = body.actor;
          age = Number.isNaN(age) ? (f.time - it.since > 1 ? 9 : 0.05 - o.death) : age + f.dt;
          a.visible = age > 0;
          if (top) top.actor.visible = false;
          if (worn) worn.actor.visible = false;
          if (age <= 0) return;
          // breathing starts with an exhale: exactly from the pose the death ended on
          act.t = o.breath + age; mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, a.row);
          a.position.set(at.x, at.y, at.z); a.turn.setFromAxisAngle(UP, at.turn);
          a.tint.setScalar(o.tint ?? 1);
          if (worn) { wear(worn, body, mob, o.wears!.bone); worn.actor.tint.setScalar(o.wears!.tint); }
          const g = Math.min(1, age / 2.6);
          if (top) wear(top, body, mob, o.bloom!.bone, Math.max(0.01, 1 + 1.9 * (g - 1) ** 3 + 0.9 * (g - 1) ** 2), o.bloom!.from);
          if (f.time - snore > o.snore.every) { snore = f.time; kit.fx.play(o.snore.fx, at.x + Math.sin(at.turn) * o.snore.ahead, at.z + Math.cos(at.turn) * o.snore.ahead); }
        },
        free() { body.free(); top?.free(); worn?.free(); },
      };
    },
  };
}
