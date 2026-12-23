import { parse } from './build.ts';
import type { WorldOptions } from './build.ts';
import { champ } from './duels.ts';
import { purse, trade } from './economy.ts';
import { fight } from './fight.ts';
import { mirror, shield } from './foes.ts';
import * as S from './stands.ts';
import type { Out } from './stands.ts';
import type { Build } from './build.ts';

/** low: первые часы игры, вещи без чар и враги без поправки на них. high: конец игры, у героя 60 уровень и все чары. */
export const PLACES = {
  low: { power: 1, diff: 'dusk', rarity: 'rare', walls: false },
  high: { power: 100, diff: 'dark', rarity: 'legendary', walls: false },
} as const satisfies Record<string, Omit<WorldOptions, 'seed'>>;
export type Place = keyof typeof PLACES;
export interface Job { stand: string; build: string; seed: number; place: Place }

type Run = (b: Build, o: WorldOptions) => Out;
export interface Stand { about: string; run?: Run; /** Стенду сборка не нужна, строка значит своё. */ raw?: (text: string, o: WorldOptions) => Out }
const { MARKS } = S;
export const stands: Record<string, Stand> = {
  one: { about: 'одна цель вплотную', run: (b, o) => S.one(b, o) },
  duel: { about: 'одна цель, выстрелы с запасом и удары, 120 с', run: (b, o) => S.one(b, o, 'mix') },
  volley: { about: 'одна цель в 6,8 м, запас не в счёт', run: (b, o) => S.volley(b, o) },
  walk: { about: 'ходящая цель, удары', run: (b, o) => S.walk(b, o, 'melee', 1.4) },
  chase: { about: 'ходящая цель, выстрелы с запасом и удары', run: (b, o) => S.walk(b, o, 'mix', 1.9) },
  group: { about: 'толпа из 5, удары', run: (b, o) => S.group(b, o) },
  party: { about: 'толпа из 5, выстрелы с запасом и удары', run: (b, o) => S.group(b, o, 'mix') },
  flock: { about: 'пятеро кучкой вдали, запас не в счёт', run: (b, o) => S.flock(b, o) },
  crowd: { about: 'окружён четырнадцатью', run: (b, o) => S.crowd(b, o) },
  boss: { about: 'босс, удары и вспышки', run: (b, o) => S.kill(b, o, MARKS.boss) },
  heavy: { about: 'десять тяжёлых подряд', run: (b, o) => S.kill(b, o, MARKS.heavy) },
  normal: { about: 'двадцать обычных подряд', run: (b, o) => S.kill(b, o, MARKS.normal) },
  small: { about: 'тридцать мелких подряд', run: (b, o) => S.kill(b, o, MARKS.small) },
  wave: { about: 'состав волны подряд', run: (b, o) => S.kill(b, o, MARKS.wave) },
  siege: { about: 'восемь врагов наседают', run: (b, o) => S.siege(b, o) },
  peak: { about: 'сумма прибавок в одном ударе', run: (b, o) => S.peak(b, o) },
  fight: { about: 'средний бот, две волны по 18 живых врагов', run: (b, o) => fight(b, { ...o, bot: 'medium', waves: 2, count: 18 }) },
  hunt: { about: 'босс, лучшая манера', run: S.hunt },
  duo: { about: 'босс и толпа, лучшая манера', run: S.duo },
  bench: { about: 'толпа и осада для поиска', run: S.bench },
  shield: { about: 'элитный Щитник в лоб, рядом Свечкодув', run: (b, o) => shield(b, o) },
  mirror: { about: 'выстрелы в элитного с «Зеркалом»', run: (b, o) => mirror(b, o) },
  purse: { about: 'кампания: сколько угольков лежит без дела', raw: (who, o) => purse(who, o.seed) },
  trade: { about: 'купить или улучшить и разобрать', raw: trade },
  champ: { about: 'бот против одного элитного', raw: champ },
};
export const runJob = (j: Job): Out => {
  const stand = stands[j.stand];
  if (!stand) throw new Error(`Нет стенда ${j.stand}`);
  const o: WorldOptions = { ...PLACES[j.place], seed: j.seed };
  return stand.raw ? stand.raw(j.build, o) : stand.run!(parse(j.build), o);
};
