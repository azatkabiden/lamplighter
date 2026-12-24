import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';

/** Один колокол меняет воду на STEP м со скоростью SPEED м/с. Качается RING с. */
export const STEP = 1, RING = 1.5;
const SPEED = 0.7;
/** Издалека не звонят: иначе можно утопить дорогу к самому колоколу. */
const REACH = 3;

function ring(s: Sim, p: Prop): void {
  if (p.state === 'ring') return;
  p.data.low = p.data.low ? 0 : 1;
  s.level.setProp(p, 'ring', RING);
  const low = s.w.props.filter((q) => q.def === 'swamp.bell' && q.data.low).length;
  s.level.water(low ? -STEP * low : 0, SPEED);
  s.emit('cue', { id: p.data.low ? 'swamp.bell.low' : 'swamp.bell.high', actor: 0, x: p.x, z: p.z, value: low });
}
/**
 * 2-2: колокол опускает воду на ступень, второй удар поднимает её обратно. Ступени трёх колоколов складываются.
 * Герой всегда у колокола, в который звонил, поэтому вода его не запрёт: позвонит ещё раз.
 */
export const bell: PropBehaviour = {
  usable: (_s, p) => p.state !== 'ring', use: ring,
  hit(s, p, hit) { const me = s.hero.actor(); if (hit.source === me.id && hypot(me.x - p.x, me.z - p.z) < p.r + REACH) ring(s, p); },
  expire: (s, p) => s.level.setProp(p, p.data.low ? 'low' : 'high'),
};
