import type { World5 } from '../../../core/types.ts';
import type { PieceDef } from '../../types.ts';
import { bossArenas } from './bosses.ts';
import { fights } from './fights.ts';
import { minesPlaces, swampPlaces } from './places.ts';
import { cityPlaces, passPlaces } from './high.ts';
import { arenas, forks, passages, specials } from './others.ts';

/** Test world: 19 pieces for checking the generator and as a layout sample. Not part of the game. */
export const sample: PieceDef[] = [...fights, ...passages, ...forks, ...specials, ...arenas];

/** Worlds' unique spots are their own: with all their mechanics. */
const PLACES: Partial<Record<World5, PieceDef[]>> = { swamp: swampPlaces, mines: minesPlaces, pass: passPlaces, city: cityPlaces };
/** A boss arena is its own in worlds where the boss fights with the ground itself. */
const grounds = (world: World5): PieceDef[] => arenas.map((p) => (p.id === 'forest.sample.boss' ? (bossArenas[world] ?? p) : p));
const twin = (p: PieceDef, world: World5): PieceDef => ({ ...p, id: p.id.replace('forest', world), world });
/** Test pieces disguised as any world. */
export const sampleOf = (world: World5): PieceDef[] => (world === 'forest' ? sample : [...fights, ...passages, ...forks, ...(PLACES[world] ?? specials), ...grounds(world)].map((p) => twin(p, world)));
