// Effects and sounds of city places: the hero's living shadow, windows, tram, clock hand, former world frames.
import type { Book, Puff } from '../../fx/look.ts';

const gloom = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'shade', n, size: [0.4, 0.9], life: [0.4, 0.9], speed: [0.5, 1.6], lift: 0.6, drag: 2, from: 0.2, y: [0.2, 1.3], ...o });
const motes = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'gold', n, size: [0.16, 0.05], life: [0.6, 1.3], speed: [0.6, 1.8], lift: 0.7, fall: -0.4, from: 0.4, y: [0.8, 1.8], ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'streak', ink: 'gold', n, size: [0.22, 0.05], life: [0.2, 0.5], speed: [3, 7], lift: 0.45, fall: 8, y: [0.05, 0.3], stretch: 2, ...o });
const dust = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [0.4, 1.1], life: [0.4, 1], speed: [1, 3], lift: 0.25, drag: 3, from: 0.4, y: [0.1, 0.4], ...o });

export const book: Book = {
  effects: {
    'city.echo': { puffs: [gloom(12)] },
    'city.echo.strike': { slashes: [{ ink: 'shade', sweep: 0.12, life: 0.3, y: 0.9 }], puffs: [gloom(16, { speed: [1.5, 4], y: [0.4, 1.1] })] },
    'city.echo.gone': { puffs: [gloom(8, { lift: 1 }), motes(12)] },
    'city.window': { puffs: [motes(22)], marks: [{ shape: 'ring', ink: 'warm', size: [0.6, 5], life: 0.7, band: 0.18 }], lamp: { ink: 'warm', power: 20, range: 9, life: 0.6, y: 1.5 } },
    'city.window.out': { puffs: [{ shape: 'puff', ink: 'smoke', n: 8, size: [0.2, 0.7], life: [0.6, 1.2], speed: [0.2, 0.8], lift: 1, from: 0.2, y: [1.2, 1.7] }] },
    'city.tram.light': { puffs: [motes(16), sparks(10, { y: [1, 1.6] })], lamp: { ink: 'warm', power: 22, range: 10, life: 0.6, y: 1.6 } },
    'city.tram.board': { marks: [{ shape: 'ring', ink: 'safe', size: [3, 1.6], life: 0.8, band: 0.14 }] },
    'city.tram.go': { puffs: [sparks(18, { from: 1.8 }), dust(10, { from: 1.8 })] },
    'city.tram.land': { puffs: [sparks(22, { from: 1.8 }), dust(12, { from: 1.8 })] },
    'city.creak': { puffs: [gloom(8, { over: 0.8 })], marks: [{ shape: 'ring', ink: 'danger', size: [1, 0.5], life: 0.8, band: 0.1 }] },
    'city.climb': { puffs: [gloom(16)] },
    'city.hand': { puffs: [sparks(8), dust(8)] },
    'city.hand.go': { puffs: [sparks(16)] },
    'city.tick': { puffs: [dust(12), sparks(10)], marks: [{ shape: 'ring', ink: 'gold', size: [0.6, 2.4], life: 0.4, band: 0.16 }] },
    'city.portal': { puffs: [gloom(24, { over: 1, from: 0.8 })], marks: [{ shape: 'ring', ink: 'danger', size: [2.6, 0.8], life: 1.1, band: 0.16 }], lamp: { ink: 'teal', power: 16, range: 8, life: 1.2, y: 1.4 } },
    'city.crew': { puffs: [gloom(16, { speed: [1, 3] })], marks: [{ shape: 'ring', ink: 'teal', size: [0.3, 1.5], life: 0.4, band: 0.12 }] },
    'city.portal.done': { puffs: [motes(26)], marks: [{ shape: 'ring', ink: 'light', size: [0.8, 4], life: 0.7, band: 0.2 }], lamp: { ink: 'light', power: 16, range: 8, life: 0.7, y: 1.4 } },
    'city.tower': { puffs: [motes(40, { speed: [1, 4] })], marks: [{ shape: 'ring', ink: 'light', size: [1, 8], life: 1, band: 0.3 }], lamp: { ink: 'light', power: 24, range: 12, life: 1.1, y: 1.8 } },
    'city.ignat.gone': { puffs: [gloom(26, { y: [4.1, 5.8], from: 0.4, lift: 1 }), motes(10, { y: [4.4, 5.6] })] },
    'wall.city.tower-gate.off': { puffs: [dust(26, { from: 1.4 }), sparks(16, { from: 1.4, y: [0.4, 2] })] },
  },
  zones: { 'city.echo': { kind: 'dark', edge: 'danger', strike: 'city.echo.strike', every: [{ rate: 14, puff: gloom(1, { size: [0.5, 0.9] }) }] } },
  props: {
    'city.portal.forest.lit': { every: [{ rate: 9, puff: motes(1, { ink: 'heal' }) }] }, 'city.portal.swamp.lit': { every: [{ rate: 9, puff: motes(1, { ink: 'teal' }) }] },
    'city.portal.mines.lit': { every: [{ rate: 9, puff: motes(1, { ink: 'gem' }) }] }, 'city.portal.pass.lit': { every: [{ rate: 9, puff: motes(1, { ink: 'ice' }) }] },
  },
};
/** Sound names from src/audio: no own recordings needed. */
export const sounds: Readonly<Record<string, string>> = {
  'cue.city.echo': 'shade.roll', 'cue.city.ignat.gone': 'lampthief.out', 'cue.city.echo.gone': 'shade.fade', 'cue.city.window': 'lantern', 'cue.city.window.out': 'lampthief.out',
  'cue.city.tram.light': 'lantern', 'cue.city.tram.board': 'conductor.bell', 'cue.city.tram.go': 'conductor.run', 'cue.city.tram.land': 'conductor.stop', 'cue.city.creak': 'shade.windup', 'cue.city.climb': 'shade.strike',
  'cue.city.hand': 'mannequin.windup', 'cue.city.hand.go': 'sweeper.sweep', 'cue.city.tick': 'hit.hammer.metal.heavy', 'cue.city.portal': 'lampthief.breath', 'cue.city.crew': 'mannequin.wake', 'cue.city.portal.done': 'ui.accept', 'cue.city.tower': 'upgrade',
};
