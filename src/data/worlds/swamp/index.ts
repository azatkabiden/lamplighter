import type { PieceDef } from '../../types.ts';
import { fights } from './fights.ts';
import { arenas, forks, specials } from './others.ts';
import { passages } from './passages.ts';

/** Туманные топи: 19 кусков. Порядок в списке решает, что на каком уровне (docs/PIECES.md); переставил, подними GENERATOR. */
export const swamp: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];
