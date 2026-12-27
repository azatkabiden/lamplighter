// Toad King: look, effects and sound names.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { asleep, toad } from './body.ts';
import { wave } from './wave.ts';

const drops = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'drop', ink: 'teal', n, size: [0.2, 0.08], life: [0.45, 0.9], speed: [3, 7], lift: 0.8, fall: 12, from: 1, y: [0.05, 0.3], ...o });
const spray = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'mist', n, size: [size * 0.6, size * 1.6], life: [0.4, 0.9], speed: [2, 5], lift: 0.25, drag: 3, from: 1, y: [0.1, 0.4], ...o });
const mud = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'dab', ink: 'tar', n, size: [0.28, 0.14], life: [0.4, 0.8], speed: [2, 6], lift: 0.8, fall: 13, from: 1, y: [0.05, 0.2], ...o });
const slime = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'drop', ink: 'poison', n, size: [0.2, 0.08], life: [0.4, 0.8], speed: [2, 5], lift: 0.8, fall: 11, from: 0.3, y: [0.1, 0.4], ...o });
const beams = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'light', n, size: [0.16, 0.05], life: [0.6, 1.4], speed: [1, 4], lift: 0.8, fall: -0.6, from: 1, y: [0.6, 2.2], ...o });
const reeds = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'leaf', ink: 'leaf', n, size: [0.24, 0.16], life: [0.8, 1.6], speed: [2, 5], lift: 0.7, drag: 1.6, fall: 3, from: 1.4, y: [0.1, 0.8], spin: 0.8, ...o });
const bubbles = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'bubble', ink: 'slime', n, size: [0.1, 0.24], life: [0.6, 1.2], speed: [0.1, 0.5], lift: 1, fall: -0.4, from: 0.6, y: [0.05, 0.2], ...o });

export const look: ViewContent = {
  mobs: { toad },
  zones: { 'toad.wave': wave },
  shots: { 'toad.glob': { model: 'boss/toad/glob', y: 1.3, spin: { how: 'tumble', speed: 1.2 } } },
  props: {
    'toad.asleep': asleep,
    // same bubble as all over the swamp
    'toad.gas': {
      model: 'swamp/gas', lamp: { hot: { at: [0, 0.6, 0], color: '#ffb84a', power: 12, range: 5, flicker: 0.3 } },
      move(out, t, f) { const s = f.time - t.since, hot = t.state === 'hot'; out.visible = t.state !== 'open'; out.scale = (t.state === 'idle' ? 1 - Math.exp(-3 * s) * Math.cos(s * 9) : 1.15) * (1.15 + 0.06 * Math.sin(f.clock * (hot ? 26 : 2.3) + t.id)); if (hot) out.flash = 0.3 + 0.3 * Math.sin(f.clock * 26); },
    },
  },
  fx: [{
    effects: {
      'toad.rise': { puffs: [drops(30, { from: 1.8, over: 0.4 }), mud(18, { from: 1.7, over: 0.4 }), spray(16, 0.8, { from: 1.6 }), reeds(8)], marks: [{ shape: 'puddle', ink: 'tar', size: [2.6, 3.2], life: 4, alpha: 0.7 }] },
      // "Ribbit": rings from the maw, splashes and leaves around
      'toad.croak': { puffs: [reeds(26, { speed: [4, 9] }), drops(26, { from: 1.8, speed: [4, 9] }), beams(18, { dir: 'along', cone: 0.7, speed: [3, 7], y: [1.2, 1.8] })], marks: [{ shape: 'ring', ink: 'teal', size: [1.4, 9], life: 0.6, band: 0.26 }, { shape: 'ring', ink: 'warm', size: [1.2, 7], life: 0.7, delay: 0.16, band: 0.18 }], lamp: { ink: 'warm', power: 22, range: 12, life: 0.9, y: 1.6 } },
      'toad.leap': { puffs: [drops(22, { from: 1.4, speed: [3, 8] }), mud(16, { from: 1.4 }), spray(12, 0.7), reeds(6)], marks: [{ shape: 'ring', ink: 'mist', size: [1, 3.6], life: 0.4, band: 0.25 }] },
      'toad.land': { puffs: [drops(36, { from: 1.8, speed: [4, 10] }), mud(24, { from: 1.8, speed: [3, 8] }), spray(18, 1), reeds(10)], marks: [{ shape: 'splash', ink: 'mist', size: [2, 4], life: 0.6 }] },
      'toad.step': { puffs: [drops(4, { from: 1.6, speed: [1, 2.5] }), mud(3, { from: 1.6, speed: [1, 2] })] },
      'toad.spark': { puffs: [beams(2, { shape: 'mote', ink: 'ember', from: 0.9, y: [0, 0.4], speed: [0.6, 1.8] })] },
      // air is drawn into the maw: streaks fly to it from afar
      'toad.suck': { puffs: [{ shape: 'streak', ink: 'mist', n: 7, size: [0.55, 0.2], life: [0.5, 0.7], dir: 'in', speed: [6, 9], from: 5, y: [0.4, 1.6], stretch: 0.5 }, reeds(1, { dir: 'in', from: 5, speed: [5, 7], lift: 0, fall: 0 })] },
      // the common "phase" plays at the start while it bloats; light breaks out later
      'phase.toad': { puffs: [bubbles(26, { over: 1.6, from: 1.8 }), drops(12, { over: 1.4, from: 1.6 })], lamp: { ink: 'warm', power: 12, range: 9, life: 1.8, y: 1.2 } },
      'toad.burst': { puffs: [beams(44, { speed: [3, 8], from: 1.2 }), slime(30, { from: 1.4, speed: [4, 9], y: [1, 2.2] }), drops(30, { from: 1.8, speed: [4, 9] }), reeds(18, { speed: [4, 9] })], marks: [{ shape: 'ring', ink: 'warm', size: [1.4, 9], life: 0.6, band: 0.28 }, { shape: 'splash', ink: 'poison', size: [2.4, 4.6], life: 1.4 }], rays: [{ style: 'pillar', ink: 'warm', width: 2.2, up: 8, life: 0.8 }], lamp: { ink: 'warm', power: 32, range: 14, life: 1, y: 1.8 } },
      'toad.sigh': { puffs: [beams(40, { dir: 'along', cone: 0.6, speed: [2, 7], y: [1.2, 1.8], over: 0.7, life: [1.2, 2.4] }), spray(10, 0.7, { dir: 'along', cone: 0.6 })], lamp: { ink: 'warm', power: 26, range: 13, life: 1.6, y: 1.6 } },
      'toad.snore': { puffs: [bubbles(1, { from: 0.1, y: [1.3, 1.5], size: [0.12, 0.36], life: [1.2, 1.6] }), beams(3, { from: 0.8, speed: [0.1, 0.4], y: [1, 2.4], life: [1.6, 2.6] })] },
      'windup.toad.tongue': { puffs: [bubbles(6, { over: 0.5, dir: 'along', cone: 0.6, from: 1.4, y: [0.9, 1.3] })] },
      'touch.toad.tongue': { puffs: [{ shape: 'drop', ink: 'petal', n: 14, size: [0.16, 0.06], life: [0.3, 0.6], dir: 'along', cone: 0.3, speed: [5, 11], lift: 0.2, fall: 9, y: [1.1, 1.5], from: 1.4 }, spray(8, 0.5, { dir: 'along', cone: 0.3, speed: [5, 9] })] },
      'toad.catch': { puffs: [slime(12, { ink: 'petal', y: [0.5, 1.1] }), { shape: 'star', ink: 'gold', n: 1, size: [1.6, 0.6], life: [0.16, 0.22], y: [0.9, 0.9], key: true }] },
      'windup.toad.jump': { puffs: [mud(10, { from: 1.7, over: 0.3, speed: [0.6, 1.6] })] },
      'touch.toad.jump': { puffs: [drops(48, { from: 2, speed: [5, 12] }), mud(34, { from: 2, speed: [4, 10] }), spray(26, 1.1, { from: 1.8, speed: [3, 8] }), reeds(14, { speed: [3, 8] })], marks: [{ shape: 'crack', ink: 'soot', size: [3.6, 4.2], life: 3 }, { shape: 'ring', ink: 'mist', size: [1.4, 6], life: 0.4, band: 0.4 }, { shape: 'splash', ink: 'mist', size: [3, 5], life: 0.7 }] },
      'windup.toad.spit': { puffs: [slime(8, { over: 0.6, dir: 'along', cone: 0.5, from: 1.5, y: [1, 1.3], speed: [0.4, 1.2] })] },
      'touch.toad.spit': { puffs: [slime(26, { dir: 'along', cone: 0.6, from: 1.5, speed: [5, 11], y: [1.2, 1.7] }), spray(8, 0.6, { ink: 'poison', dir: 'along', cone: 0.6 })], lamp: { ink: 'poison', power: 10, range: 7, life: 0.4, y: 1.4 } },
      'toad.splash': { puffs: [slime(16, { from: 0.5 }), bubbles(8, { from: 1 })], marks: [{ shape: 'splash', ink: 'poison', size: [1, 1.7], life: 0.8 }] },
      'windup.toad.inhale': { puffs: [spray(10, 0.6, { from: 2 })], marks: [{ shape: 'swirl', ink: 'mist', size: [5, 2], life: 0.9, spin: -1.4, alpha: 0.5 }] },
      'touch.toad.inhale': { puffs: [spray(20, 0.9, { dir: 'along', cone: 0.8, speed: [3, 8], y: [1, 1.8] }), beams(20, { dir: 'along', cone: 0.8, speed: [3, 7] })], lamp: { ink: 'warm', power: 16, range: 9, life: 0.5, y: 1.4 } },
      'toad.choke': { puffs: [{ shape: 'flame', ink: 'fire', n: 26, size: [0.7, 0.2], life: [0.3, 0.7], dir: 'along', cone: 0.8, speed: [3, 8], from: 1.4, y: [1.1, 1.7] }, { shape: 'puff', ink: 'smoke', n: 16, size: [0.6, 1.6], life: [0.8, 1.6], speed: [1, 3], lift: 0.8, from: 1.2, y: [1.2, 2] }, beams(24, { speed: [4, 9] }), { shape: 'star', ink: 'gold', n: 1, size: [3, 1], life: [0.2, 0.3], y: [1.5, 1.5], key: true }], marks: [{ shape: 'ring', ink: 'gold', size: [1, 6], life: 0.45, band: 0.25 }], lamp: { ink: 'fire', power: 30, range: 12, life: 0.6, y: 1.5 } },
      'toad.stun': { puffs: [mud(30, { from: 1.8, speed: [4, 9] }), { shape: 'star', ink: 'gold', n: 5, size: [0.6, 0.3], life: [0.6, 1.1], speed: [1, 3], lift: 0.9, from: 1, y: [2.2, 2.8], key: true }] },
      'windup.toad.gulp': { puffs: [bubbles(8, { over: 0.7, from: 1.4 })] },
      'touch.toad.gulp': { puffs: [spray(8, 0.5, { dir: 'along', cone: 0.6 })] },
      'toad.eat': { puffs: [{ shape: 'mote', ink: 'heal', n: 14, size: [0.2, 0.06], life: [0.6, 1.1], speed: [0.6, 2], lift: 1, fall: -1, from: 1.4, y: [0.6, 2] }, drops(8, { y: [1.2, 1.5] })], lamp: { ink: 'heal', power: 9, range: 7, life: 0.4, y: 1.4 } },
      'toad.call': { puffs: [drops(14, { speed: [3, 7] })], marks: [{ shape: 'ring', ink: 'teal', size: [1.4, 6], life: 0.5, band: 0.2 }, { shape: 'ring', ink: 'teal', size: [1.4, 6], life: 0.5, delay: 0.38, band: 0.16 }, { shape: 'ring', ink: 'teal', size: [1.4, 6], life: 0.5, delay: 0.76, band: 0.12 }] },
      'toad.bubble': { puffs: [bubbles(12, { from: 0.5 }), slime(6)], marks: [{ shape: 'splash', ink: 'slime', size: [0.6, 1.4], life: 0.6 }] },
      'toad.burp': { puffs: [{ shape: 'puff', ink: 'slime', n: 14, size: [0.4, 1.1], life: [0.6, 1.1], dir: 'along', cone: 0.6, speed: [2, 5], from: 0.4, y: [1, 1.5] }] },
      'prop.toad.gas.open': { puffs: [{ shape: 'flame', ink: 'fire', n: 34, size: [1, 0.3], life: [0.3, 0.7], speed: [3, 9], lift: 0.5, from: 0.4, y: [0.3, 1] }, { shape: 'puff', ink: 'smoke', n: 16, size: [0.7, 1.8], life: [0.8, 1.6], speed: [1, 4], lift: 0.7, from: 0.6, y: [0.4, 1.2] }, slime(16, { speed: [4, 9] })], marks: [{ shape: 'scorch', ink: 'soot', size: [2.2, 2.4], life: 6 }, { shape: 'ring', ink: 'fire', size: [0.6, 3.4], life: 0.35, band: 0.35 }], lamp: { ink: 'fire', power: 30, range: 11, life: 0.6, y: 1 } },
      'end.toad.glob': { puffs: [slime(8)] },
      'toad.flood': { puffs: [spray(40, 1.2, { from: 12, dir: 'in', speed: [2, 5] }), drops(40, { from: 12 })], marks: [{ shape: 'ring', ink: 'teal', size: [15, 10], life: 2.2, band: 0.7 }] },
      // swallowed light returns: a pillar from the lantern room, fireflies
      'kill.toad': {
        puffs: [beams(50, { over: 2.6, life: [1.6, 3.2], from: 1.4, speed: [0.6, 2.6], key: true }), { shape: 'puff', ink: 'shade', n: 10, size: [0.5, 1.1], life: [0.6, 1.1], speed: [2, 5], from: 1, y: [0.6, 2] }, drops(20, { from: 1.8 }), reeds(16, { over: 1.6 })],
        marks: [{ shape: 'ring', ink: 'gold', size: [1, 12], life: 1.2, band: 0.3 }, { shape: 'pool', ink: 'warm', size: [2, 6], life: 3.6, alpha: 0.5 }],
        rays: [{ style: 'pillar', ink: 'gold', width: 3.2, up: 12, life: 2.4, delay: 0.9 }], lamp: { ink: 'gold', power: 36, range: 16, life: 3, y: 2.6 },
      },
    },
    zones: {
      'toad.wave': { kind: 'warn', edge: 'danger', alpha: 0.7, every: [{ rate: 40, puff: drops(1, { speed: [1, 3], from: 1, wide: true }) }] },
      'toad.wind': { kind: 'pull', edge: 'soft', hide: true },
      'toad.puddle': { kind: 'poison', edge: 'danger', every: [{ rate: 6, puff: bubbles(1, { from: 1.2 }) }], lamp: { ink: 'poison', power: 5, range: 4, life: 1, y: 0.4 } },
    },
    shots: { 'toad.glob': { ink: 'poison', tail: 0.8, width: 0.3, y: 1.3, arc: 2.2, every: [{ rate: 34, puff: slime(1, { from: 0.1, speed: [0.2, 0.8], fall: 7, y: [0, 0.1] }) }] } },
    props: { 'toad.gas': { every: [{ rate: 2.5, puff: bubbles(1, { from: 0.6 }) }] }, 'toad.gas.hot': { every: [{ rate: 24, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.14, 0.05], life: [0.3, 0.6], speed: [0.5, 1.6], lift: 1, from: 0.5, y: [0.2, 1] } }] } },
    matter: { toad: 'slime' },
  }],
  sounds: {
    'windup.toad.tongue': 'toad.tongue.windup', 'touch.toad.tongue': 'toad.tongue', 'windup.toad.jump': 'toad.jump.windup', 'touch.toad.jump': 'toad.jump', 'windup.toad.spit': 'toad.spit.windup', 'touch.toad.spit': 'toad.spit',
    'windup.toad.inhale': 'toad.inhale.windup', 'touch.toad.inhale': 'toad.burp', 'windup.toad.gulp': 'toad.gulp.windup', 'cue.toad.eat': 'toad.eat',
    'cue.toad.wake': 'toad.wake', 'cue.toad.call': 'toad.call', 'cue.toad.flood': 'toad.flood', 'cue.toad.catch': 'toad.catch', 'cue.toad.splash': 'toad.splash', 'cue.toad.burp': 'toad.burp', 'cue.toad.choke': 'toad.choke', 'cue.toad.stun': 'toad.stun', 'cue.toad.bubble': 'toad.bubble',
    'prop.toad.gas.hot': 'toad.fuse', 'prop.toad.gas.open': 'toad.blast', 'phase.toad': 'toad.phase', 'voice.toad': 'toad.voice', 'kill.toad': 'toad.death',
  },
};
