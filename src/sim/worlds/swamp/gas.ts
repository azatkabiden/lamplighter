import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import type { Hit, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const N = data.worlds.swamp.numbers;
/** Bubble trembles FUSE s, then explodes; after GROW s a new one inflates at the same spot. */
export const FUSE = 0.7, GROW = 16;
const boom = blow({ tag: 'gas', kind: 'hazard', element: 'fire', base: N.gasDamage, secondary: true, area: true, hitsAir: true, push: 1.5 });

/** Fire, spark and flash ignite it, a plain hit doesn't. */
const burns = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.element === 'shock' || b.statuses.some((it) => it.id === 'fire');
function light(s: Sim, p: Prop, by: number): void {
  if (p.state !== 'idle') return;
  Object.assign(p.data, { by, lit: 0 });
  s.level.setProp(p, 'hot', FUSE);
}

/** Gas bubble: a circle on the ground warns, the blast wounds all and ignites neighbors. */
export const gas: PropBehaviour = {
  hit(s, p, hit) { if (burns(hit)) light(s, p, hit.source); },
  step(s, p) {
    // A burning one passed nearby. Each bubble checks on its own tick.
    if (p.state === 'idle' && (s.w.tick + p.id) % 6 === 0) {
      const a = s.near(p.x, p.z, p.r + 0.3).find((it) => !it.dead && it.layer !== 'under' && s.combat.has(it, 'fire'));
      if (a) light(s, p, 0);
    }
    // Here, not in hit: a zone from a secondary hit hook dies at once, and the chain would break.
    if (p.state !== 'hot' || p.data.lit) return;
    p.data.lit = 1;
    s.addZone({ def: 'warn', owner: p.data.by, team: 'none', x: p.x, z: p.z, shape: { r: N.gasRadius }, hitAt: p.until, until: p.until + 0.3, blow: boom });
  },
  expire(s, p) {
    if (p.state !== 'hot') { s.level.setProp(p, 'idle'); return; }
    s.level.setProp(p, 'open', GROW);
    s.emit('cue', { id: 'swamp.boom', actor: 0, x: p.x, z: p.z, value: N.gasRadius });
  },
};
