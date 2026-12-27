// Effects and sounds of mine places: crystals, carts and switches, cage and knocking behind the wall, Spark, singing vein.
import type { Book, Effect, Puff } from '../../fx/look.ts';
import type { Ink } from '../../fx/inks.ts';

const chips = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.22, 0.12], life: [0.4, 0.9], speed: [1.6, 4], lift: 0.7, fall: 7, from: 0.3, y: [0.1, 0.8], spin: 1.2, ...o });
const dust = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [0.4, 1.1], life: [0.4, 1], speed: [1, 3], lift: 0.25, drag: 3, from: 0.4, y: [0.1, 0.4], ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'streak', ink: 'gold', n, size: [0.22, 0.05], life: [0.2, 0.5], speed: [3, 7], lift: 0.45, fall: 8, y: [0.05, 0.3], stretch: 2, ...o });
const glint = (ink: Ink, n: number): Puff => ({ shape: 'star', ink, n, size: [0.3, 0.05], life: [0.4, 0.9], speed: [0.8, 2.6], lift: 0.8, fall: -0.4, from: 0.5, y: [0.5, 1.4] });
const note = (ink: Ink): Effect => ({ puffs: [glint(ink, 8)], marks: [{ shape: 'ring', ink, size: [0.6, 2.4], life: 0.6, band: 0.14 }], lamp: { ink, power: 12, range: 6, life: 0.6, y: 1.3 } });

export const book: Book = {
  effects: {
    'mines.crystal': { puffs: [glint('light', 14), chips(5, { ink: 'ice' })], marks: [{ shape: 'ring', ink: 'light', size: [0.6, 5], life: 0.6, band: 0.16 }], lamp: { ink: 'light', power: 18, range: 9, life: 0.6, y: 1.3 } },
    'mines.signal': { puffs: [dust(8), sparks(8)] },
    'mines.cart.go': { puffs: [sparks(18), dust(10)] },
    'mines.cart.stop': { puffs: [sparks(14), dust(12)] },
    'mines.crash': { puffs: [chips(34, { speed: [3, 8], size: [0.4, 0.2] }), dust(26, { size: [0.8, 2.2], speed: [2, 5] }), sparks(16)], marks: [{ shape: 'crack', ink: 'soot', size: [1.6, 1.8], life: 6, turn: 'any' }, { shape: 'ring', ink: 'dust', size: [1, 5], life: 0.5, band: 0.3 }], lamp: { ink: 'fire', power: 14, range: 8, life: 0.4 } },
    'mines.switch': { puffs: [sparks(10)] },
    'mines.knock': { puffs: [dust(8, { over: 0.9 }), chips(8, { over: 0.9, speed: [0.6, 1.8] })], marks: [{ shape: 'ring', ink: 'danger', size: [1, 0.5], life: 1, band: 0.1 }, { shape: 'crack', ink: 'soot', size: [0.4, 0.9], life: 1.2, turn: 'any' }] },
    'mines.crew': { puffs: [dust(12), chips(10)] },
    'mines.cage.go': { puffs: [dust(10, { from: 1.8 }), sparks(8, { from: 1.6 })] },
    'mines.cage.stop': { puffs: [dust(16, { from: 1.9 }), sparks(12, { from: 1.9 })], marks: [{ shape: 'ring', ink: 'dust', size: [2, 3.4], life: 0.4, band: 0.2 }] },
    'mines.cage.clear': { marks: [{ shape: 'ring', ink: 'safe', size: [2.6, 1.6], life: 0.8, band: 0.16 }] },
    'mines.lift': { puffs: [dust(18, { from: 1 }), sparks(14), chips(8)], marks: [{ shape: 'ring', ink: 'dust', size: [1, 3], life: 0.4, band: 0.25 }] },
    'mines.note.0': note('ice'), 'mines.note.1': note('teal'), 'mines.note.2': note('gold'), 'mines.note.3': note('petal'),
    'mines.wrong': { puffs: [{ shape: 'puff', ink: 'smoke', n: 8, size: [0.3, 0.8], life: [0.5, 0.9], speed: [0.6, 1.6], lift: 0.6, y: [0.6, 1.2] }], marks: [{ shape: 'ring', ink: 'hurt', size: [1.4, 0.6], life: 0.5, band: 0.14 }] },
    'mines.song': { puffs: [glint('ice', 10), glint('gold', 12), glint('petal', 10)], marks: [{ shape: 'ring', ink: 'light', size: [1, 10], life: 1, band: 0.3 }], lamp: { ink: 'light', power: 24, range: 13, life: 1.2, y: 2 } },
    'wall.mines.song-gate.off': { puffs: [chips(24, { ink: 'ice', from: 1.6, speed: [1.5, 4] }), glint('light', 16), dust(12)] },
  },
  props: Object.fromEntries(['mines.cart', 'mines.cart.ore', 'mines.cart.gem'].map((k) => [`${k}.run`, { every: [{ rate: 40, puff: sparks(1, { from: 0.6, speed: [1, 3.5] }) }, { rate: 14, puff: dust(1, { size: [0.3, 0.8] }) }] }])),
};
/** Sound names from src/audio: no own recordings needed. Four notes high to low. */
export const sounds: Readonly<Record<string, string>> = {
  'cue.mines.crystal': 'shard.split', 'cue.mines.signal': 'overseer.whistle', 'cue.mines.cart.go': 'overseer.cart', 'cue.mines.cart.stop': 'hit.hammer.metal.light', 'cue.mines.crash': 'overseer.crash', 'cue.mines.switch': 'door',
  'cue.mines.knock': 'stonemason.crack', 'cue.mines.crew': 'stonemason.slam', 'cue.mines.cage.go': 'door', 'cue.mines.cage.stop': 'hit.hammer.metal.heavy', 'cue.mines.cage.clear': 'ui.accept', 'cue.mines.lift': 'salvage',
  'cue.mines.note.0': 'choir.beat', 'cue.mines.note.1': 'choir.high', 'cue.mines.note.2': 'choir.mid', 'cue.mines.note.3': 'choir.low', 'cue.mines.wrong': 'ui.error', 'cue.mines.song': 'upgrade',
};
