import type { AttackBehaviour, Content, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import { atan2, cos, hypot, sin } from '../../../core/math.ts';
import type { Action, Actor } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import type { AttackDef } from '../../../data/types.ts';
import { sweep } from '../../../core/lane.ts';

const one = data.attacks['ledorub.lunge'], two = data.attacks['ledorub.second'], jump = data.attacks['ledorub.leap'], run = data.attacks['konduktor.run'];
const ram = blow({ tag: run.id, base: run.damage, heavy: run.heavy, push: 1.5 });
/** Стоит между пробегами, с. */
const REST = 0.15;

/** Выпад: тело летит в последний миг замаха и кончает рывок ударом, перед целью останавливается. */
function lunge(row: AttackDef): AttackBehaviour {
  return {
    windup: row.windup, tail: row.tail, seat: row.seat, warn: row.warn!, blow: blow({ tag: row.id, base: row.damage, push: 0.4 }),
    windupStep(s, me, act) {
      if (act.data.leap || act.windup - act.t > row.numbers.dash) return;
      act.data.leap = 1;
      const t = s.ai.target(me), c = cos(act.face), n = sin(act.face), dx = t ? t.x - me.x : 0, dz = t ? t.z - me.z : 0, ahead = dx * c + dz * n;
      const inWay = t && ahead > 0 && Math.abs(dz * c - dx * n) < row.warn!.w! / 2 + t.r, d = Math.min(row.warn!.len!, inWay ? ahead - me.r - t.r : 99);
      if (d > 0.1) s.nav.dash(me, me.x + c * d, me.z + n * d, row.numbers.dash);
    },
  };
}

/** Полоса кончается у стены. */
function clip(s: Sim, me: Actor, act: Action): void {
  const len = run.warn!.len!;
  s.zone(act.zone)!.shape.len = len * s.nav.ray(me.x, me.z, me.x + cos(act.face) * len, me.z + sin(act.face) * len, true);
}
/** Новый пробег в той же атаке: после прошлого страж бывает за краем экрана, и каркас начать её заново не даст. */
function again(s: Sim, me: Actor, act: Action): void {
  const t = s.ai.target(me) ?? me, hitAt = s.w.time + act.windup, swing = s.newId();
  me.face = act.face = atan2(t.z - me.z, t.x - me.x);
  Object.assign(act, { phase: 'windup', t: 0, step: act.step + 1, swing, x: t.x, z: t.z, data: {} });
  act.zone = s.addZone({ def: 'warn', owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, shape: run.warn!, hitAt, until: hitAt + 0.5, swing }).id;
  clip(s, me, act);
  s.emit('windup', { actor: me.id, def: me.def, id: act.id, time: act.windup, x: me.x, z: me.z });
}

/** Ледоруб и Кондуктор: два выпада связкой. Ледоруб ещё прыгает сверху, и клювы застревают во льду: это окно для ответа. Кондуктор ещё пробегает арену трижды, каждый раз через героя и до самой стены. */
export const ledorub: Content = {
  mobs: { ledorub: { spawn(_s, me) { me.data.turn = 6; } }, konduktor: { spawn(_s, me) { me.data.turn = 5; } } },
  attacks: {
    'ledorub.lunge': { ...lunge(one), end(s, me) { s.ai.attack(me, two.id); } },
    'ledorub.second': lunge(two),
    'ledorub.leap': {
      windup: jump.windup, tail: jump.tail, seat: jump.seat, warn: jump.warn!, atTarget: true, blow: blow({ tag: jump.id, base: jump.damage, area: true, push: 0.6 }),
      windupStep(s, me, act) {
        const left = act.windup - act.t;
        if (act.data.leap || left > jump.numbers.dash) return;
        act.data.leap = 1;
        // Герой не ушёл: садится перед ним, а не на него.
        const t = s.ai.target(me), dx = act.x - me.x, dz = act.z - me.z, far = hypot(dx, dz) || 1, near = t && hypot(t.x - act.x, t.z - act.z) < me.r + t.r ? me.r + t.r : 0, k = Math.max(0, far - near) / far;
        s.nav.leap(me, me.x + dx * k, me.z + dz * k, Math.max(0.05, left));
      },
    },
    'konduktor.run': {
      windup: run.windup, tail: run.numbers.dash + REST + run.tail, seat: 'free', warn: run.warn!,
      start: clip,
      touch(s, me, act) {
        const len = run.warn!.len!;
        s.nav.dash(me, me.x + cos(act.face) * len, me.z + sin(act.face) * len, run.numbers.dash, true);
        sweep(s, me, act, ram);
      },
      tailStep(s, me, act) {
        if (me.drive && !act.data.stop) sweep(s, me, act, ram);
        if (!act.data.stop && (!me.drive || me.drive.hitWall || me.drive.t >= me.drive.time)) {
          act.data.stop = act.t;
          s.emit('cue', { id: 'konduktor.stop', actor: 0, x: me.x + cos(act.face) * me.r, z: me.z + sin(act.face) * me.r, value: act.step });
        }
        if (act.data.stop && act.step < run.numbers.runs - 1 && act.t > act.data.stop + REST) again(s, me, act);
      },
    },
  },
};
