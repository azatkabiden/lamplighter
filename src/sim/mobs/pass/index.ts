import type { Content } from '../../../core/api.ts';
import { icepick } from './icepick.ts';
import { snowling } from './snowling.ts';
import { blizzard } from './blizzard.ts';

const all: Content[] = [snowling, icepick, blizzard];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Pass: Snowling, Icepick, Blizzard, guardians Conductor and Old Avalancher.
 * Art and sound get cues: snowling.wall (wall raised, value where it looks), snowling.melt (melted or broken, value the same),
 * conductor.stop (ran in, value run number from zero), avalancher.roll (ball rolled, value seconds), avalancher.burst (fell apart),
 * blizzard.calm (field gone), blizzard.icicle (icicle falling, hits after value seconds).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), timers: join('timers'), zones: join('zones'), shots: join('shots') };
