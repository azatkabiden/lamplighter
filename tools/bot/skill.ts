/** How bots differ. Seconds, meters, shares. */
export interface Skill {
  /** From threat appearance to response, with −20…+40% spread. */
  react: number;
  /** Share of threats noticed at all; error in estimating hit moment. */
  notice: number; timing: number;
  /** Aim miss. */
  aim: number;
  /** Decides every this many ticks. */
  think: number;
  /** No more than this many presses per second, over all buttons. A hold isn't a press. */
  clicks: number;
  /** Drinks potion below this health share; waits for it after a fight if health is below rest. */
  potion: number; rest: number;
  /** How many foes nearby are needed for a flash. */
  flash: number;
  /** Rolls when it can't walk out in time. */
  roll: boolean;
  /** Keeps distance: backs from crowds and at low health. */
  space: boolean;
  /** How it picks items: at random, by Power, by damage count. */
  taste: 'random' | 'power' | 'best';
  /** Share of chests, notes and secrets it detours to. */
  curious: number;
}
export const skills: Record<string, Skill> = {
  weak: { react: 0.42, notice: 0.7, timing: 0.15, aim: 0.5, think: 9, clicks: 4, potion: 0.35, rest: 0.4, flash: 5, roll: true, space: false, taste: 'random', curious: 0.6 },
  medium: { react: 0.28, notice: 0.9, timing: 0.07, aim: 0.25, think: 6, clicks: 6, potion: 0.45, rest: 0.55, flash: 3, roll: true, space: true, taste: 'power', curious: 0.9 },
  strong: { react: 0.2, notice: 0.98, timing: 0.03, aim: 0.1, think: 4, clicks: 8, potion: 0.5, rest: 0.75, flash: 3, roll: true, space: true, taste: 'best', curious: 1 },
};
export const KINDS = [...Object.keys(skills), 'hooligan'];
