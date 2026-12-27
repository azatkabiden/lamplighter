import type { Sim } from '../../core/api.ts';
import type { Actor, Id } from '../../core/types.ts';

/** The dead one's zone, projectile (may spawn a puddle) or timer will still fire. */
const left = (s: Sim, id: Id): boolean =>
  s.w.zones.some((z) => !z.dead && z.owner === id) || s.w.shots.some((o) => !o.dead && o.owner === id) || s.w.timers.some((t) => !t.dead && t.owner === id);

/** Owner died but the puddle burns: remember their strength and traits (a projectile baked its own at launch). The object will soon be another actor. */
export function haunt(s: Sim, a: Actor): void {
  if (a.id === s.w.hero.id || !left(s, a.id)) return;
  s.w.mod.combat.ghosts.push({
    ...a, action: null, drive: null, statuses: [], mods: { ...a.mods }, move: { ...a.move }, ai: { ...a.ai }, data: { ...a.data },
    perks: a.perks.map((p) => ({ ...p, data: { ...p.data } })),
  });
}
export function ghostOf(s: Sim, id: Id): Actor | null {
  if (id) for (const g of s.w.mod.combat.ghosts) if (g.id === id) return g;
  return null;
}
export function forget(s: Sim): void {
  const { ghosts } = s.w.mod.combat;
  if (ghosts.length) s.w.mod.combat.ghosts = ghosts.filter((g) => left(s, g.id));
}
