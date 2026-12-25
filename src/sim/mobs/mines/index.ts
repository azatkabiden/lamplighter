import type { Content } from '../../../core/api.ts';
import { kamenschik } from './kamenschik.ts';
import { letuchka } from './letuchka.ts';
import { oskolok } from './oskolok.ts';

const all: Content[] = [oskolok, kamenschik, letuchka];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Штольни: Осколок, Каменщик, Летучка, стражи Приказчик и Хор.
 * Картинке и звуку приходят cue: oskolok.split (раскололся), hor.low, hor.mid, hor.high (голос начал свою ноту, удар через замах), hor.beat (тело бьёт в такт, движение),
 * kamenschik.crack (трещина дошла, value куда смотрит), prikazchik.cart (вагонетка выехала, value секунд), prikazchik.crash (врезалась),
 * letuchka.panic (мечется на свету value секунд). Малый Осколок: data.shard = 1.
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), timers: join('timers'), zones: join('zones'), shots: join('shots') };
