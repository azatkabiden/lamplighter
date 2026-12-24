import type { Content } from '../../../core/api.ts';
import { bush, hideouts } from './bushes.ts';
import { cart, web } from './rescue.ts';
import { lessons, stepLessons } from './lessons.ts';
import { mushroom, spores, stepSpores } from './spores.ts';
import { closeGlade, watchfire } from './watchfires.ts';

/** Башня маяка на экране такого радиуса: насквозь не ходят. */
const TOWER = 2.3;

/** Сумеречный лес: кусты и засады, уроки и телега 1-1, грибная низина 1-2, сторожевые огни 1-3. */
export const content: Content = {
  levels: {
    forest: {
      start(s) { for (const p of s.w.props) if (p.def === 'beacon') { p.r = TOWER; p.solid = true; s.w.navVersion++; } },
      step: hideouts,
    },
    '1-1': { start(s) { cart.start(s); lessons(s); }, step: stepLessons },
    '1-2': { start: web.start, step: stepSpores },
    '1-3': { start: closeGlade },
  },
  zones: { bush, spores },
  props: {
    mushroom, watchfire, 'forest.lift': cart.lift, 'forest.cocoon': web.cocoon,
    // Мишень: стрела качнула, урок сделан.
    target: { hit(s, p, hit) { if (hit.blow.kind === 'ranged' && p.state === 'idle') s.level.setProp(p, 'open'); } },
    // Чужое кострище у входа в 1-1: первая E.
    'forest.firepit': { usable: (_s, p) => p.state === 'idle', use(s, p) { p.light = 7; s.level.setProp(p, 'lit'); } },
  },
};
