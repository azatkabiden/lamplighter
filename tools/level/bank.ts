import type { Difficulty, RunSpec, World5 } from '../../src/core/types.ts';
import { data } from '../../src/data/index.ts';
import { byId } from '../../src/data/units.ts';
import { sampleOf } from '../../src/data/worlds/sample/index.ts';
import { floorWorld } from '../../src/sim/level/build.ts';
import type { Bank } from '../../src/sim/level/build.ts';

const WORLDS: readonly World5[] = ['forest', 'swamp', 'mines', 'pass', 'city'];
/** Content for the generator: real chunks or test ones disguised as any world. */
export const bankOf = (world: string): Bank => ({ ...data, pieces: world === 'sample' ? byId(WORLDS.flatMap(sampleOf)) : data.pieces });

/** Map number i for a run, every fifth is an Abyss floor. With a real world only its levels and floors are taken. */
export function specOf(i: number, world: string): RunSpec {
  const own = WORLDS.indexOf(world as World5);
  if (own < 0 && world !== 'sample') throw new Error(`No world “${world}”: ${['sample', ...WORLDS].join(', ')}`);
  if (i % 5 === 4) {
    const floors = Array.from({ length: 60 }, (_, k) => k + 1).filter((f) => own < 0 || floorWorld(f).world === world);
    const floor = floors[Math.floor(i / 5) % floors.length];
    return { kind: 'abyss', level: `floor-${floor}`, difficulty: floor <= 11 ? 'night' : 'dark', power: 50 + floor, seed: i, conditions: [] };
  }
  // Number among levels: by overall number some levels would always fall on floors.
  const k = i - Math.floor(i / 5), number = own < 0 ? 1 + (Math.floor(k / 3) % 5) : own + 1;
  return { kind: 'campaign', level: `${number}-${1 + (k % 3)}`, difficulty: (['dusk', 'night', 'dark'] as Difficulty[])[Math.floor(i / 7) % 3], power: 1, seed: i, conditions: [] };
}
