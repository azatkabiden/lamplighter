// The Snuffer in combat: body, dark flame and cracks by phase, looks of past bosses. It also draws the end of the fight; things and time for it are in finale.ts.
import * as THREE from 'three';
import { Mob, type MobAct, type MobKind } from '../../anim/clips.ts';
import { ease } from '../../anim/vec.ts';
import type { Copy, Foe, Frame, Kit, MobLook, Own, Thing, ThingLook } from '../../stage/types.ts';
import { kindOf, makeScenes, UP, wear } from '../common/index.ts';
import { drillKind } from '../drill/moves.ts';
import { owlKind } from '../owl/moves.ts';
import { stumpKind } from '../stump/moves.ts';
import { toadKind } from '../toad/moves.ts';
import { BIG, FLASH, kind, litter, SAT, USES } from './finale.ts';

const B = 'boss/snuffer/', IGNAT = 'people/ignat', DEATH = 2.4, CHANGE = 3.2, PEAK = 1.7, LOWER = 1.4;
/** Whose attack it remembers, which motion strikes it and how many times smaller the shadow is than its owner. */
const MEMORY: Readonly<Record<string, { model: string; clip: string; size: number; kind: (kit: Kit, model: string) => MobKind }>> = {
  'snuffer.roots': { model: 'boss/stump/stump', clip: 'stump.roots', size: 0.78, kind: kindOf(stumpKind) },
  'snuffer.jump': { model: 'boss/toad/toad', clip: 'toad.jump', size: 0.72, kind: kindOf(toadKind) },
  'snuffer.burrow': { model: 'boss/drill/drill', clip: 'drill.surface', size: 0.72, kind: kindOf(drillKind) },
  'snuffer.dive': { model: 'boss/owl/owl', clip: 'owl.dive', size: 0.72, kind: kindOf(owlKind) },
};
const COMBO = ['snuffer.combo', 'combo.1', 'combo.2'];
const q1 = new THREE.Quaternion(), RIGHT = new THREE.Vector3(1, 0, 0), v1 = new THREE.Vector3();

/** Past boss shadow: the same body, only of darkness. */
function ghost(kit: Kit, id: string) {
  const m = MEMORY[id], c = kit.copy(m.model, 'mob'), mob = new Mob(m.kind(kit, m.model)), act: MobAct = { id: m.clip, t: 0, touch: 1, total: 1 };
  c.actor.visible = false;
  return {
    id, hide() { c.actor.visible = false; },
    set(at: { x: number; y: number; z: number; turn: number }, q: { t: number; windup: number; total: number }, f: Frame, under: boolean): void {
      const a = c.actor;
      act.t = q.t; act.touch = q.windup; act.total = q.total;
      if (id === 'snuffer.burrow' && q.t < q.windup) { act.id = 'drill.dig'; act.touch = 0.28; act.total = 0.34; } else act.id = m.clip;
      mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(c.bones, a.row);
      a.visible = !under; a.scale = m.size * Math.min(1, 0.6 + q.t * 4) * (1 - 0.5 * Math.max(0, (q.t - q.total + 0.12) / 0.12));
      a.position.set(at.x, at.y, at.z); a.turn.setFromAxisAngle(UP, at.turn);
      a.tint.setRGB(0.42, 0.3, 0.85); a.flash = 0.05 + 0.04 * Math.sin(f.clock * 17);
    },
    free() { c.free(); },
  };
}

function make(kit: Kit, first: Foe): Own<Foe> {
  const body = kit.copy(B + 'snuffer', 'mob'), mob = new Mob(kind(kit, B + 'snuffer'), first.id), scene = makeScenes({ wake: 1.75, change: [PEAK, CHANGE], death: [1, DEATH] }), { go } = scene;
  const gloom = kit.copy(B + 'gloom', 'prop'), cracks = kit.copy(B + 'cracks', 'prop'), old: Copy = kit.copy(IGNAT, 'mob');
  let dark = 0, crack = 0, puff = 0, called = -9, broke = false, mask = '', memory: ReturnType<typeof ghost> | null = null, bits: ReturnType<typeof litter> | null = null;
  gloom.actor.visible = cracks.actor.visible = old.actor.visible = false;

  function choose(a: Foe, f: Frame): MobAct | null {
    const d = a.data, q = a.action;
    if (d.freeAt) return go('free', f.time - d.freeAt, FLASH, SAT);
    const long = scene.first(a, f) ?? scene.change(a, f);
    if (long) return long;
    if (d.peace) return f.time - d.askAt < LOWER ? go('lower', f.time - d.askAt, 0.9, LOWER) : go('ask', f.clock, 4.2, 8.4);
    if (q) return go(q.id === COMBO[0] ? COMBO[q.data.n ?? 0] : q.id, q.t, q.windup, q.total);
    return scene.stunned(a, f) ?? (d.tiredUntil > f.time ? go('tired', f.clock, 1.1, 2.2) : f.time - called < 1 ? go('call', f.time - called, 0.3, 1) : null);
  }
  return {
    death: DEATH,
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.6); },
    update(a, at, f) {
      if (a.data.callAt && a.data.callAt !== first.data.callAt) called = f.time;
      first = a;
      scene.step(a, f);
      const d = a.data, q = a.action, act = choose(a, f), id = act?.id ?? '', { gone } = scene, phase = scene.phase(a, f), A = body.actor, O = old.actor, free = d.freeAt ? f.time - d.freeAt : -1, human = free >= FLASH;
      mob.update(at.x, at.z, at.turn, act, f.dt);

      // ── look: self, past boss shadow or already Ignat
      const form = q && MEMORY[q.id] && !d.peace ? q.id : '';
      if (form !== mask) {
        kit.fx.play('snuffer.shape', at.x, at.z);
        if (form && memory?.id !== form) { memory?.free(); memory = ghost(kit, form); }
        if (!form) memory?.hide();
        mask = form;
      }
      if (form && q) memory!.set(at, q, f, a.layer === 'under');
      A.visible = !a.hidden && !form && !human && !(gone && d.freeAt) && a.layer !== 'under';
      A.flash = at.flash ?? 0; A.scale = BIG * (gone ? Math.max(0.05, 1 - Math.max(0, gone - 1.4)) : 1); A.position.set(at.x, at.y, at.z); A.turn.setFromAxisAngle(UP, at.turn);
      A.tint.setScalar(gone ? Math.max(0.1, 1 - gone * 0.6) : 1);
      // somersault: tucked and rolls around its middle
      if (q?.id === 'snuffer.roll' && q.t >= q.windup) {
        const u = Math.min(1, (q.t - q.windup) / Math.max(0.01, (q.total - q.windup) * 0.88)), y = 0.62 * BIG;
        A.turn.multiply(q1.setFromAxisAngle(RIGHT, u * Math.PI * 2));
        A.position.y += y; A.position.sub(v1.set(0, y, 0).applyQuaternion(A.turn));
      }
      mob.write(body.bones, A.row);

      // ── darkness on shoulders from phase two, from three light comes through the mask, stronger the closer the lantern
      dark += ((phase >= 1 && !d.peace && !gone ? 1 : 0) - dark) * ease(d.peace ? 1.6 : 5, f.dt);
      crack += ((phase >= 2 || d.peace ? 0.62 + 0.38 * Math.max(d.offer ?? 0, free >= 0 ? 1 : 0) : 0) - crack) * ease(9, f.dt);
      wear(gloom, body, mob, 'chest', Math.max(0.01, dark * (0.94 + 0.08 * Math.sin(f.clock * 11))), [0, 1.35, 0]); wear(cracks, body, mob, 'head', 1);
      gloom.actor.visible = A.visible && dark > 0.03; cracks.actor.visible = A.visible && crack > 0.05;
      gloom.actor.tint.setScalar(0.5 + 0.5 * dark + 0.15 * Math.sin(f.clock * 23)); cracks.actor.tint.setScalar(crack * crack * (1.1 + 0.25 * Math.sin(f.clock * 6) + 1.6 * (d.offer ?? 0)));

      // ── under the mask Ignat: same pose, height returns to human
      O.visible = human && !gone;
      if (human) {
        if (!broke) { broke = true; bits = litter(kit); kit.fx.play('snuffer.free', at.x, at.z, { face: a.face }); }
        const s = free - FLASH, k = Math.min(1, s / 1.1);
        O.scale = BIG + (1 - BIG) * k * k * (3 - 2 * k); O.flash = Math.max(0, 0.9 - s * 1.6); O.tint.setScalar(1);
        O.position.copy(A.position); O.turn.copy(A.turn); mob.write(old.bones, O.row);
        if (gone) { bits?.free(); bits = null; } else bits?.set(at.x, at.y, at.z, at.turn, s);
      }

      // ── haze from under the hem: thicker in dark
      if (A.visible && !d.peace && !gone && f.time - puff > (q?.id === 'snuffer.roll' ? 0.05 : phase >= 1 ? 0.2 : 0.35)) { puff = f.time; kit.fx.play(q?.id === 'snuffer.roll' ? 'snuffer.trail' : 'snuffer.wisp', at.x, at.z, { face: a.face }); }
      if (free >= 0 && !human && f.time - puff > 0.07) { puff = f.time; kit.fx.play('snuffer.peel', at.x, at.z); }
      if (d.tiredUntil > f.time && !q && f.time - puff > 0.55) { puff = f.time; kit.fx.play('snuffer.breath', at.x + Math.sin(at.turn) * 0.7, at.z + Math.cos(at.turn) * 0.7); }

      const mark = scene.mark(act);
      if (mark === 'peak' && id !== 'rouse') kit.fx.play(id === 'wake' ? 'snuffer.knock' : id === 'death' ? 'snuffer.fade' : phase >= 2 ? 'snuffer.drink' : 'snuffer.night', at.x, at.z, { face: a.face });
    },
    free() { for (const c of [body, gloom, cracks, old]) c.free(); memory?.free(); bits?.free(); },
  };
}
export const snuffer: MobLook = {
  model: B + 'snuffer', uses: [B + 'gloom', B + 'cracks', ...USES, ...Object.values(MEMORY).map((m) => m.model)], tall: 3.4, air: 0.8,
  lamp: { at: [0, 2.2, 1.2], color: '#8f9cff', power: 9, range: 7 }, make,
};

/** Darkness: Ignat's shadow stands at the swing spot and repeats it once the hero has relaxed. */
export const echo: ThingLook = { uses: [B + 'snuffer'], make(kit: Kit, t: Thing): Own<Thing> {
  const body = kit.copy(B + 'snuffer', 'mob'), mob = new Mob(kind(kit, B + 'snuffer'), t.id), act: MobAct = { id: COMBO[t.data.n ?? 0], t: 0, touch: 1, total: 1 };
  return {
    update(it, at, f) {
      const a = body.actor, s = f.time - it.data.bornAt, hit = it.until - it.data.bornAt - 0.35;
      act.t = Math.max(0, s - (hit - 0.5)); act.touch = 0.5; act.total = 0.85;
      mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, a.row);
      a.visible = s > 0.06; a.scale = BIG * Math.min(1, 0.7 + s) * (1 - 0.8 * Math.max(0, (s - hit - 0.15) / 0.2));
      a.tint.setRGB(0.12, 0.07, 0.3); a.flash = 0.03 + 0.03 * Math.sin(f.clock * 20);
      a.position.set(at.x, at.y, at.z); a.turn.setFromAxisAngle(UP, at.turn);
    },
    free() { body.free(); },
  };
} };
