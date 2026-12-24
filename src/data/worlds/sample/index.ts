import type { World5 } from '../../../core/types.ts';
import type { PieceDef } from '../../types.ts';
import { bossArenas } from './bosses.ts';
import { fights } from './fights.ts';
import { minesPlaces, swampPlaces } from './places.ts';
import { cityPlaces, passPlaces } from './high.ts';
import { arenas, forks, passages, specials } from './others.ts';

/** Пробный мир: 19 кусков для проверки генератора и как образец расстановки. В игру не входит. */
export const sample: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];

/** Уникальные места миров свои: со всей их механикой. */
const PLACES: Partial<Record<World5, PieceDef[]>> = { swamp: swampPlaces, mines: minesPlaces, pass: passPlaces, city: cityPlaces };
/** Арена босса своя у тех миров, где он дерётся с самой землёй. */
const grounds = (world: World5): PieceDef[] => arenas.map((p) => (p.id === 'forest.sample.boss' ? (bossArenas[world] ?? p) : p));
const twin = (p: PieceDef, world: World5): PieceDef => ({ ...p, id: p.id.replace('forest', world), world });
/** Пробные куски под видом любого мира. */
export const sampleOf = (world: World5): PieceDef[] => (world === 'forest' ? sample : [...fights, ...passages, ...forks, ...(PLACES[world] ?? specials), ...grounds(world)].map((p) => twin(p, world)));
