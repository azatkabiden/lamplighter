// The Snuffer: look, effects and sound names. All cold: purple dark and teal. Warmth here only from lamps, the hero's lantern and at the end from Ignat himself.
import type { Effect, Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { line } from '../stump/roots.ts';
import { echo, snuffer } from './body.ts';
import { asleep } from './finale.ts';

const murk = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'shade', n, size: [size * 0.6, size * 1.5], life: [0.4, 0.9], speed: [1, 3.5], lift: 0.3, drag: 3, from: 0.5, y: [0.1, 1], ...o });
const wisps = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'gem', n, size: [0.18, 0.05], life: [0.5, 1.1], speed: [1, 3.5], lift: 0.6, from: 0.5, y: [0.4, 2], ...o });
const warm = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'light', n, size: [0.18, 0.05], life: [1, 2.2], speed: [0.8, 3], lift: 0.9, fall: -0.5, from: 0.6, y: [0.6, 2.4], ...o });
const stone = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.22, 0.12], life: [0.4, 0.8], speed: [3, 7], lift: 0.8, fall: 14, from: 0.8, y: [0.05, 0.3], spin: 1.4, ...o });
/** A flock of dark streams to him: a windup visible from afar. */
const gather = (n: number, over: number, o: Partial<Puff> = {}): Puff => murk(n, 0.24, { dir: 'in', from: 2.6, speed: [3, 5], lift: 0.05, over, y: [0.4, 1.8], ...o });
const slam = (r: number, o: Effect = {}): Effect => ({ puffs: [murk(14, 0.7, { from: r * 0.45, speed: [3, 8], y: [0.05, 0.4] }), stone(18), wisps(14, { speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'soot', size: [r * 0.7, r * 0.8], life: 2.6 }, { shape: 'ring', ink: 'gem', size: [0.8, r * 1.15], life: 0.4, band: 0.3 }], lamp: { ink: 'gem', power: 16, range: 9, life: 0.4, y: 1 }, ...o });

export const look: ViewContent = {
  mobs: { snuffer },
  zones: { 'snuffer.root': line, 'snuffer.echo': echo },
  shots: { 'snuffer.bolt': { model: 'boss/snuffer/orb', y: 1.15, scale: 1.25, spin: { how: 'roll', speed: 1.3 } } },
  props: { 'snuffer.asleep': asleep, 'snuffer.offer': { lamp: { at: [0, 0.9, 0], color: '#ffc98a', power: 7, range: 5, flicker: 0.2 } } },
  fx: [{
    effects: {
      'snuffer.wisp': { puffs: [murk(1, 0.3, { from: 0.5, speed: [0.3, 0.9], y: [0.02, 0.15], life: [0.5, 0.9] })] },
      'snuffer.trail': { puffs: [murk(3, 0.8, { from: 0.4, speed: [0.5, 1.6] }), wisps(1)] },
      'snuffer.breath': { puffs: [{ shape: 'puff', ink: 'mist', n: 3, size: [0.18, 0.5], life: [0.6, 1], speed: [0.4, 1], lift: 0.5, dir: 'along', cone: 0.4, from: 0.1, y: [1.5, 1.7] }] },
      // struck the floor with the pole: a ring went across the hall
      'snuffer.knock': { puffs: [murk(12, 0.5, { from: 0.9, speed: [2, 6], y: [0.05, 0.3] }), wisps(12)], marks: [{ shape: 'ring', ink: 'teal', size: [0.6, 8], life: 0.7, band: 0.18 }, { shape: 'ring', ink: 'gem', size: [0.5, 5.5], life: 0.7, delay: 0.14, band: 0.14 }], lamp: { ink: 'teal', power: 14, range: 10, life: 0.7, y: 1.8 } },
      'snuffer.shape': { puffs: [murk(11, 0.8, { from: 0.6, y: [0.2, 2.6], speed: [1.5, 4.5] }), wisps(14, { y: [0.4, 2.8] })], marks: [{ shape: 'swirl', ink: 'shade', size: [1.6, 3.4], life: 0.5, spin: 3, alpha: 0.7 }] },
      'snuffer.tired': { puffs: [murk(8, 0.5, { speed: [0.6, 1.6], y: [0.05, 0.3] }), { shape: 'star', ink: 'gold', n: 3, size: [0.42, 0.16], life: [0.5, 0.9], speed: [0.5, 1.4], lift: 1, from: 0.4, y: [2.2, 2.8], key: true }] },
      'snuffer.blind': { puffs: [{ shape: 'star', ink: 'gold', n: 8, size: [0.6, 0.2], life: [0.4, 0.9], speed: [1.5, 4], lift: 0.8, from: 0.5, y: [1.6, 2.6], key: true }, murk(26, 0.7, { dir: 'back', cone: 1.2, speed: [4, 9], y: [0.6, 2.4] }), warm(18)], marks: [{ shape: 'ring', ink: 'gold', size: [0.6, 4.4], life: 0.45, band: 0.3 }], lamp: { ink: 'gold', power: 22, range: 9, life: 0.7, y: 2 } },
      'snuffer.roll': { puffs: [murk(14, 0.8, { dir: 'back', cone: 0.8, speed: [2, 6] })] },
      // cap covered the fire
      'snuffer.snuff': { puffs: [murk(18, 0.7, { from: 0.3, y: [1.6, 2.6], speed: [1, 4] }), { shape: 'puff', ink: 'smoke', n: 10, size: [0.3, 0.9], life: [0.9, 1.7], speed: [0.3, 1], lift: 1, fall: -0.8, from: 0.2, y: [2, 2.6] }, { shape: 'mote', ink: 'ember', n: 10, size: [0.12, 0.04], life: [0.4, 0.9], speed: [1, 3], fall: 5, from: 0.2, y: [2, 2.5] }], marks: [{ shape: 'ring', ink: 'shade', size: [4.6, 0.6], life: 0.5, band: 0.3 }] },
      'snuffer.call': { puffs: [murk(20, 0.9, { from: 1.2 }), wisps(16)], marks: [{ shape: 'ring', ink: 'gem', size: [1, 6], life: 0.6, band: 0.2 }] },
      'phase.snuffer': { puffs: [gather(26, 1.4, { from: 5, speed: [4, 7] }), wisps(20, { dir: 'in', from: 4, speed: [3, 6], over: 1.4 })], lamp: { ink: 'gem', power: 9, range: 8, life: 1.6, y: 2.4 } },
      // strikes the floor, and light leaves the hall
      'snuffer.night': { puffs: [murk(44, 1.2, { from: 1.6, speed: [6, 15], y: [0.1, 1.6], life: [0.7, 1.4] }), wisps(40, { speed: [4, 10] }), stone(16)], marks: [{ shape: 'ring', ink: 'shade', size: [1.4, 16], life: 0.9, band: 0.8 }, { shape: 'ring', ink: 'gem', size: [1.2, 15], life: 0.8, band: 0.12 }, { shape: 'crack', ink: 'soot', size: [3.4, 3.8], life: 5 }], lamp: { ink: 'gem', power: 26, range: 15, life: 0.8, y: 2 } },
      // darkness returned to him, hall grey, memory burns on shoulders
      'snuffer.drink': { puffs: [murk(34, 1, { dir: 'in', from: 8, speed: [9, 14], life: [0.5, 0.8] }), wisps(40, { dir: 'in', from: 6, speed: [7, 11] })], marks: [{ shape: 'ring', ink: 'gem', size: [14, 1], life: 0.7, band: 0.4 }, { shape: 'swirl', ink: 'shade', size: [9, 4], life: 1.2, spin: 2.4, alpha: 0.7 }], lamp: { ink: 'gem', power: 28, range: 14, life: 1, y: 2.4 } },
      'snuffer.bump': slam(2.4),
      'windup.snuffer.combo': { puffs: [murk(6, 0.4, { over: 0.35, y: [0.8, 1.8] })] },
      'touch.snuffer.combo': { slashes: [{ ink: 'shade', inner: 0.25, r: 3, arc: 2, y: 1, sweep: 0.11, life: 0.36 }, { ink: 'teal', inner: 0.84, r: 3.05, arc: 2, y: 1.02, sweep: 0.11, life: 0.26 }], puffs: [murk(6, 0.4, { dir: 'along', cone: 1, from: 1.6, speed: [2, 5] })] },
      'snuffer.echo.strike': { slashes: [{ ink: 'gem', inner: 0.5, r: 3, arc: 2, y: 1, sweep: 0.12, life: 0.3 }], puffs: [murk(14, 0.7, { dir: 'along', cone: 1, from: 1.2 })] },
      'windup.snuffer.bolt': { puffs: [gather(16, 0.45, { from: 1.8, y: [1, 1.8] }), wisps(8, { dir: 'in', from: 1.6, speed: [2, 4], over: 0.45, y: [1, 1.8] })], lamp: { ink: 'gem', power: 11, range: 6, life: 0.6, y: 1.5 } },
      'touch.snuffer.bolt': { puffs: [murk(7, 0.4, { dir: 'along', cone: 0.5, speed: [4, 8], y: [0.9, 1.5] }), wisps(10, { dir: 'along', cone: 0.6, speed: [3, 7], y: [0.9, 1.5] })], lamp: { ink: 'gem', power: 15, range: 7, life: 0.3, y: 1.3 } },
      'end.snuffer.bolt': { puffs: [murk(10, 0.6, { from: 0.2, y: [0.8, 1.3] }), wisps(8, { from: 0.2, y: [0.8, 1.3] })] },
      'windup.snuffer.roll': { puffs: [murk(6, 0.5, { y: [0.05, 0.3] })] },
      'windup.snuffer.snuff': { puffs: [gather(10, 0.4)] },
      'touch.snuffer.snuff': { puffs: [murk(8, 0.5, { dir: 'along', cone: 0.5, y: [1.6, 2.4] })] },
      'windup.snuffer.roots': { puffs: [gather(18, 0.7)] }, 'touch.snuffer.roots': slam(2.4),
      'windup.snuffer.jump': { puffs: [gather(18, 0.4)] }, 'touch.snuffer.jump': slam(5),
      'windup.snuffer.burrow': { puffs: [stone(16, { over: 0.7, speed: [1.5, 4] }), murk(5, 0.5, { over: 0.7 })] }, 'touch.snuffer.burrow': slam(4),
      'windup.snuffer.dive': { puffs: [gather(20, 0.7)] }, 'touch.snuffer.dive': { puffs: [murk(24, 1, { dir: 'back', cone: 0.8, speed: [4, 10] }), wisps(16, { dir: 'back', cone: 0.7, speed: [3, 8] })], marks: [{ shape: 'ring', ink: 'gem', size: [1, 4], life: 0.35, band: 0.35 }] },

      // ───────────── End
      'snuffer.ask': { puffs: [murk(24, 0.9, { from: 0.8, speed: [0.8, 2.4], y: [0.05, 0.4], life: [0.8, 1.6] })], marks: [{ shape: 'pool', ink: 'warm', size: [1.4, 2.2], life: 3, alpha: 0.35 }] },
      'snuffer.offer': { puffs: [warm(40, { dir: 'in', from: 2.4, speed: [2, 4], over: 0.8, key: true })], lamp: { ink: 'light', power: 20, range: 9, life: 1.2, y: 1.8 } },
      'snuffer.peel': { puffs: [murk(3, 0.8, { from: 0.5, y: [0.4, 2.4], speed: [1.5, 4], fall: -2 }), warm(1)] },
      'snuffer.free': {
        puffs: [warm(70, { speed: [1.5, 7], from: 0.8, y: [0.4, 3], life: [1.4, 3], key: true }), murk(18, 0.9, { from: 0.8, y: [0.3, 2.6], speed: [4, 11], fall: -3, life: [0.6, 1.3] }), { shape: 'chip', ink: 'mist', n: 16, size: [0.2, 0.08], life: [0.5, 1], speed: [2, 5], fall: 12, from: 0.3, y: [2.1, 2.5], spin: 1.5 }],
        marks: [{ shape: 'ring', ink: 'gold', size: [0.8, 15], life: 1.4, band: 0.3 }, { shape: 'pool', ink: 'warm', size: [2, 4.8], life: 5.4, alpha: 0.5 }], rays: [{ style: 'pillar', ink: 'gold', width: 2.4, up: 12, life: 1.6 }], lamp: { ink: 'light', power: 38, range: 17, life: 2.6, y: 2.4 },
      },
      'snuffer.fade': { puffs: [murk(40, 1.2, { over: 0.9, y: [0.2, 2.2], fall: -2.5 }), wisps(30, { over: 0.9 })], marks: [{ shape: 'ring', ink: 'gem', size: [0.8, 6], life: 0.6, band: 0.25 }] },
      'kill.snuffer': { puffs: [] },
    },
    zones: {
      'snuffer.root': { kind: 'warn', edge: 'danger', every: [{ rate: 7, puff: stone(1, { speed: [0.5, 1.4], from: 0.2 }) }] },
      'snuffer.echo': { kind: 'dark', edge: 'danger', strike: 'snuffer.echo.strike' },
    },
    shots: { 'snuffer.bolt': { ink: 'shade', tail: 2, width: 0.4, y: 1.15, every: [{ rate: 26, puff: murk(1, 0.4, { from: 0.1, speed: [0.1, 0.5], y: [0, 0.1] }) }, { rate: 14, puff: wisps(1, { from: 0.15, y: [0, 0.1], speed: [0.2, 0.8] }) }] } },
    matter: { snuffer: 'rag' },
  }],
  sounds: {
    'windup.snuffer.combo': 'snuffer.combo.windup', 'touch.snuffer.combo': 'snuffer.combo', 'windup.snuffer.bolt': 'snuffer.bolt.windup', 'touch.snuffer.bolt': 'snuffer.bolt', 'end.snuffer.bolt': 'snuffer.bolt.end', 'windup.snuffer.snuff': 'snuffer.snuff.windup', 'cue.snuffer.snuff': 'snuffer.snuff',
    'windup.snuffer.roots': 'snuffer.roots.windup', 'touch.snuffer.roots': 'snuffer.roots', 'windup.snuffer.jump': 'snuffer.jump.windup', 'touch.snuffer.jump': 'snuffer.slam', 'windup.snuffer.burrow': 'snuffer.burrow.windup', 'touch.snuffer.burrow': 'snuffer.slam', 'windup.snuffer.dive': 'snuffer.dive.windup', 'touch.snuffer.dive': 'snuffer.dive', 'cue.snuffer.bump': 'snuffer.slam',
    'cue.snuffer.wake': 'snuffer.wake', 'cue.snuffer.tired': 'snuffer.tired', 'cue.snuffer.blind': 'snuffer.blind', 'cue.snuffer.roll': 'snuffer.roll', 'cue.snuffer.call': 'snuffer.call', 'cue.snuffer.dark': 'snuffer.dark', 'cue.snuffer.recall': 'snuffer.recall', 'cue.snuffer.ask': 'snuffer.ask', 'cue.snuffer.offer': 'snuffer.offer',
    'phase.snuffer': 'snuffer.phase', 'voice.snuffer': 'snuffer.voice', 'kill.snuffer': 'snuffer.death',
  },
};
