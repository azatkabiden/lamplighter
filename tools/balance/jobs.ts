import { parse } from './build.ts';
import type { WorldOptions } from './build.ts';
import { champ } from './duels.ts';
import { purse, trade } from './economy.ts';
import { fight } from './fight.ts';
import { mirror, shield } from './foes.ts';
import * as S from './stands.ts';
import type { Out } from './stands.ts';
import type { Build } from './build.ts';

/** low: first hours of play, items without charms and foes without the correction. high: endgame, hero level 60 with all charms. */
export const PLACES = {
  low: { power: 1, diff: 'dusk', rarity: 'rare', walls: false },
  high: { power: 100, diff: 'dark', rarity: 'legendary', walls: false },
} as const satisfies Record<string, Omit<WorldOptions, 'seed'>>;
export type Place = keyof typeof PLACES;
export interface Job { stand: string; build: string; seed: number; place: Place }

type Run = (b: Build, o: WorldOptions) => Out;
export interface Stand { about: string; run?: Run; /** Stand needs no build, the string means its own. */ raw?: (text: string, o: WorldOptions) => Out }
const { MARKS } = S;
export const stands: Record<string, Stand> = {
  one: { about: 'one target point-blank', run: (b, o) => S.one(b, o) },
  duel: { about: 'one target, shots with reserve and hits, 120 s', run: (b, o) => S.one(b, o, 'mix') },
  volley: { about: 'one target at 6.8 m, reserve not counted', run: (b, o) => S.volley(b, o) },
  walk: { about: 'walking target, hits', run: (b, o) => S.walk(b, o, 'melee', 1.4) },
  chase: { about: 'walking target, shots with reserve and hits', run: (b, o) => S.walk(b, o, 'mix', 1.9) },
  group: { about: 'crowd of 5, hits', run: (b, o) => S.group(b, o) },
  party: { about: 'crowd of 5, shots with reserve and hits', run: (b, o) => S.group(b, o, 'mix') },
  flock: { about: 'five bunched up far away, reserve not counted', run: (b, o) => S.flock(b, o) },
  crowd: { about: 'surrounded by fourteen', run: (b, o) => S.crowd(b, o) },
  boss: { about: 'boss, hits and flashes', run: (b, o) => S.kill(b, o, MARKS.boss) },
  heavy: { about: 'ten heavy ones in a row', run: (b, o) => S.kill(b, o, MARKS.heavy) },
  normal: { about: 'twenty normal ones in a row', run: (b, o) => S.kill(b, o, MARKS.normal) },
  small: { about: 'thirty small ones in a row', run: (b, o) => S.kill(b, o, MARKS.small) },
  wave: { about: 'wave lineup in a row', run: (b, o) => S.kill(b, o, MARKS.wave) },
  siege: { about: 'eight foes pressing in', run: (b, o) => S.siege(b, o) },
  peak: { about: 'sum of bonuses in one hit', run: (b, o) => S.peak(b, o) },
  fight: { about: 'average bot, two waves of 18 living foes', run: (b, o) => fight(b, { ...o, bot: 'medium', waves: 2, count: 18 }) },
  hunt: { about: 'boss, best playstyle', run: S.hunt },
  duo: { about: 'boss and crowd, best playstyle', run: S.duo },
  bench: { about: 'crowd and siege for the search', run: S.bench },
  shield: { about: 'elite Shieldbearer head-on, Candlesnuff nearby', run: (b, o) => shield(b, o) },
  mirror: { about: 'shots at an elite with “Mirror”', run: (b, o) => mirror(b, o) },
  purse: { about: 'campaign: how many embers lie idle', raw: (who, o) => purse(who, o.seed) },
  trade: { about: 'buy or upgrade and salvage', raw: trade },
  champ: { about: 'bot against a single elite', raw: champ },
};
export const runJob = (j: Job): Out => {
  const stand = stands[j.stand];
  if (!stand) throw new Error(`No stand ${j.stand}`);
  const o: WorldOptions = { ...PLACES[j.place], seed: j.seed };
  return stand.raw ? stand.raw(j.build, o) : stand.run!(parse(j.build), o);
};
