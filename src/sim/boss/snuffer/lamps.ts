// Eight lamps of the hall. The Snuffer puts out a lit one, the hero lights a dead one: by holding E, a flash or fire.
import type { PropBehaviour, Sim } from '../../../core/api.ts';
import type { Actor, Hit, Prop } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { restock, things } from '../core/arena.ts';

const row = data.bosses.snuffer, N = row.numbers;
export const LAMP = 'city.lamp';
const T = { at: 10.2, r: 0.6 };

/** What can light a lamp without hands: flash and fire. */
export const kindles = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.statuses.some((it) => it.id === 'fire');
export const night = (s: Sim): boolean => s.difficulty.has('night');
export const lit = (s: Sim): Prop[] => things(s, LAMP).filter((p) => p.state === 'lit');
/** Light. While the hall is dark, the light doesn't last long. */
export function light(s: Sim, p: Prop): void {
  const time = s.w.env.dark ? N.lampTime : FOREVER;
  p.light = N.light;
  if (p.state === 'lit') { p.until = time === FOREVER ? FOREVER : s.w.time + time; return; }
  s.level.setProp(p, 'lit', time);
}
export function snuff(s: Sim, p: Prop): void {
  p.light = 0;
  s.level.setProp(p, 'idle');
}
/** Hall at fight start: all lamps in place and lit. */
export function hall(s: Sim, me: Actor): void {
  restock(s, me, LAMP, { tag: LAMP, arena: row.arena, count: N.lamps, at: T.at, prop: { solid: true, r: T.r } });
  for (const p of things(s, LAMP)) { p.state = 'idle'; light(s, p); }
}
/** A smoldering one can't be lit: in the last phase and until the hero raises the lantern, it's not their business. */
export const lamp: PropBehaviour = {
  hold: N.hold,
  usable: (_s, p) => p.state === 'idle',
  use: light,
  hit(s, p, hit) { if (p.state !== 'half' && kindles(hit)) light(s, p); },
  expire: snuff,
};
