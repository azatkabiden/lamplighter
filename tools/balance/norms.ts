/** Bounds. Only BALANCE here: they mustn't be changed to fit results. A test compares tables with docs/BALANCE.md. */
export const FAMILIES: Record<string, { one: number; five: number }> = {
  sword: { one: 1, five: 1 }, daggers: { one: 1.2, five: 0.6 }, hammer: { one: 0.95, five: 1.25 }, spear: { one: 1.1, five: 0.9 },
  scythe: { one: 0.85, five: 1.3 }, axe: { one: 1.05, five: 1.1 }, censer: { one: 0.8, five: 1.2 }, gloves: { one: 1.15, five: 0.75 },
};
/** How far a measurement may depart from the family table. */
export const OFF = { one: 0.03, five: 0.08 };
export const RANGED = { one: [0.6, 0.75], five: [0.5, 0.9] } as const;
/** Third-rank charm for damage or survival. */
export const CHARM = [1.1, 1.2] as const;
/** Charms not about damage and survival: only checked for not being excessively strong. */
export const UTILITY = ['frost', 'ice-tip', 'light-step', 'nimble', 'second-wind', 'mastery', 'bounty', 'calm'];
export const BUILDS = { best: 1.3, worst: 0.75 };
export const HEAL = { hits: 0.02, all: 0.05 };
/** Ember stock in run incomes and how many runs in a row one can be broke. */
export const PURSE = { top: 4, dry: 2 };
/** Seconds per foe. */
export const KILL = { small: [0.5, 1], normal: [1.5, 3], heavy: [4, 7], elite: [8, 15], boss: [90, 150] } as const;

export const LEVELS = { pass: { dusk: [0.8, 0.9], night: [0.6, 0.7], dark: [0.4, 0.5] }, minutes: [8, 12] } as const;

/** Own measures, not in BALANCE: a finding by them is called a remark. */
export const OWN = {
  /** Ranged against a walking target: share of sword. */
  chase: 0.5,
  /** One item, artifact, lens or potion by itself mustn't give more than the whole build corridor. */
  single: 1.3,
  /** Health the hero loses with this armor vs the cloak. */
  armor: [0.75, 1.3] as const,
  /** Pair stronger than both items singly together. */
  pair: 1.15, pairLive: 1.3,
  /** Sum of conditional bonuses in one hit. For ordinary bonus sum the BALANCE cap is +100%. */
  cond: 1,
  /** Reflected shot: health share, no more painful than a boss heavy hit. */
  mirror: 1 / 3,
};
