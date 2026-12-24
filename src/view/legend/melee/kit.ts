import type { Book, Effect, Puff, ShotLook as Flight, ZoneLook } from '../../fx/look.ts';
import type { ShotLook, ThingLook, ViewContent, WeaponLook } from '../../stage/types.ts';

/**
 * Легендарная вещь целиком: облик, эффекты, след на земле, снаряд, звуки. Имена те же, что в sim: `legend.<id>`.
 * Ключи effects: '' сигнал свойства, '.full' сигнал с хвостом, 'hit', 'shot', 'end.hit' — событие, к имени которого добавится имя вещи.
 */
export interface Legend {
  weapon?: WeaponLook;
  effects?: Readonly<Record<string, Effect>>;
  /** Рисунок зоны и, если нужна, модель на ней. */
  zone?: ZoneLook; thing?: ThingLook;
  /** Снаряд: хвост со светом и модель. */
  flight?: Flight; shot?: ShotLook;
  /** Что звучит: '' и '.full' на сигналы, 'shot' на вылет. Сам звук лежит в src/audio под именем сигнала. */
  sounds: readonly string[];
}

const place = (key: string, id: string): string => {
  if (key === '' || key[0] === '.') return `legend.${id}${key}`;
  const [event, ...why] = key.split('.');
  return [event, `legend.${id}`, ...why].join('.');
};
/** Таблица вещей в разделы сцены. */
export function gather(items: Readonly<Record<string, Legend>>): ViewContent {
  const effects: Record<string, Effect> = {}, zones: Record<string, ZoneLook> = {}, shots: Record<string, Flight> = {}, sounds: Record<string, string> = {};
  const look = { weapons: {} as Record<string, WeaponLook>, zones: {} as Record<string, ThingLook>, shots: {} as Record<string, ShotLook> };
  for (const [id, it] of Object.entries(items)) {
    const name = `legend.${id}`;
    for (const [key, e] of Object.entries(it.effects ?? {})) effects[place(key, id)] = e;
    for (const key of it.sounds) sounds[key === '' || key[0] === '.' ? `cue.${place(key, id)}` : place(key, id)] = key[0] === '.' ? name + key : name;
    if (it.zone) zones[name] = it.zone;
    if (it.flight) shots[name] = it.flight;
    if (it.weapon) look.weapons[id] = it.weapon;
    if (it.thing) look.zones[name] = it.thing;
    if (it.shot) look.shots[name] = it.shot;
  }
  const book: Book = { effects, zones, shots };
  return { ...look, fx: [book], sounds };
}

// ───────────── Мазки, из которых собраны все легенды
type Ink = Puff['ink'];
export const puff = (shape: Puff['shape'], ink: Ink, n: number, size: Puff['size'], life: Puff['life'], o: Partial<Puff> = {}): Puff => ({ shape, ink, n, size, life, ...o });
export const sparks = (ink: Ink, n: number, o: Partial<Puff> = {}): Puff => puff('streak', ink, n, [0.1, 0.03], [0.18, 0.4], { speed: [4, 9], drag: 4, lift: 0.35, fall: 6, stretch: 0.4, y: [0.3, 0.9], ...o });
export const motes = (ink: Ink, n: number, o: Partial<Puff> = {}): Puff => puff('mote', ink, n, [0.15, 0.05], [0.5, 1], { speed: [0.6, 2], lift: 0.8, drag: 1.2, fall: -1, from: 0.4, y: [0.2, 0.9], ...o });
export const dust = (n: number, o: Partial<Puff> = {}): Puff => puff('puff', 'dust', n, [0.35, 0.8], [0.4, 0.8], { speed: [1.2, 3], drag: 3, from: 0.5, y: [0.05, 0.3], ...o });
export const flash = (ink: Ink, size: number, y = 0.9): Puff => puff('star', ink, 1, [size, size * 0.4], [0.15, 0.2], { y: [y, y], key: true });
export const flames = (n: number, size: number, o: Partial<Puff> = {}): Puff => puff('flame', 'fire', n, [size, size * 0.3], [0.35, 0.7], { speed: [0.3, 0.9], lift: 1, fall: -2, y: [0.05, 0.15], upright: true, ...o });
