// What stands on the observatory roof in this fight: braziers, ice mirrors, decoy owl and feathers stuck in the ice.
import * as THREE from 'three';
import { Mob, type MobAct } from '../../anim/clips.ts';
import type { Frame, Kit, Own, Pose3, Thing, ThingLook } from '../../stage/types.ts';
import { UP } from '../common/index.ts';
import { kind } from './body.ts';

const B = 'boss/owl/', DASH = 0.6, STAY = 2;
const fire = (out: Pose3, t: Thing, f: Frame): void => { const s = f.time - t.since; out.scale = Math.min(1, s * 5) * (1.15 + 0.6 * Math.exp(-4 * s) + 0.05 * Math.sin(f.clock * 9 + t.id)); out.yaw = 0.2 * Math.sin(f.clock * 3 + t.id); };
/** Brazier as across the pass. The last seconds the flame blinks: time to light the next. */
export const brazier: ThingLook = {
  parts: [{ model: 'pass/brazier', states: ['idle'] }, { model: 'pass/brazier-lit', states: ['lit'] }, { model: 'common/fire', at: [0, 0.86, 0], states: ['lit'], move(out, t, f) { fire(out, t, f); if (t.until - f.time < 2.5) out.scale *= 0.65 + 0.25 * Math.sin(f.clock * 22); } }],
  lamp: { lit: { at: [0, 1.7, 0.3], color: '#ffa552', power: 34, range: 12, flicker: 0.16 } },
};
/** A mirror grows from snow and flashes when the decoy owl flies out of it. */
export const mirror: ThingLook = {
  parts: [
    { model: B + 'mirror', states: ['idle'], move(out, t, f) { const s = f.time - t.since; out.y = -2.8 * Math.exp(-5 * s); out.flash = 0.7 * Math.exp(-3 * Math.max(0, f.time - (t.data.shownAt ?? -9))); } },
    { model: B + 'shards', states: ['open'] },
  ],
  lamp: { idle: { at: [0, 1.6, 0.9], color: '#7fd4ff', power: 9, range: 6 } },
};
/** Reflection: the same owl of ice. No shadow behind it, eyes don't blink, flies straight from the mirror. */
export const phantom: ThingLook = { uses: [B + 'owl'], make(kit: Kit, t: Thing): Own<Thing> {
  const body = kit.copy(B + 'owl', 'mob'), mob = new Mob(kind(kit, B + 'owl'), t.id), act: MobAct = { id: 'owl.dive', t: 0, touch: 1, total: 2.2 };
  let trail = 0;
  return {
    update(it, at, f) {
      const { bornAt, goAt } = it.data, a = body.actor, s = f.time - bornAt, ran = Math.min(1, Math.max(0, (f.time - goAt) / DASH)), go = ran * it.w, x = at.x + Math.sin(at.turn) * go, z = at.z + Math.cos(at.turn) * go;
      act.t = s; act.touch = goAt - bornAt; act.total = act.touch + 1.2;
      mob.update(x, z, at.turn, act, f.dt); mob.write(body.bones, a.row);
      a.scale = Math.min(1, 0.35 + s * 2) * (1 - Math.max(0, ran - 0.8) * 4.5); a.visible = a.scale > 0.1;
      a.tint.setRGB(0.35, 0.95, 1.7); a.flash = 0.16 + 0.05 * Math.sin(f.clock * 14);
      a.position.set(x, at.y, z); a.turn.setFromAxisAngle(UP, at.turn);
      if (ran > 0 && ran < 1 && f.time - trail > 0.04) { trail = f.time; kit.fx.play('owl.glass', x, z, { face: it.face }); }
    },
    free() { body.free(); },
  };
} };
const q1 = new THREE.Quaternion(), RIGHT = new THREE.Vector3(1, 0, 0);
/** Feather stuck point first, trembles and glows before exploding. */
export const quill: ThingLook = { uses: [B + 'feather'], make(kit: Kit): Own<Thing> {
  const c = kit.copy(B + 'feather', 'prop');
  return {
    update(it, at, f) {
      const a = c.actor, left = it.until - 0.1 - f.time, s = STAY - left, hot = Math.max(0, 1 - left / 0.7), shake = 0.3 * Math.exp(-6 * s) * Math.sin(s * 40) + 0.12 * hot * Math.sin(f.clock * 50);
      a.visible = left > 0; a.scale = 1.25 + 0.35 * hot; a.flash = hot * (0.4 + 0.4 * Math.sin(f.clock * 30)); a.tint.setScalar(1.2 + hot);
      a.position.set(at.x, at.y + 0.62 * a.scale, at.z); a.turn.setFromAxisAngle(UP, at.turn).multiply(q1.setFromAxisAngle(RIGHT, 1.15 + shake));
    },
    free() { c.free(); },
  };
} };
