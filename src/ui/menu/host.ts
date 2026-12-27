import type { Lang } from '../../core/text.ts';
import type { Command } from '../../core/commands.ts';
import type { Button, Difficulty, RunKind, World5 } from '../../core/types.ts';
import type { Look, makeNotices, MenuKey, Screens } from '../kit/index.ts';
import type { Options } from './options.ts';

// Other layers are closed to the interface: what's needed from them is described here. Shapes match app/save and app/input, objects passed as is.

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
/** makeInput and the functions beside it. */
export interface KeysPort {
  read(raw: unknown): Controls;
  doubles(keys: Controls['keys']): { code: string; actions: Action[] }[];
  label(code: string): string;
  capture(): Promise<string | null>;
  cancelCapture(): void;
}
/** loadSettings(host). */
export interface Store { get(section: string): unknown; set(section: string, value: unknown): void; /** Write to disk what's still queued. */ flush?(): Promise<void> }

export type Bus = 'music' | 'combat' | 'ambient' | 'ui' | 'voices';
/** Where each setting acts. All called on start and on every change. */
export interface Gear {
  /** world.setQuality(level, { dof }), without a world view.setQuality; auto: view.auto measurement. blur: quality dof field. */
  quality(level: 'auto' | 'low' | 'medium' | 'high', blur: boolean): void;
  /** Frame cap, 0: unlimited. */
  fps(limit: 0 | 60 | 120): void;
  /** host.fullscreen: what the screen actually became. Rejected: browser didn't allow. */
  fullscreen(on: boolean): Promise<boolean>;
  /** ui.look, scheme and calm also for the picture: fx.set({ scheme, lessMotion }). */
  look(o: Look): void;
  /** Ready volume share 0…1, master already included: mixer.buses[bus].gain. */
  volume(bus: Bus, gain: number): void;
  /** Play sound when window unfocused. */
  background(on: boolean): void;
  controls(c: Controls): void;
  shake(on: boolean): void;
  lessFlashes(on: boolean): void;
  numbers(on: boolean): void;
  hints(on: boolean): void;
  /** Outline of foes and danger zones. */
  outline(on: boolean): void;
  /** 0.8…1 for makePace. */
  pace(speed: number): void;
  /** Another language: the game saves and reloads. */
  lang(id: Lang): void;
}

export type Place = World5 | 'camp' | 'abyss';
/** ok: world built and shown. The menu puts the rest into words. */
export type Entered = 'ok' | 'busy' | 'empty' | 'taken' | 'broken' | 'future' | 'error';
/** progress: share done, if known. */
export type Progress = (share: number) => void;

export interface MenuHost {
  saves: SavesPort;
  /** saves.open(slot), saves.open(slot, o, true) for copy, saves.create(slot) for new; then build the world and enable the combat screen. */
  enter(slot: SlotNumber, how: 'continue' | 'copy' | 'new', progress: Progress): Promise<Entered>;
  /** s.command. */
  send(c: Command): void;
  /** Close the game. Last write failed (writer.flush() returned false) or shell didn't close: throw, else the menu says "Progress saved". The menu flushed settings itself. */
  quit(): Promise<void>;
  /** Live view or shot behind the menu: camp of stage 0…5, null: before the first beacon, dead fire. Returns a "remove" function. */
  backdrop?(stage: number | null): () => void;
  /** Place shot for cards and loading, else own drawing. */
  picture?(place: Place, warm: boolean): string | null;
  /** Resident line on loading, else a world tip. */
  line?(place: Place): { who: string; text: string } | null;
}
export interface MenuKit { host: MenuHost; screens: Screens; notices: ReturnType<typeof makeNotices>; options: Options }
