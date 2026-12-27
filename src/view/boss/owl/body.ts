// Ice Owl body: motions, ice and star fire by phase, snow dust from wings. The motions decide the flight height.
import { Mob, type MobAct } from '../../anim/clips.ts';
import { ease } from '../../anim/vec.ts';
import type { Foe, Frame, Kit, MobLook, Own } from '../../stage/types.ts';
import { kindOf, makeScenes, sleeper, UP, wear } from '../common/index.ts';
import { owlKind } from './moves.ts';

const B = 'boss/owl/', DEATH = 5, CHANGE = 3.2, PEAK = 1.9;
export const kind = kindOf(owlKind);
/** Doesn't walk faster than this but flies in, m/s. */
const FLIT = 3.6;
/** Phase overlays grow from the middle of body and head. */
const BODY = [0, 1.7, -0.05] as const, HEAD = [0, 3.06, 0] as const;

function make(kit: Kit, first: Foe): Own<Foe> {
  const body = kit.copy(B + 'owl', 'mob'), mob = new Mob(kind(kit, B + 'owl'), first.id), scene = makeScenes({ wake: 1.75, change: [PEAK, CHANGE], death: [1.6, DEATH] }), { go } = scene;
  const crown = kit.copy(B + 'crown', 'prop'), shell = kit.copy(B + 'shell', 'prop'), sky = kit.copy(B + 'sky', 'prop');
  let frost = 0, fire = 0, pace = 0, px = NaN, pz = 0, beat = 0, trail = 0;

  function choose(a: Foe, f: Frame): MobAct | null {
    const q = a.action, long = scene.first(a, f) ?? scene.change(a, f);
    if (long) return long;
    // the cross's last dive ends in ice, so it has its own tail
    if (q) return go(q.id, q.t, q.windup, q.total);
    return scene.stunned(a, f, 0.34) ?? (pace > FLIT ? go('flit', f.clock, 0.26, 0.52) : null);
  }
  return {
    death: DEATH,
    flinch(dx, dz, force) { mob.flinch(dx, dz, Math.PI / 2 - first.face, force * 0.3); },
    update(a, at, f) {
      first = a;
      const q = a.action, A = body.actor, way = Math.hypot(at.x - px, at.z - pz);
      scene.step(a, f);
      if (f.dt > 0) pace += ((way < 3 ? way / f.dt : 0) - pace) * ease(9, f.dt);
      px = at.x; pz = at.z;
      const act = choose(a, f), { gone } = scene, phase = scene.phase(a, f), id = act?.id, sinX = Math.sin(at.turn), cosZ = Math.cos(at.turn);
      mob.update(at.x, at.z, at.turn, act, f.dt); mob.write(body.bones, A.row);
      A.visible = !a.hidden; A.flash = at.flash ?? 0;
      A.position.set(at.x, at.y, at.z); A.turn.setFromAxisAngle(UP, at.turn);

      // ── look: phase two ices over, phase three it melts and a constellation glows on its back
      frost += ((!gone && phase === 1 ? 1 : 0) - frost) * ease(7, f.dt); fire += ((!gone && phase >= 2 ? 1 : 0) - fire) * ease(5, f.dt);
      const ice = frost * (1 + 0.25 * Math.sin(Math.min(1, frost) * Math.PI));
      wear(crown, body, mob, 'head', Math.max(0.01, ice), HEAD); wear(shell, body, mob, 'body', Math.max(0.01, ice), BODY); wear(sky, body, mob, 'body', Math.max(0.01, 0.6 + 0.4 * fire), BODY);
      crown.actor.visible = shell.actor.visible = A.visible && frost > 0.02; sky.actor.visible = A.visible && fire > 0.02;
      sky.actor.tint.setScalar(fire * (1.1 + 0.3 * Math.sin(f.clock * 5)));

      // ── flaps raise snow, a trail follows the dive
      const aloft = id === 'owl.snuff' || id === 'change' || id === 'flit' || ((id === 'owl.dive' || id === 'owl.cross') && !!q && q.t < q.windup);
      if (aloft && f.time - beat > 0.3) { beat = f.time; kit.fx.play('owl.beat', at.x, at.z); }
      if (q && (id === 'owl.dive' || id === 'owl.cross') && a.drive && q.t >= q.windup && f.time - trail > 0.03) { trail = f.time; kit.fx.play(phase >= 2 ? 'owl.comet' : 'owl.trail', at.x - sinX, at.z - cosZ, { face: a.face }); }
      if (phase >= 2 && !gone && f.time - beat > 0.22) { beat = f.time; kit.fx.play('owl.spark', at.x, at.z); }

      // ── long scene milestones
      const mark = scene.mark(act);
      if (mark === 'begin' && id === 'wake') kit.fx.play('owl.doze', at.x, at.z);
      if (mark === 'peak' && id !== 'rouse') kit.fx.play(id === 'wake' ? 'owl.hoot' : id === 'death' ? 'owl.sigh' : phase >= 2 ? 'owl.dawn' : 'owl.blizzard', at.x, at.z, { face: a.face });
    },
    free() { for (const c of [body, crown, shell, sky]) c.free(); },
  };
}
export const owl: MobLook = { model: B + 'owl', uses: ['crown', 'shell', 'sky'].map((n) => B + n), tall: 4.1, air: 0, lamp: { at: [0, 2.6, 1.9], color: '#8fdcff', power: 11, range: 8 }, make };

/** Kind owl: sleeps in a ball, a gold star sat on its crown. */
export const asleep = sleeper({ model: B + 'owl', kind, breath: 2.6, death: DEATH, lamp: { at: [0, 3.6, 1.2], color: '#ffd98a', power: 9, range: 8 }, bloom: { model: B + 'bloom', bone: 'head', from: [0, 3.7, 0] }, snore: { fx: 'owl.snore', every: 2.6, ahead: 1 } });
