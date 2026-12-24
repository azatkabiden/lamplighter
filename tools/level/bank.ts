import type { Difficulty, RunSpec, World5 } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { byId } from '../../src/data/units.ts';
import { sampleOf } from '../../src/data/worlds/sample/index.ts';
import { floorWorld } from '../../src/sim/level/build.ts';
import type { Bank } from '../../src/sim/level/build.ts';

const WORLDS: readonly World5[] = ['forest', 'swamp', 'mines', 'pass', 'city'];
/** Содержимое для генератора: настоящие куски или пробные под видом любого мира. */
export const bankOf = (world: string): Bank => ({ ...data, pieces: world === 'sample' ? byId(WORLDS.flatMap(sampleOf)) : data.pieces });

/** Карта номер i для прогона, каждая пятая это этаж Бездны. С настоящим миром берутся только его уровни и этажи. */
export function specOf(i: number, world: string): RunSpec {
  const own = WORLDS.indexOf(world as World5);
  if (own < 0 && world !== 'sample') throw new Error(`Мира «${world}» нет: ${['sample', ...WORLDS].join(', ')}`);
  if (i % 5 === 4) {
    const floors = Array.from({ length: 60 }, (_, k) => k + 1).filter((f) => own < 0 || floorWorld(f).world === world);
    const floor = floors[Math.floor(i / 5) % floors.length];
    return { kind: 'abyss', level: `floor-${floor}`, difficulty: floor <= 11 ? 'night' : 'dark', power: 50 + floor, seed: i, conditions: [] };
  }
  // Номер среди уровней: по общему номеру часть уровней всегда выпадала бы на этажи.
  const k = i - Math.floor(i / 5), number = own < 0 ? 1 + (Math.floor(k / 3) % 5) : own + 1;
  return { kind: 'campaign', level: `${number}-${1 + (k % 3)}`, difficulty: (['dusk', 'night', 'dark'] as Difficulty[])[Math.floor(i / 7) % 3], power: 1, seed: i, conditions: [] };
}
