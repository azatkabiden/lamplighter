import type { Sim } from '../../core/api.ts';
import type { Difficulty, Item, Profile } from '../../core/types.ts';
import { abyssStarts } from '../../data/formulas.ts';

/**
 * Что экранам нужно от T88, T89 и T90. Имена и поля предложены здесь, исполняют их модули sim.
 * Раздела ещё нет: экран показывает пустое состояние, а не выдумывает числа.
 *
 * Отъезд, T88 и T89: abyssStart и trialStart обязаны поставить mod.campaign.away = true, как leave() в campaign, в том же шаге.
 * Экран ждёт 400 мс: нет ни away, ни нового места, значит, отказ, и он скажет «Дорога не открылась».
 *
 * Сундук Тихона, T89: открытый, но не выбранный сундук ПЕРЕЖИВАЕТ смену дня и ждёт, сколько нужно: находка молча не пропадает.
 * Смена дня меняет day и list, а chest: 'open', chestDay и choice (те же uid) остаются. trialPick кладёт саму вещь, с тем же uid,
 * в сумку, сундук или повозку. После выбора из вчерашнего сундука chest считается уже по новому дню: 'closed',
 * а если и его три испытания пройдены, сразу следующий 'open'.
 */

/** profile.parts.abyss. Глубже всего герой был в counters['abyss.best']. */
export interface AbyssPart {
  /** Рекорд глубины по ближнему семейству. */
  records: Record<string, number>;
  /** С каких этажей можно начать, по возрастанию. */
  starts: number[];
}
/** mod.abyss: идущий спуск. */
export interface AbyssRun {
  /** Герой на привале и ещё не выбрал. */
  rest: boolean;
  /** Прибавка вещей и угольков сейчас и после риска, доли. */
  bonus: number; nextBonus: number;
  /** Добыча спуска и сколько из неё пропадёт при гибели. */
  stake: { embers: number; items: number }; lose: { embers: number; items: number };
  /** Этажи до следующего привала. boss: id босса или ''. */
  ahead: { floor: number; power: number; conditions: string[]; boss: string }[];
}
export interface Trial {
  level: string; difficulty: Difficulty; power: number; conditions: string[];
  /** Вещь на время. */
  slot: 'melee' | 'ranged'; family: string;
  embers: number;
  /** Награда за эту дату уже выдана. */
  done: boolean;
  /** Сегодня его уже начинали: находок и опыта в пути не будет, только награда за победу. */
  tried?: boolean;
}
/** mod.trials, рядом с date и now. */
export interface TrialsDay {
  /** Дата этих трёх вылазок: её же ждёт trialStart. Бывает старее часов. */
  day: string;
  list: Trial[];
  /** Секунд до новых испытаний. */
  nextIn: number;
  /** early: дата сменилась раньше 20 часов. back: часы ушли назад, ждём по времени игры. */
  clock: 'ok' | 'early' | 'back';
  /** Сундук Тихона: закрыт, ждёт выбора, вещь взята. */
  chest: 'closed' | 'open' | 'taken';
  /** За какую дату открыт сундук: у вчерашнего старше day. */
  chestDay: string;
  choice: Item[];
}
/** profile.parts.meta. */
export interface MetaPart { /** Бесплатных украшений за достижения со звездой. */ free: number }

export const abyssPart = (p: Profile): AbyssPart => {
  const own = (p.parts as { abyss?: Partial<AbyssPart> }).abyss;
  return { records: own?.records ?? {}, starts: abyssStarts(own?.starts ?? [1], p.beacons) };
};
export const abyssRun = (s: Sim): AbyssRun | null => { const m = (s.w.mod as { abyss?: AbyssRun }).abyss; return m?.rest ? m : null; };
export const trialsDay = (s: Sim): TrialsDay | null => { const m = (s.w.mod as { trials?: Partial<TrialsDay> }).trials; return m?.list?.length ? m as TrialsDay : null; };
export const freeDecor = (p: Profile): number => (p.parts as { meta?: MetaPart }).meta?.free ?? 0;
