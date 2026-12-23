import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { makeNotices, Screens, UiSound } from '../kit/index.ts';

/** Живой герой в инвентаре. refresh: сменили вещь, dispose: экран закрыт. */
export interface HeroStand { refresh?(): void; dispose(): void }
/** Всё, что экранам вещей нужно от сборки. Подходит тот же host, что у экрана боя. */
export interface ItemsHost {
  /** Подпись клавиши по её месту: input.label. */
  key(code: string): string;
  /** s.command: выполнить сразу, экран смотрит на мир сразу после вызова. */
  send(c: Command): void;
  /** Поставить героя в place (блок занимает всё место, размер свой). Нет функции: рисунок. */
  hero?(place: HTMLElement, s: Sim): HeroStand;
  sound?(name: UiSound): void;
}
export interface ItemsKit { host: ItemsHost; screens: Screens; notices: ReturnType<typeof makeNotices> }
/** То же и ответ, тот ли ещё мир: команда из старого экрана в новый не уходит. */
export interface Kit extends ItemsKit { here(s: Sim): boolean }
