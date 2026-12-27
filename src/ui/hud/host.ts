import type { Command } from '../../core/commands.ts';
import type { Button } from '../../core/types.ts';
import type { makeNotices, Screens, UiSound } from '../kit/index.ts';

/** Screen point, CSS pixels. seen false: behind the camera. */
export interface Point { x: number; y: number; seen: boolean }
/** All the combat screen needs from assembly. */
export interface HudHost {
  /** Labels only from input, by current layout. Action: (a) => input.label(input.controls.keys[a]). onLabels: () => hud.relabel(). */
  label(action: Button | 'bag' | 'map' | 'pause'): string;
  /** Key label by its position: input.label. */
  key(code: string): string;
  /** World point on screen: this frame's camera. Writes into out. */
  project(x: number, y: number, z: number, out: Point): void;
  /** s.command. */
  send(c: Command): void;
  sound?(name: UiSound): void;
  /** Settings and "save and quit" live elsewhere. Promise rejected: quitting failed, the pause will say so. */
  settings(): void;
  quit(): Promise<void>;
}
export interface Kit { host: HudHost; screens: Screens; notices: ReturnType<typeof makeNotices> }
