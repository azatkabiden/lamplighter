import type { World5 } from '../../../core/types.ts';
import type { PieceDef } from '../../types.ts';
import { fights } from './fights.ts';
import { arenas, forks, passages, specials } from './others.ts';

/** Пробный мир: 19 кусков для проверки генератора и как образец расстановки. В игру не входит. */
export const sample: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];

/** Пробные куски под видом любого мира. */
export const sampleOf = (world: World5): PieceDef[] => (world === 'forest' ? sample : sample.map((p) => ({ ...p, id: p.id.replace('forest', world), world })));
