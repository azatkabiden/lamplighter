import type { Difficulty, Profile, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { HERO } from '../../data/rules.ts';

/** Правила по одному прогрессу: порядок уровней, открытия, куда ехать. */

/** Свет: по 1 за каждый из 15 маяков. На Ночи и Тьме те же маяки, Света они не прибавляют. */
export const light = (p: Profile): number => p.beacons.dusk;
export const stage = (p: Profile): number => Math.floor(light(p) / 3);

/** До первого маяка ни лагеря, ни карты. */
export const campOpen = (p: Profile): boolean => p.beacons.dusk > 0;

export function levelOpen(p: Profile, level: string, difficulty: Difficulty): boolean {
  const def = data.levels[level];
  return !!def && (difficulty === 'dusk' || p.unlocked.includes(`difficulty:${difficulty}`)) && def.number <= p.beacons[difficulty];
}

/** Всё, что положено за маяки и уровень героя. Слоты артефактов: 'slot:2' и 'slot:3', первый открыт всегда. */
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
/** Первая вылазка новой игры. */
export const firstRun = (seed: number): RunSpec => levelRun('1-1', 'dusk', seed);
/** Куда герой попадает после вылазки. Лагерь помнит её сложность и Р: они нужны карте и лавке. */
export const homeRun = (p: Profile, last: Pick<RunSpec, 'difficulty' | 'power'>, seed: number): RunSpec =>
  (campOpen(p) ? { kind: 'camp', level: 'camp', difficulty: last.difficulty, power: last.power, seed, conditions: [] } : firstRun(seed));
