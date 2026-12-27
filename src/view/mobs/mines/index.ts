// Mines: Shard, Stonemason, Flitter, guardians Overseer and the Choir.
import type { Effect, Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { boulder } from './boulder.ts';
import { cart, rails } from './cart.ts';
import { choirKind } from './choir.ts';
import { stonemasonKind } from './stonemason.ts';
import { flitterKind } from './flitter.ts';
import { shardKind } from './shard.ts';
import { overseerKind } from './overseer.ts';

const chips = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.2, 0.09], life: [0.35, 0.7], speed: [2.5, 5.5], lift: 0.7, fall: 12, from: 0.3, y: [0.1, 0.4], spin: 2, ...o });
const glass = (n: number, o: Partial<Puff> = {}): Puff => chips(n, { shape: 'splinter', ink: 'shock', size: [0.2, 0.05], ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.75], speed: [1.5, 4], lift: 0.15, drag: 3.2, y: [0.05, 0.2], ...o });
/** Note: a ring spreads from the singer, sparks rise higher the higher the voice. */
const note = (step: number): Effect => ({ puffs: [{ shape: 'mote', ink: 'shock', n: 9 + step * 3, size: [0.2, 0.05], life: [0.5, 0.9], speed: [0.8, 1.8], lift: 0.7 + step * 0.15, from: 0.4, y: [1.6 + step * 0.25, 2 + step * 0.35] }], marks: [{ shape: 'ring', ink: 'shock', size: [0.7, 1.9 + step * 0.4], life: 0.45, band: 0.1 }], lamp: { ink: 'shock', power: 6 + step * 2, range: 6, life: 0.4, y: 2 } });

export const look: ViewContent = {
  mobs: {
    shard: { model: 'mobs/mines/shard', elite: 'mobs/mines/shard-elite', kind: shardKind, tall: 1.7, death: 0.9 },
    stonemason: { model: 'mobs/mines/stonemason', elite: 'mobs/mines/stonemason-elite', kind: stonemasonKind, parts: boulder, tall: 2.3, death: 1.3 },
    flitter: { model: 'mobs/mines/flitter', elite: 'mobs/mines/flitter-elite', kind: flitterKind, fly: 0.85, tall: 1.6, death: 0.8 },
    overseer: { model: 'mobs/mines/overseer', kind: overseerKind, tall: 2.9, death: 2.4 },
    choir: { model: 'mobs/mines/choir', kind: choirKind, tall: 2.3, death: 2.2 },
  },
  zones: { 'overseer.rails': { make: rails, uses: ['mobs/mines/rails'] }, 'overseer.cart': { make: cart, uses: ['mobs/mines/cart'] } },
  shots: { 'shard.sliver': { model: 'mobs/mines/splinter', y: 0.85, spin: { how: 'roll', speed: 1.2 } } },
  fx: [{
    effects: {
      'touch.shard.lunge': { slashes: [{ ink: 'shock', kind: 'thrust', r: 1.6, y: 0.7, sweep: 0.06, life: 0.16 }], puffs: [glass(5, { dir: 'along', cone: 0.6 })] },
      'touch.shard.fan': { puffs: [glass(12, { dir: 'along', cone: 0.9, speed: [3, 6], y: [0.7, 1.1] }), { shape: 'star', ink: 'shock', n: 1, size: [0.9, 0.2], life: [0.12, 0.18], y: [0.9, 0.9], key: true }] },
      'end.shard.sliver': { puffs: [glass(6, { y: [0.6, 0.9], speed: [1.5, 3.5] })] },
      'shard.split': { puffs: [chips(12), glass(14, { speed: [3, 6.5] }), dust(6, 0.4), { shape: 'star', ink: 'shock', n: 1, size: [1.3, 0.3], life: [0.14, 0.2], y: [0.8, 0.8], key: true }], lamp: { ink: 'shock', power: 8, range: 5, life: 0.25 } },
      'touch.stonemason.slam': { puffs: [chips(14, { speed: [3, 6.5] }), dust(12, 0.7), glass(6)], marks: [{ shape: 'crack', ink: 'soot', size: [1.2, 1.7], life: 1.4, turn: 'any', alpha: 0.8 }, { shape: 'ring', ink: 'sand', size: [0.4, 1.9], life: 0.25, band: 0.2 }] },
      'touch.stonemason.throw': { puffs: [chips(18, { speed: [3, 7], size: [0.32, 0.12] }), dust(14, 0.8), glass(5)], marks: [{ shape: 'crack', ink: 'soot', size: [1, 1.5], life: 1.4, turn: 'any', alpha: 0.8 }, { shape: 'ring', ink: 'sand', size: [0.4, 1.8], life: 0.28, band: 0.22 }] },
      'touch.stonemason.sweep': { slashes: [{ ink: 'sand', inner: 0.55, r: 3.1, arc: 3.49, y: 0.6, sweep: 0.13, life: 0.3 }], puffs: [dust(16, 0.7, { dir: 'along', cone: 1.6, speed: [3, 6.5] }), chips(8, { dir: 'along', cone: 1.6 })] },
      // signal sits at the crack's end: that's where it reached
      'stonemason.crack': { puffs: [chips(9, { lift: 0.85 }), glass(7, { lift: 0.9 }), dust(6, 0.5)], marks: [{ shape: 'crack', ink: 'soot', size: [1, 1.5], life: 1.4, turn: 'any', alpha: 0.75 }] },
      'touch.flitter.dive': { slashes: [{ ink: 'shock', inner: 0.5, r: 1, arc: 1.5, sweep: 0.05, life: 0.14, y: 0.6 }] },
      'flitter.panic': { puffs: [{ shape: 'star', ink: 'light', n: 3, size: [0.35, 0.1], life: [0.3, 0.5], speed: [0.8, 1.6], lift: 0.8, from: 0.3, y: [1.2, 1.6] }] },
      'touch.overseer.whistle': { puffs: [{ shape: 'puff', ink: 'mist', n: 9, size: [0.2, 0.7], life: [0.35, 0.7], speed: [2, 4.5], dir: 'along', cone: 0.35, drag: 3, y: [2, 2.2] }], marks: [{ shape: 'ring', ink: 'gold', size: [1, 3], life: 0.35, band: 0.12 }] },
      'overseer.cart': { puffs: [dust(10, 0.6), { shape: 'mote', ink: 'ember', n: 12, size: [0.18, 0.05], life: [0.25, 0.5], speed: [2, 5], fall: 9, y: [0.1, 0.3] }] },
      'overseer.crash': { puffs: [chips(16, { ink: 'wood', size: [0.3, 0.14], speed: [3, 7] }), chips(8), dust(12, 0.8), { shape: 'mote', ink: 'ember', n: 16, size: [0.2, 0.05], life: [0.3, 0.6], speed: [3, 7], fall: 9, y: [0.2, 0.5] }], lamp: { ink: 'ember', power: 8, range: 5, life: 0.25 } },
      'choir.low': note(0), 'choir.mid': note(1), 'choir.high': note(2),
      'touch.choir.beat': { puffs: [glass(12, { speed: [3, 6] }), dust(8, 0.5)], marks: [{ shape: 'ring', ink: 'shock', size: [0.6, 2.5], life: 0.3, band: 0.22 }], lamp: { ink: 'shock', power: 8, range: 6, life: 0.25 } },
    },
    zones: {
      'overseer.rails': { kind: 'plain', hide: true },
      'overseer.cart': { kind: 'plain', hide: true, lamp: { ink: 'warm', power: 8, range: 5, life: 1, y: 1 }, every: [{ rate: 40, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.16, 0.05], life: [0.2, 0.45], speed: [1, 3], fall: 9, from: 0.5, y: [0.05, 0.15] } }, { rate: 14, puff: dust(1, 0.5, { from: 0.4 }) }] },
    },
    shots: { 'shard.sliver': { ink: 'shock', y: 0.85, tail: 1, width: 0.12, every: [{ rate: 16, puff: glass(1, { size: [0.1, 0.04], speed: [0.2, 0.8], life: [0.2, 0.35] }) }] } },
    throws: { 'stonemason.throw': { ink: 'shade', size: 0, spot: 0.95, arc: 1.4, every: [{ rate: 30, puff: dust(1, 0.35) }, { rate: 16, puff: chips(1, { size: [0.12, 0.05], speed: [0.4, 1.4] }) }] } },
    matter: { shard: 'stone', stonemason: 'stone', overseer: 'rag', choir: 'rag' },
  }],
  sounds: {
    'windup.shard.lunge': 'shard.windup', 'touch.shard.lunge': 'shard.lunge', 'windup.shard.fan': 'shard.crackle', 'touch.shard.fan': 'shard.fan', 'cue.shard.split': 'shard.split', 'voice.shard': 'shard.voice', 'kill.shard': 'shard.death', 'hit.shard': 'stone',
    'windup.stonemason.slam': 'stonemason.windup', 'touch.stonemason.slam': 'stonemason.slam', 'windup.stonemason.throw': 'stonemason.heave', 'touch.stonemason.throw': 'stonemason.boulder', 'windup.stonemason.sweep': 'stonemason.drag', 'touch.stonemason.sweep': 'stonemason.sweep', 'cue.stonemason.crack': 'stonemason.crack', 'voice.stonemason': 'stonemason.voice', 'kill.stonemason': 'stonemason.death', 'hit.stonemason': 'stone',
    'windup.flitter.dive': 'flitter.windup', 'touch.flitter.dive': 'flitter.dive', 'cue.flitter.panic': 'flitter.panic', 'voice.flitter': 'flitter.voice', 'kill.flitter': 'flitter.death',
    'windup.overseer.whistle': 'overseer.breath', 'touch.overseer.whistle': 'overseer.whistle', 'cue.overseer.cart': 'overseer.cart', 'cue.overseer.crash': 'overseer.crash', 'voice.overseer': 'overseer.voice', 'kill.overseer': 'overseer.death',
    'cue.choir.low': 'choir.low', 'cue.choir.mid': 'choir.mid', 'cue.choir.high': 'choir.high', 'touch.choir.beat': 'choir.beat', 'voice.choir': 'choir.voice', 'kill.choir': 'choir.death',
  },
};
