import type { Content } from '../../../core/api.ts';
import { bush, hideouts } from './bushes.ts';
import { cart, web } from './rescue.ts';
import { lessons, stepLessons } from './lessons.ts';
import { mushroom, spores, stepSpores } from './spores.ts';
import { closeGlade, watchfire } from './watchfires.ts';

/** Dusk Forest: bushes and ambushes, lessons and cart of 1-1, mushroom hollow 1-2, watchfires 1-3. */
export const content: Content = {
  levels: {
    forest: { step: hideouts },
    '1-1': { start(s) { cart.start(s); lessons(s); }, step: stepLessons },
    '1-2': { start: web.start, step: stepSpores },
    '1-3': { start: closeGlade },
  },
  zones: { bush, spores },
  props: {
    mushroom, watchfire, 'forest.lift': cart.lift, 'forest.cocoon': web.cocoon,
    // Target: the arrow rocked it, lesson done.
    target: { hit(s, p, hit) { if (hit.blow.kind === 'ranged' && p.state === 'idle') s.level.setProp(p, 'open'); } },
    // Another's fire pit at the 1-1 entrance: first E.
    'forest.firepit': { usable: (_s, p) => p.state === 'idle', use(s, p) { p.light = 7; s.level.setProp(p, 'lit'); } },
  },
};
