import type { Content } from '../../../core/api.ts';
import { kustar } from './kustar.ts';
import { rogach } from './rogach.ts';
import { sporovik } from './sporovik.ts';

const all: Content[] = [kustar, rogach, sporovik];
/**
 * Лес: Кустарь, Рогач, Споровик, стражи Косолап и Матка спор.
 * Картинке и звуку, кроме обычных событий, приходят cue: kustar.rustle (спящий куст дрожит, value секунд),
 * rogach.crash (врезался в стену, value секунд оглушения), sporovik.swell (погиб, лопнет через value секунд),
 * sporovik.cloud (облако, value радиус), matka.spore (спора упадёт в точку через value секунд).
 */
export const content: Content = {
  mobs: Object.assign({}, ...all.map((c) => c.mobs)),
  attacks: Object.assign({}, ...all.map((c) => c.attacks)),
  perks: Object.assign({}, ...all.map((c) => c.perks)),
  timers: Object.assign({}, ...all.map((c) => c.timers)),
};
