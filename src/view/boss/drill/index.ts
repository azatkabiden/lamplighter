// Blind Drill: look, effects and sound names.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { asleep, drill } from './body.ts';
import { fault, lie, rock } from './rubble.ts';

const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.8], life: [0.6, 1.3], speed: [2, 5], lift: 0.3, drag: 3, from: 1, y: [0.1, 0.4], ...o });
const stones = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.3, 0.16], life: [0.5, 1], speed: [3, 8], lift: 0.85, fall: 14, from: 1, y: [0.05, 0.3], spin: 1.4, ...o });
const soil = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'dab', ink: 'soot', n, size: [0.28, 0.14], life: [0.4, 0.9], speed: [2, 6], lift: 0.8, fall: 13, from: 1, y: [0.05, 0.2], ...o });
const glass = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'gem', n, size: [0.24, 0.1], life: [0.6, 1.2], speed: [3, 8], lift: 0.8, fall: 11, from: 0.8, y: [0.4, 2], spin: 1.6, ...o });
const beams = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'light', n, size: [0.16, 0.05], life: [0.6, 1.4], speed: [1, 4], lift: 0.8, fall: -0.6, from: 1, y: [0.6, 2.2], ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'streak', ink: 'ember', n, size: [0.22, 0.06], life: [0.25, 0.6], speed: [4, 10], lift: 0.6, fall: 10, from: 0.4, y: [0.3, 1.4], stretch: 0.5, ...o });
const stars = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'star', ink: 'gold', n, size: [0.6, 0.3], life: [0.6, 1.1], speed: [1, 3], lift: 0.9, from: 1, y: [2.2, 2.8], key: true, ...o });

export const look: ViewContent = {
  mobs: { drill },
  zones: { 'drill.fault': fault, 'drill.rock': rock, 'drill.lie': lie },
  props: { 'drill.asleep': asleep },
  fx: [{
    effects: {
      'drill.in': { puffs: [stones(22, { from: 1.4 }), soil(26, { from: 1.4 }), dust(18, 1, { from: 1.4 })], marks: [{ shape: 'crack', ink: 'soot', size: [2.6, 3], life: 4, turn: 'any' }, { shape: 'ring', ink: 'dust', size: [3.4, 1.4], life: 0.35, band: 0.3 }] },
      'drill.out': { puffs: [stones(34, { from: 1.5, speed: [5, 11] }), soil(30, { from: 1.5, speed: [4, 9] }), dust(22, 1.2, { from: 1.4, speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'soot', size: [3, 3.6], life: 4, turn: 'any' }, { shape: 'ring', ink: 'dust', size: [1.2, 5], life: 0.4, band: 0.35 }] },
      'drill.trail': { puffs: [soil(5, { from: 0.9, speed: [1, 3] }), stones(2, { from: 0.9, speed: [1.5, 3.5], size: [0.2, 0.1] }), dust(2, 0.6, { from: 0.8, speed: [0.4, 1.2] })], marks: [{ shape: 'crack', ink: 'soot', size: [0.9, 1.1], life: 2.4, turn: 'any', alpha: 0.7 }] },
      'drill.stir': { puffs: [stones(4, { from: 1.1, speed: [2, 5], size: [0.2, 0.1] }), soil(4, { from: 1.1, speed: [1, 3.5] })] },
      'drill.plough': { puffs: [stones(6, { dir: 'back', cone: 1, from: 1.6, speed: [4, 9] }), glass(4, { dir: 'back', cone: 1.2, from: 1.2, y: [0.1, 0.8] }), dust(3, 1, { dir: 'back', cone: 0.8, from: 1.4 })] },
      'drill.step': { puffs: [dust(3, 0.5, { from: 1.8, speed: [0.5, 1.5] }), soil(2, { from: 1.8, speed: [1, 2] })] },
      // "Shh!": everything around freezes, a ring of silence closes on its nose
      'drill.hush': { puffs: [dust(20, 0.5, { dir: 'in', from: 6, speed: [2, 4], life: [0.8, 1.4] }), beams(14, { dir: 'along', cone: 0.5, speed: [1, 3], y: [1.4, 2] })], marks: [{ shape: 'ring', ink: 'warm', size: [8, 1.6], life: 0.9, band: 0.2 }], lamp: { ink: 'warm', power: 18, range: 11, life: 1, y: 1.8 } },
      'phase.drill': { puffs: [dust(20, 0.7, { over: 1.4, from: 1.6, speed: [0.6, 2] }), glass(12, { over: 1.4, speed: [1, 3] })], lamp: { ink: 'gem', power: 12, range: 9, life: 1.6, y: 2 } },
      'drill.burst': { puffs: [glass(56, { speed: [5, 12], y: [1.4, 2.6] }), beams(40, { ink: 'gem', speed: [3, 9] }), stones(26, { from: 1.6 }), dust(18, 1.2, { from: 1.6 })], marks: [{ shape: 'ring', ink: 'gem', size: [1.4, 9], life: 0.6, band: 0.3 }, { shape: 'crack', ink: 'gem', size: [3.4, 4], life: 2.4 }], rays: [{ style: 'pillar', ink: 'gem', width: 2.4, up: 8, life: 0.8 }], lamp: { ink: 'gem', power: 34, range: 14, life: 1, y: 2.2 } },
      'windup.drill.dig': { puffs: [soil(12, { over: 0.4, from: 1.6 }), stones(8, { over: 0.4, from: 1.6 })] },
      'touch.drill.dig': { puffs: [dust(8, 0.8)] },
      'windup.drill.surface': { puffs: [stones(20, { over: 0.85, from: 2, speed: [1.5, 4], size: [0.2, 0.1] }), dust(8, 0.6, { over: 0.8, from: 2 })], marks: [{ shape: 'crack', ink: 'soot', size: [1.4, 3], life: 1.2, turn: 'any' }] },
      'touch.drill.surface': { puffs: [stones(30, { from: 2, speed: [6, 13] }), dust(24, 1.4, { from: 2, speed: [4, 8] }), { shape: 'splinter', ink: 'stone', n: 14, size: [0.7, 0.3], life: [0.4, 0.8], speed: [5, 10], lift: 0.7, fall: 14, from: 1.4, y: [0.1, 0.4] }], marks: [{ shape: 'ring', ink: 'sand', size: [1.4, 5.4], life: 0.35, band: 0.45 }], lamp: { ink: 'warm', power: 14, range: 9, life: 0.35, y: 1 } },
      'windup.drill.claws': { puffs: [dust(6, 0.5, { over: 0.4, from: 1.8, speed: [0.5, 1.4] })] },
      'touch.drill.claws': { puffs: [stones(22, { dir: 'along', cone: 1, from: 2.2, speed: [5, 11], lift: 0.4 }), sparks(18, { dir: 'along', cone: 1, from: 2.2, y: [0.1, 0.5], lift: 0.3 }), dust(10, 0.8, { dir: 'along', cone: 1, from: 2 })], slashes: [{ ink: 'sand', r: 3.6, inner: 1.8, arc: 2.6, y: 0.7, sweep: 0.12, life: 0.3 }] },
      // slams paws: debris falls from above, even before the rocks
      'windup.drill.rocks': { puffs: [stones(18, { over: 0.8, from: 6, y: [6, 8], speed: [0.2, 0.8], lift: 0, fall: 12, size: [0.2, 0.12], life: [0.8, 1.1] }), dust(10, 0.8, { over: 0.7, from: 2 })], marks: [{ shape: 'ring', ink: 'sand', size: [1.6, 5], life: 0.45, delay: 0.3, band: 0.25 }] },
      'touch.drill.rocks': { puffs: [dust(12, 1, { from: 2 }), stones(12, { from: 2 })], marks: [{ shape: 'ring', ink: 'sand', size: [1.6, 6], life: 0.45, band: 0.3 }, { shape: 'crack', ink: 'soot', size: [2.8, 3.2], life: 3 }] },
      'drill.rock': { puffs: [stones(16, { from: 0.5, speed: [3, 8] }), glass(6, { from: 0.4, y: [0.1, 0.5] }), dust(9, 0.9, { from: 0.6 })], marks: [{ shape: 'crack', ink: 'soot', size: [1.7, 2], life: 4, turn: 'any' }, { shape: 'ring', ink: 'sand', size: [0.6, 2.3], life: 0.3, band: 0.25 }] },
      'windup.drill.rush': { puffs: [glass(10, { over: 0.7, from: 1.2, y: [0.05, 0.3], speed: [1, 3] })] },
      'touch.drill.rush': { puffs: [glass(28, { dir: 'along', cone: 0.8, speed: [6, 13], y: [0.2, 1.2] }), stones(20, { from: 1.4 })], lamp: { ink: 'gem', power: 22, range: 12, life: 0.6, y: 1 } },
      'drill.hark': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [1.4, 0.5], life: [0.4, 0.5], y: [3, 3.1], key: true }], marks: [{ shape: 'ring', ink: 'gold', size: [5, 1.6], life: 0.5, band: 0.2 }] },
      'windup.drill.bell': { puffs: [soil(18, { over: 0.7, dir: 'back', cone: 0.6, from: 1, speed: [3, 7] }), dust(8, 0.8, { over: 0.7, dir: 'back', cone: 0.6 })] },
      'touch.drill.bell': { puffs: [dust(20, 1.2, { dir: 'back', cone: 0.8 }), stones(18, { dir: 'back', cone: 0.8 })] },
      'drill.ring': { puffs: [sparks(10, { y: [1.8, 2.4] })], marks: [{ shape: 'ring', ink: 'gold', size: [0.8, 9], life: 0.8, band: 0.22 }, { shape: 'ring', ink: 'gold', size: [0.8, 9], life: 0.8, delay: 0.2, band: 0.14 }], lamp: { ink: 'gold', power: 14, range: 9, life: 0.6, y: 2 } },
      'drill.crash': { puffs: [sparks(50, { speed: [6, 14], y: [0.6, 2.4] }), stones(30, { speed: [5, 11] }), dust(26, 1.4, { speed: [3, 8] }), { shape: 'star', ink: 'gold', n: 1, size: [3.4, 1.2], life: [0.2, 0.3], y: [1.8, 1.8], key: true }, stars(6)], marks: [{ shape: 'ring', ink: 'gold', size: [1, 13], life: 0.9, band: 0.4 }, { shape: 'ring', ink: 'gold', size: [1, 13], life: 0.9, delay: 0.22, band: 0.25 }, { shape: 'crack', ink: 'soot', size: [3.6, 4.2], life: 5 }], lamp: { ink: 'gold', power: 38, range: 15, life: 0.9, y: 2 } },
      'drill.bump': { puffs: [stones(26, { speed: [4, 10] }), dust(18, 1.2), stars(3)], marks: [{ shape: 'crack', ink: 'soot', size: [2.4, 2.8], life: 4 }] },
      'drill.gloom': { puffs: [{ shape: 'puff', ink: 'shade', n: 16, size: [0.4, 1.4], life: [0.7, 1.3], dir: 'in', from: 2.4, speed: [2, 4], y: [0.3, 1.6] }, glass(5, { from: 0.3, speed: [1, 2.5] })], marks: [{ shape: 'ring', ink: 'gem', size: [4, 0.5], life: 0.5, band: 0.2 }] },
      'drill.call': { puffs: [stones(14, { from: 2, speed: [2, 5] }), dust(8, 0.7, { from: 2 })], marks: [0, 0.28, 0.56].map((delay) => ({ shape: 'ring' as const, ink: 'gem' as const, size: [1.4, 6] as const, life: 0.5, delay, band: 0.18 })) },
      // crystals crumbled off its back
      'drill.shed': { puffs: [glass(70, { from: 1.2, speed: [2, 7], y: [0.4, 1], life: [0.9, 1.8] }), beams(24, { ink: 'gem', over: 0.8 })], lamp: { ink: 'gem', power: 16, range: 10, life: 0.8, y: 2 } },
      'drill.sneeze': { puffs: [dust(16, 1, { from: 1.8, speed: [2, 5] }), dust(18, 0.6, { dir: 'along', cone: 0.5, delay: 1.2, from: 2.4, speed: [4, 9], y: [0.6, 1.2] }), stones(10, { from: 1.8 })] },
      'drill.snore': { puffs: [dust(4, 0.3, { dir: 'along', cone: 0.5, speed: [0.5, 1.2], from: 0.2, y: [0.2, 0.5] }), { shape: 'feather', ink: 'gold', n: 1, size: [0.16, 0.12], life: [1.6, 2.4], speed: [0.1, 0.4], lift: 0.5, fall: 0.5, from: 0.5, y: [2.4, 2.7] }, beams(3, { from: 0.8, speed: [0.1, 0.4], y: [1, 2.4], life: [1.6, 2.6] })] },
      'kill.drill': {
        puffs: [beams(50, { over: 2.6, life: [1.6, 3.2], from: 1.4, speed: [0.6, 2.6], key: true }), { shape: 'puff', ink: 'shade', n: 10, size: [0.5, 1.1], life: [0.6, 1.1], speed: [2, 5], from: 1, y: [0.6, 2] }, stones(16, { from: 1.8 })],
        marks: [{ shape: 'ring', ink: 'gold', size: [1, 12], life: 1.2, band: 0.3 }, { shape: 'pool', ink: 'warm', size: [2, 6], life: 3.6, alpha: 0.5 }],
        rays: [{ style: 'pillar', ink: 'gold', width: 3.2, up: 12, life: 2.4, delay: 0.9 }], lamp: { ink: 'gold', power: 36, range: 16, life: 3, y: 2.6 },
      },
    },
    auras: Object.fromEntries(['dig', 'rocks', 'rush', 'bell'].map((k) => [`windup.drill.${k}`, {}])),
    zones: {
      'drill.fault': { kind: 'warn', edge: 'danger', lamp: { ink: 'gem', power: 9, range: 7, life: 1, y: 0.6 } },
      'drill.rock': { kind: 'warn', edge: 'danger', every: [{ rate: 10, puff: { shape: 'chip', ink: 'stone', n: 1, size: [0.14, 0.08], life: [0.5, 0.7], speed: [0, 0.3], lift: 0, fall: 14, from: 0.8, y: [4, 5] } }] },
      'drill.lie': { kind: 'plain', edge: 'soft', hide: true },
    },
  }],
  sounds: {
    'windup.drill.dig': 'drill.dig.windup', 'touch.drill.dig': 'drill.dig', 'windup.drill.surface': 'drill.surface.windup', 'touch.drill.surface': 'drill.surface', 'windup.drill.claws': 'drill.claws.windup', 'touch.drill.claws': 'drill.claws',
    'windup.drill.rocks': 'drill.rocks.windup', 'touch.drill.rocks': 'drill.bump', 'windup.drill.rush': 'drill.rush.windup', 'touch.drill.rush': 'drill.rush', 'windup.drill.bell': 'drill.bell.windup', 'touch.drill.bell': 'drill.rush',
    'cue.drill.wake': 'drill.wake', 'cue.drill.ring': 'drill.ring', 'cue.drill.hark': 'drill.hark', 'cue.drill.crash': 'drill.crash', 'cue.drill.bump': 'drill.bump', 'cue.drill.rock': 'drill.rock', 'cue.drill.gloom': 'drill.gloom', 'cue.drill.call': 'drill.call',
    'phase.drill': 'drill.phase', 'voice.drill': 'drill.voice', 'kill.drill': 'drill.death',
  },
};
