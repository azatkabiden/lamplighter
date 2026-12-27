import type { Sim } from './api.ts';
import { shape } from './make.ts';
import { cos, sin } from './math.ts';
import type { Action, Actor, Blow } from './types.ts';

/** The hit goes slightly ahead of the body, otherwise it would push the hero ahead without wounding. */
const FRONT = 0.4;

/**
 * Body hit in a dash, every tick. Common rule of all dashes: exactly what is drawn is dangerous.
 * Hits only the part lying on the windup strip: not past its end nor aside. Each once per dash.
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
