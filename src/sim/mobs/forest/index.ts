import type { Content } from '../../../core/api.ts';
import { bushling } from './bushling.ts';
import { antlerback } from './antlerback.ts';
import { sporeling } from './sporeling.ts';

const all: Content[] = [bushling, antlerback, sporeling];
/**
 * Forest: Bushling, Antlerback, Sporeling, guardians Old Bruin and Spore Mother.
 * Art and sound get, besides usual events, cues: bushling.rustle (sleeping bush trembles, value seconds),
 * antlerback.crash (rammed a wall, value stun seconds), sporeling.swell (died, bursts after value seconds),
 * sporeling.cloud (cloud, value radius), mother.spore (a spore lands at the point after value seconds).
 */
export const content: Content = {
  mobs: Object.assign({}, ...all.map((c) => c.mobs)),
  attacks: Object.assign({}, ...all.map((c) => c.attacks)),
  perks: Object.assign({}, ...all.map((c) => c.perks)),
  timers: Object.assign({}, ...all.map((c) => c.timers)),
};
