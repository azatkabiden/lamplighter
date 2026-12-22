import type { Command } from '../../core/commands.ts';
import type { Button } from '../../core/types.ts';
import type { makeNotices, Screens, UiSound } from '../kit/index.ts';

/** Точка на экране, точки CSS. seen false: позади камеры. */
export interface Point { x: number; y: number; seen: boolean }
/** Всё, что экрану боя нужно от сборки. */
export interface HudHost {
  /** Подписи только из ввода, по текущей раскладке. Действие: (a) => input.label(input.controls.keys[a]). onLabels: () => hud.relabel(). */
  label(action: Button | 'bag' | 'map' | 'pause'): string;
  /** Подпись клавиши по её месту: input.label. */
  key(code: string): string;
  /** Точка мира на экране: камера этого кадра. Пишет в out. */
  project(x: number, y: number, z: number, out: Point): void;
  /** s.command. */
  send(c: Command): void;
  sound?(name: UiSound): void;
  /** Настройки и «сохранить и выйти» живут не здесь. Обещание отклонено: выйти не вышло, пауза скажет об этом. */
  settings(): void;
  quit(): Promise<void>;
}
export interface Kit { host: HudHost; screens: Screens; notices: ReturnType<typeof makeNotices> }
