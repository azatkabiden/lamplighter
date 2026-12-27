// Effects and sounds of marsh places: gas explosion, raft and foes at its side, Mint's boat, bells, fireflies.
import type { Book, Puff } from '../../fx/look.ts';

const spray = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'drop', ink: 'ice', n, size: [0.22, 0.08], life: [0.4, 0.8], speed: [1.6, 3.6], lift: 0.9, fall: 7, from: 0.25, y: [0.05, 0.3], ...o });
const motes = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'gold', n, size: [0.16, 0.05], life: [0.7, 1.5], speed: [0.5, 1.6], lift: 0.8, fall: -0.4, y: [0.6, 1.6], ...o });
const ripple = (to: number, life = 0.7, delay = 0) => ({ shape: 'ring', ink: 'ice', size: [0.3, to], life, band: 0.12, delay, alpha: 0.8 }) as const;

export const book: Book = {
  effects: {
    'swamp.boom': {
      r: 'value',
      puffs: [
        { shape: 'flame', ink: 'fire', n: 26, size: [0.9, 0.2], life: [0.3, 0.7], speed: [3, 7], lift: 0.5, drag: 4, from: 0.3, y: [0.2, 0.9], upright: true, key: true },
        { shape: 'puff', ink: 'poison', n: 12, size: [0.6, 1.5], life: [0.6, 1.2], speed: [1.5, 3.5], lift: 0.5, drag: 3, from: 0.5, y: [0.3, 0.8] },
        spray(12, { ink: 'slime', speed: [3, 6] }),
      ],
      marks: [{ shape: 'ring', ink: 'fire', size: [0.3, 1], life: 0.35, wide: true, flash: true }, { shape: 'scorch', ink: 'soot', size: [0.5, 0.55], life: 5, wide: true, turn: 'any' }],
      lamp: { ink: 'fire', power: 24, range: 9, life: 0.5, y: 1 },
    },
    'prop.swamp.gas.hot': { puffs: [{ shape: 'bubble', ink: 'poison', n: 8, size: [0.2, 0.32], life: [0.4, 0.7], speed: [0.6, 1.5], lift: 1, from: 0.4, y: [0.3, 0.8] }] },
    'swamp.splash': { puffs: [{ shape: 'bubble', ink: 'ice', n: 9, size: [0.12, 0.24], life: [0.3, 0.6], speed: [0.2, 0.7], lift: 0.8, from: 0.35, y: [0.02, 0.15], over: 0.8 }], marks: [ripple(0.9), ripple(1.1, 0.7, 0.35)] },
    'swamp.climb': { puffs: [spray(18)], marks: [ripple(1.5, 0.5)] },
    'swamp.raft.board': { marks: [{ shape: 'ring', ink: 'safe', size: [2.4, 1.2], life: 0.7, band: 0.14 }] },
    'swamp.raft.go': { puffs: [spray(16, { from: 2 })], marks: [ripple(3.6, 0.9)] },
    'swamp.raft.land': { puffs: [spray(20, { from: 2 }), { shape: 'splinter', ink: 'wood', n: 6, size: [0.2, 0.1], life: [0.4, 0.7], speed: [1, 3], lift: 0.6, fall: 5, from: 1.8, spin: 1 }], marks: [ripple(3.4)] },
    'swamp.boat': { puffs: [spray(24, { from: 1 }), { shape: 'splinter', ink: 'wood', n: 8, size: [0.24, 0.1], life: [0.4, 0.8], speed: [1.5, 3.5], lift: 0.7, fall: 5, from: 0.6, spin: 1.2 }], marks: [ripple(3), ripple(3.8, 0.9, 0.2)] },
    // Rings inward: water leaves. Outward: rises.
    'swamp.bell.low': { puffs: [motes(10, { from: 0.8 })], marks: [{ shape: 'ring', ink: 'light', size: [0.8, 6], life: 0.8, band: 0.18 }, { shape: 'ring', ink: 'ice', size: [6, 1], life: 1.3, band: 0.16, delay: 0.3 }], lamp: { ink: 'light', power: 12, range: 7, life: 0.7, y: 2 } },
    'swamp.bell.high': { puffs: [motes(10, { from: 0.8 })], marks: [{ shape: 'ring', ink: 'light', size: [0.8, 6], life: 0.8, band: 0.18 }, { shape: 'ring', ink: 'ice', size: [1, 7], life: 1.3, band: 0.24, delay: 0.3 }], lamp: { ink: 'light', power: 12, range: 7, life: 0.7, y: 2 } },
    'swamp.fireflies': { puffs: [motes(24, { from: 0.6, speed: [1, 3] })], lamp: { ink: 'gold', power: 10, range: 6, life: 0.6, y: 1.2 } },
  },
  props: { 'swamp.fireflies.lead': { every: [{ rate: 12, puff: motes(1, { from: 0.5, speed: [0.1, 0.5], life: [0.8, 1.6] }) }] } },
};
/** Sound names from src/audio: no own recordings needed. */
export const sounds: Readonly<Record<string, string>> = {
  'prop.swamp.gas.hot': 'rotling.windup', 'cue.swamp.boom': 'rotling.fire', 'cue.swamp.splash': 'drowner.windup', 'cue.swamp.climb': 'tadpole.leap',
  'cue.swamp.raft.board': 'step.wood', 'cue.swamp.raft.go': 'water', 'cue.swamp.raft.land': 'wood', 'cue.swamp.boat': 'rotling.splash',
  'cue.swamp.bell.low': 'bellringer.toll', 'cue.swamp.bell.high': 'bellringer.toll', 'cue.swamp.fireflies': 'lantern',
};
