import type { Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop, Spot } from '../../../core/types.ts';
import { tag } from '../../../data/worlds/format.ts';

export const roomOf = (p: Prop): number => p.data.room ?? 0;
/** block spots of kind def, optionally only in this piece. */
export const gates = (s: Sim, def: string, room = -1): Spot[] => s.map.spots.filter((q) => q.kind === 'block' && q.tags.includes(def) && (room < 0 || tag(q.tags, 'room', 0) === room));
/** Remove walls from block spots of kind def in this piece. */
export function openGate(s: Sim, def: string, room: number): void {
  const at = gates(s, def, room);
  for (const w of s.w.walls) if (w.def === def && !w.dead && at.some((q) => hypot(q.x - (w.x + w.x2) / 2, q.z - (w.z + w.z2) / 2) < 1)) s.level.dropWall(w.id);
}
