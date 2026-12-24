import type { Sim } from '../../core/api.ts';
import { shape } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import type { Action, Actor, Blow } from '../../core/types.ts';

/** Удар идёт чуть впереди тела, иначе оно толкало бы героя перед собой, не раня. */
const FRONT = 0.4;

/**
 * Удар телом в рывке, каждый шаг. Общее правило всех рывков: опасно ровно то, что нарисовано.
 * Бьёт только ту часть, что лежит на полосе замаха: ни за её концом, ни сбоку. Каждого раз за рывок.
 */
export function sweep(s: Sim, me: Actor, act: Action, blow: Blow): void {
  const lane = s.zone(act.zone);
  if (!me.drive || !lane) return;
  const { len, w } = lane.shape, c = cos(lane.face), n = sin(lane.face), dx = me.x - lane.x, dz = me.z - lane.z, ahead = dx * c + dz * n, side = dz * c - dx * n;
  const from = Math.max(0, ahead), far = Math.min(len, ahead + me.r + FRONT), left = Math.max(-w / 2, side - w / 2), right = Math.min(w / 2, side + w / 2);
  if (far < from || right <= left) return;
  const mid = (left + right) / 2;
  s.combat.strike(shape({ kind: 'line', len: far - from, w: right - left }), lane.x + c * from - n * mid, lane.z + n * from + c * mid, lane.face, blow,
    { source: me.id, team: me.team, x: me.x, z: me.z, swing: act.swing, mul: act.power, hits: me.drive.passed });
}
