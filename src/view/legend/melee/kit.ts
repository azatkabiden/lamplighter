import type { Book, Effect, ShotLook as Flight, ZoneLook } from '../../fx/look.ts';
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
