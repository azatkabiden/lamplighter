// Fourteen artifacts. Everything standing on the ground is marked with the help outline: it's the player's field.
import type { Book, Puff } from '../look.ts';

const mote = (ink: Puff['ink'], n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink, n, size: [0.14, 0.05], life: [0.5, 1], speed: [0.5, 1.8], lift: 0.8, drag: 1.2, fall: -0.8, from: 0.4, y: [0.2, 0.9], ...o });
const soil = (n: number): Puff => ({ shape: 'chip', ink: 'wood', n, size: [0.15, 0.1], life: [0.4, 0.8], speed: [1.5, 4], lift: 0.8, fall: 11, from: 0.35, y: [0, 0.1], spin: 1 });
const dust: Puff = { shape: 'puff', ink: 'dust', n: 6, size: [0.3, 0.75], life: [0.4, 0.8], speed: [0.6, 1.8], drag: 2.5, y: [0.05, 0.3] };

export const artifacts: Book = {
  effects: {
    'artifact.top': { puffs: [dust, mote('gold', 6)] },
    'artifact.top.end': { puffs: [dust, { shape: 'splinter', ink: 'wood', n: 6, size: [0.13, 0.09], life: [0.35, 0.6], speed: [1.5, 3], lift: 0.7, fall: 9, spin: 1.5 }] },
    'artifact.bell': { marks: [{ shape: 'ring', ink: 'ice', size: [0.4, 5.2], life: 0.6, band: 0.18 }, { shape: 'ring', ink: 'ice', size: [0.3, 4.4], life: 0.7, delay: 0.14, band: 0.18 }, { shape: 'frost', ink: 'ice', size: [2, 4.6], life: 1.3, alpha: 0.7 }], puffs: [{ shape: 'flake', ink: 'ice', n: 26, size: [0.25, 0.1], life: [0.5, 0.9], speed: [5, 11], drag: 2.4, y: [0.3, 1.1], spin: 0.3 }, { shape: 'arc', ink: 'light', n: 3, size: [0.4, 0.9], life: [0.25, 0.35], y: [1.4, 1.5], speed: [0.5, 1] }], lamp: { ink: 'ice', power: 26, range: 9, life: 0.5, y: 1.4 } },
    'artifact.fireflies': { puffs: [mote('gold', 14, { speed: [1.5, 3.5] })], marks: [{ shape: 'ring', ink: 'gold', size: [0.3, 1.5], life: 0.45, band: 0.12 }] },
    // Lightning: from the previous point to the new one; the first falls from above
    'artifact.thunder-jar': { rays: [{ style: 'bolt', ink: 'shock', width: 0.24, life: 0.32, y: [0.9, 0.7] }, { style: 'bolt', ink: 'shock', width: 0.1, life: 0.24, y: [1, 0.8], delay: 0.04 }] },
    'artifact.thunder-jar.hit': { puffs: [{ shape: 'streak', ink: 'shock', n: 9, size: [0.09, 0.03], life: [0.16, 0.34], speed: [4, 8], drag: 4, stretch: 0.35, y: [0.6, 0.9] }, { shape: 'star', ink: 'shock', n: 1, size: [0.6, 0.25], life: [0.14, 0.18], y: [0.7, 0.7], key: true }], marks: [{ shape: 'scorch', ink: 'soot', size: [0.6, 0.65], life: 2 }], lamp: { ink: 'shock', power: 8, range: 6, life: 0.25 } },
    'artifact.thunder-jar.sky': { rays: [{ style: 'bolt', ink: 'shock', width: 0.34, up: 8, life: 0.3 }], marks: [{ shape: 'ring', ink: 'shock', size: [0.3, 1.7], life: 0.3, band: 0.12 }] },
    'artifact.hook': { puffs: [{ shape: 'star', ink: 'steel', n: 1, size: [0.6, 0.2], life: [0.12, 0.16], y: [0.9, 0.9], key: true }, { shape: 'streak', ink: 'gold', n: 7, size: [0.08, 0.03], life: [0.15, 0.3], speed: [3, 6], stretch: 0.35, drag: 3, y: [0.8, 1] }] },
    'artifact.tar.fire': { puffs: [{ shape: 'flame', ink: 'fire', n: 18, size: [0.36, 0.12], life: [0.35, 0.7], speed: [0.6, 1.6], lift: 1, fall: -2, from: 0.9, wide: true, y: [0, 0.2], upright: true }], marks: [{ shape: 'ring', ink: 'fire', size: [0.2, 1.05], life: 0.4, wide: true, band: 0.2 }], lamp: { ink: 'fire', power: 16, range: 8, life: 0.6 } },
    'artifact.owl-feather': { puffs: [{ shape: 'feather', ink: 'steel', n: 12, size: [0.26, 0.16], life: [0.6, 1.2], speed: [1, 3], lift: 0.6, drag: 2, fall: 1.4, y: [0.5, 1.1], spin: 0.25 }], marks: [{ shape: 'swirl', ink: 'mist', size: [0.4, 1.4], life: 0.6, spin: 5, stay: true }] },
    'artifact.mirror': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [1.1, 0.4], life: [0.2, 0.25], y: [1, 1], key: true }], marks: [{ shape: 'ring', ink: 'steel', size: [0.3, 1.4], life: 0.35, stay: true, band: 0.12 }] },
    'artifact.owl-feather.end': { puffs: [{ shape: 'feather', ink: 'mist', n: 4, size: [0.16, 0.12], life: [0.5, 0.9], speed: [0.4, 1], fall: 1.2, drag: 2, y: [0.6, 1.2], spin: 0.3 }] },
    'artifact.drum.end': { puffs: [{ shape: 'mote', ink: 'ember', n: 7, size: [0.12, 0.04], life: [0.4, 0.8], speed: [0.4, 1.2], lift: 0.8, y: [0.3, 1] }] },
    'artifact.mirror.end': { puffs: [{ shape: 'chip', ink: 'steel', n: 9, size: [0.13, 0.06], life: [0.3, 0.6], speed: [1, 3], lift: 0.4, fall: 7, y: [0.7, 1.1], spin: 1 }] },
    'artifact.drum': { marks: [{ shape: 'ring', ink: 'ember', size: [0.3, 2.6], life: 0.5, band: 0.18 }, { shape: 'ring', ink: 'gold', size: [0.3, 1.8], life: 0.45, delay: 0.13, band: 0.12 }], puffs: [dust, mote('ember', 9)] },
    'artifact.hourglass': { marks: [{ shape: 'ring', ink: 'sand', size: [9, 0.6], life: 0.6, band: 0.18 }, { shape: 'swirl', ink: 'sand', size: [1, 5], life: 1, spin: 1.5 }], puffs: [{ shape: 'mote', ink: 'sand', n: 36, size: [0.12, 0.05], life: [0.6, 1.1], speed: [3, 5], dir: 'in', from: 4.5, y: [0.2, 1.6], drag: 0.6 }] },
    'artifact.hourglass.end': { marks: [{ shape: 'ring', ink: 'sand', size: [0.5, 7], life: 0.5, band: 0.18 }] },
    'artifact.warm-stone': { puffs: [mote('fire', 12)], marks: [{ shape: 'ring', ink: 'gold', size: [0.4, 4.2], life: 0.5, band: 0.18 }] },
    'artifact.glow-jar.land': { puffs: [{ shape: 'chip', ink: 'ice', n: 9, size: [0.13, 0.08], life: [0.3, 0.6], speed: [1.5, 3.5], lift: 0.6, fall: 9, spin: 1 }, mote('light', 26, { speed: [1, 5], life: [0.8, 1.6] })], marks: [{ shape: 'ring', ink: 'light', size: [0.4, 5], life: 0.55, band: 0.18 }], lamp: { ink: 'light', power: 18, range: 8, life: 0.7 } },
    'artifact.tar.land': { puffs: [{ shape: 'drop', ink: 'tar', n: 20, size: [0.22, 0.13], life: [0.4, 0.8], speed: [2, 5], lift: 0.65, fall: 10, stretch: 0.08 }, { shape: 'splinter', ink: 'wood', n: 10, size: [0.2, 0.13], life: [0.4, 0.8], speed: [2, 4.5], lift: 0.7, fall: 10, spin: 1.4 }], marks: [{ shape: 'splash', ink: 'tar', size: [1.5, 4.2], life: 0.5 }] },
    'wall.artifact.seed': { puffs: [soil(16), dust, { shape: 'leaf', ink: 'leaf', n: 24, size: [0.2, 0.12], life: [0.5, 1.1], speed: [1, 3.4], lift: 0.8, fall: 3, drag: 1.6, from: 1.2, y: [0.2, 1.2], spin: 0.7 }] },
    'wall.artifact.seed.off': { puffs: [{ shape: 'leaf', ink: 'leaf', n: 18, size: [0.18, 0.1], life: [0.6, 1.2], speed: [0.4, 1.6], lift: 0.4, fall: 2.5, drag: 1.6, from: 1.4, y: [0.3, 1.4], spin: 0.7 }] },
    'prop.artifact.burrow.open': { puffs: [soil(14), dust] },
    'artifact.burrow.in': { puffs: [soil(12), dust], marks: [{ shape: 'swirl', ink: 'dust', size: [1.3, 0.2], life: 0.4, spin: 7 }] },
    'artifact.burrow.out': { puffs: [soil(18), dust], marks: [{ shape: 'ring', ink: 'dust', size: [0.3, 1.6], life: 0.4, band: 0.12 }] },
    'kit.chain': { r: 'value', marks: [{ shape: 'ring', ink: 'gold', size: [0.3, 1.05], life: 0.35, wide: true, band: 0.16 }], puffs: [{ shape: 'arc', ink: 'gold', n: 6, size: [0.4, 0.7], life: [0.2, 0.3], speed: [4, 7], drag: 3, y: [0.8, 1] }] },
  },
  zones: {
    'artifact.tar': { kind: 'tar', edge: 'safe', every: [{ rate: 0.25, perArea: true, puff: { shape: 'bubble', ink: 'tar', n: 1, size: [0.1, 0.25], life: [0.6, 1], y: [0.05, 0.08] } }] },
    'artifact.tar.fire': { kind: 'fire', edge: 'safe', alpha: 0.8, every: [{ rate: 1.6, perArea: true, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.4, 0.13], life: [0.4, 0.8], speed: [0.2, 0.7], lift: 1, fall: -1.7, y: [0.05, 0.12], upright: true } }], lamp: { ink: 'fire', power: 13, range: 7, life: 1, y: 1 } },
    'artifact.warm-stone': { kind: 'light', edge: 'safe', every: [{ rate: 0.5, perArea: true, puff: { shape: 'leaf', ink: 'heal', n: 1, size: [0.12, 0.06], life: [0.8, 1.4], speed: [0.3, 0.8], lift: 1, fall: -0.6, y: [0.05, 0.3], spin: 0.2 } }], lamp: { ink: 'fire', power: 9, range: 6, life: 1, y: 0.8 } },
    'artifact.glow-jar': { kind: 'light', edge: 'safe', every: [{ rate: 0.7, perArea: true, puff: mote('light', 1, { size: [0.13, 0.07], life: [1, 2] }) }], lamp: { ink: 'light', power: 11, range: 8, life: 1, y: 1.6 } },
    'artifact.firefly': { kind: 'plain', hide: true, every: [{ rate: 18, puff: { shape: 'mote', ink: 'gold', n: 1, size: [0.13, 0.04], life: [0.25, 0.5], y: [0.85, 1.05] } }] },
  },
  auras: {
    'artifact.owl-feather': { every: [{ rate: 7, puff: { shape: 'feather', ink: 'steel', n: 1, size: [0.2, 0.12], life: [0.6, 1.1], speed: [0.2, 0.7], fall: 1.1, drag: 1.5, from: 0.3, y: [0.5, 1.1], spin: 0.2 } }], mark: { shape: 'swirl', ink: 'mist', size: 0.85, spin: 3 } },
    'artifact.mirror': { orbit: { shape: 'chip', ink: 'steel', n: 7, size: 0.16, y: 0.9, r: 0.85, speed: 3.6 }, mark: { shape: 'ring', ink: 'light', size: 1.05 } },
    'artifact.drum': { mark: { shape: 'medal', ink: 'ember', size: 0.95, spin: 1.4, alpha: 0.7 }, every: [{ rate: 7, puff: mote('ember', 1, { size: [0.11, 0.04] }) }] },
    'potion.boiler': { every: [{ rate: 6, puff: { shape: 'puff', ink: 'mist', n: 1, size: [0.18, 0.4], life: [0.4, 0.7], speed: [0.2, 0.5], lift: 0.9, from: 0.3, y: [0.2, 0.6] } }] },
    'potion.mint-ice': { every: [{ rate: 4, puff: { shape: 'leaf', ink: 'leaf', n: 1, size: [0.12, 0.07], life: [0.5, 0.9], speed: [0.2, 0.6], lift: 0.8, from: 0.4, y: [0.3, 1], spin: 0.3 } }] },
    // Hourglass: foes bog down in sand. Placed by index.ts while env.foeTempo < 1
    sand: { every: [{ rate: 5, puff: { shape: 'mote', ink: 'sand', n: 1, size: [0.09, 0.05], life: [0.7, 1.2], speed: [0.05, 0.2], fall: 0.5, from: 0.45, y: [0.7, 1.4] } }], mark: { shape: 'swirl', ink: 'sand', size: 0.75, spin: 0.7, alpha: 0.8 } },
  },
  props: {
    'artifact.burrow': { mark: { shape: 'puddle', ink: 'soot', size: 0.75 }, every: [{ rate: 2, puff: { shape: 'puff', ink: 'dust', n: 1, size: [0.12, 0.3], life: [0.5, 0.9], speed: [0.1, 0.4], lift: 0.9, from: 0.4, y: [0.05, 0.1] } }] },
  },
};
