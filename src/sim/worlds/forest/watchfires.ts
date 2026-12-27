import type { PropBehaviour, Sim } from '../../../core/api.ts';
import type { Prop } from '../../../core/types.ts';
import { tag } from '../../../data/worlds/format.ts';
import { bar } from '../../../data/worlds/survey.ts';

/** How many of six fires open the clearing. */
export const FIRES = 4;
const LIGHT = 9;

/** Old Man Stump's clearing is overgrown with rosehip until the fires burn. On a map without fires it's open. */
export function closeGlade(s: Sim): void {
  if (s.w.props.filter((p) => p.def === 'watchfire').length < FIRES) return;
  for (const g of s.map.spots) if (g.kind === 'gate' && s.map.pieces[tag(g.tags, 'room', 0)]?.role === 'arena') s.level.wall({ def: 'forest.thorns', ...bar(g, 0.6) });
}
function kindle(s: Sim, p: Prop): void {
  if (p.state !== 'idle') return;
  p.light = LIGHT;
  s.level.setProp(p, 'lit');
  const n = s.w.props.filter((q) => q.def === 'watchfire' && q.state === 'lit').length;
  s.emit('cue', { id: n === FIRES ? 'forest.glade' : 'forest.watchfire', actor: 0, x: p.x, z: p.z, value: n });
  if (n >= FIRES) for (const w of s.w.walls) if (w.def === 'forest.thorns') s.level.dropWall(w.id);
}
/** Fire is taken from the lantern by hand or flash. */
export const watchfire: PropBehaviour = {
  usable: (_s, p) => p.state === 'idle', hold: 0.6, use: kindle,
  hit(s, p, hit) { if (hit.blow.kind === 'flash') kindle(s, p); },
};
