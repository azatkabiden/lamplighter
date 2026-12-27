import { conditions, elites } from './abyss.ts';
import { bossAttacks, bosses } from './bosses.ts';
import { artifacts, charms, lenses, potions } from './charms.ts';
import { foeAttacks, foes, guardAttacks, guards } from './foes.ts';
import { achievements, decor } from './goals.ts';
import { legends } from './legends.ts';
import { levels, unlocks, worlds } from './levels.ts';
import { statuses } from './statuses.ts';
import type { GameData, StatusDef } from './types.ts';
import { byId } from './units.ts';
import { city } from './worlds/city/index.ts';
import { forest } from './worlds/forest/index.ts';
import { mines } from './worlds/mines/index.ts';
import { pass } from './worlds/pass/index.ts';
import { swamp } from './worlds/swamp/index.ts';
import { armor, melee, ranged } from './weapons.ts';

/** Tables ITEMS, ENEMIES, WORLDS, BALANCE and GAME. Rules without rows are in rules.ts, formulas in formulas.ts. */
export const data: GameData = {
  melee, ranged, armor, legends, artifacts, charms, lenses, potions,
  foes, guards, bosses,
  attacks: byId([...foeAttacks, ...guardAttacks, ...bossAttacks]),
  statuses: statuses as Record<StatusDef['id'], StatusDef>,
  elites, conditions, levels, unlocks, achievements, decor,
  worlds: worlds as GameData['worlds'],
  pieces: byId([...forest, ...swamp, ...mines, ...pass, ...city]),
  text: {},
};
