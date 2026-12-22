import type { Sim } from '../../core/api.ts';
import type { Actor, Id } from '../../core/types.ts';

/** Зона, снаряд (из него может выйти лужа) или таймер погибшего ещё сработают. */
const left = (s: Sim, id: Id): boolean =>
  s.w.zones.some((z) => !z.dead && z.owner === id) || s.w.shots.some((o) => !o.dead && o.owner === id) || s.w.timers.some((t) => !t.dead && t.owner === id);

/** Хозяин погиб, а его лужа горит: запомнить его силу и черты (снаряд своё запёк при пуске). Сам объект скоро станет другим существом. */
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
