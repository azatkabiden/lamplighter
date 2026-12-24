// Ледяная Сова: облик, эффекты и имена звуков.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { asleep, owl } from './body.ts';
import { brazier, mirror, phantom, quill } from './things.ts';

const snow = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'mist', n, size: [0.5, 1.4], life: [0.5, 1.1], speed: [2, 6], lift: 0.2, drag: 3, from: 1, y: [0.05, 0.4], ...o });
const down = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'feather', ink: 'ice', n, size: [0.3, 0.2], life: [1, 2], speed: [1.5, 5], lift: 0.7, drag: 2, fall: 1.6, from: 0.8, y: [0.8, 2.4], spin: 0.5, ...o });
const shards = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'ice', n, size: [0.26, 0.1], life: [0.4, 0.9], speed: [3, 8], lift: 0.7, fall: 13, from: 0.6, y: [0.05, 0.4], ...o });
const stars = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'star', ink: 'ice', n, size: [0.3, 0.08], life: [0.6, 1.4], speed: [1, 4], lift: 0.8, fall: -0.6, from: 1, y: [0.6, 2.4], ...o });
const wind = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'streak', ink: 'mist', n, size: [0.6, 0.2], life: [0.35, 0.7], speed: [9, 16], lift: 0.05, from: 1.4, y: [0.3, 2], stretch: 0.5, ...o });

export const look: ViewContent = {
  mobs: { owl },
  zones: { 'owl.phantom': phantom, 'owl.quill': quill },
  shots: { 'owl.feather': { model: 'boss/owl/feather', y: 1.1, scale: 1.1, spin: { how: 'roll', speed: 2.4 } } },
  props: { 'owl.asleep': asleep, 'owl.brazier': brazier, 'owl.mirror': mirror },
  fx: [{
    effects: {
      'owl.doze': { puffs: [stars(3, { from: 0.5, speed: [0.2, 0.5] })] },
      // «Не дышите на звёзды»: ухнула, снег разлетелся кольцом, посыпался пух
      'owl.hoot': { puffs: [snow(26, { from: 1.4, speed: [4, 10] }), down(24), stars(22, { speed: [2, 6] })], marks: [{ shape: 'ring', ink: 'ice', size: [1.4, 9], life: 0.6, band: 0.26 }, { shape: 'ring', ink: 'mist', size: [1.2, 7], life: 0.7, delay: 0.18, band: 0.18 }], lamp: { ink: 'ice', power: 22, range: 13, life: 0.9, y: 2.4 } },
      'owl.beat': { puffs: [snow(7, { from: 0.8, speed: [2.5, 5.5], size: [0.4, 1.1] })], marks: [{ shape: 'ring', ink: 'mist', size: [0.8, 3], life: 0.4, band: 0.2, alpha: 0.4 }] },
      'owl.trail': { puffs: [snow(3, { from: 0.5, speed: [1, 3] }), down(1, { from: 0.9, y: [0.6, 1.4] }), wind(2, { dir: 'back', cone: 0.3, speed: [2, 5], from: 0.8 })] },
      'owl.comet': { puffs: [snow(2, { from: 0.5, speed: [1, 3] }), stars(3, { ink: 'gold', from: 0.7, speed: [0.5, 2], y: [0.4, 1.6] }), wind(2, { ink: 'gold', dir: 'back', cone: 0.25, speed: [2, 5], from: 0.7 })] },
      'owl.glass': { puffs: [stars(3, { from: 0.7, speed: [0.4, 1.4], y: [0.4, 1.6] })] },
      'owl.spark': { puffs: [stars(1, { ink: 'gold', from: 0.7, y: [1.6, 2.8], speed: [0.4, 1.2] })] },
      'phase.owl': { puffs: [snow(16, { over: 1.4, from: 1.6 }), down(12, { over: 1 })], lamp: { ink: 'ice', power: 12, range: 10, life: 1.8, y: 3 } },
      'owl.blizzard': { puffs: [wind(50, { ink: 'ice' }), snow(44, { from: 2, speed: [6, 14], size: [0.8, 2.2] }), shards(24, { speed: [5, 11] })], marks: [{ shape: 'ring', ink: 'ice', size: [2, 15], life: 0.8, band: 0.8 }, { shape: 'swirl', ink: 'mist', size: [9, 14], life: 1.6, spin: 1.2, alpha: 0.5 }], lamp: { ink: 'ice', power: 30, range: 16, life: 1, y: 3 } },
      'owl.dawn': { puffs: [stars(60, { ink: 'gold', speed: [3, 10], life: [1, 2.2], from: 1.2, y: [2, 4], key: true }), snow(26, { from: 2, speed: [5, 11] }), shards(26, { from: 1, y: [2, 3.4], speed: [4, 9] })], marks: [{ shape: 'ring', ink: 'gold', size: [1.4, 14], life: 0.8, band: 0.5 }], rays: [{ style: 'pillar', ink: 'gold', width: 2.6, up: 11, life: 1 }], lamp: { ink: 'gold', power: 32, range: 17, life: 1.2, y: 3 } },
      'owl.sigh': { puffs: [stars(50, { ink: 'gold', over: 1.2, lift: 1, speed: [2, 6], fall: -2.4, life: [1.6, 3], key: true }), down(26, { over: 0.6 })], lamp: { ink: 'gold', power: 26, range: 14, life: 1.8, y: 3 } },
      'owl.snore': { puffs: [stars(2, { ink: 'gold', from: 0.7, speed: [0.1, 0.4], y: [2.6, 3.4], life: [1.6, 2.6] }), snow(1, { shape: 'puff', from: 0.1, y: [1.9, 2.1], size: [0.1, 0.4], speed: [0.2, 0.5], dir: 'along', cone: 0.3 })] },
      'windup.owl.dive': { puffs: [snow(12, { from: 1.2, over: 0.4 }), wind(8, { dir: 'in', from: 3.4, speed: [5, 8], over: 0.6 })] },
      'touch.owl.dive': { puffs: [snow(26, { dir: 'back', cone: 0.9, speed: [4, 10] }), down(12), wind(12, { dir: 'along', cone: 0.25 })], marks: [{ shape: 'ring', ink: 'ice', size: [1, 4], life: 0.35, band: 0.35 }] },
      'windup.owl.cross': { puffs: [snow(8, { from: 1.2, over: 0.3 }), stars(8, { ink: 'gold', over: 0.5 })] },
      'touch.owl.cross': { puffs: [snow(20, { dir: 'back', cone: 0.9, speed: [4, 10] }), stars(16, { ink: 'gold', dir: 'back', cone: 0.8, speed: [3, 8] }), wind(12, { dir: 'along', cone: 0.25 })], marks: [{ shape: 'ring', ink: 'gold', size: [1, 4], life: 0.35, band: 0.35 }], lamp: { ink: 'gold', power: 14, range: 8, life: 0.4, y: 1.4 } },
      // клюв вошёл в лёд: трещины, осколки, искры из глаз
      'owl.stuck': { puffs: [shards(40, { speed: [5, 12] }), snow(26, { from: 1.2, speed: [4, 9] }), down(18), { shape: 'star', ink: 'gold', n: 5, size: [0.6, 0.3], life: [0.6, 1.1], speed: [1, 3], lift: 0.9, from: 0.8, y: [1.6, 2.4], key: true }], marks: [{ shape: 'crack', ink: 'ice', size: [3, 3.6], life: 4 }, { shape: 'ring', ink: 'mist', size: [1, 5], life: 0.4, band: 0.4 }], lamp: { ink: 'ice', power: 18, range: 9, life: 0.5, y: 0.8 } },
      'owl.bump': { puffs: [snow(26, { from: 1.2, speed: [4, 9] }), shards(14), down(10)] },
      'windup.owl.feathers': { puffs: [stars(12, { over: 0.5, dir: 'in', from: 2.4, speed: [3, 5], lift: 0.1, fall: 0, y: [0.8, 2] }), down(5, { over: 0.4 })] },
      'touch.owl.feathers': { puffs: [down(22, { dir: 'along', cone: 0.9, speed: [4, 10], lift: 0.2, y: [0.8, 1.8] }), wind(14, { dir: 'along', cone: 0.8 })], lamp: { ink: 'ice', power: 14, range: 8, life: 0.35, y: 1.6 } },
      'owl.burst': { puffs: [shards(20, { speed: [4, 9], from: 0.2 }), snow(12, { from: 0.4, speed: [2, 6] }), { shape: 'star', ink: 'ice', n: 1, size: [1.8, 0.6], life: [0.16, 0.22], y: [0.5, 0.5], key: true }], marks: [{ shape: 'ring', ink: 'ice', size: [0.4, 1.7], life: 0.3, band: 0.3 }, { shape: 'splash', ink: 'ice', size: [1, 1.5], life: 1.2 }], lamp: { ink: 'ice', power: 16, range: 6, life: 0.4, y: 0.7 } },
      'owl.melt': { puffs: [{ shape: 'puff', ink: 'mist', n: 6, size: [0.3, 0.9], life: [0.6, 1.1], speed: [0.4, 1.2], lift: 1, from: 0.1, y: [0.2, 0.6] }, { shape: 'drop', ink: 'teal', n: 6, size: [0.12, 0.05], life: [0.3, 0.6], speed: [1, 2.5], lift: 0.8, fall: 9, y: [0.2, 0.5] }] },
      'windup.owl.wing': { puffs: [snow(8, { over: 0.5, from: 1.6, speed: [0.6, 1.6] })] },
      'touch.owl.wing': { puffs: [wind(34, { dir: 'along', cone: 1.3, from: 1.6, speed: [8, 14], y: [0.3, 1.4] }), snow(30, { dir: 'along', cone: 1.3, from: 2, speed: [5, 11] }), down(12, { dir: 'along', cone: 1.2 })], slashes: [{ ink: 'ice', r: 5, inner: 2.2, arc: 2.6, dir: -1, y: 0.9, sweep: 0.16, life: 0.34 }] },
      'windup.owl.snuff': { puffs: [wind(24, { dir: 'in', from: 6, speed: [5, 9], over: 1.4 }), snow(16, { over: 1.2, from: 1.4 })], marks: [{ shape: 'swirl', ink: 'mist', size: [3, 8], life: 1.7, spin: -1.4, alpha: 0.5 }] },
      'touch.owl.snuff': { puffs: [wind(60, { speed: [12, 22], life: [0.5, 0.9] }), snow(40, { from: 1.6, speed: [6, 15], size: [0.8, 2] })], marks: [{ shape: 'ring', ink: 'ice', size: [1.6, 15], life: 0.7, band: 0.7 }] },
      'owl.mirrors': { puffs: [stars(14)] },
      'prop.owl.mirror.open': { puffs: [shards(34, { from: 0.5, y: [0.4, 2.2], speed: [3, 9] }), snow(10), stars(12)], marks: [{ shape: 'ring', ink: 'ice', size: [0.6, 3], life: 0.35, band: 0.25 }], lamp: { ink: 'ice', power: 16, range: 7, life: 0.4, y: 1.4 } },
      'prop.owl.brazier.lit': { puffs: [{ shape: 'flame', ink: 'fire', n: 20, size: [0.8, 0.2], life: [0.3, 0.7], speed: [1, 4], lift: 0.9, from: 0.3, y: [0.8, 1.4] }, { shape: 'mote', ink: 'ember', n: 20, size: [0.14, 0.05], life: [0.6, 1.4], speed: [2, 5], lift: 0.8, from: 0.3, y: [0.9, 1.6] }], marks: [{ shape: 'ring', ink: 'warm', size: [0.8, 5], life: 0.6, band: 0.3 }], lamp: { ink: 'fire', power: 26, range: 12, life: 0.6, y: 1.6 } },
      'prop.owl.brazier.idle': { puffs: [{ shape: 'puff', ink: 'smoke', n: 14, size: [0.4, 1.2], life: [0.8, 1.6], speed: [0.6, 2], lift: 0.8, from: 0.3, y: [0.9, 1.4] }, snow(12, { from: 0.4 }), { shape: 'mote', ink: 'ember', n: 8, size: [0.12, 0.04], life: [0.4, 0.9], speed: [2, 5], from: 0.3, y: [0.9, 1.3] }] },
      // звёзды возвращаются на небо
      'kill.owl': {
        puffs: [stars(70, { ink: 'gold', over: 3, lift: 1, speed: [2, 6], fall: -2.6, life: [1.6, 3.2], from: 1.2, key: true }), { shape: 'puff', ink: 'shade', n: 10, size: [0.5, 1.1], life: [0.6, 1.1], speed: [2, 5], from: 1, y: [0.8, 2.6] }, down(30, { over: 1.4 }), snow(20, { from: 1.6 })],
        marks: [{ shape: 'ring', ink: 'gold', size: [1, 13], life: 1.2, band: 0.3 }, { shape: 'pool', ink: 'warm', size: [2, 6], life: 3.6, alpha: 0.5 }],
        rays: [{ style: 'pillar', ink: 'gold', width: 3, up: 13, life: 2.4, delay: 1.1 }], lamp: { ink: 'gold', power: 34, range: 17, life: 3, y: 3 },
      },
    },
    zones: {
      'owl.warmth': { kind: 'light', edge: 'safe', alpha: 0.8, every: [{ rate: 7, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.12, 0.04], life: [0.8, 1.6], speed: [0.2, 0.8], lift: 1, fall: -0.6, from: 3.6, y: [0.1, 0.6] } }] },
      'owl.phantom': { kind: 'plain', edge: 'soft', hide: true },
      'owl.quill': { kind: 'cold', edge: 'danger', lamp: { ink: 'ice', power: 5, range: 4, life: 1, y: 0.6 } },
    },
    shots: { 'owl.feather': { ink: 'ice', tail: 1.6, width: 0.22, y: 1.1, every: [{ rate: 16, puff: stars(1, { from: 0.1, speed: [0.1, 0.5], size: [0.16, 0.05], life: [0.3, 0.6], y: [0, 0.1] }) }] } },
    matter: { owl: 'ice' },
  }],
  sounds: {
    'windup.owl.dive': 'owl.dive.windup', 'touch.owl.dive': 'owl.dive', 'windup.owl.cross': 'owl.cross.windup', 'touch.owl.cross': 'owl.dive', 'windup.owl.feathers': 'owl.feathers.windup', 'touch.owl.feathers': 'owl.feathers', 'windup.owl.wing': 'owl.wing.windup', 'touch.owl.wing': 'owl.wing',
    'windup.owl.snuff': 'owl.snuff.windup', 'cue.owl.snuff': 'owl.snuff', 'cue.owl.storm': 'owl.snuff', 'cue.owl.clear': 'owl.clear', 'cue.owl.wake': 'owl.wake', 'cue.owl.mirrors': 'owl.mirrors', 'cue.owl.bump': 'owl.bump', 'cue.owl.stuck': 'owl.stuck', 'cue.owl.burst': 'owl.burst', 'cue.owl.melt': 'owl.melt',
    'prop.owl.mirror.open': 'owl.shatter', 'prop.owl.brazier.lit': 'owl.fire', 'prop.owl.brazier.idle': 'owl.hiss', 'phase.owl': 'owl.phase', 'voice.owl': 'owl.voice', 'kill.owl': 'owl.death',
  },
};
