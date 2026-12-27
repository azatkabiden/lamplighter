import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { makeNotices, Screens, UiSound } from '../kit/index.ts';

/** Live hero in inventory. refresh: item changed, dispose: screen closed. */
export interface HeroStand { refresh?(): void; dispose(): void }
/** All item screens need from assembly. The same host as the combat screen fits. */
export interface ItemsHost {
  /** Key label by its position: input.label. */
  key(code: string): string;
  /** s.command: execute at once, the screen reads the world right after the call. */
  send(c: Command): void;
  /** Put the hero into place (block takes the whole place, own size). No function: a drawing. */
  hero?(place: HTMLElement, s: Sim): HeroStand;
  sound?(name: UiSound): void;
}
export interface ItemsKit { host: ItemsHost; screens: Screens; notices: ReturnType<typeof makeNotices> }
/** Same, and answers whether the world is still the same: a command from an old screen doesn't go into a new one. */
export interface Kit extends ItemsKit { here(s: Sim): boolean }
