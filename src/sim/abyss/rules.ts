import { hashText, int, makeRng, pick } from '../../core/rng.ts';
import type { RunSpec } from '../../core/types.ts';
import { abyssConditions, abyssPower, abyssRules } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { ABYSS } from '../../data/rules.ts';

/** Descent rules by numbers alone: conditions, floors, losses. */

/** A new condition does not repeat this many previous ones. */
const FRESH = 5;
const clash = (a: string, b: string): boolean => a === b || data.conditions[a].forbids.includes(b) || data.conditions[b].forbids.includes(a);

/** Floor conditions: the descent seed decides the whole series, the last three apply. Started deeper — the same series from the right spot. */
export function conditionsAt(seed: number, floor: number): string[] {
  const rng = makeRng(seed, 'conditions'), added = Math.max(0, Math.floor((floor - 1) / ABYSS.conditionEvery)), live = abyssConditions(floor), row: string[] = [];
  for (let i = 0; i < added; i++) {
    const near = row.slice(-(ABYSS.conditionMax - 1)), old = row.slice(-FRESH);
    row.push(pick(rng, Object.keys(data.conditions).filter((id) => !old.includes(id) && !near.some((o) => clash(o, id)))));
  }
  return live ? row.slice(-live) : [];
}

export const floorSpec = (seed: number, floor: number): RunSpec => ({
  kind: 'abyss', level: `floor-${floor}`, difficulty: abyssRules(floor), power: abyssPower(floor),
  // Own seed per floor: otherwise elites and fight course would repeat on each.
  seed: hashText(`${seed}:${floor}`), conditions: conditionsAt(seed, floor),
});

/** Floor boss or ''. World order, the Snuffer at 50. */
export function bossAt(floor: number): string {
  if (floor <= 0 || floor % ABYSS.bossEvery) return '';
  const worlds = Object.values(data.worlds);
  return worlds[(floor / ABYSS.bossEvery - 1) % worlds.length].boss;
}

export const restAfter = (from: number, floor: number): boolean => (floor - from + 1) % ABYSS.restEvery === 0;
/** Where one can start if the deepest floor was best. */
export const startsFor = (best: number): number[] => Array.from({ length: Math.floor((Math.max(1, best) - 1) / ABYSS.checkpoint) + 1 }, (_, i) => 1 + i * ABYSS.checkpoint);

/** How much is lost. The fraction favors the player: none of a single item is lost. */
export const lossOf = (stake: { embers: number; items: number }): { embers: number; items: number } => ({ embers: Math.floor(stake.embers * ABYSS.loss), items: Math.floor(stake.items * ABYSS.loss) });
/** The seed decides which items are lost. */
export function lostItems(seed: number, uids: string[]): string[] {
  const rng = makeRng(seed, 'loss'), left = [...uids], { items } = lossOf({ embers: 0, items: uids.length }), out: string[] = [];
  while (out.length < items) out.push(left.splice(int(rng, 0, left.length - 1), 1)[0]);
  return out;
}
