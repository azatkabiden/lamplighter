// World: finds, beacon, campfire, chest, secret, hero level.
import type { Book, Effect, Puff } from '../look.ts';

const up = (shape: Puff['shape'], ink: Puff['ink'], n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape, ink, n, size: [size, size * 0.35], life: [0.7, 1.4], speed: [0.8, 2.2], lift: 0.9, fall: -1, drag: 0.8, from: 0.4, y: [0.1, 0.5], ...o });
const pop = (shape: Puff['shape'], ink: Puff['ink'], n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape, ink, n, size: [size, size * 0.5], life: [0.5, 0.95], speed: [2, 4.5], lift: 0.8, fall: 8, drag: 0.8, y: [0.4, 0.6], spin: 0.8, ...o });
const ring = (ink: Puff['ink'], to: number, life: number, delay = 0): NonNullable<Effect['marks']>[number] => ({ shape: 'ring', ink, size: [0.2, to], life, delay, band: to > 2.2 ? 0.16 : 0.12 });

export const world: Book = {
  effects: {
    'drop.common': { puffs: [pop('mote', 'steel', 4, 0.1)] },
    'drop.rare': { puffs: [pop('star', 'ice', 7, 0.17), up('mote', 'ice', 8, 0.12)], marks: [ring('ice', 1.2, 0.5)], lamp: { ink: 'ice', power: 7, range: 4, life: 0.5 } },
    // A legendary promised by a guardian or boss: the sky opens with a beam, then it falls into a circle of light
    'drop.legendary': {
      rays: [{ style: 'pillar', ink: 'gold', width: 1.5, up: 11, life: 1.2 }],
      marks: [{ shape: 'medal', ink: 'gold', size: [0.4, 1.7], life: 1.8, spin: 0.4, alpha: 0.42 }, ring('gold', 3.4, 0.7), ring('ember', 2.2, 0.6, 0.18)],
      puffs: [{ shape: 'burst', ink: 'light', n: 1, size: [0.6, 1.8], life: [0.25, 0.3], y: [0.6, 0.6], key: true }, pop('five', 'gold', 14, 0.17), up('mote', 'gold', 26, 0.15, { from: 0.9, life: [1, 2.2], over: 0.6 }), pop('leaf', 'gold', 10, 0.13, { fall: 2.5, drag: 2 })],
      lamp: { ink: 'gold', power: 20, range: 9, life: 1.2, y: 1.5 },
    },
    // Promised: a guardian, boss or stash reward. A second beam to the very top of the frame and a wide circle
    'drop.promised': { rays: [{ style: 'pillar', ink: 'gold', width: 3.4, up: 13, life: 2.2 }], marks: [{ shape: 'medal', ink: 'gold', size: [1, 3.2], life: 2.4, spin: -0.3, alpha: 0.42 }, ring('gold', 6, 1.1, 0.1)], puffs: [{ shape: 'mote', ink: 'gold', n: 34, size: [0.09, 0.18], life: [0.6, 1.1], speed: [2.4, 3.6], dir: 'in', from: 3.4, y: [0.1, 2.4], drag: 0.3 }] },
    'drop.embers': { puffs: [pop('mote', 'ember', 6, 0.12)] },
    'drop.spark': { puffs: [pop('mote', 'heal', 5, 0.13)] },
    'pickup.embers': { puffs: [{ shape: 'mote', ink: 'ember', n: 9, size: [0.27, 0.13], life: [0.35, 0.65], speed: [1.5, 3.4], lift: 0.75, drag: 2.5, y: [0.15, 0.4], from: 0.3, to: 'hero', key: true }] },
    'pickup.spark': { puffs: [{ shape: 'mote', ink: 'heal', n: 7, size: [0.17, 0.09], life: [0.35, 0.6], speed: [1, 3], lift: 0.75, drag: 2.5, y: [0.3, 0.5], to: 'hero', key: true }] },
    'pickup.item': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.7, 0.25], life: [0.2, 0.25], y: [0.5, 0.5], key: true }, { shape: 'mote', ink: 'gold', n: 9, size: [0.14, 0.07], life: [0.4, 0.7], speed: [1, 3], lift: 0.7, drag: 2, y: [0.4, 0.6], to: 'hero' }], marks: [ring('gold', 1.1, 0.4)] },
    'pickup.artifact': { puffs: [{ shape: 'burst', ink: 'light', n: 1, size: [0.4, 1.2], life: [0.22, 0.26], y: [0.6, 0.6], key: true }, { shape: 'five', ink: 'gold', n: 14, size: [0.17, 0.08], life: [0.5, 0.9], speed: [1.5, 3.5], lift: 0.7, drag: 2, y: [0.4, 0.6], to: 'hero' }], marks: [ring('gold', 2, 0.6)], lamp: { ink: 'gold', power: 16, range: 6, life: 0.6 } },
    'pickup.note': { puffs: [{ shape: 'leaf', ink: 'sand', n: 6, size: [0.15, 0.09], life: [0.5, 0.8], speed: [1, 2], lift: 0.8, drag: 2, y: [0.3, 0.5], to: 'hero', spin: 0.6 }] },

    // The main moment. Place: beacon base, r: lamp room height. index.ts drives the beam and fireflies from here
    beacon: {
      puffs: [
        { shape: 'mote', ink: 'ember', n: 70, size: [0.2, 0.08], life: [0.9, 1.6], speed: [2.4, 4.6], lift: 1, fall: -2.2, drag: 0.3, from: 1.7, y: [0, 0.6], over: 1.1, key: true },
        { shape: 'flame', ink: 'fire', n: 24, size: [0.5, 0.15], life: [0.5, 0.9], speed: [0.8, 2], lift: 1, fall: -2, from: 1.6, y: [0, 0.3], upright: true, over: 0.8 },
      ],
      marks: [{ shape: 'medal', ink: 'gold', size: [1.2, 3.4], life: 3.2, spin: 0.25, alpha: 0.42 }, { shape: 'ring', ink: 'gold', size: [1, 7], life: 0.8, delay: 0.95, band: 0.2 }, { shape: 'ring', ink: 'gold', size: [1, 18], life: 1.5, delay: 1.05, band: 0.26 }],
    },
    // The glass on top flashes, place: the lamp itself
    'beacon.lit': {
      puffs: [
        { shape: 'burst', ink: 'light', n: 1, size: [1.2, 4.4], life: [0.55, 0.6], key: true }, { shape: 'glow', ink: 'gold', n: 1, size: [3, 6.5], life: [1.4, 1.5], key: true },
        { shape: 'streak', ink: 'gold', n: 40, size: [0.17, 0.05], life: [0.5, 1.1], speed: [5, 11], lift: 0.25, drag: 1.8, fall: 2.5, stretch: 0.2, key: true },
        { shape: 'mote', ink: 'light', n: 80, size: [0.2, 0.1], life: [2, 4.2], speed: [2, 7], lift: 0.15, drag: 0.9, fall: 0.55, over: 0.7 },
      ],
      rays: [{ style: 'pillar', ink: 'light', width: 2.6, up: 12, life: 1.7 }],
      lamp: { ink: 'gold', power: 120, range: 26, life: 2.6, y: 0.4 },
    },
    // The ground around wakes up: called in a wave as warmth spreads
    'beacon.wake': { puffs: [up('leaf', 'leaf', 0.6, 0.13, { spin: 0.4, from: 0.6 }), up('mote', 'gold', 1.4, 0.13, { life: [1.4, 2.8], from: 0.8 }), up('leaf', 'petal', 0.8, 0.11, { spin: 0.4, from: 0.6 })] },

    rest: { puffs: [{ shape: 'flame', ink: 'fire', n: 13, size: [0.46, 0.16], life: [0.5, 1], speed: [0.8, 2.2], lift: 1, fall: -2, from: 0.35, y: [0.1, 0.5], upright: true }, up('mote', 'gold', 26, 0.14, { from: 1.4, life: [1, 2.2], over: 0.7 })], marks: [{ shape: 'medal', ink: 'gold', size: [0.6, 2.4], life: 2, alpha: 0.42 }, ring('gold', 4.5, 0.9), ring('warm', 3.4, 1, 0.2)], lamp: { ink: 'fire', power: 11, range: 9, life: 1.2, y: 1 } },
    'rest.hero': { puffs: [up('leaf', 'heal', 10, 0.15, { to: 'stay', spin: 0.3, from: 0.5 }), up('mote', 'heal', 12, 0.12, { to: 'stay', from: 0.55, over: 0.6 })] },
    'prop.chest.open': { puffs: [{ shape: 'burst', ink: 'light', n: 1, size: [0.4, 1.3], life: [0.25, 0.3], y: [0.75, 0.75], key: true }, pop('mote', 'gold', 16, 0.13, { y: [0.6, 0.8], lift: 0.95 }), pop('five', 'gold', 6, 0.13, { y: [0.6, 0.8] }), up('mote', 'gold', 10, 0.12, { y: [0.5, 0.8], over: 0.8 })], rays: [{ style: 'pillar', ink: 'warm', width: 1.5, up: 3, life: 0.9 }], marks: [ring('gold', 1.6, 0.5)], lamp: { ink: 'gold', power: 18, range: 6, life: 0.9 } },
    'prop.note.open': { puffs: [pop('leaf', 'sand', 5, 0.12, { fall: 3, drag: 2 })] },
    'prop.crack.open': { puffs: [{ shape: 'puff', ink: 'dust', n: 14, size: [0.4, 1], life: [0.5, 1], speed: [1, 3], drag: 2.5, y: [0.2, 1.2] }, pop('chip', 'stone', 16, 0.2)] },
    'prop.thicket.open': { puffs: [pop('leaf', 'leaf', 22, 0.17, { fall: 3, drag: 2, from: 0.8 })] },
    'prop.lantern.lit': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.6, 0.25], life: [0.2, 0.25], y: [1.9, 1.9] }, up('mote', 'gold', 7, 0.11, { y: [1.6, 1.9] })], lamp: { ink: 'gold', power: 12, range: 6, life: 0.7, y: 1.9 } },
    secret: { puffs: [up('mote', 'gold', 24, 0.15, { from: 1, life: [1, 2], over: 0.6 }), pop('five', 'gold', 7, 0.15), { shape: 'puff', ink: 'dust', n: 7, size: [0.3, 0.8], life: [0.4, 0.8], speed: [0.8, 2] }], marks: [{ shape: 'medal', ink: 'gold', size: [0.3, 1.5], life: 1.6, alpha: 0.42 }, ring('gold', 2.4, 0.7)], rays: [{ style: 'pillar', ink: 'gold', width: 1.2, up: 4, life: 1.1 }], lamp: { ink: 'gold', power: 20, range: 7, life: 1 } },
    'secret.reveal': { puffs: [{ shape: 'puff', ink: 'dust', n: 12, size: [0.4, 1], life: [0.5, 0.9], speed: [1, 2.4], drag: 2.5 }, up('mote', 'gold', 14, 0.13, { from: 0.8, over: 0.6 })], marks: [ring('gold', 2.2, 0.8)], lamp: { ink: 'gold', power: 14, range: 6, life: 0.8 } },
    'secret.hum': { marks: [{ shape: 'ring', ink: 'sand', size: [0.15, 0.9], life: 1, alpha: 0.7, band: 0.09 }, { shape: 'ring', ink: 'sand', size: [0.15, 0.7], life: 1, delay: 0.25, alpha: 0.6, band: 0.09 }], puffs: [up('mote', 'sand', 2, 0.08)] },
    levelUp: { rays: [{ style: 'pillar', ink: 'gold', width: 1.9, up: 5.5, life: 1 }], marks: [{ shape: 'medal', ink: 'gold', size: [0.4, 2], life: 1.6, stay: true, spin: 0.5, alpha: 0.42 }, ring('gold', 3.6, 0.8)], puffs: [up('leaf', 'gold', 12, 0.16, { to: 'stay', from: 0.9, spin: 0.5, over: 0.4 }), up('mote', 'light', 24, 0.14, { to: 'stay', from: 0.9, over: 0.7 })], lamp: { ink: 'gold', power: 28, range: 9, life: 1.1, y: 1.6 } },
    // Forge: only the camp knows the spot, so it calls fx.play
    'loot.upgrade': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.7, 0.3], life: [0.16, 0.2], y: [1, 1], key: true }, { shape: 'streak', ink: 'ember', n: 22, size: [0.09, 0.03], life: [0.25, 0.55], speed: [3, 7], lift: 0.5, fall: 9, drag: 1.5, stretch: 0.35, y: [0.95, 1.05] }, up('flame', 'fire', 8, 0.3, { upright: true, y: [0.9, 1] })], marks: [ring('gold', 1.6, 0.5)], lamp: { ink: 'fire', power: 16, range: 6, life: 0.5, y: 1.2 } },
    'loot.transfer': { puffs: [{ shape: 'mote', ink: 'gold', n: 22, size: [0.07, 0.15], life: [0.4, 0.7], speed: [1.6, 2.6], dir: 'in', from: 1.3, y: [0.8, 1.6], key: true }, { shape: 'star', ink: 'light', n: 1, size: [0.7, 0.3], life: [0.2, 0.24], y: [1, 1], delay: 0.55, key: true }], marks: [{ shape: 'medal', ink: 'gold', size: [0.4, 1.2], life: 1, spin: 0.5, alpha: 0.42 }], lamp: { ink: 'gold', power: 14, range: 5, life: 0.6, y: 1.2, delay: 0.5 } },
    'loot.gift': { puffs: [pop('five', 'gold', 14, 0.18), up('flame', 'fire', 12, 0.34, { upright: true })], marks: [ring('fire', 2.6, 0.7)], lamp: { ink: 'fire', power: 20, range: 7, life: 0.9 } },
    'wall.gate': { puffs: [{ shape: 'puff', ink: 'dust', n: 7, size: [0.4, 0.9], life: [0.5, 0.9], speed: [0.8, 2], drag: 2.5 }, pop('chip', 'stone', 5, 0.12)] },
    'raft.arrive': { marks: [ring('ice', 2.4, 0.9)], puffs: [pop('drop', 'ice', 10, 0.13, { spin: 0 })] },
  },
  props: {
    rest: { every: [{ rate: 9, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.34, 0.12], life: [0.4, 0.7], speed: [0.2, 0.6], lift: 1, fall: -1.5, from: 0.14, y: [0.2, 0.35], upright: true } }, { rate: 2, puff: up('mote', 'ember', 1, 0.07) }] },
    'chest.idle': { every: [{ rate: 1.2, puff: { shape: 'star', ink: 'gold', n: 1, size: [0.14, 0.04], life: [0.4, 0.7], from: 0.45, y: [0.4, 0.8] } }] },
    'note.idle': { every: [{ rate: 1.5, puff: up('mote', 'sand', 1, 0.08) }], mark: { shape: 'pool', ink: 'sand', size: 0.6, alpha: 0.5 } },
    'beacon.idle': { mark: { shape: 'medal', ink: 'gold', size: 2.6, spin: 0.12, alpha: 0.4 }, every: [{ rate: 3, puff: up('mote', 'gold', 1, 0.1, { from: 2 }) }] },
  },
};
/** Item on the ground: pillar and circle by rarity. Common has no pillar: it shouldn't distract. */
export const RARITY = {
  common: { ink: 'steel', up: 0, width: 0, size: 0.5, rate: 0.7 }, rare: { ink: 'ice', up: 2.6, width: 0.5, size: 0.62, rate: 2.5 }, legendary: { ink: 'gold', up: 6.5, width: 0.95, size: 0.95, rate: 9 },
} as const;
