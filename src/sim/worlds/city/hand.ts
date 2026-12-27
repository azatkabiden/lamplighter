import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Prop } from '../../../core/types.ts';
import { crusher } from '../common/crush.ts';

/** Hand length, m; winds up WARN s, sweeps a quarter circle in SWEEP s, stands REST s. */
export const LONG = 7, WARN = 1.5, SWEEP = 1.2, REST = 3.3, STEP = TAU / 4;
const NEAR = 14, WIDE = 0.35, EDGE = 0.4;
const brass = crusher('clock', 3);
/** Where the hand points: the model lies along +X, so a quarter circle left of the object's facing. */
export const aimOf = (p: Prop): number => p.face - TAU / 4;

/** 5-2: a clock hand sweeps the square by quarters, always one way. Knocks everyone down, one in another quarter is safe. */
export const hand: PropBehaviour = {
  step(s, p, dt) {
    const d = p.data, me = s.hero.actor(), now = s.w.time;
    if (p.state === 'idle') {
      d.next ??= now + REST;
      if (now < d.next || me.hp <= 0 || hypot(me.x - p.x, me.z - p.z) > NEAR) return;
      s.level.setProp(p, 'hot', WARN);
      s.addZone({ def: 'warn', x: p.x, z: p.z, face: aimOf(p) + STEP / 2, shape: { kind: 'sector', r: LONG + EDGE, arc: STEP }, hitAt: now + WARN, until: now + WARN + SWEEP, data: { clock: p.id } });
      s.emit('cue', { id: 'city.hand', actor: 0, x: p.x, z: p.z, value: WARN });
      return;
    }
    if (p.state !== 'run') return;
    const go = Math.min(d.left, (STEP / SWEEP) * dt);
    p.face += go;
    d.left -= go;
    const c = cos(aimOf(p)), n = sin(aimOf(p));
    for (const a of [...s.near(p.x, p.z, LONG + EDGE)]) sweep(s, p, a, c, n, go);
    if (d.left > 1e-6) return;
    // A full turn isn't accumulated: else the angle would grow forever.
    if (p.face > TAU) p.face -= TAU;
    brass.clear(p);
    d.next = now + REST;
    s.level.setProp(p, 'idle');
    s.emit('cue', { id: 'city.tick', actor: 0, x: p.x, z: p.z, value: LONG });
  },
  expire(s, p) {
    if (p.state !== 'hot') return;
    p.data.left = STEP;
    s.level.setProp(p, 'run');
    s.emit('cue', { id: 'city.hand.go', actor: 0, x: p.x, z: p.z, value: SWEEP });
  },
};
/** c, n: where the hand points after the tick. Hit if the body is between the previous and current position. */
function sweep(s: Sim, p: Prop, a: Actor, c: number, n: number, go: number): void {
  const dx = a.x - p.x, dz = a.z - p.z, along = dx * c + dz * n, side = dz * c - dx * n;
  if (along < 0 || along > LONG + EDGE + a.r || side > WIDE + a.r || side < -(WIDE + a.r + along * go)) return;
  // Pushes along the hand's motion.
  brass.hit(s, p, a, 0, { x: a.x + n, z: a.z - c });
}
