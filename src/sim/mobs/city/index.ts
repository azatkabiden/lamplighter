import type { Content } from '../../../core/api.ts';
import { fonarnik } from './fonarnik.ts';
import { maneken } from './maneken.ts';
import { ten } from './ten.ts';

const all: Content[] = [ten, maneken, fonarnik];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Город: Тень, Манекен, Фонарник, стражи Дворник и Близнецы.
 * Картинке и звуку приходят cue: ten.roll (повторяет перекат, value секунд), ten.fade (свет поймал), ten.mark (здесь вырастет, value секунд), maneken.freeze (замер под взглядом),
 * maneken.wake (взгляд отвели), fonarnik.out (погас свет, стоит на его месте), dvornik.dark (легла тьма, value куда смотрит).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), perks: join('perks'), timers: join('timers'), zones: join('zones') };
