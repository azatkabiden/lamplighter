import type { Content } from '../../../core/api.ts';
import { lampthief } from './lampthief.ts';
import { mannequin } from './mannequin.ts';
import { shade } from './shade.ts';

const all: Content[] = [shade, mannequin, lampthief];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * City: Shade, Mannequin, Lampthief, guardians Street Sweeper and The Twins.
 * Art and sound get cues: ten.roll (repeats a roll, value seconds), ten.fade (light caught it), ten.mark (will rise here, value seconds), mannequin.freeze (froze under gaze),
 * mannequin.wake (gaze turned away), lampthief.out (light out, stands at its spot), sweeper.dark (darkness fell, value where it looks).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), perks: join('perks'), timers: join('timers'), zones: join('zones') };
