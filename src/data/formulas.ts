import type { Difficulty, Rarity, Run } from '../core/types.ts';
import { pow, round } from '../core/math.ts';
import { ABYSS, DIFFICULTY } from './rules.ts';

/** Формулы BALANCE. */
export const growth = (power: number): number => pow(2, power / 20);
export const RARITY: Record<Rarity, number> = { common: 1, rare: 1.06, legendary: 1.1 };

export const expectedLevel = (power: number): number => Math.max(1, Math.min(60, 1 + (24 * (power - 1)) / 44));
const charmShare = (power: number): number => Math.max(0, Math.min(1, (expectedLevel(power) - 1) / 54));
/** Насколько враги прибавляют к полным чарам героя, которых сама Сила не видит. */
export const CHARMED = { health: 0.45, damage: 0.12 };
export const charmFactor = (power: number): number => 1 + CHARMED.health * charmShare(power);
export const foeHealth = (power: number): number => growth(power) * charmFactor(power);
export const foeDamage = (power: number): number => growth(power) * (1 + CHARMED.damage * charmShare(power));
/** На сколько Сила врагов вылазки выше Р. */
export const foeLead = (run: { kind: string; difficulty: Difficulty }): number => (run.kind === 'campaign' ? DIFFICULTY[run.difficulty].above : 0);

export const xpToNext = (level: number): number => 100 * pow(1.16, level - 1);
export const WEIGHT = { small: 1, normal: 3, heavy: 6, elite: 15, guard: 40, boss: 80 };
/** Вес врагов полного уровня Сумерек со стражем: по нему делится доход. С боссом, на Ночи и Тьме выходит до +30%, так и задумано. */
export const FULL_WEIGHT = 310;
/** Заряд вспышки за убитого. */
export const CHARGE = { small: 3, normal: 6, heavy: 10, elite: 25 };

/** Опыт за полный уровень силы power. Уровень на 10 и больше ниже Силы героя даёт четверть. */
export const xpPerRun = (power: number): number => 1.4 * xpToNext(expectedLevel(power));
export const xpPerWeight = (power: number, hero = power): number => (xpPerRun(power) / FULL_WEIGHT) * (hero - power >= 10 ? 0.25 : 1);

// ───────────── Угольки. Суммы целые: цена вверх до ближайшего, разбор вниз, чтобы округление не дарило угольков.

export const coin = (power: number): number => pow(1.03, power);
const price = (v: number): number => Math.floor(v) + (v > Math.floor(v) ? 1 : 0);

export const SCRAP: Record<Rarity, number> = { common: 15, rare: 35, legendary: 130 };
export const REFUND = 0.35;
/** Выше Силы from разбор не дорожает, пока не станет стоить least от полной цены: на Ночи находок больше, и разбор кормил бы сильнее боя. */
export const FADE = { from: 45, least: 0.5 };
export const scrapFade = (power: number): number => Math.max(FADE.least, 1 / coin(Math.max(0, power - FADE.from)));
export const MAX_UPGRADES = 12;

export const incomePerRun = (power: number): number => 1000 * coin(power);
/** Доли дохода вылазки. */
export const INCOME = { foes: 0.45, chests: 0.2, scrap: 0.25, beacon: 0.1 };
/** На Ночи и Тьме сундуки и маяк богаче: они возмещают подешевевший разбор. В Бездне доли прежние. */
export const NIGHT_INCOME = { ...INCOME, chests: 0.35, beacon: 0.25 };
export const incomeOf = (run: Pick<Run, 'kind' | 'difficulty'>): typeof INCOME => (run.kind === 'abyss' || run.difficulty === 'dusk' ? INCOME : NIGHT_INCOME);
export const embersPerWeight = (power: number): number => (incomePerRun(power) * INCOME.foes) / FULL_WEIGHT;

export const upgradeCost = (power: number, done: number): number => price(220 * coin(power) * pow(1.12, done));
export const shopCost = (power: number): number => price(800 * coin(power));
/** power: Сила героя, у артефакта своей нет. */
export const artifactCost = (power: number): number => price(1200 * coin(power));
export const refreshCost = (power: number): number => price(150 * coin(power));
export const recutCost = (power: number): number => price(450 * coin(power));
/** С здесь большая из двух Сил: иначе слабая легендарная дёшево получала бы дорогой разбор. */
export const transferCost = (legend: number, given: number): number => price(600 * coin(Math.max(legend, given)));
/** Стартовая замена пропавшей вещи ничего не стоит. */
export const scrapValue = (item: { power: number; rarity: Rarity; invested: number; starter?: true }): number => item.starter ? 0 : Math.floor((SCRAP[item.rarity] * coin(item.power) + REFUND * item.invested) * scrapFade(item.power));
export const achievementReward = (power: number): number => round(80 * coin(power));

// ───────────── Вылазки

/** Рекомендованная Сила этажа Бездны. */
export const abyssPower = (floor: number): number => {
  const { first, step, until, then } = ABYSS.climb;
  return first + step * (Math.min(floor, until) - 1) + then * Math.max(0, floor - until);
};
/** Потолок Силы находок Бездны: его поднимает последняя пройденная сложность. */
export const abyssLoot = (lit: Record<Difficulty, number>): number => (lit.dark >= 15 ? Infinity : ABYSS.lootCap[lit.night >= 15 ? 1 : 0]);
/** Откуда можно начать спуск: свои контрольные этажи и те, что открывают пройденные Ночь и Тьма. */
export const abyssStarts = (own: number[], lit: Record<Difficulty, number>): number[] =>
  [...new Set([...own, ...ABYSS.opens.slice(0, lit.dark >= 15 ? 2 : lit.night >= 15 ? 1 : 0)])].sort((a, b) => a - b);
export const abyssRules = (floor: number): Difficulty => (abyssPower(floor) <= 80 ? 'night' : 'dark');
/** Условия добавляются на 6, 11, 16…, действуют последние три. */
export const abyssConditions = (floor: number): number => Math.max(0, Math.min(3, Math.floor((floor - 1) / 5)));
/** Правила испытания: по силе, но не труднее открытого. */
export const trialRules = (power: number, open: Difficulty): Difficulty => {
  const want = power <= 45 ? 0 : power <= 80 ? 1 : 2, order = ['dusk', 'night', 'dark'] as const;
  return order[Math.min(want, order.indexOf(open))];
};
/** Очки, вложенные в чару ступени level. */
export const charmCost = (level: number): number => (level * (level + 1)) / 2;
