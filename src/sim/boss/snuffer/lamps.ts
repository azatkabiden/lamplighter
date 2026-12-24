// Восемь ламп зала. Горящую гасит Гасильщик, погасшую зажигает герой: удержанием E, вспышкой или огнём.
import type { PropBehaviour, Sim } from '../../../core/api.ts';
import type { Actor, Hit, Prop } from '../../../core/types.ts';
import { FOREVER } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { restock, things } from '../core/arena.ts';

const row = data.bosses.snuffer, N = row.numbers;
export const LAMP = 'city.lamp';
const T = { at: 10.2, r: 0.6 };

/** Чем лампу можно зажечь без рук: вспышка и огонь. */
export const kindles = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.statuses.some((it) => it.id === 'fire');
export const night = (s: Sim): boolean => s.difficulty.has('night');
export const lit = (s: Sim): Prop[] => things(s, LAMP).filter((p) => p.state === 'lit');
/** Зажечь. Пока зал тёмен, света хватает ненадолго. */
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
/** Зал в начале боя: все лампы на местах и горят. */
export function hall(s: Sim, me: Actor): void {
  restock(s, me, LAMP, { tag: LAMP, arena: row.arena, count: N.lamps, at: T.at, prop: { solid: true, r: T.r } });
  for (const p of things(s, LAMP)) { p.state = 'idle'; light(s, p); }
}
/** Тлеющую не зажечь: в последней фазе и пока герой не поднёс фонарь, это не его дело. */
export const lamp: PropBehaviour = {
  hold: N.hold,
  usable: (_s, p) => p.state === 'idle',
  use: light,
  hit(s, p, hit) { if (p.state !== 'half' && kindles(hit)) light(s, p); },
  expire: snuff,
};
