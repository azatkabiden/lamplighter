// Pass: Snowling, Icepick, Blizzard, guardians Conductor and Old Avalancher.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { greatBall } from './ball.ts';
import { icicle } from './icicle.ts';
import { conductorKind } from './conductor.ts';
import { avalancherKind } from './avalancher.ts';
import { icepickKind } from './icepick.ts';
import { snowlingKind } from './snowling.ts';
import { blizzardKind } from './blizzard.ts';

const snow = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'mist', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.75], speed: [1.5, 4], lift: 0.3, drag: 3.2, y: [0.05, 0.3], ...o });
const flakes = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'flake', ink: 'ice', n, size: [0.18, 0.06], life: [0.5, 1], speed: [1.5, 4], lift: 0.6, fall: 4, from: 0.3, y: [0.3, 1], spin: 1, ...o });
const lumps = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'ice', n, size: [0.24, 0.1], life: [0.35, 0.7], speed: [2.5, 5.5], lift: 0.7, fall: 12, from: 0.4, y: [0.1, 0.6], spin: 2, ...o });
const shards = (n: number, o: Partial<Puff> = {}): Puff => lumps(n, { shape: 'splinter', ink: 'shock', size: [0.2, 0.05], ...o });
/** Wall along an arc for its whole length: snow rises and crumbles along it. */
const row = (n: number): Puff[] => [snow(n, 0.6, { from: 1.2 }), lumps(n, { from: 1.1 })];

export const look: ViewContent = {
  mobs: {
    snowling: { model: 'mobs/pass/snowling', elite: 'mobs/pass/snowling-elite', kind: snowlingKind, tall: 1.8, death: 0.9 },
    icepick: { model: 'mobs/pass/icepick', elite: 'mobs/pass/icepick-elite', kind: icepickKind, tall: 1.9, death: 0.9 },
    blizzard: { model: 'mobs/pass/blizzard', elite: 'mobs/pass/blizzard-elite', kind: blizzardKind, tall: 2.1, death: 1 },
    conductor: { model: 'mobs/pass/conductor', kind: conductorKind, tall: 2.9, death: 2.4 },
    avalancher: { model: 'mobs/pass/avalancher', kind: avalancherKind, tall: 3.4, death: 2.4 },
  },
  walls: {
    // pops out of the snow and settles before the end
    'snowling.wall': { model: 'mobs/pass/wall', fit: 'width', size: 3.2, move(o, t, f) { const k = Math.min(1, (f.time - t.since) / 0.2), left = Math.min(1, Math.max(0, (t.until - f.time) / 0.5)); o.y = -1.2 * (1 - k) + 0.2 * Math.sin(k * Math.PI) - 0.8 * (1 - left); } },
  },
  zones: { 'blizzard.icicle': { make: icicle, uses: ['mobs/pass/icicle'] }, 'avalancher.ball': { make: greatBall, uses: ['mobs/pass/great-ball'] } },
  fx: [{
    effects: {
      'touch.snowling.ball': { puffs: [snow(6, 0.35, { dir: 'along', cone: 0.6, y: [0.9, 1.3] }), flakes(6)] },
      'end.snowling.ball': { puffs: [snow(7, 0.4, { y: [0.6, 1.1] }), lumps(9, { y: [0.6, 1.1], speed: [2, 4.5] }), flakes(8)] },
      'snowling.wall': { puffs: [...row(12), flakes(10, { from: 1 })] },
      'snowling.melt': { puffs: [...row(14), flakes(14, { from: 1 })] },
      'touch.icepick.lunge': { slashes: [{ ink: 'ice', kind: 'thrust', r: 1.9, y: 0.9, sweep: 0.06, life: 0.18 }], puffs: [shards(5, { dir: 'along', cone: 0.5 }), snow(5, 0.35, { dir: 'back', cone: 0.6 })] },
      'touch.icepick.second': { slashes: [{ ink: 'ice', kind: 'chop', r: 1.9, y: 0.9, sweep: 0.07, life: 0.2 }], puffs: [shards(8, { dir: 'along', cone: 0.7 }), snow(7, 0.4)], marks: [{ shape: 'crack', ink: 'ice', size: [0.7, 1], life: 0.9, turn: 'any', alpha: 0.7 }] },
      // both beaks into ice: ring of crumbs, crack stays while it tugs them
      'touch.icepick.leap': { puffs: [shards(14, { speed: [3, 6.5] }), snow(12, 0.6, { speed: [2.5, 5] }), lumps(8)], marks: [{ shape: 'crack', ink: 'ice', size: [1.2, 1.7], life: 1.4, turn: 'any', alpha: 0.85 }, { shape: 'ring', ink: 'ice', size: [0.5, 1.8], life: 0.25, band: 0.22 }] },
      'touch.blizzard.icicles': { puffs: [flakes(10, { y: [1.6, 2.4], speed: [1, 3] })] },
      // icicle falls a quarter second and shatters
      'blizzard.icicle': { puffs: [shards(9, { delay: 0.25, speed: [2.5, 5.5] }), snow(6, 0.4, { delay: 0.25 })], marks: [{ shape: 'crack', ink: 'ice', size: [0.6, 0.95], life: 0.9, delay: 0.25, turn: 'any', alpha: 0.75 }] },
      'touch.blizzard.field': { puffs: [snow(16, 0.7, { speed: [3, 7] }), flakes(20, { speed: [3, 7], fall: 1 })], marks: [{ shape: 'ring', ink: 'ice', size: [0.6, 4], life: 0.4, band: 0.25 }] },
      'blizzard.calm': { puffs: [flakes(24, { from: 2, speed: [0.3, 1.2], lift: 0.1, fall: 2.5, y: [0.8, 2] }), snow(8, 0.5, { from: 1.5, speed: [0.3, 1] })] },
      'touch.conductor.run': { puffs: [snow(14, 0.6, { dir: 'back', cone: 0.7, speed: [3, 7] }), flakes(10, { dir: 'back', cone: 0.8 })], slashes: [{ ink: 'ice', kind: 'thrust', r: 2.6, y: 1, sweep: 0.08, life: 0.22 }] },
      // brakes sideways: fan of snow
      'conductor.stop': { puffs: [snow(16, 0.8, { speed: [2.5, 6], lift: 0.5 }), lumps(10), flakes(12)], marks: [{ shape: 'wave', ink: 'ice', size: [1, 1.8], life: 0.7, turn: 'any', alpha: 0.6 }] },
      'touch.avalancher.ball': { puffs: [snow(18, 0.9, { dir: 'along', cone: 0.9, speed: [3, 7] }), lumps(12)], marks: [{ shape: 'ring', ink: 'ice', size: [0.8, 2.6], life: 0.3, band: 0.3 }] },
      'avalancher.roll': { puffs: [flakes(12)] },
      'avalancher.burst': { puffs: [snow(26, 1.1, { speed: [3, 8], from: 0.6, y: [0.2, 1.6] }), lumps(26, { size: [0.42, 0.16], speed: [3, 8], y: [0.3, 1.8] }), lumps(5, { ink: 'wood' }), flakes(20, { speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'ice', size: [1.6, 2.2], life: 1.6, turn: 'any', alpha: 0.7 }] },
    },
    zones: {
      'blizzard.icicle': { kind: 'plain', hide: true },
      'blizzard.field': { kind: 'cold', every: [{ rate: 0.9, perArea: true, puff: { shape: 'flake', ink: 'ice', n: 1, size: [0.14, 0.05], life: [0.8, 1.4], speed: [0.8, 1.6], lift: 0.1, fall: 0.6, y: [0.4, 2], spin: 1 } }] },
      'avalancher.ball': { kind: 'plain', hide: true, every: [{ rate: 34, puff: snow(1, 0.7, { from: 1, speed: [0.5, 2] }) }, { rate: 26, puff: lumps(1, { from: 0.9, speed: [1.5, 3.5] }) }] },
    },
    shots: { 'snowling.ball': { ink: 'mist', head: 'dab', size: 0.42, y: 1.1, tail: 0.9, width: 0.22, spin: 2, every: [{ rate: 34, puff: { shape: 'flake', ink: 'ice', n: 1, size: [0.13, 0.05], life: [0.25, 0.5], speed: [0.2, 0.8], fall: 3 } }] } },
    auras: { 'windup.blizzard.icicles': { charge: { shape: 'star', ink: 'ice', size: 0.7, y: 2.6, ahead: 0 } }, 'windup.snowling.ball': { charge: { shape: 'dab', ink: 'mist', size: 0.45, y: 1.7, ahead: -0.2 } } },
    matter: { conductor: 'rag', avalancher: 'ice' },
  }],
  sounds: {
    'windup.snowling.ball': 'snowling.windup', 'touch.snowling.ball': 'snowling.throw', 'end.snowling.ball': 'snowling.splat', 'windup.snowling.wall': 'snowling.dig', 'cue.snowling.wall': 'snowling.wall', 'cue.snowling.melt': 'snowling.melt', 'voice.snowling': 'snowling.voice', 'kill.snowling': 'snowling.death',
    'windup.icepick.lunge': 'icepick.windup', 'touch.icepick.lunge': 'icepick.lunge', 'windup.icepick.second': 'icepick.second', 'touch.icepick.second': 'icepick.strike', 'windup.icepick.leap': 'icepick.crouch', 'touch.icepick.leap': 'icepick.slam', 'voice.icepick': 'icepick.voice', 'kill.icepick': 'icepick.death',
    'windup.blizzard.field': 'blizzard.windup', 'touch.blizzard.field': 'blizzard.field', 'windup.blizzard.icicles': 'blizzard.call', 'touch.blizzard.icicles': 'blizzard.drop', 'cue.blizzard.icicle': 'blizzard.icicle', 'cue.blizzard.calm': 'blizzard.calm', 'voice.blizzard': 'blizzard.voice', 'kill.blizzard': 'blizzard.death',
    'windup.conductor.run': 'conductor.bell', 'touch.conductor.run': 'conductor.run', 'cue.conductor.stop': 'conductor.stop', 'voice.conductor': 'conductor.voice', 'kill.conductor': 'conductor.death',
    'windup.avalancher.ball': 'avalancher.rumble', 'touch.avalancher.ball': 'avalancher.heave', 'cue.avalancher.roll': 'avalancher.roll', 'cue.avalancher.burst': 'avalancher.burst', 'voice.avalancher': 'avalancher.voice', 'kill.avalancher': 'avalancher.death',
  },
};
