// Living townsfolk and cats: each has their own spot, job and routine. When the hero comes up, they drop what they're doing, turn and talk.
import * as THREE from 'three';
import type { Frame, Kit, Own, Thing, ThingLook } from '../stage/types.ts';
import { Mob, type MobAct, type MobKind } from '../anim/clips.ts';
import { euler, multiply, solve, STEP } from '../anim/skeleton.ts';
import { clamp, ease, wrap } from '../anim/vec.ts';
import type { Bone } from '../render/model.ts';
import { ACTS } from './acts.ts';
import { beast, TIMES } from './beasts.ts';
import { puppet } from './puppet.ts';

/** Spot: meters from the map marker and where to look. Rotation 0 faces the camera, π/2 east. */
export type Post = { at: readonly [number, number]; turn: number; y?: number };
/** Routine task: motion, where and for how many seconds. */
export type Task = { act: string; at?: Post; time: number };
export type Habit = {
  home: Post; tasks: readonly Task[]; pace: number; scale?: number;
  /** Closer than this, they recognize the hero and talk to them. */
  greet?: number;
  /** Besides motions: sparks, smoke. u is the fraction of the motion cycle, act is empty while walking. */
  extra?: (kit: Kit, t: Thing, act: string, u: number, was: number, f: Frame) => void;
};
const STRIDE: Readonly<Record<string, number>> = { zahar: 1.55, mint: 1.15, spark: 1.3, tikhon: 1.15, ignat: 1.75 };
const UP = new THREE.Vector3(0, 1, 0), Q = new Float32Array(4);

/** Seconds per motion cycle. */
export const timeOf = (who: string, act: string, cat: boolean): number => (cat ? TIMES.cat[act] : who === 'galka' ? TIMES.galka[act] : ACTS[who][act as 'idle'].time);
const kindOf = (who: string, bones: readonly Bone[], cat: boolean): MobKind => (cat || who === 'galka' ? beast(bones, cat) : puppet(bones, ACTS[who], STRIDE[who]));

export function resident(who: string, habit: Habit, cat = false): ThingLook {
  const name = `people/${who}`;
  return { uses: [name], make: (kit, t) => live(kit, t, who, name, habit, cat) };
}

function live(kit: Kit, t: Thing, who: string, name: string, habit: Habit, cat: boolean): Own<Thing> {
  const model = kit.model(name), kind = kindOf(who, model.bones!, cat), crowd = kit.view.addCrowd(model, 'hero', 1), a = crowd.add(), mob = new Mob(kind, t.id), { index } = kind.skeleton, head = index.head * STEP;
  const act: MobAct = { id: '', t: 0, touch: 1, total: 2 }, start = habit.tasks[0].at ?? habit.home;
  let x = t.x + start.at[0], z = t.z + start.at[1], turn = start.turn, task = 0, since = 0, playing = '', begun = 0, look = 0, met = false, said = 0;
  a.scale = habit.scale ?? 1;
  return {
    update(_, at, f) {
      const dt = Math.min(f.dt, 0.1), hx = f.hero.x - t.x, hz = f.hero.z - t.z, far = Math.hypot(hx, hz), greet = habit.greet ?? 0, near = greet > 0 && far < greet * (met ? 1.25 : 1);
      if (near !== met) { met = near; said = 0; }
      since += dt;
      let now = habit.tasks[task];
      if (!near && since > now.time) { task = (task + 1) % habit.tasks.length; since = 0; now = habit.tasks[task]; }
      const spot = near ? habit.home : (now.at ?? habit.home), gx = t.x + spot.at[0] - x, gz = t.z + spot.at[1] - z, left = Math.hypot(gx, gz);
      let want = spot.turn, id = '';
      if (left > 0.04) {
        want = Math.atan2(gx, gz);
        // turn around first, then walk
        // a cat hurries to the hero: it gets petted at its own spot
        const step = Math.min(left, habit.pace * (cat && near ? 2.2 : 1) * dt * clamp(1.3 - Math.abs(wrap(want - turn))));
        x += (gx / left) * step; z += (gz / left) * step; since = near ? since : 0;
      } else if (near) {
        want = Math.atan2(f.hero.x - x, f.hero.z - z); said += dt;
        // greets, then listens and adds something now and then
        id = !cat && said % 11 < timeOf(who, 'talk', cat) ? 'talk' : 'idle';
      } else id = now.act;
      // E at the cat: sim sends a cue to its point
      if (cat && left <= 0.04 && f.time - t.cueAt < TIMES.cat.pet) id = 'pet';
      turn += wrap(want - turn) * ease(left > 0.04 ? 8 : 5, dt);
      if (id !== playing) { playing = id; begun = f.clock; }
      let go: MobAct | null = null, u = 0;
      if (id) { const time = timeOf(who, id, cat), s = f.clock - begun; act.id = id; act.touch = time; act.total = 2 * time; act.t = s + time; go = act; u = (s % time) / time; habit.extra?.(kit, t, id, u, Math.max(0, (s - dt) % time) / time, f); } else habit.extra?.(kit, t, '', 0, 0, f);
      mob.update(x, z, turn, go, dt);
      // head follows the hero
      const wish = far < 5 && id !== 'work' && id !== 'sleep' && id !== 'wash' && id !== 'pet' ? clamp(wrap(Math.atan2(f.hero.x - x, f.hero.z - z) - turn), -0.9, 0.9) * (id ? 0.75 : 0.4) : 0;
      look += (wish - look) * ease(4, dt);
      if (Math.abs(look) > 0.01) { euler(Q, 0, 0, look, 0); multiply(mob.pose, head, Q, 0, mob.pose, head); solve(kind.skeleton, mob.pose, mob.world); }
      mob.write(crowd.bones, a.row);
      a.position.set(x, (left > 0.04 || !spot.y ? kit.height(x, z) : at.y) + (spot.y ?? 0), z); a.turn.setFromAxisAngle(UP, turn);
    },
    free() { kit.view.removeCrowd(crowd); },
  };
}
