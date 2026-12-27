// Elite traits and common foes.
import type { Book, Puff } from '../look.ts';

const teal = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'teal', n, size: [0.17, 0.06], life: [0.4, 0.9], speed: [0.8, 2.4], lift: 0.7, drag: 1.5, fall: -0.8, from: 0.4, y: [0.2, 1.1], ...o });
const crumbs = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'shade', n, size: [0.2, 0.11], life: [0.4, 0.7], speed: [0.8, 2.2], lift: 0.4, fall: 8, from: 0.35, y: [0.3, 1.1], spin: 1, ...o });
const smoke = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'shade', n, size: [0.35, 0.8], life: [0.35, 0.65], speed: [0.5, 1.6], from: 0.3, y: [0.2, 0.9], drag: 2.5, spin: 0.2, ...o });

export const elite: Book = {
  effects: {
    'elite.blink.out': { puffs: [smoke(8), crumbs(6), teal(10)], marks: [{ shape: 'swirl', ink: 'teal', size: [1.2, 0.2], life: 0.4, spin: 6 }] },
    'elite.blink.in': { puffs: [smoke(6), teal(16, { speed: [2, 4.5], lift: 0.3 })], marks: [{ shape: 'swirl', ink: 'teal', size: [0.3, 1.5], life: 0.45, spin: -6 }, { shape: 'ring', ink: 'teal', size: [0.3, 1.8], life: 0.35, band: 0.12 }], lamp: { ink: 'teal', power: 12, range: 5, life: 0.35 } },
    'elite.icy': { puffs: [{ shape: 'chip', ink: 'ice', n: 22, size: [0.17, 0.08], life: [0.4, 0.75], speed: [1, 2.6], lift: 0.75, fall: 8, from: 0.9, wide: true, y: [0, 0.2], spin: 0.6, key: true }, { shape: 'puff', ink: 'mist', n: 7, size: [0.3, 0.6], life: [0.4, 0.7], speed: [0.2, 0.6], from: 0.9, wide: true, y: [0.1, 0.4], drag: 2 }], marks: [{ shape: 'frost', ink: 'ice', size: [0.6, 0.95], life: 1.6, wide: true, alpha: 0.75 }], lamp: { ink: 'ice', power: 9, range: 6, life: 0.4 } },
    'elite.mirror': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.9, 0.35], life: [0.18, 0.22], y: [1, 1], key: true }] },
    'elite.twin': { aim: 'actor', puffs: [smoke(12, { speed: [1, 3] }), teal(20), crumbs(10)], marks: [{ shape: 'ring', ink: 'teal', size: [0.4, 2.6], life: 0.5, band: 0.18 }], rays: [{ style: 'thread', ink: 'teal', width: 0.3, life: 0.6 }] },
    'elite.last-breath': { puffs: [crumbs(12), { shape: 'flame', ink: 'teal', n: 14, size: [0.5, 0.2], life: [0.4, 0.7], speed: [0.8, 2], lift: 0.9, fall: -2, from: 0.4, y: [0.2, 1], upright: true }], marks: [{ shape: 'crack', ink: 'teal', size: [0.9, 1.3], life: 1.2 }, { shape: 'ring', ink: 'teal', size: [0.3, 2], life: 0.4, band: 0.12 }], lamp: { ink: 'teal', power: 14, range: 6, life: 0.5 } },
    // Fell apart and reassembled around the corner
    'foe.scatter': { puffs: [crumbs(12, { speed: [0.3, 1.2], lift: 0.2 }), smoke(4), { shape: 'mote', ink: 'ember', n: 9, size: [0.12, 0.05], life: [0.7, 1.4], speed: [0.2, 0.9], y: [0.1, 0.6], fall: 0.4 }] },
    'foe.gather': { puffs: [{ shape: 'chip', ink: 'shade', n: 14, size: [0.1, 0.2], life: [0.35, 0.5], speed: [2.6, 3.4], dir: 'in', from: 1.3, y: [0.1, 1], spin: 1 }, { shape: 'mote', ink: 'teal', n: 10, size: [0.08, 0.17], life: [0.35, 0.5], speed: [2.2, 3], dir: 'in', from: 1.2, y: [0.1, 1.2] }], marks: [{ shape: 'swirl', ink: 'teal', size: [1.2, 0.3], life: 0.5, spin: 5 }] },
    'shieldbearer.open': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [1, 0.4], life: [0.16, 0.2], y: [0.9, 0.9], key: true }, { shape: 'splinter', ink: 'wood', n: 10, size: [0.2, 0.13], life: [0.4, 0.7], speed: [2, 4.5], lift: 0.6, fall: 10, spin: 1.5, y: [0.6, 1] }], marks: [{ shape: 'ring', ink: 'gold', size: [0.3, 1.3], life: 0.35, band: 0.12 }] },
    'candlesnuff.cut': { puffs: [{ shape: 'streak', ink: 'teal', n: 14, size: [0.1, 0.03], life: [0.2, 0.4], speed: [2, 5], drag: 3, stretch: 0.35, y: [0.8, 1.1] }, { shape: 'star', ink: 'light', n: 1, size: [0.5, 0.2], life: [0.12, 0.16], y: [1, 1], key: true }] },
    'thread.shield': { puffs: [teal(6)] },
    noticed: {},
    spawn: { puffs: [smoke(5), { shape: 'mote', ink: 'teal', n: 7, size: [0.08, 0.15], life: [0.35, 0.5], speed: [2, 3], dir: 'in', from: 1, y: [0.1, 1] }] },
  },
  zones: {
    'elite.fire': { kind: 'fire', edge: 'danger', join: true, end: 'zone.out', every: [{ rate: 7, perArea: true, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.36, 0.12], life: [0.35, 0.65], speed: [0.2, 0.6], lift: 1, fall: -1.5, y: [0.05, 0.12], upright: true } }] },
    'elite.blink': { kind: 'pull', edge: 'danger', every: [{ rate: 26, puff: { shape: 'mote', ink: 'teal', n: 1, size: [0.07, 0.15], life: [0.25, 0.4], speed: [1.5, 2.4], dir: 'in', from: 0.8, y: [0.1, 0.8] } }] },
    'elite.magnet': { kind: 'pull', edge: 'danger', every: [{ rate: 40, puff: { shape: 'streak', ink: 'teal', n: 1, size: [0.09, 0.06], life: [0.4, 0.7], speed: [0.9, 1.3], dir: 'in', from: 0.95, wide: true, y: [0.1, 0.7], stretch: 0.3 } }] },
    'elite.icy': { kind: 'cold', edge: 'danger', strike: 'elite.icy' },
    thread: { kind: 'plain', hide: true },
  },
  auras: {
    'elite.mirror': { orbit: { shape: 'chip', ink: 'steel', n: 6, size: 0.15, y: 0.95, r: 0.72, speed: 4.5 }, mark: { shape: 'ring', ink: 'steel', size: 0.85, alpha: 0.5 } },
    'elite.last-breath': { every: [{ rate: 26, puff: { shape: 'flame', ink: 'teal', n: 1, size: [0.42, 0.14], life: [0.35, 0.6], speed: [0.5, 1.3], lift: 1, fall: -1.8, from: 0.4, y: [0.1, 1.1], upright: true } }], mark: { shape: 'crack', ink: 'teal', size: 1.1 } },
    // Shield lowered: the Shieldbearer's data.open
    'shieldbearer.open': { orbit: { shape: 'five', ink: 'gold', n: 2, size: 0.15, y: 1.4, r: 0.3, speed: 4, upright: true } },
    'elite.leader': { mark: { shape: 'medal', ink: 'teal', size: 1.25, spin: 0.4, alpha: 0.35 } },
    elite: { mark: { shape: 'ring', ink: 'teal', size: 0.78, alpha: 0.15 }, every: [{ rate: 3, puff: teal(1, { size: [0.11, 0.04] }) }] },
  },
};
