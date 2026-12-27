import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Platform, Prop } from '../../../core/types.ts';
import { ferry } from '../common/ferry.ts';
import { kindles } from '../common/fire.ts';

export const TRAM = 'city.tram', LIGHT = 'city.tram-light';
/** A panel serves the tram if it stands no farther than this from its stop, m. */
const NEAR = 8, GLOW = 5;
const serves = (s: Sim, q: Prop, p: Platform): boolean => p.path.some((at) => hypot(q.x - at.x, q.z - at.z) < NEAR);
const lit = (s: Sim, p: Platform): boolean => s.w.props.some((q) => q.def === LIGHT && q.state === 'lit' && !q.dead && serves(s, q, p));

/** 5-1: the tram stands while dark. No time in the table: 40 s, twice shorter on replay. */
export const tram = ferry({
  map: 'tram', id: TRAM, time: 40, repeat: 0.5, omen: 'city.creak', climb: 'city.climb', ready: lit,
  waves: [['shade', 'shade'], ['lampthief', 'shade'], ['mannequin'], ['shade', 'shade', 'lampthief']],
});
/** Light is shared for the whole way: lit at any stop, all light, and the tram runs ever after. */
export const tramLight: PropBehaviour = { usable: (_s, p) => p.state === 'idle', hold: 0.6, use: kindle, hit(s, p, hit) { if (kindles(hit)) kindle(s, p); } };
function kindle(s: Sim, p: Prop): void {
  if (p.state !== 'idle') return;
  const mine = s.w.platforms.filter((q) => q.def === TRAM && serves(s, p, q));
  for (const q of s.w.props) if (q.def === LIGHT && q.state === 'idle' && (q === p || mine.some((t) => serves(s, q, t)))) { q.light = GLOW; s.level.setProp(q, 'lit'); }
  for (const t of mine) t.data.lit = 1;
  s.emit('cue', { id: 'city.tram.light', actor: 0, x: p.x, z: p.z, value: GLOW });
}
