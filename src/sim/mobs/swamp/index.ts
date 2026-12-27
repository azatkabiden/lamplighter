import type { Content } from '../../../core/api.ts';
import { rotling } from './rotling.ts';
import { tadpole } from './tadpole.ts';
import { drowner, bellringer } from './drowner.ts';

const all: Content[] = [drowner, bellringer, tadpole, rotling];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Marshes: Drowner, Tadpole, Rotling, guardians Pool Lurker and Bellringer.
 * Art and sound get cues: drowner.hold (hand grabbed, value seconds), drowner.release (let go), lurker.hand (the hand tip
 * will hit here after value seconds), bellringer.toll (ring number value went out), rotling.splash and rotling.fire (puddle, value radius).
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), perks: join('perks'), timers: join('timers'), zones: join('zones'), props: join('props'), shots: join('shots') };
