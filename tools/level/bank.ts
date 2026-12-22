import { data } from '../../src/data/index.ts';
import { sample } from '../../src/data/worlds/sample/index.ts';
import type { Bank } from '../../src/sim/level/build.ts';

/** Содержимое для генератора: настоящие куски или пробные под видом любого мира. */
export const bankOf = (world: string): Bank => ({
  ...data,
  pieces: world === 'sample' ? Object.fromEntries((['forest', 'swamp', 'mines', 'pass', 'city'] as const).flatMap((w) => sample.map((p) => [w === 'forest' ? p.id : `${w}.${p.id}`, w === 'forest' ? p : { ...p, id: `${w}.${p.id}`, world: w }]))) : data.pieces,
});
