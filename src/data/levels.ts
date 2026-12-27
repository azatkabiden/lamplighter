import { t } from '../core/text.ts';
import type { World5 } from '../core/types.ts';
import type { LevelDef, UnlockDef, WorldDef } from './types.ts';
import { byId } from './units.ts';

const DUSK = [1, 4, 7, 10, 14, 17, 20, 23, 26, 29, 32, 36, 39, 42, 45];
/** number: level order from 0. */
const level = (number: number, world: World5, name: string, special: string, guard: string, boss: string, rescue = '', numbers: Record<string, number> = {}, pieces: string[] = []): LevelDef => ({
  id: `${Math.floor(number / 3) + 1}-${(number % 3) + 1}`, number, name, world, special, guard, boss, rescue, numbers,
  power: { dusk: DUSK[number], night: 45 + 2.5 * number, dark: 80 + 2.5 * number },
  pieces,
});

/** pieces are filled by world tickets. repeat: how many times shorter the raft, cage and avalanche are on level replay. */
export const levels = byId<LevelDef>([
  // Lessons lie in the first piece, so 1-1 has one entrance: docs/STORY.md, "Learning by doing".
  { ...level(0, 'forest', t('Old Trail'), t("Zahar's cart has tipped over"), 'bruin', '', 'zahar', { quiet: 16 }), entry: 'forest.oldfire' },
  level(1, 'forest', t('Mushroom Hollow'), t('Mushroom caps bounce, spores heal in the light'), 'mother', '', 'galka', { push: 4, heal: 0.02 }),
  level(2, 'forest', t("Forester's Lodge"), t('Light four of the six watch fires'), '', 'stump', '', { fires: 6, need: 4 }),
  level(3, 'swamp', t('Rotten Boardwalk'), t('Hold the raft for 60 s'), 'lurker', '', 'mint', { time: 60, repeat: 0.5 }),
  level(4, 'swamp', t('Sunken Chapel'), t('Three bells lower the water and open the causeways'), 'bellringer', '', '', { bells: 3 }),
  level(5, 'swamp', t('Firefly Pool'), t('Fireflies show the ford'), '', 'toad'),
  level(6, 'mines', t('The Hoist'), t('The cage: three stops, three fights'), 'overseer', '', 'spark', { stops: 3, repeat: 0.5 }),
  level(7, 'mines', t('Singing Vein'), t('Repeat a 4-note tune and the wall will part'), 'choir', '', '', { notes: 4 }),
  level(8, 'mines', t('The Deep Face'), t('Throw the switch and smash the rubble with a minecart'), '', 'drill'),
  level(9, 'pass', t('Cable Station'), t('A fight in a moving cable car'), 'conductor', '', 'tikhon'),
  level(10, 'pass', t('White Slope'), t('The avalanche runs for 40 s, shelters save you'), 'avalancher', '', '', { time: 40, repeat: 0.5 }),
  level(11, 'pass', t('Observatory'), t('Turn 3 mirrors toward the ice door'), '', 'owl', '', { mirrors: 3 }),
  level(12, 'city', t('Lower Streets'), t('The tram moves while its light is on'), 'sweeper', ''),
  level(13, 'city', t('Clock Square'), t('The clock hand sweeps the square'), 'twins', '', '', { shade: 3, close: 0.8 }),
  { ...level(14, 'city', t('The Tower'), t('Floors from past worlds, a fight on each'), '', 'snuffer', '', {},
    // Tower: no water, no rails, each piece suits a parapet and a view down. No mansards: they are already in 5-2, and neighbors should share no more than half of their fights.
    ['gatehouse', 'landing', 'dovecote', 'backyard', 'arcade', 'alleys', 'yard', 'market', 'roofs', 'terraces'].map((id) => `city.${id}`)), entry: 'city.gatehouse' },
]);

export const worlds = byId<WorldDef>([
  { id: 'forest', name: t('Dusk Forest'), boss: 'stump', foes: ['bushling', 'antlerback', 'sporeling'], about: t('Bushes hide enemies and you. A flash reveals everyone.'), numbers: {} },
  { id: 'swamp', name: t('Misty Marshes'), boss: 'toad', foes: ['drowner', 'tadpole', 'rotling'], about: t('Shallow water slows, gas bubbles blow up from fire.'),
    numbers: { shallowSlow: 0.25, gasRadius: 3, gasDamage: 14 } },
  { id: 'mines', name: t('Crystal Mines'), boss: 'drill', foes: ['shard', 'stonemason', 'flitter'], about: t("It's dark. A hit lights a crystal, minecarts run everyone over."),
    numbers: { sight: 9, crystalTime: 12, cartFoe: 0.4, cartElite: 0.1, cartBig: 0.06, cartHero: 0.25, rockDamage: 14 } },
  { id: 'pass', name: t('Snowy Pass'), boss: 'owl', foes: ['snowling', 'icepick', 'blizzard'], about: t('Gusts push you and build up cold, braziers warm you and light your weapon.'),
    numbers: { gustFrom: 20, gustTo: 30, gustTime: 3, wind: 2, brazierFire: 8 } },
  { id: 'city', name: t('City of Dark Windows'), boss: 'snuffer', foes: ['shade', 'mannequin', 'lampthief'], about: t("A living shadow copies your strike. In window light it's gone."),
    numbers: { shadowDelay: 1.5, shadowDamage: 10, shadowEvery: 2, windowWeaken: 0.15, windowTime: 20, hold: 1 } },
]);
/** Foes met everywhere. */
export const COMMON_FOES = ['rustle', 'spitter', 'shieldbearer', 'candlesnuff'];

/** What unlocks when a level is passed for the first time. Keys like 'kind:what'; on difficulty difficulty. */
export const unlocks: UnlockDef[] = [
  { level: '1-1', difficulty: 'dusk', gives: ['camp:map', 'person:zahar', 'service:upgrade', 'service:scrap', 'decor:flags', 'decor:bench'] },
  { level: '1-2', difficulty: 'dusk', gives: ['person:galka', 'service:shop'] },
  // Transfer: BALANCE, "Embers".
  { level: '1-3', difficulty: 'dusk', gives: ['lens:heat', 'world:swamp', 'camp:dummy', 'service:transfer'] },
  { level: '2-1', difficulty: 'dusk', gives: ['person:mint', 'service:potions', 'shop:artifacts'] },
  { level: '2-3', difficulty: 'dusk', gives: ['lens:tide', 'world:mines'] },
  { level: '3-1', difficulty: 'dusk', gives: ['person:spark', 'service:recut'] },
  { level: '3-3', difficulty: 'dusk', gives: ['lens:prism', 'world:pass'] },
  { level: '4-1', difficulty: 'dusk', gives: ['person:tikhon', 'service:trials'] },
  { level: '4-3', difficulty: 'dusk', gives: ['lens:rime', 'world:city'] },
  { level: '5-3', difficulty: 'dusk', gives: ['lens:sunrise', 'difficulty:night', 'service:abyss', 'person:ignat'] },
  { level: '5-3', difficulty: 'night', gives: ['difficulty:dark'] },
];
