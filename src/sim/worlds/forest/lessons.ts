import type { Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Spot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { FLASH } from '../../../data/rules.ts';
import { tag } from '../../../data/worlds/format.ts';
import { toMap } from '../../../data/worlds/place.ts';
import { owesHammer } from '../../level/furnish.ts';

/** Уроки 1-1 в первом куске: кострище, один Шорох, двое на мостике, глаза в кусте. Группы свои, чтобы один урок не будил другой. */
const GROUP = 900, NEAR = 8;
const roomOf = (p: Spot): number => tag(p.tags, 'room', 0);
function places(s: Sim, name: string): Spot[] {
  const from = s.map.spots.find((p) => p.kind === 'start');
  return from ? s.map.spots.filter((p) => p.kind === 'decor' && roomOf(p) === roomOf(from) && p.tags.includes(name)) : [];
}
export function lessons(s: Sim): void {
  const wait = (p: Spot | undefined, n: number, group: number, gap: number): void => {
    if (!p) return;
    for (let i = 0; i < n; i++) { const at = s.nav.nearest(p.x + (i - (n - 1) / 2) * gap, p.z, 0.5), a = s.ai.spawn('shoroh', at.x, at.z, { group: GROUP + group }); a.ai.state = 'sleep'; a.data.hideout = 1; }
  };
  for (const p of places(s, 'forest.deadfire')) s.level.prop('forest.firepit', p.x, p.z, { r: 0.6, face: p.face });
  wait(places(s, 'lesson.foe')[0], 1, 0, 0);
  wait(places(s, 'lesson.pair')[0], 2, 1, 1.4);
  wait(places(s, 'lesson.eyes')[0], 2, 2, 1.6);
  gift(s);
}
/** Сундук с молотом ждёт уже в первом куске: карта могла положить ближний за третий бой. */
function gift(s: Sim): void {
  const [at] = s.map.pieces;
  if (!owesHammer(s) || s.map.spots.some((p) => p.kind === 'chest' && roomOf(p) === 0)) return;
  const free = data.pieces[at.piece].layouts.flatMap((l) => l.spots).filter((p) => p.kind === 'chest').map((p) => toMap(at, p.x, p.z)).find((p) => s.nav.free(p.x, p.z, 0.6) && !s.w.props.some((o) => hypot(o.x - p.x, o.z - p.z) < 1.5));
  if (free) s.level.prop('chest', free.x, free.z, { spot: 'chest-first', solid: true, data: { room: 0 } });
}
/** У куста с глазами вспышка выдаётся полной, один раз. */
export function stepLessons(s: Sim): void {
  const me = s.hero.actor(), [p] = places(s, 'lesson.eyes'), z = p && s.w.zones.find((it) => it.def === 'bush' && !it.dead && hypot(it.x - p.x, it.z - p.z) < 1);
  if (!z || z.data.taught || hypot(me.x - z.x, me.z - z.z) > NEAR || !z.data.eyes) return;
  z.data.taught = 1;
  s.w.hero.flash = Math.max(s.w.hero.flash, FLASH.cost * (1 + me.mods.flashFlat));
  s.emit('cue', { id: 'lesson.flash', actor: me.id, x: me.x, z: me.z, value: 0 });
}
