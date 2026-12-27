// City: Shade, Mannequin, Lampthief, guardians Street Sweeper and the Twins.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { twinsKind } from './twins.ts';
import { sweeperKind } from './sweeper.ts';
import { lampthiefKind } from './lampthief.ts';
import { mannequinKind } from './mannequin.ts';
import { shadeKind } from './shade.ts';

const smoke = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'shade', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.8], speed: [1, 3], lift: 0.25, drag: 3, y: [0.05, 0.4], ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => smoke(n, size, { ink: 'dust', ...o });
const chips = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.18, 0.08], life: [0.3, 0.65], speed: [2.5, 5.5], lift: 0.7, fall: 12, from: 0.3, y: [0.1, 0.3], spin: 2, ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'gold', n, size: [0.16, 0.05], life: [0.25, 0.55], speed: [1.5, 4], lift: 0.6, fall: 6, y: [0.6, 1.4], ...o });
/** Darkness puffs over the square: a stroke per meter per second is enough, the zone holds the drawing. */
const murk = (rate: number): { rate: number; perArea: boolean; puff: Puff } => ({ rate, perArea: true, puff: smoke(1, 0.7, { life: [0.9, 1.6], speed: [0.2, 0.7], lift: 0.5, y: [0.1, 0.8] }) });

export const look: ViewContent = {
  mobs: {
    shade: { model: 'mobs/city/shade', elite: 'mobs/city/shade-elite', kind: shadeKind, tall: 2.1, death: 0.9 },
    mannequin: { model: 'mobs/city/mannequin', elite: 'mobs/city/mannequin-elite', kind: mannequinKind, tall: 2.7, death: 1.3 },
    lampthief: { model: 'mobs/city/lampthief', elite: 'mobs/city/lampthief-elite', kind: lampthiefKind, tall: 2.4, death: 1.1 },
    sweeper: { model: 'mobs/city/sweeper', kind: sweeperKind, tall: 3, death: 2.4 },
    twins: { model: 'mobs/city/twins', kind: twinsKind, tall: 2.9, death: 2.2 },
  },
  fx: [{
    effects: {
      'touch.shade.strike': { slashes: [{ ink: 'shock', inner: 0.55, r: 1.9, arc: 1.75, tilt: 0.25, y: 0.9, sweep: 0.08, life: 0.2 }], puffs: [smoke(6, 0.4, { dir: 'along', cone: 0.8 })] },
      // marker: it will rise here. Smoke curls the whole windup
      'shade.mark': { puffs: [smoke(9, 0.5, { life: [0.75, 0.9], speed: [0.2, 0.7], from: 0.35 }), smoke(5, 0.4, { delay: 0.35, fall: -2, speed: [0.3, 0.8] })], marks: [{ shape: 'swirl', ink: 'shade', size: [0.5, 1.1], life: 0.9, alpha: 0.95 }] },
      'touch.shade.blink': { slashes: [{ ink: 'shock', kind: 'thrust', r: 3.6, y: 0.9, sweep: 0.07, life: 0.22 }], puffs: [smoke(12, 0.5, { from: 0.4 }), smoke(8, 0.4, { dir: 'along', cone: 0.4, speed: [4, 8] })] },
      'shade.roll': { puffs: [smoke(12, 0.55, { from: 0.4 })] },
      'shade.fade': { puffs: [{ shape: 'star', ink: 'light', n: 3, size: [0.4, 0.1], life: [0.25, 0.4], speed: [0.5, 1.4], y: [1.2, 1.8] }, smoke(9, 0.45, { fall: -1.5, y: [0.6, 1.6] })] },
      'touch.mannequin.slam': { puffs: [chips(14, { speed: [3, 6.5] }), dust(12, 0.65), chips(4, { ink: 'wood' })], marks: [{ shape: 'crack', ink: 'soot', size: [1.1, 1.6], life: 1.4, turn: 'any', alpha: 0.75 }, { shape: 'ring', ink: 'sand', size: [0.5, 2.3], life: 0.25, band: 0.2 }] },
      'touch.mannequin.spin': { slashes: [{ ink: 'light', inner: 0.7, r: 2.6, arc: 5.9, y: 1.5, sweep: 0.16, life: 0.3 }], puffs: [dust(16, 0.6, { from: 0.8, speed: [3, 6] }), chips(6, { ink: 'wood', speed: [3, 6] })], marks: [{ shape: 'ring', ink: 'sand', size: [0.8, 2.6], life: 0.28, band: 0.2 }] },
      // hinge click: you see it was caught
      'mannequin.freeze': { puffs: [{ shape: 'star', ink: 'shock', n: 1, size: [0.9, 0.2], life: [0.16, 0.22], y: [1.9, 1.9], key: true }, dust(5, 0.3)] },
      'mannequin.wake': { puffs: [chips(5, { ink: 'wood', size: [0.12, 0.05], y: [1.2, 1.8], speed: [1, 2.5] })] },
      'touch.lampthief.strike': { slashes: [{ ink: 'gold', inner: 0.6, r: 1.8, arc: 1.6, y: 0.5, sweep: 0.07, life: 0.17 }], puffs: [dust(5, 0.35, { dir: 'along', cone: 0.7 })] },
      // glass, sparks and a dark stain at the hit spot
      'touch.lampthief.toss': { puffs: [smoke(16, 0.75, { speed: [2, 5] }), chips(10, { ink: 'shock', speed: [2.5, 5] }), sparks(8, { y: [0.1, 0.5] })], marks: [{ shape: 'splash', ink: 'shade', size: [0.9, 1.7], life: 1.1, turn: 'any', alpha: 0.85 }, { shape: 'ring', ink: 'shade', size: [0.5, 1.9], life: 0.3, band: 0.22 }] },
      'lampthief.out': { puffs: [smoke(12, 0.5, { fall: -2, speed: [0.4, 1.4], y: [0.8, 1.8] }), sparks(12)], marks: [{ shape: 'ring', ink: 'shade', size: [0.4, 2.2], life: 0.5, band: 0.25 }] },
      'touch.sweeper.sweep': { slashes: [{ ink: 'shade', inner: 0.3, r: 5.8, arc: 2.79, y: 0.5, sweep: 0.2, life: 0.42 }, { ink: 'shock', inner: 0.88, r: 6, arc: 2.79, y: 0.45, sweep: 0.2, life: 0.32 }], puffs: [smoke(30, 0.9, { on: 'sector', speed: [2, 5], dir: 'along', cone: 0.6 }), dust(14, 0.6, { dir: 'along', cone: 1.2, speed: [3, 7] })] },
      'sweeper.dark': { puffs: [{ shape: 'leaf', ink: 'soot', n: 14, size: [0.22, 0.1], life: [0.6, 1.2], speed: [2.5, 6], dir: 'along', cone: 1.3, lift: 0.35, fall: 3, spin: 1.5, from: 1.5, y: [0.2, 0.8] }] },
      'touch.twins.pincer': { slashes: [{ ink: 'light', inner: 0.6, r: 2.7, arc: 2.6, tilt: 0.2, y: 0.9, sweep: 0.07, life: 0.2 }, { ink: 'light', inner: 0.6, r: 2.7, arc: 2.6, dir: -1, tilt: -0.2, y: 0.9, sweep: 0.07, life: 0.2 }], puffs: [{ shape: 'star', ink: 'light', n: 1, size: [1.5, 0.3], life: [0.14, 0.2], y: [1, 1], key: true }, sparks(16, { speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'soot', size: [0.9, 1.3], life: 1.2, turn: 'any', alpha: 0.7 }] },
    },
    zones: {
      // darkness around the Lampthief moves with it, without a danger outline: it doesn't hit
      'lampthief.dark': { kind: 'dark', edge: 'soft', alpha: 0.75, priority: 2, every: [murk(0.12)] },
      'sweeper.dark': { kind: 'dark', edge: 'soft', priority: 2, every: [murk(0.3)] },
    },
    throws: { 'lampthief.toss': { ink: 'shade', head: 'dab', size: 0.55, spin: 5, arc: 1.6, every: [{ rate: 34, puff: smoke(1, 0.35, { life: [0.3, 0.5], speed: [0.1, 0.4] }) }, { rate: 14, puff: sparks(1, { speed: [0.3, 1] }) }] } },
    matter: { sweeper: 'rag', twins: 'metal' },
  }],
  sounds: {
    'windup.shade.strike': 'shade.windup', 'touch.shade.strike': 'shade.strike', 'windup.shade.blink': 'shade.sink', 'touch.shade.blink': 'shade.stab', 'cue.shade.mark': 'shade.mark', 'cue.shade.roll': 'shade.roll', 'cue.shade.fade': 'shade.fade', 'voice.shade': 'shade.voice', 'kill.shade': 'shade.death',
    'windup.mannequin.slam': 'mannequin.windup', 'touch.mannequin.slam': 'mannequin.slam', 'windup.mannequin.spin': 'mannequin.coil', 'touch.mannequin.spin': 'mannequin.spin', 'cue.mannequin.freeze': 'mannequin.freeze', 'cue.mannequin.wake': 'mannequin.wake', 'voice.mannequin': 'mannequin.voice', 'kill.mannequin': 'mannequin.death',
    'windup.lampthief.strike': 'lampthief.windup', 'touch.lampthief.strike': 'lampthief.strike', 'windup.lampthief.toss': 'lampthief.whirl', 'touch.lampthief.toss': 'lampthief.crash', 'windup.lampthief.snuff': 'lampthief.breath', 'cue.lampthief.out': 'lampthief.out', 'voice.lampthief': 'lampthief.voice', 'kill.lampthief': 'lampthief.death',
    'windup.sweeper.sweep': 'sweeper.windup', 'touch.sweeper.sweep': 'sweeper.sweep', 'cue.sweeper.dark': 'sweeper.dark', 'voice.sweeper': 'sweeper.voice', 'kill.sweeper': 'sweeper.death',
    'windup.twins.pincer': 'twins.open', 'touch.twins.pincer': 'twins.snip', 'voice.twins': 'twins.voice', 'kill.twins': 'twins.death',
  },
};
