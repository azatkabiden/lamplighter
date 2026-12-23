import type { Command } from '../../core/commands.ts';
import type { Button, Difficulty, RunKind, World5 } from '../../core/types.ts';
import type { Look, makeNotices, MenuKey, Screens } from '../kit/index.ts';
import type { Options } from './options.ts';

// Чужие слои интерфейсу закрыты: здесь описано то, что от них нужно. Формы совпадают с app/save и app/input, объекты передаются как есть.

export type SlotNumber = 1 | 2 | 3;
export interface Card { kind: RunKind; level: string; difficulty: Difficulty; heroLevel: number; seconds: number; createdAt: number; beacons: Record<Difficulty, number> }
export type SlotInfo =
  | { slot: SlotNumber; state: 'ok'; card: Card; savedAt: number; recovered: boolean }
  | { slot: SlotNumber; state: 'error'; code: string; copy: { card: Card; savedAt: number } | null }
  | { slot: SlotNumber; state: 'empty' | 'broken' | 'future' };
/** makeSaves(host). */
export interface SavesPort { list(): Promise<SlotInfo[]>; remove(slot: SlotNumber): Promise<{ state: 'ok' | 'busy' } | { state: 'error'; code: string }> }

export type Action = 'up' | 'left' | 'down' | 'right' | Button | MenuKey;
export interface Controls { keys: Record<Action, string>; mode: 'hold' | 'press'; assist: boolean }
/** makeInput и функции рядом с ним. */
export interface KeysPort {
  read(raw: unknown): Controls;
  doubles(keys: Controls['keys']): { code: string; actions: Action[] }[];
  label(code: string): string;
  capture(): Promise<string | null>;
  cancelCapture(): void;
}
/** loadSettings(host). */
export interface Store { get(section: string): unknown; set(section: string, value: unknown): void; /** Дописать на диск то, что ещё ждёт своей очереди. */ flush?(): Promise<void> }

export type Bus = 'music' | 'combat' | 'ambient' | 'ui' | 'voices';
/** Куда действует каждая настройка. Всё зовётся при запуске и при каждой перемене. */
export interface Gear {
  /** world.setQuality(level, { dof }), без мира view.setQuality; auto: замер view.auto. blur: поле dof качества. */
  quality(level: 'auto' | 'low' | 'medium' | 'high', blur: boolean): void;
  /** Предел кадров, 0: без предела. */
  fps(limit: 0 | 60 | 120): void;
  /** host.fullscreen: каким экран стал на самом деле. Отклонено: браузер не дал. */
  fullscreen(on: boolean): Promise<boolean>;
  /** ui.look, схема и calm ещё и картинке: fx.set({ scheme, lessMotion }). */
  look(o: Look): void;
  /** Готовая доля громкости 0…1, общая уже учтена: mixer.buses[bus].gain. */
  volume(bus: Bus, gain: number): void;
  /** Играть звук, когда окно не в фокусе. */
  background(on: boolean): void;
  controls(c: Controls): void;
  shake(on: boolean): void;
  lessFlashes(on: boolean): void;
  numbers(on: boolean): void;
  hints(on: boolean): void;
  /** Контур врагов и опасных зон. */
  outline(on: boolean): void;
  /** 0,8…1 для makePace. */
  pace(speed: number): void;
}

export type Place = World5 | 'camp' | 'abyss';
/** ok: мир построен и показан. Остальное словами покажет меню. */
export type Entered = 'ok' | 'busy' | 'empty' | 'taken' | 'broken' | 'future' | 'error';
/** progress: доля сделанного, если она известна. */
export type Progress = (share: number) => void;

export interface MenuHost {
  saves: SavesPort;
  /** saves.open(slot), saves.open(slot, o, true) для copy, saves.create(slot) для new; потом построить мир и включить экран боя. */
  enter(slot: SlotNumber, how: 'continue' | 'copy' | 'new', progress: Progress): Promise<Entered>;
  /** s.command. */
  send(c: Command): void;
  /** Закрыть игру. Последняя запись не удалась (writer.flush() отдал false) или оболочка не закрылась: бросить ошибку, иначе меню скажет «Прогресс сохранён». Настройки меню дописало само. */
  quit(): Promise<void>;
  /** Живой вид или снимок за меню: лагерь этапа 0…5, null: до первого маяка, мёртвый костёр. Отдаёт функцию «убрать». */
  backdrop?(stage: number | null): () => void;
  /** Снимок места для карточек и загрузки, иначе свой рисунок. */
  picture?(place: Place, warm: boolean): string | null;
  /** Строка жителя на загрузке, иначе совет о мире. */
  line?(place: Place): { who: string; text: string } | null;
}
export interface MenuKit { host: MenuHost; screens: Screens; notices: ReturnType<typeof makeNotices>; options: Options }
