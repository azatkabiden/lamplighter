import type { Content } from '../../../core/api.ts';
import { ledorub } from './ledorub.ts';
import { snezhnik } from './snezhnik.ts';
import { vyuga } from './vyuga.ts';

const all: Content[] = [snezhnik, ledorub, vyuga];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Перевал: Снежник, Ледоруб, Вьюга, стражи Кондуктор и Старый лавинщик.
 * Картинке и звуку приходят cue: snezhnik.wall (стенка встала, value куда смотрит), snezhnik.melt (растаяла или сломана, value то же),
 * konduktor.stop (добежал, value номер пробега с нуля), lavinschik.roll (ком покатился, value секунд), lavinschik.burst (рассыпался),
 * vyuga.calm (поле погасло), vyuga.icicle (сосулька падает, ударит через value секунд).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), timers: join('timers'), zones: join('zones'), shots: join('shots') };
