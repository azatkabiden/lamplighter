import { data } from '../../src/data/index.ts';
import { byId } from '../../src/data/units.ts';
import { sampleOf } from '../../src/data/worlds/sample/index.ts';
import type { Bank } from '../../src/sim/level/build.ts';

const WORLDS = ['forest', 'swamp', 'mines', 'pass', 'city'] as const;
/** Содержимое для генератора: настоящие куски или пробные под видом любого мира. */
export const bankOf = (world: string): Bank => ({ ...data, pieces: world === 'sample' ? byId(WORLDS.flatMap(sampleOf)) : data.pieces });
