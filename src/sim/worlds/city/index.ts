import type { Content } from '../../../core/api.ts';
import { hand } from './hand.ts';
import { ignat, IGNAT } from './ignat.ts';
import { crew, portal, raise } from './portals.ts';
import { TRAM, tram, tramLight } from './tram.ts';
import { ECHO, haunt, SHADOW, shadow, pane } from './windows.ts';

/**
 * City of Dark Windows. Everything sits on map spots, so it works in any piece, in the Abyss too. Numbers after @ are facing in degrees: 0 right, 90 down on the drawing.
 * Whole world, no tags needed: a living shadow repeats the last hit of the hero's series at the same spot after 1.5 s and wounds only them. No shadow in window light, and foes hit 15% weaker.
 *   prop x,z@90 city.window r=0.5            window with back to the wall, facing the yard: E 1 s or flash, burns 20 s, light 5 m. 2–4 per piece
 * 5-1:
 *   platform x,z tram a w=6 d=2.8, path x,z a n=1   tram on rail ground the whole way. Stands while dark; lit and boarded, it goes, foes climb on the way. 40 s for the whole way.
 *       2 m each side of the path free of walls and structures; rails straight only, along w
 *   prop x,z city.tram-light r=0.5           its light: at every stop, within 6 m and off the rails
 * 5-2:
 *   prop x,z@0 city.hand r=0.6               clock hand, pivot at the point, length 7 m. Every 6 s sweeps a quarter of the square, strip shows 1.5 s ahead, knocks everyone down.
 *       Around it an 8 m circle free of walls and objects; decor city.plaza at the same point
 * 5-3:
 *   prop x,z@90 city.portal.forest r=1.2, … .swamp, .mines, .pass   frames of past worlds, all four in one piece, 4 m clear before each.
 *       One is lit: walk up and its world's foes come out. Beaten, the frame goes out, the next lights
 *   block x,z w=4 d=0.8 city.tower-gate      gate: opens when all the piece's frames are out. Behind it a reward or shortcut, not the only road
 *   prop x,z city.ignat r=0.4                Ignat atop the spiral stairs, at the same point as block city.stairs, in one piece with the frames. Speaks twice and leaves;
 *       not present in the Abyss or once he lives in camp
 */
export const content: Content = {
  levels: { city: { start(s) { tram.moor(s); raise(s); }, step(s) { haunt(s); tram.ashore(s); } } },
  platforms: { [TRAM]: tram.behaviour },
  timers: { 'city.climb': tram.climb, 'city.crew': crew },
  perks: { [SHADOW]: shadow },
  zones: { [ECHO]: {} },
  props: { 'city.window': pane, 'city.tram-light': tramLight, 'city.hand': hand, [IGNAT]: ignat, 'city.portal.forest': portal, 'city.portal.swamp': portal, 'city.portal.mines': portal, 'city.portal.pass': portal },
};
