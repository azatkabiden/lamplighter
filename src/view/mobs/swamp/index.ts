// Marshes: Drowner, Tadpole, Rotling, guardians Pool Lurker and Bellringer.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { rotlingKind } from './rotling.ts';
import { tadpoleKind } from './tadpole.ts';
import { lurkerKind } from './lurker.ts';
import { drownerKind } from './drowner.ts';
import { bellringerKind } from './bellringer.ts';

const drops = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'drop', ink: 'teal', n, size: [0.16, 0.06], life: [0.3, 0.6], speed: [2, 4.5], lift: 0.6, fall: 10, from: 0.3, y: [0.15, 0.5], stretch: 0.12, ...o });
const mud = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.7], speed: [1.5, 4], lift: 0.15, drag: 3.2, y: [0.05, 0.2], ...o });
const goo = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'slime', n, size: [0.3, 0.75], life: [0.3, 0.55], speed: [1.2, 2.8], drag: 3, y: [0.05, 0.3], spin: 0.1, ...o });
const bubbles = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'bubble', ink: 'poison', n, size: [0.1, 0.3], life: [0.3, 0.6], speed: [0.2, 0.5], lift: 1, from: 0.3, y: [0.1, 0.3], ...o });

export const look: ViewContent = {
  mobs: {
    drowner: { model: 'mobs/swamp/drowner', elite: 'mobs/swamp/drowner-elite', kind: drownerKind, tall: 1.7, death: 0.9 },
    tadpole: { model: 'mobs/swamp/tadpole', elite: 'mobs/swamp/tadpole-elite', kind: tadpoleKind, tall: 0.8, death: 0.7 },
    rotling: { model: 'mobs/swamp/rotling', elite: 'mobs/swamp/rotling-elite', kind: rotlingKind, tall: 1.7, death: 0.85 },
    lurker: { model: 'mobs/swamp/lurker', kind: lurkerKind, tall: 3.2, death: 2.4 },
    bellringer: { model: 'mobs/swamp/bellringer', kind: bellringerKind, tall: 3.1, death: 2.4 },
  },
  // sim needs the prop so the puddle can be set alight; the zone draws it
  props: { 'rotling.pool': {} },
  fx: [{
    effects: {
      'touch.drowner.grab': { aim: 'face', puffs: [drops(3, { on: 'line', per: true, from: 0 }), mud(6, 0.35)] },
      // wall of spray in an arc before it
      'touch.drowner.wave': { slashes: [{ ink: 'teal', inner: 0.6, r: 3.2, arc: 2.1, sweep: 0.14, life: 0.28, y: 0.4 }], puffs: [drops(22, { dir: 'along', cone: 1, speed: [4, 8], from: 0.8, size: [0.2, 0.07] }), { shape: 'puff', ink: 'teal', n: 9, size: [0.35, 0.9], life: [0.25, 0.5], speed: [4, 6.5], dir: 'along', cone: 0.9, drag: 3.5, from: 0.8, y: [0.1, 0.5] }], marks: [{ shape: 'splash', ink: 'teal', size: [1, 1.6], life: 0.8, alpha: 0.45 }] },
      'touch.rotling.slap': { puffs: [goo(14, { from: 0.8, speed: [2.5, 4.5] }), drops(14, { ink: 'poison', speed: [3, 6] }), bubbles(5, { over: 0.3, from: 1.2 })], marks: [{ shape: 'ring', ink: 'poison', size: [0.4, 2.4], life: 0.3, band: 0.3 }, { shape: 'splash', ink: 'slime', size: [1.4, 1.9], life: 1, alpha: 0.55 }] },
      'drowner.hold': { puffs: [drops(12, { from: 0.1 }), { shape: 'star', ink: 'teal', n: 1, size: [0.9, 0.3], life: [0.14, 0.2], y: [0.6, 0.6], key: true }], marks: [{ shape: 'ring', ink: 'teal', size: [0.5, 1.1], life: 0.4, band: 0.12 }] },
      'drowner.release': { puffs: [drops(6)] },
      'touch.tadpole.leap': { slashes: [{ ink: 'teal', inner: 0.5, r: 1, arc: 1.4, sweep: 0.06, life: 0.15, y: 0.35 }], puffs: [drops(6, { size: [0.11, 0.04], dir: 'along', cone: 0.9 })] },
      // lump flies half a second and splats into a puddle
      'rotling.splash': {
        r: 'value',
        puffs: [goo(12, { on: 'circle' }), drops(12, { ink: 'poison', speed: [2.5, 5.5] }), bubbles(6, { over: 0.4, from: 1 })],
        marks: [{ shape: 'splash', ink: 'slime', size: [0.7, 1], wide: true, life: 1.2, alpha: 0.6 }],
      },
      'rotling.fire': {
        r: 'value',
        puffs: [{ shape: 'flame', ink: 'fire', n: 16, size: [0.5, 0.15], life: [0.35, 0.7], speed: [0.5, 1.5], lift: 0.8, fall: -2, on: 'circle', y: [0.05, 0.2], upright: true }],
        marks: [{ shape: 'ring', ink: 'fire', size: [0.2, 1], wide: true, life: 0.3, band: 0.25 }], lamp: { ink: 'fire', power: 10, range: 6, life: 0.5 },
      },
      // where the hand will land: water boils the whole windup, then splat
      'lurker.hand': { puffs: [bubbles(5, { ink: 'teal', over: 0.7, from: 0.5 }), drops(12, { delay: 0.9, speed: [2.5, 5] }), mud(7, 0.5, { delay: 0.9 })], marks: [{ shape: 'splash', ink: 'teal', size: [0.8, 1.2], life: 0.7, delay: 0.9, alpha: 0.6 }] },
      // sound is visible: air over the bell shudders, lamp flickers copper
      'bellringer.toll': { puffs: [{ shape: 'mote', ink: 'gold', n: 14, size: [0.14, 0.04], life: [0.3, 0.6], speed: [3, 6], lift: 0.3, from: 0.7, y: [1.8, 2.4] }, mud(10, 0.4, { from: 1, speed: [3, 5] })], marks: [{ shape: 'ring', ink: 'gold', size: [1, 2.6], life: 0.35, band: 0.16 }], lamp: { ink: 'gold', power: 8, range: 7, life: 0.35, y: 2.4 } },
    },
    zones: {
      'rotling.pool': { kind: 'poison', every: [{ rate: 5, puff: bubbles(1, { from: 1.4, y: [0.02, 0.06] }) }] },
      'rotling.fire': { kind: 'fire', every: [{ rate: 22, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.45, 0.12], life: [0.4, 0.7], speed: [0.2, 0.6], lift: 1, fall: -1.5, from: 1.6, y: [0.02, 0.1], upright: true } }], lamp: { ink: 'fire', power: 7, range: 5, life: 1 } },
      'bellringer.wave': { kind: 'warn', priority: 3 },
    },
    shots: { 'rotling.glob': { ink: 'slime', head: 'dab', size: 0.34, y: 1.3, arc: 2.6, tail: 0.5, width: 0.16, every: [{ rate: 30, puff: { shape: 'drop', ink: 'poison', n: 1, size: [0.12, 0.05], life: [0.25, 0.45], speed: [0.2, 0.7], fall: 7, y: [0, 0.1] } }] } },
    matter: { lurker: 'slime', bellringer: 'metal' },
  }],
  sounds: {
    'windup.drowner.grab': 'drowner.windup', 'touch.drowner.grab': 'drowner.grab', 'cue.drowner.hold': 'drowner.hold', 'cue.drowner.release': 'drowner.release', 'voice.drowner': 'drowner.voice', 'kill.drowner': 'drowner.death',
    ...Object.fromEntries(['drowner.wave', 'rotling.slap'].flatMap((id) => [[`windup.${id}`, `${id}.windup`], [`touch.${id}`, id]])),
    'windup.tadpole.leap': 'tadpole.windup', 'touch.tadpole.leap': 'tadpole.leap', 'voice.tadpole': 'tadpole.voice', 'kill.tadpole': 'tadpole.death',
    'windup.rotling.puddle': 'rotling.windup', 'cue.rotling.splash': 'rotling.splash', 'cue.rotling.fire': 'rotling.fire', 'voice.rotling': 'rotling.voice', 'kill.rotling': 'rotling.death',
    'windup.lurker.hands': 'lurker.hands', 'touch.lurker.hands': 'lurker.slap', 'voice.lurker': 'lurker.voice', 'kill.lurker': 'lurker.death',
    'windup.bellringer.bell': 'bellringer.bell', 'cue.bellringer.toll': 'bellringer.toll', 'voice.bellringer': 'bellringer.voice', 'kill.bellringer': 'bellringer.death', 'hit.bellringer': 'metal',
  },
};
