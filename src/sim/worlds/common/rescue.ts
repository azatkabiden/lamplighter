import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';

/** Resident by what holds them, no farther than this, m. Hold E this many seconds. */
const NEAR = 8, HOLD = 1.6;
const captive = (s: Sim, p: Prop, state: string): Prop | undefined => s.w.props.find((q) => q.def === 'rescue' && q.state === state && hypot(q.x - p.x, q.z - p.z) < NEAR);

/** Mint's boat in a snag, Spark's cage in a mine. Hold E: the thing shifts, the resident is free. data.k: shift share for the view. */
export const jam = (cue: string): PropBehaviour => ({
  usable: (_s, p) => p.state === 'idle', hold: HOLD,
  use(s, p) {
    p.data.k = 1;
    s.level.setProp(p, 'open');
    s.emit('cue', { id: cue, actor: 0, x: p.x, z: p.z, value: p.r });
    const who = captive(s, p, 'trapped');
    if (who) { s.level.setProp(who, 'idle'); s.reg.props.rescue.use?.(s, who, s.hero.actor()); }
  },
  step(s, p, dt) {
    if (p.state !== 'idle') return;
    const h = s.w.hero, k = h.useProp === p.id && h.useTime > 0 && h.useLeft >= 0 ? 1 - h.useLeft / h.useTime : 0;
    p.data.k = Math.max(k, (p.data.k ?? 0) - dt * 2);
  },
});
/** Until thing def is moved, the resident can't be helped. Rescued earlier: it's already open, a chest instead of the resident. */
export function strand(s: Sim, def: string): void {
  for (const p of s.w.props) {
    if (p.def !== def) continue;
    const who = captive(s, p, 'idle');
    if (who) s.level.setProp(who, 'trapped'); else { p.data.k = 1; s.level.setProp(p, 'open'); }
  }
}
