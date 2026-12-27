import type { Button, Difficulty, Slot } from './types.ts';

/** One-off actions of player and UI. Each has exactly one executing module. Refusal: event denied. */
export interface CommandMap {
  // hero
  equip: { uid: string };
  // loot
  take: { uid: string; from: 'wagon' | 'chest' | 'bag'; to: 'bag' | 'chest' };
  scrap: { uids: string[] };
  scrapUndo: Record<never, never>;
  scrapCommit: Record<never, never>;
  upgrade: { uid: string };
  transfer: { legend: string; from: string };
  buy: { index: number };
  refreshShop: Record<never, never>;
  lock: { uid: string; on: boolean };
  seen: { uid: string };
  // enchants
  charmPick: { uid: string; place: number; option: 0 | 1 };
  charmLevel: { uid: string; place: number; level: 0 | 1 | 2 | 3 };
  charmsReset: { uid: string };
  recut: { uid: string; place: number };
  recutPick: { option: 0 | 1 | 2 };
  potion: { id: string };
  lens: { id: string };
  // artifacts
  artifactSlot: { slot: 0 | 1 | 2; id: string };
  // campaign
  travel: { level: string; difficulty: Difficulty };
  goHome: Record<never, never>;
  // abyss, trials, meta
  abyssStart: { floor: number };
  abyssChoice: { risk: boolean };
  trialStart: { index: 0 | 1 | 2; date: string };
  trialPick: { index: 0 | 1 | 2 };
  decor: { id: string };
  /** app sends date YYYY-MM-DD and clock (ms since 1970) at start and once a minute: sim has no clock. Executed by trials. */
  clock: { date: string; now: number };
  // development only: app accepts them only with ?dev
  dev: { what: string; value: number; ref: string };
}
export type CommandType = keyof CommandMap;
export type Command = { [K in CommandType]: { type: K } & CommandMap[K] }[CommandType];
export type CommandOf<K extends CommandType> = { type: K } & CommandMap[K];

/** Input of one tick: human, bot and replay give the same. */
export interface Input {
  /** Walking in world axes, length up to 1. */
  moveX: number; moveZ: number;
  /** Aim point on the ground. */
  aimX: number; aimZ: number;
  held: Record<Button, boolean>;
  /** Presses since the previous tick: a short press is not lost. */
  pressed: Button[];
  commands: Command[];
  /** "Strike aim assist" setting. */
  assist: boolean;
}
export type { Slot };
