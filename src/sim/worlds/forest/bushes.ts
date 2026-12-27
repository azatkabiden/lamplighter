import type { Sim, ZoneBehaviour } from '../../../core/api.ts';
import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { Actor, Zone } from '../../../core/types.ts';

/**
 * Bushes. ai hides and reveals (cover zone); here is what the player sees: trembling leaves and eyes, and the ambushes.
 * Zone data for the view: stir 1 while someone moves inside; eyes 1 while light falls on the lurkers.
 */
const RUSTLE = 2.6, HEAR = 11, LANTERN = 7.5;
/** Whoever would wake on the clearing waits in a bush no farther than AMBUSH m, at most two per bush. */
const AMBUSH = 6, ROOM = 2;

const inside = (z: Zone, a: Actor): boolean => hypot(a.x - z.x, a.z - z.z) < z.shape.r;
const lurks = (s: Sim, z: Zone, a: Actor): boolean => a.team === 'foe' && !a.dead && a.hidden && a.revealUntil <= s.w.time && inside(z, a);

export const bush: ZoneBehaviour = {
  step(s, z) {
    const me = s.hero.actor(), d = hypot(me.x - z.x, me.z - z.z);
    let foe: Actor | null = null;
    for (const a of s.w.actors) if (lurks(s, z, a)) { foe = a; break; }
    z.data.stir = foe || (d < z.shape.r && hypot(me.x - me.px, me.z - me.pz) > 0.01) ? 1 : 0;
    z.data.eyes = foe && (d < LANTERN + z.shape.r || s.level.lit(z.x, z.z)) ? 1 : 0;
    if (!foe || d > HEAR || s.w.time < (z.data.next ?? 0)) return;
    z.data.next = s.w.time + RUSTLE;
    s.emit('cue', { id: 'forest.rustle', actor: 0, x: z.x, z: z.z, value: z.shape.r });
  },
};

/** A sleeping small foe near a bush hides in it once it reaches the clearing. */
export function hideouts(s: Sim): void {
  for (const a of s.w.actors) {
    if (a.team !== 'foe' || a.data.hideout) continue;
    a.data.hideout = 1;
    if (a.dead || a.master || a.rank !== 'plain' || a.weight === 'heavy' || (a.ai.state !== 'sleep' && a.ai.state !== 'idle')) continue;
    const z = s.w.zones.find((it) => it.def === 'bush' && !it.dead && hypot(it.x - a.x, it.z - a.z) < AMBUSH && s.w.actors.filter((b) => b !== a && b.team === 'foe' && inside(it, b)).length < ROOM);
    if (!z) continue;
    const turn = s.rnd('ai') * TAU, x = z.x + cos(turn) * z.shape.r * 0.45, y = z.z + sin(turn) * z.shape.r * 0.45;
    if (!s.nav.free(x, y, a.r)) continue;
    s.place(a, x, y);
    a.ai.homeX = x; a.ai.homeZ = y; a.ai.state = 'sleep';
  }
}
