// Effects and sounds of forest places: bush rustle, trampoline cap, spores, web, cart, watchfires.
import type { Book, Puff } from '../../fx/look.ts';

const leaves = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'leaf', ink: 'leaf', n, size: [0.17, 0.12], life: [0.5, 1], speed: [0.8, 2], lift: 0.7, drag: 2, fall: 3, from: 0.9, y: [0.6, 1.3], spin: 0.8, ...o });
const motes = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'teal', n, size: [0.15, 0.05], life: [0.6, 1.3], speed: [0.5, 1.6], lift: 0.8, fall: -0.5, y: [0.4, 1.4], ...o });
const dust = (n: number): Puff => ({ shape: 'puff', ink: 'dust', n, size: [0.35, 0.9], life: [0.35, 0.8], speed: [1.5, 3.5], lift: 0.15, drag: 3.2, y: [0.08, 0.25] });
const flames = (n: number): Puff => ({ shape: 'flame', ink: 'fire', n, size: [0.4, 0.1], life: [0.4, 0.8], speed: [1, 2.6], lift: 1, from: 0.25, y: [1.2, 1.6], upright: true });

export const book: Book = {
  effects: {
    'forest.rustle': { puffs: [leaves(6, { over: 0.5 })] },
    'forest.bounce': { puffs: [motes(20, { from: 1, on: 'ring' }), dust(8)], marks: [{ shape: 'ring', ink: 'teal', size: [0.9, 3], life: 0.4, band: 0.2 }], lamp: { ink: 'teal', power: 10, range: 6, life: 0.5, y: 1.4 } },
    'forest.web': { puffs: [{ shape: 'splinter', ink: 'light', n: 8, size: [0.2, 0.08], life: [0.3, 0.7], speed: [1, 3], lift: 0.6, fall: 4, y: [0.4, 1.2], spin: 1.2 }, motes(5)] },
    'forest.cart': { puffs: [dust(20)], marks: [{ shape: 'ring', ink: 'dust', size: [0.8, 2.8], life: 0.4, band: 0.25 }] },
    'forest.watchfire': { puffs: [flames(12)], lamp: { ink: 'fire', power: 14, range: 8, life: 0.6, y: 1.8 } },
    'forest.glade': { puffs: [flames(24), motes(20, { ink: 'gold', from: 1.2, speed: [1.5, 4] })], marks: [{ shape: 'ring', ink: 'gold', size: [1, 9], life: 0.9, band: 0.3 }], lamp: { ink: 'fire', power: 22, range: 12, life: 1, y: 2 } },
    'wall.forest.thorns.off': { puffs: [leaves(26, { from: 1.6, speed: [1.5, 4], y: [0.4, 2] }), dust(12)] },
    'prop.target.open': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [1, 0.4], life: [0.2, 0.25], y: [1.1, 1.1], key: true }, { shape: 'splinter', ink: 'wood', n: 8, size: [0.18, 0.1], life: [0.4, 0.7], speed: [2, 4], lift: 0.6, fall: 10, y: [0.9, 1.3], spin: 1.4 }] },
    'prop.forest.firepit.lit': { puffs: [{ ...flames(10), y: [0.2, 0.5] }] },
  },
  // embers still alive: smoke, sparks and heat seen from the entrance; a lit one burns noticeably brighter
  props: {
    'forest.firepit.idle': {
      every: [
        { rate: 6, puff: { shape: 'puff', ink: 'dust', n: 1, size: [0.22, 0.8], life: [1.6, 2.6], speed: [0.6, 1], lift: 1, drag: 0.3, fall: -0.3, from: 0.1, y: [0.3, 0.45] } },
        { rate: 5, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.1, 0.03], life: [0.7, 1.5], speed: [0.6, 1.4], lift: 0.95, fall: -0.4, from: 0.2, y: [0.2, 0.35] } },
      ],
      mark: { shape: 'dab', ink: 'ember', size: 0.3, alpha: 0.35 },
    },
    'forest.firepit.lit': { every: [
      { rate: 12, puff: { ...flames(1), size: [0.42, 0.12], y: [0.25, 0.4], from: 0.18 } },
      { rate: 6, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.12, 0.03], life: [0.8, 1.6], speed: [1, 2.2], lift: 0.95, fall: -0.4, from: 0.2, y: [0.6, 0.9] } },
    ] },
  },
  // no danger edge: it's a kind place
  zones: { bush: { kind: 'plain', hide: true }, spores: { kind: 'plain', edge: 'soft', alpha: 0.25, every: [{ rate: 9, puff: motes(1, { on: 'circle', y: [0.1, 0.8], speed: [0.1, 0.4] }) }] } },
};
/** Sound names from src/audio: no own recordings needed. */
export const sounds: Readonly<Record<string, string>> = {
  'cue.forest.rustle': 'bushling.rustle', 'cue.forest.bounce': 'sporeling.cloud', 'cue.forest.web': 'salvage', 'cue.forest.cart': 'antlerback.crash', 'cue.forest.watchfire': 'fire', 'cue.forest.glade': 'lantern', 'prop.target.open': 'wood', 'prop.forest.firepit.lit': 'fire',
};
