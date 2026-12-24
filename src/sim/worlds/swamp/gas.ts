import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { blow } from '../../../core/make.ts';
import type { Hit, Prop } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const N = data.worlds.swamp.numbers;
/** Пузырь дрожит FUSE с, потом взрыв; через GROW с на том же месте надувается новый. */
export const FUSE = 0.7, GROW = 16;
const boom = blow({ tag: 'gas', kind: 'hazard', element: 'fire', base: N.gasDamage, secondary: true, area: true, hitsAir: true, push: 1.5 });

/** Огонь, искра и вспышка поджигают, простой удар нет. */
const burns = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.element === 'shock' || b.statuses.some((it) => it.id === 'fire');
function light(s: Sim, p: Prop, by: number): void {
  if (p.state !== 'idle') return;
  Object.assign(p.data, { by, lit: 0 });
  s.level.setProp(p, 'hot', FUSE);
}

/** Пузырь газа: круг на земле предупреждает, взрыв ранит всех и поджигает соседей. */
export const gas: PropBehaviour = {
  hit(s, p, hit) { if (burns(hit)) light(s, p, hit.source); },
  step(s, p) {
    // Горящий прошёл рядом. Каждый пузырь смотрит в свой шаг.
    if (p.state === 'idle' && (s.w.tick + p.id) % 6 === 0) {
      const a = s.near(p.x, p.z, p.r + 0.3).find((it) => !it.dead && it.layer !== 'under' && s.combat.has(it, 'fire'));
      if (a) light(s, p, 0);
    }
    // Здесь, а не в hit: зона из крючка вторичного удара гаснет сразу, и цепочка оборвалась бы.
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
