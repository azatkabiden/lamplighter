// Old man's body: what he's doing now, somersault, phase overlays and roots under the fist.
import * as THREE from 'three';
import { Mob, type MobAct } from '../../anim/clips.ts';
import { ease } from '../../anim/vec.ts';
import type { Foe, Frame, Kit, MobLook, Own } from '../../stage/types.ts';
import { kindOf, makeScenes, sleeper, stick, UP, wear } from '../common/index.ts';
import { stumpKind } from './moves.ts';

const B = 'boss/stump/', DEATH = 5, CHANGE = 3.2, MOVE = 0.7, DASH = 1.1;
/** Lying, rolls around its middle: middle height and rim radius. */
const MIDDLE = 1.45, RIM = 1.5;
const X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(), v1 = new THREE.Vector3(), kind = kindOf(stumpKind);

const FIST = 9;
function alive(kit: Kit, first: Foe, twin: boolean): Own<Foe> {
  const body = kit.copy(B + 'stump', 'mob'), mob = new Mob(kind(kit, B + 'stump'), first.id), scene = makeScenes({ wake: 1.75, change: [CHANGE * 0.5, CHANGE], death: [1.6, DEATH] }), { go } = scene;
  const layers = ['', 'cracks', 'fire'].map((n) => (n ? kit.copy(B + n, 'prop') : null)), spark = twin ? null : kit.copy(B + 'spark', 'prop'), roots = twin ? [] : Array.from({ length: FIST }, () => kit.copy(B + 'root', 'prop'));
  let tip = 0, side = 1, angle = 0, px = first.x, pz = first.z, step = 0, puff = 0, burn = 0, called = -9, callFor = 0, slammed = -9, sx = 0, sz = 0, now = -1;
  function choose(a: Foe, f: Frame): MobAct | null {
    const { data: d, action: q } = a, moved = f.time - (twin ? a.bornAt : d.movedAt ?? -99), long = scene.first(a, f, twin);
    if (long) return long;
    if (moved < MOVE) return go('rouse', moved, MOVE * 0.5, MOVE);
    const turned = twin ? null : scene.change(a, f);
    if (turned) return turned;
    if (q) return go(q.id, q.t, q.windup, q.total);
    const out = scene.stunned(a, f);
    if (out) return out;
    if (d.bound > f.time) return scene.round('bound', f, 3.4);
    if (f.time - called < callFor) return go('call', f.time - called, callFor * 0.3, callFor);
    return null;
  }

  // in dark grass it must be seen first
  body.actor.tint.setScalar(1.35);
  return {
    death: twin ? 0.05 : DEATH,
    cue(name, time) { if (name === 'call') { called = now; callFor = Math.max(1.2, time); } },
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.45); },
    update(a, at, f) {
      first = a; now = f.time;
      const { data: d, action: q } = a;
      scene.step(a, f);
      const act = choose(a, f), A = body.actor, { gone } = scene, phase = twin ? d.phase ?? 0 : scene.phase(a, f);
      mob.update(at.x, at.z, at.turn, act, f.dt);
      mob.write(body.bones, A.row);
      A.visible = !(twin && gone) && !a.hidden; A.flash = at.flash ?? 0;

      // ── somersault: flops on side and rolls like a log
      const rolling = !gone && q?.id === 'stump.roll' && q.t > q.windup - 0.14 && q.t < q.windup + DASH && !q.data.stopped, way = Math.hypot(at.x - px, at.z - pz);
      px = at.x; pz = at.z;
      tip += ((rolling ? 1 : 0) - tip) * ease(rolling ? 13 : 9, f.dt);
      if (rolling) angle += Math.min(way, 2) / RIM; else { angle %= Math.PI * 2; angle += ((angle > Math.PI ? Math.PI * 2 : 0) - angle) * ease(9, f.dt); }
      // cut side to camera: bottom not visible
      if (tip < 0.05) side = Math.sin(at.turn) >= 0 ? 1 : -1;
      A.turn.setFromAxisAngle(UP, at.turn);
      A.position.set(at.x, at.y, at.z);
      if (tip > 0.01) {
        A.turn.multiply(q1.setFromAxisAngle(X, angle)).multiply(q1.setFromAxisAngle(Z, side * tip * Math.PI * 0.5));
        v1.set(0, MIDDLE, 0).applyQuaternion(A.turn);
        A.position.y += MIDDLE + 0.12 * tip * Math.abs(Math.sin(angle * 2.5)); A.position.sub(v1);
      }

      // ── phase look
      layers.forEach((c, i) => { if (!c) return; const on = !gone && i === Math.min(2, phase); if (on) { wear(c, body, mob, 'top'); c.actor.tint.setScalar(1 + 0.3 * Math.sin(f.clock * (i === 2 ? 9 : 4))); } c.actor.visible = on && A.visible; });
      if (spark) { const on = !gone && phase < 2 && f.time - (d.movedAt ?? -999) < 900; if (on) { wear(spark, body, mob, 'top'); spark.actor.tint.setScalar(1.1 + 0.4 * Math.sin(f.clock * 7) * Math.sin(f.clock * 3.1)); } spark.actor.visible = on && A.visible; }

      // ── dust from under roots, sparks from hollow
      if (rolling && q.t > q.windup && f.time - puff > 0.07) { puff = f.time; kit.fx.play('stump.trail', at.x, at.z, { face: a.face }); }
      if (mob.walk > 0.5 && !act && Math.floor(mob.phase * 2) !== step) { step = Math.floor(mob.phase * 2); kit.fx.play('stump.step', at.x, at.z); }
      if (phase >= 2 && !gone && f.time - burn > 0.13) { burn = f.time; kit.fx.play('stump.burn', at.x, at.z, { y: tip > 0.5 ? 1.4 : 2.9 }); }

      // ── long scene milestones
      const mark = scene.mark(act), id = act?.id;
      if (mark === 'begin' && id !== 'change' && id !== 'death') kit.fx.play('stump.rise', at.x, at.z);
      if (mark === 'peak') kit.fx.play(`stump.${id === 'wake' ? 'roar' : id === 'rouse' ? 'land' : id === 'death' ? 'sit' : 'burst'}`, at.x, at.z, { face: a.face });

      // ── fist went into ground and came out under the hero
      if (q?.id === 'stump.fist' && q.t >= q.windup && f.time - slammed > 1) { slammed = f.time; sx = q.x; sz = q.z; }
      const since = f.time - slammed;
      if (since < 1.2) roots.forEach((c, i) => {
        const w = i * 2.4, r = i ? 0.75 + 0.36 * i : 0, t = since - r * 0.02;
        stick(c, sx + Math.sin(w) * r, at.y, sz + Math.cos(w) * r, w + Math.PI, t < 0 ? 0 : t < 0.09 ? (t / 0.09) * 1.12 : t < 0.55 ? 1 + 0.12 * Math.exp(-(t - 0.09) * 12) : Math.max(0, 1 - (t - 0.55) / 0.3), i ? 1.35 - 0.07 * i : 2.1);
      }); else for (const c of roots) c.actor.visible = false;
    },
    free() { body.free(); spark?.free(); for (const c of [...layers, ...roots]) c?.free(); },
  };
}
const USES = ['cracks', 'fire', 'spark', 'root'].map((n) => B + n);
export const stump: MobLook = { model: B + 'stump', uses: USES, tall: 3.5, lamp: { at: [0, 1.6, 2.5], color: '#5fe9f2', power: 5, range: 6 }, make: (kit, a) => alive(kit, a, false) };
export const twin: MobLook = { ...stump, make: (kit, a) => alive(kit, a, true) };

/** Kind old man: sleeps at the fight spot, a little birch on his crown. */
export const asleep = sleeper({ model: B + 'stump', kind, breath: 3.4, death: DEATH, tint: 1.35, lamp: { at: [0, 3.6, 0.6], color: '#ffc66e', power: 9, range: 7 }, bloom: { model: B + 'bloom', bone: 'top', from: [0, 1.25, 0] }, snore: { fx: 'stump.snore', every: 3.4, ahead: 1.5 } });
