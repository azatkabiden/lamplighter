import type { PieceDef } from '../../types.ts';
import { fights } from './fights.ts';
import { arenas, forks, specials } from './others.ts';
import { passages } from './passages.ts';

/** Кристальные штольни: 19 кусков. Порядок в списке решает, что на каком уровне (docs/PIECES.md); переставил, подними GENERATOR. */
export const mines: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];
