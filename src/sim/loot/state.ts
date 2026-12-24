import type { Sim } from '../../core/api.ts';
import type { Difficulty, Item, Profile, Rank, Rarity, Run, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { abyssLoot } from '../../data/formulas.ts';
import { ARTIFACT_GIFTS, LOOT } from '../../data/rules.ts';

/** Лут вылазки, решённый зерном. Сундуки и элитные берут по порядку: какой раньше, того и первая вещь. */
export interface Plan {
  /** Вещи сундуков с меткой item. uid у вещей плана пуст: номер даёт выпадение, непройденный уровень прогресс не меняет. */
  chests: Item[];
  /** Вещи каждого следующего элитного, бывает и пусто. */
  elites: Item[][];
  /** Страж или босс. */
  final: Item[];
  /** Артефакт каждого следующего сундука или ''; artifact — со стража. */
  boxes: string[];
  artifact: string;
  /** Первая вещь сундуков — молот из 1-1. */
  hammer: boolean;
}
/** Товар с ценой, назначенной при завозе: переодеться ради скидки нельзя. */
export interface Stock { power: number; items: ({ item: Item; price: number } | null)[]; artifact: { id: string; price: number } | null; refresh: number; refreshed: boolean }
export interface LootState {
  plan: Plan | null;
  /** Дробная часть угольков с врагов: копится до целого. */
  change: number;
  /** Прибавка вещей и угольков за риск в Бездне. abyss ставит в start, до первого шага. */
  bonus: number;
  /** Вылазка без находок и опыта: повторный заход в испытание. trials ставит в start. */
  barren: boolean;
  /** Завершённой не считается: испытание сегодня уже пройдено. trials ставит в start. */
  idle?: boolean;
  /** navVersion, при котором лежащее проверено на воду. */
  nav: number;
}
export interface LootParts {
  /** Семейства последних находок. */
  recent: string[];
  /** Завершённых вылазок подряд без легендарной; вид вылазки, где нашлась последняя, '' — в текущей не было. */
  dry: number; legend: Run['kind'] | '';
  /** Последняя вылазка уже засчитана. В прогрессе, а не в мире: завершить могут и из лагеря. */
  done: boolean;
  hammer: boolean; freeUpgrade: boolean;
  shop: Stock | null;
  /** Ждут отмены. Вещи остаются на местах, поэтому очки чар ещё заняты. */
  scrap: { uids: string[]; until: number } | null;
  /** Что было надето до выданного на испытание. */
  lent: Partial<Record<Slot, string>>;
}
declare module '../../core/types.ts' {
  interface ModuleState { loot: LootState }
  interface ProfileParts { loot?: LootParts }
}
declare module '../../core/api.ts' {
  interface LootApi {
    /** Следующая вещь из плана вылазки (plain и Р вылазки), иначе новая. rarity и slot: награды. */
    rollItem(power: number, rank: Rank, rarity?: Rarity, slot?: Slot): Item;
    /** Что возьмёт «разобрать всё обычное». */
    junk(): Item[];
    /** Завершить отложенный разбор сейчас. */
    settleScrap(): void;
    /** Выдать и надеть вещь на время испытания. */
    lend(slot: Slot, family: string, power: number): Item;
    /** Забрать вещи (потеря в Бездне). На место надетой встаёт сильнейшая. */
    lose(uids: string[]): void;
  }
}

export const freshState = (): LootState => ({ plan: null, change: 0, bonus: 0, barren: false, nav: -1 });
/** Записи, сделанные до появления раздела, получают его на ходу. */
export const state = (s: Sim): LootState => (s.w.mod.loot ??= freshState());
export const parts = (p: Profile): LootParts =>
  (p.parts.loot ??= { recent: [], dry: 0, legend: '', done: false, hammer: false, freeUpgrade: true, shop: null, scrap: null, lent: {} });

export const lists = (p: Profile): Item[][] => [p.bag, p.chest, p.wagon];
export function find(p: Profile, uid: string): Item | null {
  for (const list of lists(p)) for (const it of list) if (it.uid === uid) return it;
  return null;
}
/** Надето сейчас или снято только на время испытания. */
export const isWorn = (p: Profile, it: Item): boolean => p.worn[it.slot] === it.uid || parts(p).lent[it.slot] === it.uid;
/** Перековка оплачена, а чара ещё не выбрана. */
export const isRecut = (p: Profile, uid: string): boolean => p.parts.enchants?.recut?.uid === uid;
/** Вещь ждёт разбора. */
export const isPending = (p: Profile, uid: string): boolean => !!parts(p).scrap?.uids.includes(uid);
/** Лагерь или итоги: рядом сундук и повозка. */
export const atHome = (s: Sim): boolean => s.w.run.kind === 'camp' || s.w.run.over !== '';
export const inCamp = (s: Sim, service: string): boolean => s.w.run.kind === 'camp' && s.campaign.unlocked(service);

export const capOf = (p: Profile): number => LOOT.cap[p.beacons.night >= 15 ? 2 : p.beacons.dusk >= 15 ? 1 : 0];
/** Потолок Силы находок этой вылазки: у Бездны он свой, иначе глубокий спуск обгонял бы кампанию. */
export const limitOf = (s: Sim, kind = s.w.run.kind): number => (kind === 'abyss' ? abyssLoot(s.w.profile.beacons) : Infinity);
/** С какой сложности брать легендарные. */
export const lootFrom = (s: Sim): Difficulty => (s.w.run.kind !== 'abyss' ? s.w.run.difficulty : s.campaign.unlocked('difficulty:dark') ? 'dark' : 'night');
/** Ненайденные артефакты. Обещанный уровнем не выпадет раньше него. */
export const missing = (p: Profile): string[] => Object.keys(data.artifacts).filter((id) => {
  const gift = Object.keys(ARTIFACT_GIFTS).find((level) => ARTIFACT_GIFTS[level] === id);
  return !p.artifacts.includes(id) && (!gift || p.beacons.dusk > data.levels[gift].number);
});
