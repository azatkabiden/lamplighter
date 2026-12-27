// Effects and sounds of pass places: blizzard gust, braziers and fire on weapons, trolley car, Tikhon's cabin, avalanche, mirrors and ice door.
import type { Book, Puff } from '../../fx/look.ts';

const snow = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'mist', n, size: [0.4, 1.2], life: [0.5, 1.1], speed: [1.2, 3.2], lift: 0.35, drag: 3, from: 0.4, y: [0.1, 0.5], ...o });
const flakes = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'ice', n, size: [0.14, 0.06], life: [0.6, 1.3], speed: [1.5, 4], lift: 0.6, fall: 2, from: 0.4, y: [0.2, 1], ...o });
const shards = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'ice', n, size: [0.26, 0.12], life: [0.5, 1], speed: [1.6, 4.5], lift: 0.6, fall: 8, from: 0.4, y: [0.2, 1.4], spin: 1.2, ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'fire', n, size: [0.15, 0.04], life: [0.5, 1.2], speed: [0.8, 2.6], lift: 0.9, fall: -1, from: 0.25, y: [0.8, 1.2], ...o });
const iron = (n: number, y: Puff['y']): Puff => ({ shape: 'streak', ink: 'gold', n, size: [0.2, 0.05], life: [0.2, 0.45], speed: [2, 6], lift: 0.4, fall: 8, from: 1.4, y, stretch: 2 });

export const book: Book = {
  effects: {
    'pass.gust': { puffs: [snow(16, { from: 3, speed: [2, 5], over: 0.8 }), flakes(26, { from: 3, speed: [3, 7], lift: 0.2, fall: 0.5, over: 1.2 })] },
    'pass.brazier': {
      puffs: [{ shape: 'flame', ink: 'fire', n: 12, size: [0.55, 0.12], life: [0.3, 0.7], speed: [0.8, 2.2], lift: 0.9, from: 0.2, y: [0.8, 1.2], upright: true }, sparks(20)],
      marks: [{ shape: 'ring', ink: 'warm', size: [0.6, 4], life: 0.7, band: 0.2 }], lamp: { ink: 'fire', power: 20, range: 9, life: 0.6, y: 1.4 },
    },
    'pass.ember': { puffs: [sparks(14, { to: 'stay', y: [0.6, 1.4] })], lamp: { ink: 'fire', power: 9, range: 5, life: 0.5, y: 1.2 } },
    'pass.gondola.board': { marks: [{ shape: 'ring', ink: 'safe', size: [2.6, 1.4], life: 0.8, band: 0.14 }] },
    'pass.gondola.go': { puffs: [snow(16, { from: 1.9 }), iron(10, [2.6, 3])] },
    'pass.gondola.land': { puffs: [snow(24, { from: 1.9 }), iron(8, [0.1, 0.4])], marks: [{ shape: 'ring', ink: 'mist', size: [2, 3.6], life: 0.45, band: 0.25 }] },
    'pass.scrape': { puffs: [shards(8, { over: 0.8, speed: [0.6, 1.8] }), snow(6, { over: 0.8 })], marks: [{ shape: 'ring', ink: 'danger', size: [1, 0.5], life: 0.8, band: 0.1 }] },
    'pass.climb': { puffs: [snow(14), shards(8)] },
    'pass.cabin': { puffs: [shards(26, { from: 1 }), snow(20, { from: 1 })], marks: [{ shape: 'ring', ink: 'ice', size: [1, 3.2], life: 0.5, band: 0.2 }] },
    'pass.slope': { puffs: [snow(12, { from: 2, over: 0.8 })] },
    'pass.rumble': { puffs: [snow(26, { from: 4, over: 2.4, size: [0.5, 1.5] }), shards(12, { from: 4, over: 2.4, speed: [0.5, 1.5] })] },
    'pass.avalanche': { r: 'value', puffs: [snow(40, { on: 'circle', size: [0.9, 2.4], speed: [1.5, 4] })] },
    'pass.settle': { r: 'value', puffs: [snow(40, { on: 'circle', size: [0.9, 2.6], life: [0.8, 1.6], speed: [2, 5] }), flakes(30, { on: 'circle' })] },
    'pass.calm': { puffs: [flakes(18, { from: 2, fall: 0.6, speed: [0.3, 1] })], marks: [{ shape: 'ring', ink: 'safe', size: [0.8, 3], life: 0.9, band: 0.16 }] },
    'pass.mirror': { puffs: [{ shape: 'star', ink: 'light', n: 8, size: [0.3, 0.05], life: [0.3, 0.7], speed: [0.8, 2.2], lift: 0.6, from: 0.4, y: [1.2, 1.8] }], lamp: { ink: 'light', power: 12, range: 6, life: 0.35, y: 1.5 } },
    'pass.melt': { puffs: [{ shape: 'drop', ink: 'ice', n: 20, size: [0.2, 0.08], life: [0.4, 0.8], speed: [0.8, 2.4], lift: 0.5, fall: 7, from: 1.2, y: [0.4, 2] }, snow(12, { from: 1.2, lift: 0.9 })] },
    'pass.thaw': { puffs: [shards(34, { from: 1.4, speed: [2, 6], size: [0.36, 0.16] }), snow(20, { from: 1.4, lift: 0.8 }), { shape: 'star', ink: 'light', n: 14, size: [0.32, 0.05], life: [0.5, 1], speed: [1, 3], lift: 0.7, from: 1, y: [0.6, 1.8] }], marks: [{ shape: 'ring', ink: 'light', size: [1, 4], life: 0.6, band: 0.18 }], lamp: { ink: 'light', power: 20, range: 9, life: 0.7, y: 1.4 } },
  },
  zones: {
    // Wind already shows by snow and pennants.
    'pass.gust': { kind: 'wind', hide: true },
    // Beam hangs at mirror height: soft blobs merge into a strip with sparks flying along it. Density per meter: else a short beam would burn the frame white.
    'pass.beam': {
      kind: 'light', edge: 'soft', lamp: { ink: 'light', power: 5, range: 6, life: 1, y: 1.4 },
      every: [
        { rate: 30, perArea: true, puff: { shape: 'glow', ink: 'warm', n: 1, size: [0.42, 0.34], life: [0.7, 1], speed: [0, 0.05], y: [1.45, 1.55], key: true } },
        { rate: 3, perArea: true, puff: { shape: 'mote', ink: 'light', n: 1, size: [0.16, 0.05], life: [0.6, 1.2], speed: [0.05, 0.3], y: [1.2, 1.8], lift: 0.5 } },
      ],
    },
  },
  auras: { 'pass.ember': { every: [{ rate: 16, puff: sparks(1, { from: 0.5, y: [0.7, 1.3] }) }] } },
  props: {
    'pass.brazier.lit': { every: [{ rate: 5, puff: sparks(1) }] },
    'pass.avalanche.hot': { every: [{ rate: 10, puff: snow(1, { from: 2.4 }) }] },
    'pass.avalanche.run': { every: [{ rate: 34, puff: snow(1, { from: 2.6, size: [0.7, 2], life: [0.5, 1.2] }) }, { rate: 16, puff: flakes(1, { from: 2.6, y: [0.8, 2] }) }] },
  },
};
/** Sound names from src/audio: no own recordings needed. */
export const sounds: Readonly<Record<string, string>> = {
  'cue.pass.omen': 'blizzard.windup', 'cue.pass.gust': 'blizzard.field', 'cue.pass.brazier': 'owl.fire', 'cue.pass.ember': 'lantern',
  'cue.pass.gondola.board': 'step.wood', 'cue.pass.gondola.go': 'conductor.run', 'cue.pass.gondola.land': 'conductor.stop', 'cue.pass.scrape': 'icepick.windup', 'cue.pass.climb': 'snowling.dig', 'cue.pass.cabin': 'owl.shatter',
  'cue.pass.slope': 'avalancher.windup', 'cue.pass.rumble': 'avalancher.rumble', 'cue.pass.avalanche': 'avalancher.roll', 'cue.pass.settle': 'avalancher.burst', 'cue.pass.calm': 'ui.accept',
  'cue.pass.mirror': 'door', 'cue.pass.melt': 'owl.melt', 'cue.pass.thaw': 'owl.shatter',
};
