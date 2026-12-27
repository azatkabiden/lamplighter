import type { Difficulty, Profile, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';

/** Rules on progress alone: level order, unlocks, where to go. */

/** Light: 1 per each of 15 beacons. Night and Darkness have the same beacons, they add no Light. */
export const light = (p: Profile): number => p.beacons.dusk;
export const stage = (p: Profile): number => Math.floor(light(p) / 3);

/** No camp or map before the first beacon. */
export const campOpen = (p: Profile): boolean => p.beacons.dusk > 0;

export function levelOpen(p: Profile, level: string, difficulty: Difficulty): boolean {
  const def = data.levels[level];
  return !!def && (difficulty === 'dusk' || p.unlocked.includes(`difficulty:${difficulty}`)) && def.number <= p.beacons[difficulty];
}

/** Everything due for beacons and hero level. Artifact slots: 'slot:2' and 'slot:3', the first is always open. */
export function due(p: Profile): string[] {
  return [
    ...data.unlocks.filter((u) => p.beacons[u.difficulty] > data.levels[u.level].number).flatMap((u) => u.gives),
    ...HERO.artifactSlotLevels.flatMap((level, i) => (i > 0 && p.level >= level ? [`slot:${i + 1}`] : [])),
  ];
}

const add = (list: string[], id: string): void => { if (!list.includes(id)) list.push(id); };
export function open(p: Profile, id: string): void {
  add(p.unlocked, id);
  const [kind, what] = id.split(':');
  if (kind === 'lens') add(p.lenses, what);
  else if (kind === 'decor') add(p.decor, what);
  else if (id === 'service:potions') for (const potion of Object.keys(data.potions)) add(p.potions, potion);
}

export const levelRun = (level: string, difficulty: Difficulty, seed: number): RunSpec =>
  ({ kind: 'campaign', level, difficulty, power: data.levels[level].power[difficulty], seed, conditions: [] });
/** First run of a new game. */
export const firstRun = (seed: number): RunSpec => levelRun('1-1', 'dusk', seed);
/** Where the hero goes after a run. The camp remembers its difficulty and P: map and shop need them. */
export const homeRun = (p: Profile, last: Pick<RunSpec, 'difficulty' | 'power'>, seed: number): RunSpec =>
  (campOpen(p) ? { kind: 'camp', level: 'camp', difficulty: last.difficulty, power: last.power, seed, conditions: [] } : firstRun(seed));
