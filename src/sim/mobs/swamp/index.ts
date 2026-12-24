import type { Content } from '../../../core/api.ts';
import { gnilushka } from './gnilushka.ts';
import { golovastik } from './golovastik.ts';
import { utopets, zvonar } from './utopets.ts';

const all: Content[] = [utopets, zvonar, golovastik, gnilushka];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Топи: Утопец, Головастик, Гнилушка, стражи Омутник и Звонарь.
 * Картинке и звуку приходят cue: utopets.hold (рука схватила, value секунд), utopets.release (разжалась), omutnik.hand (кончик
 * руки ударит здесь через value секунд), zvonar.toll (пошло кольцо номер value), gnilushka.splash и gnilushka.fire (лужа, value радиус).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), perks: join('perks'), timers: join('timers'), zones: join('zones'), props: join('props'), shots: join('shots') };
