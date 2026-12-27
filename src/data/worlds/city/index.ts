import type { PieceDef } from '../../types.ts';
import { fights } from './fights.ts';
import { arenas, forks, specials } from './others.ts';
import { passages } from './passages.ts';

/** City of Dark Windows: 19 pieces. List order decides what is on which level (docs/PIECES.md); if you reorder, bump GENERATOR. */
export const city: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];
