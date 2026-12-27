import { t } from '../core/text.ts';
import type { Difficulty, Rarity, Slot } from '../core/types.ts';
import { deg } from './units.ts';

/** Rule numbers with no row in a table. Shares: 0.15 means 15%, meters and seconds. */

/** GAME, "Hero" and "Controls". */
export const HERO = {
  health: 100, run: 5.2, attackWalk: 0.4, radius: 0.4, maxLevel: 60, tries: 3, reviveDelay: 2,
  dodge: { distance: 4, time: 0.38, safe: 0.25, charges: 2, refill: 2.5 },
  safeAfterHit: 0.35, downTime: 0.6, downEvery: 3, combatTime: 3, lowHealth: 0.25,
  spark: { chance: 0.08, heal: 0.06 },
  buffer: 0.15, comboReset: 0.8, swapTouch: 0.18, aimArc: deg(25), aimReach: 1.3,
  fallDamage: 0.1, artifactSlotLevels: [1, 5, 12], light: 10,
};
export const FLASH = { radius: 5, cost: 100, every: 8, bigCharge: 5, bigShare: 0.02 };
/** Stock regains a charge by itself once per refill. maxShare: damage cap of one shot on one target. */
export const AMMO = { refill: 6, maxShare: 1.2 };

/** BALANCE, "Anti-overpowered protection" and "Growth". */
export const COMBAT = {
  critChance: 0.05, critMul: 1.5,
  caps: { critChance: 0.4, critMul: 2, attackSpeed: 0.5, damage: 1, cond: 1, taken: 0.6, cooldown: 0.4, move: 0.3, hitHeal: 0.02, heal: 0.05 },
  area: { full: 5, falloff: 0.15, min: 0.4 },
  percentCaps: { plain: 0.4, elite: 0.1, big: 0.06, bigEvery: 12 },
  /** Windup interrupt: a small foe in the first small of windup, an ordinary one by a hit with base from normal. */
  interrupt: { small: 0.6, normal: 25, every: 3 },
  puddle: 4,
  fall: { small: 1, normal: 0.25, heavy: 0.25, elite: 0.1 },
};

/** ENEMIES, "Behavior", "Elites", "Guardians". */
export const FOES = {
  rest: [0.8, 1.6], seats: { melee: 3, ranged: 2 }, circle: [3, 5], reroute: 6, scatter: 12, leash: 25, kinds: 4, alive: 40, summoned: 6, summonedCharge: 0.5,
  elite: { scale: 1.25, health: { small: 300, normal: 450, heavy: 560 }, damage: 1.3, stun: 0.5, escort: 3 },
  /** darkRest: breather multiplier on Darkness. */
  boss: { phaseSafe: 1.5, rest: [1.5, 2.5], darkRest: 0.75, reviveHeal: 0.15 },
};

/** GAME, "Difficulties". traits: elite trait count, big: for guardian and boss. */
export const DIFFICULTY: Record<Difficulty, { name: string; elites: [number, number]; traits: [number, number]; big: number; windup: number; minWindup: number; /** In the campaign foe Power is above P by this much. */ above: number }> = {
  dusk: { name: t('Dusk'), elites: [3, 4], traits: [1, 1], big: 0, windup: 1, minWindup: 0, above: 0 },
  night: { name: t('Night'), elites: [5, 6], traits: [1, 2], big: 1, windup: 0.9, minWindup: 0.35, above: 7 },
  dark: { name: t('Darkness'), elites: [6, 7], traits: [2, 2], big: 2, windup: 0.8, minWindup: 0.35, above: 7 },
};
/** WORLDS, "How a level is built". */
export const LEVEL = { pieces: [9, 12], secrets: [1, 3], chests: [5, 7], rests: [2, 3], foes: { small: 70, normal: 35, heavy: 6 }, fight: [6, 12], waves: [2, 3], passage: 3, beaconWalk: 60, beaconSafe: 3, farewell: { guard: 2.5, boss: 5.2, snuffer: 0 }, warmTime: 4, arena: 20 };

/** BALANCE, "Loot". chance: common, rare, legendary. power: Power spread from P. */
export const LOOT = {
  perRun: [6, 9],
  chance: { plain: { common: 0.7, rare: 0.27, legendary: 0.03 }, elite: { common: 0, rare: 0.9, legendary: 0.1 }, guard: { common: 0, rare: 0.9, legendary: 0.1 }, boss: { common: 0, rare: 0.8, legendary: 0.2 } } satisfies Record<string, Record<Rarity, number>>,
  power: { plain: [-3, 4], elite: [1, 5], guard: [1, 5], boss: [1, 5] },
  /** Power cap: at the start, after the Snuffer on Dusk, after the Snuffer on Night. */
  cap: [50, 85, 130],
  artifact: { chest: 0.03, guard: 0.25 }, pity: 5, recent: 3, recentWeight: 0.5, newLegendWeight: 3,
  charms: { common: 1, rare: 2, legendary: 3 } satisfies Record<Rarity, number>,
};
/** Guaranteed artifacts: the 1-1 guardian and chests of 1-3 and 2-1. */
export const ARTIFACT_GIFTS: Record<string, string> = { '1-1': 'top', '1-3': 'bell', '2-1': 'thunder-jar' };
/** Game start. */
export const START: { power: number; gear: Record<Slot, string>; potion: string; lens: string; firstChest: { slot: Slot; family: string; rarity: Rarity; power: number } } = {
  power: 1, gear: { melee: 'sword', ranged: 'bow', armor: 'cloak' }, potion: 'resin', lens: 'plain',
  firstChest: { slot: 'melee', family: 'hammer', rarity: 'rare', power: 3 },
};
/** The very first 1-1, before the first beacon: no more than alive foes at once, in pieces through lessons no more than few and no heavy ones; weak hit for a share damage. */
export const FIRST_RUN = { alive: 5, few: 3, lessons: 3, instead: 'spitter', weak: ['antlerback', 'shieldbearer', 'bruin'], damage: 0.6, trait: { 'elite.fire-trail': 'elite.light-shield' } as Record<string, string> };
/** Second and third levels before their beacon: the same weak hit for this share of damage. A step from the gentle 1-1 to the ordinary 2-1. */
export const EARLY: Record<string, number> = { '1-2': 0.9, '1-3': 0.75 };
export const STORAGE = { bag: 60, chest: 120, wagon: 20 };
export const SHOP = { items: 3, artifacts: 1, power: [-1, 3], rare: 0.4, refreshes: 1 };

/** GAME, "Abyss" and "Daily trials". */
/** climb: P of the first floor, increase per floor up to floor until and after it. */
export const ABYSS = { climb: { first: 50, step: 4, until: 19, then: 0.4 },  restEvery: 3, share: 1 / 3, elites: 2, risk: 0.25, riskMax: 1, loss: 0.75, bossEvery: 10, bossTraits: 1, shadowFloor: 50, shadowTraits: 2, pieces: [3, 5], checkpoint: 10, conditionEvery: 5, conditionFrom: 6, conditionMax: 3, lootCap: [60, 95], opens: [11, 21] };
export const TRIALS = { power: [-5, 0, 5], conditions: [1, 2, 3], resetHours: 20, choice: 3, decorInstead: 2000 };
