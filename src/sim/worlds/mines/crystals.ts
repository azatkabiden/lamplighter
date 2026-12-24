import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { data } from '../../../data/index.ts';

const N = data.worlds.mines.numbers, LIGHT = 7;

/** Кристалл от любого удара, своего или чужого, светит crystalTime с. Новый удар продлевает. */
export const crystal: PropBehaviour = {
  hit(s, p) {
    const was = p.state;
    p.light = LIGHT;
    // Уже горит: продлить тихо.
    if (was === 'lit') { p.until = s.w.time + N.crystalTime; return; }
    s.level.setProp(p, 'lit', N.crystalTime);
    s.emit('cue', { id: 'mines.crystal', actor: 0, x: p.x, z: p.z, value: LIGHT });
  },
  expire(s, p) { p.light = 0; s.level.setProp(p, 'idle'); },
};
