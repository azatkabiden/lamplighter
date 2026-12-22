import type { Button, Difficulty, Slot } from './types.ts';

/** Разовые действия игрока и интерфейса. У каждого ровно один модуль-исполнитель. Отказ: событие denied. */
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
  /** app присылает дату YYYY-MM-DD и часы (мс с 1970) при запуске и раз в минуту: своих часов у sim нет. Исполняет trials. */
  clock: { date: string; now: number };
  // только для разработки: app принимает их лишь с ?dev
  dev: { what: string; value: number; ref: string };
}
export type CommandType = keyof CommandMap;
export type Command = { [K in CommandType]: { type: K } & CommandMap[K] }[CommandType];
export type CommandOf<K extends CommandType> = { type: K } & CommandMap[K];

/** Ввод одного шага: человек, бот и повтор дают одно и то же. */
export interface Input {
  /** Ходьба в осях мира, длина до 1. */
  moveX: number; moveZ: number;
  /** Точка прицела на земле. */
  aimX: number; aimZ: number;
  held: Record<Button, boolean>;
  /** Нажатия с прошлого шага: короткое нажатие не теряется. */
  pressed: Button[];
  commands: Command[];
  /** Настройка «доводка удара». */
  assist: boolean;
}
export type { Slot };
