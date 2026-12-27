// Old Man Stump: look, effects and sound names.
import type { Effect, Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { asleep, stump, twin } from './body.ts';
import { line, wave } from './roots.ts';

const leaves = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'leaf', ink: 'leaf', n, size: [0.24, 0.16], life: [0.8, 1.7], speed: [1.5, 4.5], lift: 0.7, drag: 1.8, fall: 2.6, from: 1, y: [1.2, 3], spin: 0.8, ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.5], life: [0.4, 1], speed: [2, 5], lift: 0.15, drag: 3, y: [0.08, 0.3], ...o });
const chips = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'splinter', ink: 'wood', n, size: [0.3, 0.18], life: [0.5, 1], speed: [3, 8], lift: 0.65, fall: 13, y: [0.5, 1.8], spin: 1.6, ...o });
const clods = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'wood', n, size: [0.22, 0.14], life: [0.4, 0.8], speed: [2, 5], lift: 0.8, fall: 14, y: [0.05, 0.2], spin: 1.4, ...o });
const flames = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'flame', ink: 'fire', n, size: [0.55, 0.15], life: [0.35, 0.7], speed: [0.8, 2.4], lift: 1, fall: -2.5, from: 0.6, upright: true, ...o });
const embers = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'ember', n, size: [0.13, 0.04], life: [0.6, 1.3], speed: [1, 3], lift: 0.9, fall: -1, from: 0.6, y: [0, 0.4], ...o });
const thud = (r: number, o: Effect = {}): Effect => ({ ...o, puffs: [dust(20, 0.8, { from: 0.9 }), clods(16, { from: 1 }), leaves(8), ...(o.puffs ?? [])], marks: [{ shape: 'crack', ink: 'soot', size: [r * 0.9, r], life: 2.6 }, { shape: 'ring', ink: 'dust', size: [0.6, r * 1.4], life: 0.4, band: 0.3 }, ...(o.marks ?? [])] });

export const look: ViewContent = {
  mobs: {
    stump, 'stump.twin': twin,
    'stump.sprout': { model: 'boss/stump/sprout', tall: 2.1, death: 0.4, lamp: { at: [0, 1.7, 0.1], color: '#ffd27a', power: 5, range: 6 } },
  },
  zones: { 'stump.root': line, 'stump.wave': wave },
  shots: { 'stump.cone': { model: 'boss/stump/pinecone', scale: 1.05, y: 0.95, spin: { how: 'tumble', speed: 1.7 } } },
  props: { 'stump.asleep': asleep, 'stump.log': { parts: [{ model: 'boss/stump/log', states: ['broken'] }, { model: 'boss/stump/log-burnt', states: ['burnt'] }] } },
  fx: [{
    effects: {
      'stump.rise': { puffs: [dust(26, 0.9, { from: 1.3, over: 0.4 }), clods(26, { from: 1.4, over: 0.35, speed: [3, 7] }), leaves(10, { y: [0.2, 0.6] })], marks: [{ shape: 'crack', ink: 'soot', size: [3, 3.4], life: 4 }] },
      // roar: rings from mouth, leaves from trees
      'stump.roar': { puffs: [leaves(34, { from: 2, speed: [4, 9], y: [1.5, 3.4] }), dust(24, 0.9, { from: 1.4, speed: [4, 8] })], marks: [{ shape: 'ring', ink: 'teal', size: [1.4, 8], life: 0.6, band: 0.25 }, { shape: 'ring', ink: 'teal', size: [1.2, 6], life: 0.65, delay: 0.16, band: 0.16 }], lamp: { ink: 'teal', power: 18, range: 11, life: 0.8, y: 2.2 } },
      'stump.land': { puffs: [dust(16, 0.8, { from: 1 }), leaves(8)] },
      'stump.sit': { puffs: [dust(18, 0.8, { from: 1.2, speed: [1, 3] }), leaves(14, { y: [1.5, 3.2], speed: [0.6, 2] })] },
      'stump.step': { puffs: [dust(5, 0.55, { from: 1.4, speed: [0.6, 1.8] })] },
      'stump.trail': { puffs: [dust(5, 0.8, { dir: 'back', cone: 0.7 }), clods(4, { dir: 'back', cone: 0.8, from: 0.8 }), chips(2, { speed: [2, 5] }), leaves(2, { y: [0.3, 1.4] })] },
      'stump.burn': { puffs: [flames(2), embers(2)], lamp: { ink: 'fire', power: 7, range: 7, life: 0.3, y: 0.6 } },
      'stump.burst': { puffs: [chips(34, { y: [0.8, 2.8], from: 1 }), embers(34, { y: [0.8, 2.6], speed: [3, 7], from: 1 }), dust(24, 0.9, { from: 1.3, speed: [4, 8] }), leaves(24, { speed: [4, 8] })], marks: [{ shape: 'ring', ink: 'ember', size: [1.2, 7.5], life: 0.55, band: 0.24 }, { shape: 'crack', ink: 'soot', size: [3.8, 4.2], life: 5 }], lamp: { ink: 'fire', power: 30, range: 12, life: 0.8, y: 2 } },
      'stump.snore': { puffs: [leaves(2, { from: 0.2, y: [1.2, 1.5], speed: [0.3, 0.8], fall: 0.6 }), { shape: 'mote', ink: 'warm', n: 3, size: [0.12, 0.04], life: [1.2, 2], speed: [0.2, 0.5], lift: 1, fall: -0.3, from: 0.3, y: [1.2, 1.6] }] },
      // the common "phase" plays at the start while the old man writhes: own flame later
      'phase.stump': { puffs: [dust(14, 0.7, { from: 1.2 }), chips(8, { over: 1.4, y: [0.8, 2.6], speed: [1.5, 4] }), embers(26, { over: 1.5, y: [0.6, 2.6] })], lamp: { ink: 'ember', power: 10, range: 8, life: 1.6, y: 1.8 } },
      'stump.root.out': { puffs: [clods(1.6, { on: 'line', per: true, from: 0.5, speed: [2, 6] }), dust(1, 0.7, { on: 'line', per: true, from: 0.4, speed: [0.6, 2] })] },
      'windup.stump.roots': { puffs: [clods(10, { from: 1.6, over: 0.6, speed: [0.6, 1.6] })] },
      'touch.stump.roots': thud(2.6, { puffs: [chips(8)] }),
      'windup.stump.fist': { puffs: [clods(8, { from: 1.2, over: 0.7, speed: [0.6, 1.6] })] },
      'touch.stump.fist': { puffs: [clods(34, { from: 1.4, speed: [4, 9], lift: 0.9 }), dust(28, 1, { from: 1.2, speed: [3, 8] }), chips(16, { y: [0.1, 0.6] }), leaves(12, { y: [0.1, 0.6], speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'soot', size: [3.6, 4], life: 3.4 }, { shape: 'ring', ink: 'dust', size: [0.8, 5], life: 0.4, band: 0.35 }] },
      'touch.stump.cones': { puffs: [leaves(22, { dir: 'along', cone: 0.8, speed: [4, 9], y: [1.8, 2.8] }), chips(10, { dir: 'along', cone: 0.7, y: [1.6, 2.4] })] },
      'windup.stump.roll': { puffs: [dust(12, 0.7, { over: 0.9, from: 1.5, dir: 'out', speed: [1, 2.5] }), clods(12, { over: 0.9, from: 1.5, speed: [1, 3] })] },
      'touch.stump.roll': { puffs: [dust(24, 1, { dir: 'back', cone: 0.7, speed: [3, 7] }), clods(18, { dir: 'back', cone: 0.8, speed: [3, 7] })] },
      'touch.stump.ring': thud(4.2, { puffs: [chips(14)], lamp: { ink: 'ember', power: 14, range: 9, life: 0.4, y: 1 } }),
      'stump.crash': { puffs: [chips(44, { speed: [4, 11], y: [0.3, 1.8] }), dust(30, 1.1, { speed: [3, 9] }), leaves(26, { speed: [4, 9], y: [0.4, 2] }), { shape: 'star', ink: 'gold', n: 1, size: [2.6, 0.9], life: [0.18, 0.26], y: [1.4, 1.4], key: true }], marks: [{ shape: 'crack', ink: 'soot', size: [3, 3.4], life: 5 }, { shape: 'ring', ink: 'gold', size: [0.8, 5], life: 0.4, band: 0.22 }] },
      'stump.bump': { puffs: [dust(24, 0.9), chips(12), leaves(18, { y: [1, 3] })], marks: [{ shape: 'crack', ink: 'soot', size: [2, 2.3], life: 3 }] },
      'stump.hide': { puffs: [dust(22, 1, { from: 0.8 }), { shape: 'puff', ink: 'shade', n: 14, size: [0.8, 1.6], life: [0.5, 1], speed: [1, 3], from: 0.8, y: [0.4, 2.4] }, leaves(8)] },
      'stump.call': { puffs: [leaves(12, { speed: [3, 6] })], marks: [{ shape: 'ring', ink: 'teal', size: [1.2, 5.5], life: 0.5, band: 0.2 }] },
      'end.stump.cone': { puffs: [{ shape: 'splinter', ink: 'wood', n: 7, size: [0.2, 0.12], life: [0.3, 0.6], speed: [2, 5], lift: 0.5, fall: 10, spin: 1.5 }] },
      'prop.stump.log.burnt': { puffs: [flames(26, { from: 1.4, y: [0.2, 0.8], size: [0.9, 0.2] }), embers(20, { from: 1.2 })], lamp: { ink: 'fire', power: 24, range: 10, life: 0.8, y: 1 } },
      'kill.stump.twin': { puffs: [{ shape: 'puff', ink: 'shade', n: 26, size: [0.9, 1.8], life: [0.5, 1], speed: [1, 4], from: 0.8, y: [0.3, 2.8] }, { shape: 'mote', ink: 'teal', n: 14, size: [0.16, 0.05], life: [0.5, 1], speed: [1, 3], lift: 0.8, from: 0.6, y: [0.8, 2.4] }] },
      // anger leaves as light: a golden pillar, pollen and leaves settle slowly
      'kill.stump': {
        puffs: [{ shape: 'mote', ink: 'light', n: 46, size: [0.2, 0.05], life: [1.4, 3], speed: [0.8, 3], lift: 0.9, fall: -0.5, from: 1.2, y: [0.4, 3], over: 2.4, key: true }, { shape: 'puff', ink: 'shade', n: 9, size: [0.4, 0.9], life: [0.6, 1.1], speed: [2, 5], from: 0.8, y: [0.8, 2.6] }, leaves(40, { over: 2.6, y: [2.5, 4.5], speed: [0.6, 2.6], fall: 1.2, life: [1.4, 2.6] }), dust(20, 0.9, { from: 1.2 })],
        marks: [{ shape: 'ring', ink: 'gold', size: [1, 10], life: 1.1, band: 0.3 }, { shape: 'pool', ink: 'warm', size: [2, 5], life: 3.4, alpha: 0.5 }],
        rays: [{ style: 'pillar', ink: 'gold', width: 3.4, up: 11, life: 2.2, delay: 0.1 }], lamp: { ink: 'gold', power: 34, range: 15, life: 2.8, y: 2.6 },
      },
    },
    zones: {
      'stump.root': { kind: 'warn', edge: 'danger', every: [{ rate: 7, puff: clods(1, { speed: [0.5, 1.4] }) }] },
      'stump.wave': { kind: 'warn', edge: 'danger', every: [{ rate: 26, puff: clods(1, { speed: [1, 3] }) }] },
    },
    shots: { 'stump.cone': { ink: 'wood', tail: 1.1, width: 0.24, y: 0.95, every: [{ rate: 9, puff: { shape: 'leaf', ink: 'leaf', n: 1, size: [0.13, 0.08], life: [0.3, 0.6], speed: [0.2, 0.7], fall: 2 } }] } },
    auras: { 'stump.sprout': { every: [{ rate: 9, puff: { shape: 'mote', ink: 'light', n: 1, size: [0.14, 0.04], life: [0.6, 1.1], speed: [0.4, 1], lift: 1, fall: -0.8, from: 0.5, y: [0.3, 1.6] } }], mark: { shape: 'medal', ink: 'gold', size: 1.5, spin: 0.6, alpha: 0.7 } } },
    props: { 'stump.log.burnt': { every: [{ rate: 7, puff: { shape: 'puff', ink: 'smoke', n: 1, size: [0.4, 1], life: [0.9, 1.6], speed: [0.4, 0.9], lift: 1, fall: -0.6, from: 1, y: [0.5, 0.9] } }] } },
    matter: { stump: 'bark', 'stump.twin': 'bark', 'stump.sprout': 'bark' },
  }],
  sounds: {
    'windup.stump.roots': 'stump.roots.windup', 'touch.stump.roots': 'stump.roots', 'windup.stump.fist': 'stump.fist.windup', 'cue.stump.fist': 'stump.fist', 'windup.stump.cones': 'stump.cones.windup', 'touch.stump.cones': 'stump.cones',
    'windup.stump.roll': 'stump.roll.windup', 'touch.stump.roll': 'stump.roll', 'windup.stump.ring': 'stump.ring.windup', 'touch.stump.ring': 'stump.ring', 'end.stump.cone': 'stump.cone.end',
    'cue.stump.crash': 'stump.crash', 'cue.stump.bump': 'stump.bump', 'cue.stump.hide': 'stump.hide', 'cue.stump.call': 'stump.call', 'cue.stump.wake': 'stump.wake', 'cue.stump.sprout': 'stump.sprout',
    'phase.stump': 'stump.phase', 'voice.stump': 'stump.voice', 'kill.stump': 'stump.death', 'kill.stump.twin': 'stump.hide', 'kill.stump.sprout': 'stump.sprout', 'prop.stump.log.burnt': 'stump.fire',
  },
};
