import type { Content } from '../../../core/api.ts';
import { stonemason } from './stonemason.ts';
import { flitter } from './flitter.ts';
import { shard } from './shard.ts';

const all: Content[] = [shard, stonemason, flitter];
const join = <K extends keyof Content>(k: K): Content[K] => Object.assign({}, ...all.map((c) => c[k]));
/**
 * Mines: Shard, Stonemason, Flitter, guardians Overseer and The Choir.
 * Art and sound get cues: shard.split (split), choir.low, choir.mid, choir.high (voice began its note, hit after the windup), choir.beat (body hits in rhythm, movement),
 * stonemason.crack (crack arrived, value where it looks), overseer.cart (cart rolled out, value seconds), overseer.crash (crashed),
 * flitter.panic (thrashes in light value seconds). Small Shard: data.shard = 1.
 */
export const content: Content = { mobs: join('mobs'), attacks: join('attacks'), timers: join('timers'), zones: join('zones'), shots: join('shots') };
