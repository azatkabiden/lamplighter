// Toad King body: arc jump, tongue of pieces, belly with a beacon and phase look.
import { Mob, type MobAct } from '../../anim/clips.ts';
import { ease } from '../../anim/vec.ts';
import type { Copy, Foe, Frame, Kit, MobLook, Own } from '../../stage/types.ts';
import { kindOf, makeScenes, sleeper, UP, wear } from '../common/index.ts';
import { toadKind } from './moves.ts';

const B = 'boss/toad/', DEATH = 5, CHANGE = 3.2, PEAK = 1.9, CHOKE = 1.8, kind = kindOf(toadKind);
/** Tongue: meter pieces, mouth height, time there and back. */
const LINKS = 11, LIP = 1.35, OUT = 0.07, STAY = 0.12, BACK = 0.3, GULP = 0.32;
/** Throat grows from jaw down and forward, else it covers the mouth. */
const MID = [0, 1.42, 0.5] as const, BODY = [0, 1.1, -0.4] as const;
/** How far the tongue is out t seconds after the shot. */
const reach = (t: number): number => (t < 0 ? 0 : t < OUT ? t / OUT : t < OUT + STAY ? 1 : Math.max(0, 1 - (t - OUT - STAY) / BACK));

function make(kit: Kit, first: Foe): Own<Foe> {
  const body = kit.copy(B + 'toad', 'mob'), mob = new Mob(kind(kit, B + 'toad'), first.id), scene = makeScenes({ wake: 1.75, change: [PEAK, CHANGE], death: [1.4, DEATH] }), { go } = scene;
  const belly = kit.copy(B + 'belly', 'prop'), layers = [null, kit.copy(B + 'venom', 'prop'), kit.copy(B + 'blaze', 'prop')], maw = kit.copy(B + 'maw', 'prop'), links = Array.from({ length: LINKS }, () => kit.copy(B + 'tongue', 'prop')), tip = kit.copy(B + 'tip', 'prop');
  let called = -9, now = -1, fat = 0, shine = 1, step = 0, puff = 0, up = 0;

  function choose(a: Foe, f: Frame): MobAct | null {
    const { data: d, action: q } = a, long = scene.first(a, f) ?? scene.change(a, f);
    if (long) return long;
    if (q) return go(q.id, q.t, q.windup, q.total);
    const out = scene.stunned(a, f, 0.7);
    if (out) return out;
    if (f.time - (d.chokeAt ?? -99) < CHOKE) return go('choke', f.time - d.chokeAt, 0.3, CHOKE);
    return f.time - called < 1.4 ? go('call', f.time - called, 0.3, 1.4) : null;
  }
  /** Tongue piece from lips to length l at angle turn. */
  function lash(at: { x: number; y: number; z: number; turn: number }, turn: number, l: number, drop: number, load: boolean): void {
    const dx = Math.sin(turn), dz = Math.cos(turn), from = 1.5, n = l > from ? Math.min(LINKS, Math.ceil(l - from)) : 0, put = (c: Copy, d: number, size: number): void => {
      const k = Math.min(1, Math.max(0, (d - from) / Math.max(1, l - from)));
      c.actor.visible = true; c.actor.scale = size; c.actor.turn.setFromAxisAngle(UP, turn); c.actor.position.set(at.x + dx * d, at.y + LIP + (drop - LIP) * k * k + 0.12 * Math.sin(k * 9 + now * 40) * (load ? 0 : 1) * k, at.z + dz * d);
    };
    links.forEach((c, i) => { if (i < n) put(c, from + (i + 0.5) * ((l - from) / n), 1.05); else c.actor.visible = false; });
    if (n) put(tip, l, load ? 1.3 : 1.1); else tip.actor.visible = false;
  }

  body.actor.tint.setScalar(1.25);
  return {
    death: DEATH,
    cue(name) { if (name === 'call') called = now; },
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.35); },
    update(a, at, f) {
      first = a; now = f.time;
      const { data: d, action: q } = a, A = body.actor;
      scene.step(a, f);
      const act = choose(a, f), { gone } = scene, phase = scene.phase(a, f), hop = a.layer === 'air' && a.drive ? a.drive : null, k = hop ? Math.min(1, hop.t / hop.time) : 0, y = at.y + (hop ? 4 * k * (1 - k) * (2.2 + 0.12 * Math.hypot(hop.x - hop.x0, hop.z - hop.z0)) : 0);
      mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, A.row);
      A.visible = !a.hidden; A.flash = at.flash ?? 0;
      A.position.set(at.x, y, at.z); A.turn.setFromAxisAngle(UP, at.turn);

      // ── jump: splashes where it left
      if (hop && !up) kit.fx.play('toad.leap', at.x, at.z);
      if (!hop && up && q?.id !== 'toad.jump') kit.fx.play('toad.land', at.x, at.z);
      up = hop ? 1 : 0;

      // ── belly: glows brighter the farther the fight, swells on inhale, smolders after fight
      const inhale = q?.id === 'toad.inhale' && q.t < q.windup ? q.t / q.windup : 0, burst = act?.id === 'change' ? Math.max(0, 1 - Math.abs(act.t - act.touch) / 0.9) : 0;
      fat += ((gone ? 0 : inhale * 0.32 + burst * 0.22 + 0.05 * phase) - fat) * ease(6, f.dt);
      shine += ((gone ? Math.max(0.42, 1.5 - gone * 0.4) : 0.6 + 0.22 * phase + 0.5 * inhale + 0.8 * burst) - shine) * ease(5, f.dt);
      wear(belly, body, mob, 'sac', 1 + fat, MID); belly.actor.tint.setScalar(shine * (1 + 0.08 * Math.sin(f.clock * (phase > 1 ? 7 : 2.4))));
      layers.forEach((c, i) => { if (!c) return; const on = !gone && i === Math.min(2, phase); if (on) { wear(c, body, mob, 'body', 1, BODY); c.actor.tint.setScalar(1 + 0.25 * Math.sin(f.clock * (i === 2 ? 8 : 3.5))); } c.actor.visible = on && A.visible; });
      const lit = phase >= 2 || gone > 0 || burst > 0; if (lit) { wear(maw, body, mob, 'jaw'); maw.actor.tint.setScalar(0.8 + inhale + (gone ? Math.max(-0.5, 0.5 - gone * 0.3) : 0)); } maw.actor.visible = lit && gone < 2.4;

      // ── tongue: shot or food
      let out = 0, turn = at.turn, load = false, drop = 0.75;
      if (q?.id === 'toad.tongue' && q.t >= q.windup && q.data.far) { out = q.data.far * reach(q.t - q.windup); load = !!q.data.caught && q.t > q.windup + OUT; }
      else if (q?.id === 'toad.gulp' && q.data.preyAt && f.time - q.data.preyAt < GULP) { const dx = q.data.preyX - at.x, dz = q.data.preyZ - at.z, t = (f.time - q.data.preyAt) / GULP; turn = Math.atan2(dx, dz); out = Math.hypot(dx, dz) * (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8); load = t > 0.2; drop = 0.4; }
      lash(at, turn, gone ? 0 : out, drop, load);

      // ── paws slap; in the last phase sparks pour from cracks
      if (mob.walk > 0.4 && !act && Math.floor(mob.phase * 2) !== step) { step = Math.floor(mob.phase * 2); kit.fx.play('toad.step', at.x, at.z); }
      if (phase >= 2 && !gone && !hop && f.time - puff > 0.16) { puff = f.time; kit.fx.play('toad.spark', at.x, at.z, { y: 2 }); }
      if (inhale && f.time - puff > 0.12) { puff = f.time; kit.fx.play('toad.suck', at.x + Math.sin(at.turn) * 1.4, at.z + Math.cos(at.turn) * 1.4, { face: a.face }); }

      // ── long scene milestones
      const mark = scene.mark(act), id = act?.id;
      if (mark === 'begin' && id === 'wake') kit.fx.play('toad.rise', at.x, at.z);
      if (mark === 'peak' && id !== 'rouse') kit.fx.play(`toad.${id === 'wake' ? 'croak' : id === 'death' ? 'sigh' : 'burst'}`, at.x, at.z, { face: a.face });
    },
    free() { for (const c of [body, belly, maw, tip, ...layers, ...links]) c?.free(); },
  };
}
const USES = ['belly', 'venom', 'blaze', 'maw', 'tongue', 'tip'].map((n) => B + n);
export const toad: MobLook = { model: B + 'toad', uses: USES, tall: 3.6, air: 0, lamp: { at: [0, 1.1, 2.1], color: '#ffb45a', power: 12, range: 8 }, make };

/** Kind toad: sleeps, the beacon in its belly glows like a night light, water lilies on its crown. */
export const asleep = sleeper({ model: B + 'toad', kind, breath: 2.6, death: DEATH, tint: 1.25, lamp: { at: [0, 0.9, 2.9], color: '#ffc66e', power: 5, range: 7 }, wears: { model: B + 'belly', bone: 'sac', tint: 0.42 }, bloom: { model: B + 'bloom', bone: 'head', from: [0, 2.1, 1] }, snore: { fx: 'toad.snore', every: 2.6, ahead: 1.6 } });
