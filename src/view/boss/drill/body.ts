// Blind Drill body: dives and bursts out, under the floor a mound with its helmet shows, crystals grow on its back.
import { Mob, type MobAct } from '../../anim/clips.ts';
import type { Foe, Frame, Kit, MobLook, Own } from '../../stage/types.ts';
import { kindOf, makeScenes, sleeper, UP, wear } from '../common/index.ts';
import { drillKind } from './moves.ts';
import { makeMound, makePits, RUBBLE } from './rubble.ts';

const B = 'boss/drill/', DEATH = 5, CHANGE = 3.2, PEAK = 1.6, kind = kindOf(drillKind);
/** Intro: how long it stirs under the floor before bursting out. */
const RISE = 0.95;
/** Goes under the floor IN before the touch, bursts out after OUT. DEEP: how far it hides. */
const IN = 0.16, OUT = 0.1, DEEP = 3.4;

function make(kit: Kit, first: Foe): Own<Foe> {
  const body = kit.copy(B + 'drill', 'mob'), mob = new Mob(kind(kit, B + 'drill'), first.id), scene = makeScenes({ wake: 1.75, change: [PEAK, CHANGE], death: [1.4, DEATH] }), { go } = scene;
  const layers = [null, kit.copy(B + 'gems', 'prop'), kit.copy(B + 'shine', 'prop')], hat = kit.copy(B + 'cap', 'prop'), mound = makeMound(kit), pits = makePits(kit);
  let called = -9, now = -1, under = false, outAt = -9, sunk = 0, puff = 0, step = 0, shed = false, x0 = first.x, z0 = first.z, hump = 0;

  function choose(a: Foe, f: Frame): MobAct | null {
    const q = a.action, long = scene.first(a, f) ?? scene.change(a, f);
    if (long) return long;
    if (q) return go(q.id, q.t, q.windup, q.total);
    return scene.stunned(a, f, 0.8) ?? (f.time - called < 1.4 ? go('call', f.time - called, 0.3, 1.4) : null);
  }
  /** Share of the way under floor. */
  function depth(a: Foe, f: Frame, act: MobAct | null): number {
    const q = a.action;
    if (act?.id === 'wake') return act.t < RISE ? 1 : Math.max(0, 1 - (act.t - RISE) / OUT);
    if (a.layer === 'under') return 1;
    if (q?.id === 'drill.dig') return Math.max(0, 1 - (q.windup - q.t) / IN);
    return Math.max(0, 1 - (f.time - outAt) / OUT);
  }

  return {
    death: DEATH,
    cue(name) { if (name === 'call') called = now; },
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.3); },
    update(a, at, f) {
      first = a; now = f.time;
      const A = body.actor, q = a.action, deep = a.layer === 'under';
      scene.step(a, f);
      const act = choose(a, f), { gone } = scene, phase = scene.phase(a, f), was = sunk, rush = q?.id === 'drill.rush' || q?.id === 'drill.bell';
      if (under && !deep) outAt = f.time;
      under = deep;
      sunk = depth(a, f, act);
      // dived or burst out: a hole in the floor
      if ((was < 0.5) !== (sunk < 0.5)) { pits.dig(at.x, at.z, f.time); kit.fx.play(sunk < 0.5 ? 'drill.out' : 'drill.in', at.x, at.z, { face: a.face }); }
      pits.update(f.time);
      const s = f.time - outAt, hop = !rush && s < 0.34 && !gone ? 1.5 * Math.sin((s / 0.34) * Math.PI) : 0;
      mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, A.row);
      A.visible = !a.hidden && sunk < 1; A.flash = at.flash ?? 0;
      A.position.set(at.x, at.y + hop - DEEP * sunk, at.z); A.turn.setFromAxisAngle(UP, at.turn);

      // ── mound: humps, moves, shakes before emerging
      const shake = deep && q && q.t < q.windup ? 0.25 + 0.75 * (q.t / q.windup) : act?.id === 'wake' && act.t < RISE ? act.t / RISE : 0;
      hump += ((sunk > 0.6 ? (act?.id === 'wake' ? Math.min(1, act.t / 0.5) : 1) : 0) - hump) * Math.min(1, f.dt * (sunk > 0.6 ? 14 : 30));
      mound.set(at.x, at.y, at.z, at.turn, hump, shake, f.clock);

      // ── on Darkness blacker than floor, helmet visible; visible again after fight
      const dim = a.data.dim && !gone ? 0.13 : 1, glow = act?.id === 'change' ? Math.max(0, 1 - Math.abs(act.t - act.touch) / 0.8) : 0;
      A.tint.setScalar(dim * 1.15);
      if (dim < 1 && A.visible) { wear(hat, body, mob, 'cap'); hat.actor.tint.setScalar(1.3); } else hat.actor.visible = false;
      // ── phase crystals; crumble on death
      const drop = gone > 0.55;
      if (drop && !shed) { shed = true; if (phase > 0) kit.fx.play('drill.shed', at.x, at.z, { y: 2 }); }
      layers.forEach((c, i) => { if (!c) return; const on = !drop && i === Math.min(2, phase) && A.visible; if (on) { wear(c, body, mob, 'body'); c.actor.tint.setScalar((i === 2 ? 0.75 : 1) * (dim < 1 ? 0.3 : 1) * (1 + 0.22 * Math.sin(f.clock * (i === 2 ? 7 : 2.6)) + 1.2 * glow)); } c.actor.visible = on; });

      // ── trail: crumbs behind mound, furrow behind charge, paddle slaps
      const gap = rush && a.drive ? 0.035 : 0.11;
      if (Math.hypot(at.x - x0, at.z - z0) > 0.25 && f.time - puff > gap) { if (sunk > 0.6) kit.fx.play('drill.trail', at.x, at.z); else if (rush && a.drive) kit.fx.play('drill.plough', at.x, at.z, { face: a.face }); puff = f.time; x0 = at.x; z0 = at.z; }
      if (shake > 0.3 && f.time - puff > 0.07) { puff = f.time; kit.fx.play('drill.stir', at.x, at.z); }
      if (mob.walk > 0.4 && !act && !sunk && Math.floor(mob.phase * 2) !== step) { step = Math.floor(mob.phase * 2); kit.fx.play('drill.step', at.x, at.z); }

      const mark = scene.mark(act), id = act?.id;
      if (mark === 'peak' && id !== 'rouse') kit.fx.play(`drill.${id === 'wake' ? 'hush' : id === 'death' ? 'sneeze' : 'burst'}`, at.x, at.z, { face: a.face });
    },
    free() { for (const c of [body, hat, ...layers]) c?.free(); mound.free(); pits.free(); },
  };
}
const USES = [...['gems', 'shine', 'cap'].map((n) => B + n), ...RUBBLE];
export const drill: MobLook = { model: B + 'drill', uses: USES, tall: 3.2, air: 0, under: 'show', lamp: { at: [0, 1.7, 2.6], color: '#ffc46a', power: 15, range: 10, under: 0.7 }, make };

/** Kind mole: snuffles, helmet on glasses, a canary on it. */
export const asleep = sleeper({ model: B + 'drill', kind, breath: 3, death: DEATH, tint: 1.15, lamp: { at: [0, 1.4, 2.6], color: '#ffc66e', power: 6, range: 7 }, bloom: { model: B + 'bird', bone: 'cap', from: [0, 2.38, 1.26] }, snore: { fx: 'drill.snore', every: 3, ahead: 2.4 } });
