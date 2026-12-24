/** Границы. Здесь только BALANCE: их нельзя менять под результат. Тест сверяет таблицы с docs/BALANCE.md. */
export const FAMILIES: Record<string, { one: number; five: number }> = {
  sword: { one: 1, five: 1 }, daggers: { one: 1.2, five: 0.6 }, hammer: { one: 0.95, five: 1.25 }, spear: { one: 1.1, five: 0.9 },
  scythe: { one: 0.85, five: 1.3 }, axe: { one: 1.05, five: 1.1 }, censer: { one: 0.8, five: 1.2 }, gloves: { one: 1.15, five: 0.75 },
};
/** Насколько замер может отойти от таблицы семейств. */
export const OFF = { one: 0.03, five: 0.08 };
export const RANGED = { one: [0.6, 0.75], five: [0.5, 0.9] } as const;
/** Чара третьей ступени на урон или живучесть. */
export const CHARM = [1.1, 1.2] as const;
/** Чары не про урон и живучесть: меряется только, не сильны ли они сверх меры. */
export const UTILITY = ['frost', 'ice-tip', 'light-step', 'nimble', 'second-wind', 'mastery', 'bounty', 'calm'];
export const BUILDS = { best: 1.3, worst: 0.75 };
export const HEAL = { hits: 0.02, all: 0.05 };
/** Запас угольков в доходах вылазки и сколько вылазок подряд можно сидеть без денег. */
export const PURSE = { top: 4, dry: 2 };
/** Секунд на врага. */
export const KILL = { small: [0.5, 1], normal: [1.5, 3], heavy: [4, 7], elite: [8, 15], boss: [90, 150] } as const;

export const LEVELS = { pass: { dusk: [0.8, 0.9], night: [0.6, 0.7], dark: [0.4, 0.5] }, minutes: [8, 12] } as const;

/** Свои мерки, их в BALANCE нет: находка по ним называется замечанием. */
export const OWN = {
  /** Дальний бой по ходящей цели: доля меча. */
  chase: 0.5,
  /** Одна вещь, артефакт, линза или зелье сами по себе не должны давать больше, чем весь коридор сборок. */
  single: 1.3,
  /** Герой с этой бронёй теряет здоровья против плаща. */
  armor: [0.75, 1.3] as const,
  /** Пара сильнее, чем обе вещи по одной вместе. */
  pair: 1.15, pairLive: 1.3,
  /** Сумма условных прибавок в одном ударе. Для суммы обычных прибавок потолок BALANCE +100%. */
  cond: 1,
  /** Отражённый выстрел: доля здоровья, не больнее тяжёлого удара босса. */
  mirror: 1 / 3,
};
