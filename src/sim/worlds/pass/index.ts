import type { Content } from '../../../core/api.ts';
import { jam, strand } from '../common/rescue.ts';
import { avalanche, pile } from './avalanche.ts';
import { GONDOLA, gondola } from './gondola.ts';
import { DOOR, iceDoor, mirror, setMirrors } from './mirrors.ts';
import { blast, brazier, EMBER, ember, startStorm, stepStorm } from './storm.ts';

/**
 * Snowy Pass. Everything sits on map spots, so it works in any piece, in the Abyss too. Numbers after @ are facing in degrees: 0 right, 90 down on the drawing.
 * Whole world, no tags needed: a blizzard gust every 20–30 s for 3 s pushes everyone, cold builds in the open. No cold on the lee side of a wall or structure.
 *   prop x,z pass.brazier solid r=0.7        brazier: E 1 s, flash or fire light it for good; within 4 m it removes cold, weapon burns 8 s more. 2–3 per piece, by the road
 *   prop x,z pass.vane r=0.3                 pennant: flaps 2.5 s before a gust. 1–2 per piece so one is always visible
 *   ground ice ('*' on the map)              slippery: acceleration and stop 0.5 s, for everyone
 * 4-1:
 *   platform x,z gondola a w=4 d=4, path x,z a n=1   gondola over a chasm ('o'): boarded and off, foes climb all the way. Any number of path points, 45 s for the whole way
 *   prop x,z pass.rescue solid r=1.5         Tikhon's cabin in a snowdrift; the rescue spot within 8 m of it
 * 4-2:
 *   prop x,z@90 pass.avalanche w=24 run=26   avalanche. Point at the middle of the slope's top edge, facing down the slope, w slope width, run how far it rolls, m.
 *       Hero steps on the slope: a wave every 8 s, 40 s total. Any wall or structure within 3.5 m upslope saves: block x,z@90 w=4.4 d=2 pass.refuge.
 *       Shelters in a checkerboard, 6–10 m between neighbors; the first within 8 m of the slope entrance. A detour without avalanche is needed below and beside the slope
 * 4-3:
 *   prop x,z@ pass.telescope solid r=1       telescope: shoots a beam at the nearest mirror it sees
 *   prop x,z pass.mirror solid r=0.8         mirror, exactly 3. E or a hit turns it to the next target: another mirror or the door.
 *       Must see each other in straight line without walls: telescope and first, neighbor mirrors, last and door. No more than 18 m between. Only the last sees the door
 *   block x,z w=4 d=0.8 pass.ice-door        ice door: the beam melts it in 3 s. Behind it a shortcut or reward, not the only road
 */
export const content: Content = {
  levels: { pass: { start(s) { startStorm(s); gondola.moor(s); strand(s, 'pass.rescue'); pile(s); setMirrors(s); }, step(s) { stepStorm(s); gondola.ashore(s); } } },
  platforms: { [GONDOLA]: gondola.behaviour },
  timers: { 'pass.climb': gondola.climb, 'pass.gust': blast },
  perks: { [EMBER]: ember },
  props: { 'pass.brazier': brazier, 'pass.rescue': jam('pass.cabin'), 'pass.avalanche': avalanche, 'pass.mirror': mirror, [DOOR]: iceDoor },
};
