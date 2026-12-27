/** Build norms not in rules.ts. Meters. */
export const BUILD = {
  /** Trapdoors per level including the arena; notes per level. */
  traps: 2, notes: 2,
  /** Lantern spacing along the road. */
  lampStep: 9, lampLight: 5, restLight: 8,
  /** First fight spots of a piece no closer to any entrance; a cluster spreads from a spot no closer than the second. */
  foeFromDoor: 8, foeDoorLeast: 6,
  /** No foe stands closer to the hero's start. */
  foeFromStart: 9,
  /** The calm road is longer than the dangerous one by at least this: from the fork entrance to the unique spot's exit. */
  detour: 8,
  /** Items per Abyss floor including elites, chests. */
  floorItems: 2.5, floorChests: [2, 3] as [number, number],
};
/** Course of a fight in a piece. */
export const ROOM = {
  /** The first fight takes its spots when the hero is closer than wake to the piece edge; starts when the hero is enter inside. */
  wake: 9, enter: 1.5,
  /** Gates close when the hero has gone deeper. */
  gate: 3.5,
  pause: 1.2,
  /** Do not appear closer to the hero. */
  away: 6,
};
/** Secrets: E hold, hits on a crack, audibility, how close the trail behind bushes is visible. */
export const SECRET = { lamp: 1, dig: 1, crack: 3, hear: 12, every: 4, bush: 1.6 };
/** A stash without a niche ("hum" or "tracks") can be closed by the generator differently: weight says how native the way is in the world.
 *  On the pass a stash lies in a drift ("hum"), in the marshes in a tussock, in the forest in bushes, in mines and city more often behind a lever. */
export const SECRET_MIX: Record<string, Readonly<Record<string, number>>> = {
  forest: { bush: 7, sound: 8, tracks: 7, lamp: 6, lever: 7 },
  swamp: { sound: 8, tracks: 8, lamp: 6, lever: 6 },
  mines: { sound: 8, tracks: 8, lamp: 6, lever: 6 },
  pass: { sound: 8, tracks: 8, lamp: 5, lever: 7 },
  city: { sound: 8, tracks: 8, lamp: 7, lever: 7 },
};
