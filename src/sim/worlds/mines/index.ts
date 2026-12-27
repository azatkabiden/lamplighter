import type { Content, Sim } from '../../../core/api.ts';
import { data } from '../../../data/index.ts';
import { jam, strand } from '../common/rescue.ts';
import { CAGE, cage, crew, hang } from './cage.ts';
import { cart, points, signal } from './carts.ts';
import { crystal } from './crystals.ts';
import { singer, stepSongs, tune } from './singers.ts';

/** Dark: visible sight m around the hero and in light. */
function darken(s: Sim): void {
  const { env } = s.w;
  env.dark = true;
  env.sight = Math.min(env.sight, data.worlds.mines.numbers.sight);
}

/**
 * Crystal Mines. Everything sits on map spots, so it works in any piece, in the Abyss too.
 *   prop x,z mines.crystal solid r=0.8       crystal: glows 12 s when hit
 *   prop x,z mines.cart solid r=0.9          cart on rail ground (and .ore, .gem): goes straight until rails end, then back
 *   prop x,z mines.signal r=0.3              its lamp, by the path: green before a trip, E sends at once
 *   prop x,z mines.switch r=0.4, prop x,z mines.fork   lever and switch on rails: on, the cart turns onto the side rail branch
 *   prop x,z mines.cavein solid r=2.3        rubble at the branch end: the cart breaks it, passage free
 *   platform x,z cage a w=4 d=4, path x,z a n=1…3   cage: a fight at each point, goes on when all are beaten
 *   prop x,z mines.rescue solid r=1.3        Spark's cage; the rescue spot within 8 m of it
 *   prop x,z mines.singer.0 solid r=0.6 … mines.singer.3   singing crystals of one piece
 *       the melody opens block x,z w=4 mines.song-gate (shortcut) and the piece's stash door
 */
export const content: Content = {
  levels: { mines: { start(s) { darken(s); hang(s); strand(s, 'mines.rescue'); tune(s); }, step: stepSongs } },
  platforms: { [CAGE]: cage },
  timers: { 'mines.crew': crew },
  props: {
    'mines.crystal': crystal, 'mines.rescue': jam('mines.lift'),
    'mines.cart': cart, 'mines.cart.ore': cart, 'mines.cart.gem': cart, 'mines.signal': signal, 'mines.switch': points,
    'mines.singer.0': singer, 'mines.singer.1': singer, 'mines.singer.2': singer, 'mines.singer.3': singer,
  },
};
