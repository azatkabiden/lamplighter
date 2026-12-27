import type { PieceDef } from '../../types.ts';
import { fights } from './fights.ts';
import { arenas, forks, specials } from './others.ts';
import { passages } from './passages.ts';

/** Dusk Forest: 21 pieces. List order decides what is on which level (docs/PIECES.md); if you reorder, bump GENERATOR. */
export const forest: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];
