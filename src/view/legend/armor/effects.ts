// Legendary armor traits on screen: each has its own paint and shape, and while the trait holds it shows on the hero. The look is next door, in index.ts.
import type { Puff } from '../../fx/look.ts';
import type { Kit, MobLook, ViewContent } from '../../stage/types.ts';
import { dust, flames, flash, gather, motes, puff, sparks } from '../melee/kit.ts';

type Ink = Puff['ink'];
/** Around the body while the status holds. */
const body = (shape: Puff['shape'], ink: Ink, size: Puff['size'], o: Partial<Puff> = {}): Puff => puff(shape, ink, 1, size, [0.45, 0.85], { from: 0.5, speed: [0.2, 0.6], lift: 1, fall: -1.2, y: [0.2, 1.1], to: 'stay', ...o });
const ring = (ink: Ink, to: number, o: { from?: number; delay?: number; life?: number; band?: number } = {}) => ({ shape: 'ring', ink, size: [o.from ?? 0.4, to], life: o.life ?? 0.4, band: o.band ?? 0.16, delay: o.delay } as const);
/** Fox stars in a row over the head: as many lit as artifacts counted. */
const stars = (n: number, ink: Ink, size: number): Puff[] => Array.from({ length: n }, (_, i) => puff('five', ink, 1, [size, size * 0.8], [0.9, 0.9], { y: [2.05 + i * size * 1.2, 2.05 + i * size * 1.2], delay: i * 0.07, to: 'stay', key: true, upright: true }));

/** Twin: an empty jacket puffed up by the wind. Pale, sways in place. */
const BODY = 'legend/armor/draft', HEAD = 'legend/armor/head';
const twin: MobLook = {
  model: BODY, uses: [HEAD], tall: 1.9,
  make(kit: Kit) {
    const parts = [kit.copy(BODY, 'prop'), kit.copy(HEAD, 'prop')];
    let born = -1;
    return {
      death: 0.3,
      update(_a, at, f) {
        if (born < 0) born = f.time;
        const t = f.time - born, k = Math.min(1, t / 0.12), hit = at.flash ?? 0;
        for (const { actor } of parts) {
          actor.visible = true;
          actor.position.set(at.x + 0.05 * Math.sin(t * 9), at.y + 0.06 + 0.04 * Math.sin(t * 6), at.z);
          actor.turn.set(0.05 * Math.sin(t * 11) + hit * 0.2, Math.sin(at.turn / 2), 0.06 * Math.sin(t * 8), Math.cos(at.turn / 2)).normalize();
          actor.scale = 0.7 + 0.3 * k;
          actor.flash = hit;
          actor.opacity = 0.72;
          actor.tint.setRGB(0.75, 1.05, 1.35);
        }
      },
      free() { for (const p of parts) p.free(); },
    };
  },
};

const things = gather({
  // ───────────── Cloaks
  'first-fire': {
    sounds: [''],
    effects: { '': { puffs: [flames(22, 0.55, { on: 'ring', speed: [1, 2.4], from: 0.6 }), sparks('gold', 14, { speed: [4, 8] })], marks: [ring('fire', 2.6), ring('gold', 2, { delay: 0.08 })], lamp: { ink: 'fire', power: 14, range: 8, life: 0.5 } } },
    zone: { kind: 'plain', hide: true, every: [{ rate: 26, puff: body('flame', 'fire', [0.34, 0.1], { from: 0.6, y: [0.05, 0.5], upright: true }) }, { rate: 14, puff: motes('gold', 1, { from: 0.55, y: [0.4, 1.3] }) }], lamp: { ink: 'fire', power: 11, range: 6.5, life: 1, y: 1.1 } },
  },
  'ignat-cloak': {
    sounds: [''],
    effects: { '': { puffs: [flash('gold', 1.1, 1.2), motes('ember', 16, { from: 0.6 })], marks: [ring('ember', 1.9)], lamp: { ink: 'gold', power: 9, range: 6, life: 0.5 } } },
    // Second charge smolders in the hem
    zone: { kind: 'plain', hide: true, every: [{ rate: 14, puff: body('mote', 'gold', [0.22, 0.07], { from: 0.45, y: [0.1, 0.7], life: [0.8, 1.4] }) }, { rate: 9, puff: body('flame', 'ember', [0.28, 0.1], { from: 0.5, y: [0.05, 0.2], upright: true }) }], lamp: { ink: 'gold', power: 5, range: 4.5, life: 1, y: 0.7 } },
  },

  // ───────────── Jackets
  draft: {
    sounds: ['', '.end'],
    effects: {
      '': { marks: [{ shape: 'swirl', ink: 'mist', size: [0.5, 2.6], life: 0.5, spin: 6 }, ring('ice', 1.7)], puffs: [puff('arc', 'ice', 6, [0.5, 0.9], [0.25, 0.4], { speed: [1.5, 3], y: [0.4, 1.3] }), puff('feather', 'light', 9, [0.24, 0.14], [0.6, 1], { speed: [1, 3], lift: 0.6, drag: 2, fall: 1.4, y: [0.5, 1.3], spin: 0.4 }), dust(7)], lamp: { ink: 'ice', power: 7, range: 5, life: 0.4 } },
      '.end': { marks: [{ shape: 'swirl', ink: 'mist', size: [1.8, 0.3], life: 0.4, spin: 9 }], puffs: [puff('feather', 'light', 16, [0.28, 0.15], [0.6, 1.2], { speed: [1.2, 3.2], lift: 0.8, drag: 1.8, fall: 1.2, y: [0.4, 1.5], spin: 0.4 }), puff('puff', 'mist', 8, [0.4, 1], [0.4, 0.7], { speed: [1, 2.4], drag: 2.5, y: [0.3, 1.3] })] },
    },
  },
  'blank-letter': {
    sounds: ['', '.lost'],
    effects: {
      '': { puffs: [puff('chip', 'light', 9, [0.28, 0.2], [0.6, 1.1], { from: 0.5, speed: [0.8, 2], lift: 1, fall: -1, drag: 1, y: [0.3, 1], spin: 0.6 }), flash('light', 1, 1.1)], marks: [ring('gold', 2), { shape: 'swirl', ink: 'mist', size: [2.2, 0.8], life: 0.45, spin: 5 }], lamp: { ink: 'light', power: 7, range: 5, life: 0.4 } },
      // Leaves have fallen: no more bonus
      '.lost': { puffs: [puff('chip', 'steel', 14, [0.26, 0.17], [0.6, 1.2], { speed: [2, 4.5], lift: 0.6, fall: 6, drag: 1.4, y: [0.6, 1.4], spin: 0.9 })], marks: [ring('steel', 1.4, { from: 1, life: 0.25 })] },
    },
    // While the letter flies, wind and leaves trail behind
    zone: { kind: 'plain', hide: true, every: [{ rate: 12, puff: body('chip', 'light', [0.26, 0.16], { to: undefined, spin: 0.5, fall: 0.4, y: [0.4, 1.3], life: [0.5, 0.9] }) }, { rate: 18, puff: body('streak', 'gold', [0.11, 0.03], { to: undefined, stretch: 0.3, y: [0.1, 0.9], speed: [0.4, 0.9] }) }], lamp: { ink: 'light', power: 4, range: 4, life: 1, y: 1 } },
  },

  // ───────────── Shells
  'stone-word': {
    sounds: [''],
    effects: { '': { marks: [{ shape: 'crack', ink: 'soot', size: [1.8, 2.1], life: 1.4 }, ring('gold', 1.2, { from: 2.4, life: 0.35 })], puffs: [puff('chip', 'stone', 16, [0.26, 0.2], [0.5, 0.9], { on: 'ring', from: 0.8, speed: [0.4, 1], lift: 1, fall: 3, y: [0, 0.1], spin: 0.6 }), dust(12)], lamp: { ink: 'gold', power: 6, range: 4, life: 0.35 } } },
    // Shards hang around while the hero stands
    zone: { kind: 'plain', edge: 'safe', alpha: 0.7, every: [{ rate: 14, puff: body('chip', 'metal', [0.22, 0.15], { from: 0.85, speed: [0.05, 0.15], fall: -0.5, y: [0.3, 1.2], spin: 0.25, life: [0.7, 1.1] }) }, { rate: 6, puff: body('mote', 'gold', [0.13, 0.05], { from: 0.8 }) }], lamp: { ink: 'gold', power: 4, range: 3.5, life: 1, y: 0.5 } },
  },
  'beacon-door': {
    sounds: [''],
    effects: { '': { rays: [{ style: 'pillar', ink: 'light', width: 1.3, up: 9, life: 0.8, flash: true }], marks: [ring('light', 5, { life: 0.55, band: 0.3 }), ring('gold', 3.6, { delay: 0.1, life: 0.55, band: 0.2 }), { shape: 'burst', ink: 'gold', size: [1.5, 4], life: 0.5 }], puffs: [flash('light', 1.4, 1.2), motes('light', 26, { speed: [1.5, 4.5] }), sparks('gold', 18)], lamp: { ink: 'light', power: 16, range: 10, life: 0.9 } } },
    zone: { kind: 'light', edge: 'safe', every: [{ rate: 26, puff: body('mote', 'light', [0.18, 0.06], { from: 0.6 }) }, { rate: 10, puff: body('streak', 'gold', [0.12, 0.04], { from: 0.65, stretch: 0.5, speed: [1, 2], y: [0.1, 0.6] }) }], lamp: { ink: 'light', power: 13, range: 8, life: 1, y: 1.4 } },
  },

  // ───────────── Chainmail
  'evening-bell': {
    sounds: [''],
    effects: {
      '': { r: 'value', marks: [{ shape: 'ring', ink: 'ice', size: [0.2, 1.15], life: 0.6, wide: true, band: 0.24 }, { shape: 'ring', ink: 'gold', size: [0.15, 1], life: 0.65, wide: true, band: 0.16, delay: 0.12 }, { shape: 'ring', ink: 'ice', size: [0.1, 0.8], life: 0.7, wide: true, band: 0.12, delay: 0.24 }], puffs: [flash('gold', 1.2, 1.1), puff('arc', 'ice', 9, [0.6, 1.1], [0.35, 0.55], { speed: [3, 6], drag: 2.5, y: [0.7, 1.2] })], lamp: { ink: 'gold', power: 9, range: 6, life: 0.5 } },
    },
  },
  'third-blow': {
    sounds: ['.ready', ''],
    effects: {
      '.ready': { puffs: [flash('hurt', 0.9, 1.1), sparks('hurt', 9, { dir: 'in', from: 1.3, speed: [3, 5], y: [0.5, 1.2] })], marks: [ring('hurt', 0.9, { from: 2, life: 0.3 })], lamp: { ink: 'hurt', power: 6, range: 4, life: 0.3 } },
      '': { aim: 'actor', rays: [{ style: 'beam', ink: 'hurt', width: 0.4, life: 0.24, y: [1, 0.9] }, { style: 'tail', ink: 'gold', width: 0.26, life: 0.3, y: [1, 0.9] }], puffs: [flash('hurt', 1.2, 1)], marks: [ring('hurt', 2)], lamp: { ink: 'hurt', power: 11, range: 6, life: 0.3 } },
      hit: { puffs: [flash('hurt', 1.2, 0), sparks('gold', 12, { y: [-0.2, 0.2] }), puff('splinter', 'steel', 7, [0.24, 0.14], [0.3, 0.6], { speed: [2, 5], lift: 0.5, fall: 9, y: [-0.1, 0.3], spin: 1.2 })], marks: [{ shape: 'claw', ink: 'hurt', size: [1.5, 1.7], life: 0.4, turn: 'any' }] },
    },
    zone: { kind: 'plain', hide: true, every: [{ rate: 20, puff: body('flame', 'hurt', [0.34, 0.12], { from: 0.55, y: [0.1, 0.9], upright: true }) }, { rate: 9, puff: body('arc', 'hurt', [0.4, 0.65], { from: 0.5, y: [0.6, 1.2], life: [0.2, 0.35] }) }], lamp: { ink: 'hurt', power: 6, range: 4, life: 1, y: 1 } },
  },

  // ───────────── Hunter's coats
  'wolf-shadow': {
    sounds: [''],
    effects: { '': { puffs: [flash('ice', 1.2, 1.1), sparks('ice', 14, { dir: 'along', cone: 0.5, speed: [6, 11], y: [0.8, 1.2] }), puff('puff', 'shade', 12, [0.35, 0.9], [0.4, 0.8], { dir: 'back', cone: 0.9, speed: [1.5, 4], drag: 3, y: [0.3, 1.1] })], marks: [{ shape: 'claw', ink: 'ice', size: [1.9, 2.3], life: 0.5, turn: 'face' }], lamp: { ink: 'ice', power: 9, range: 6, life: 0.3 } } },
    // A shade tags along and waits for the shot
    zone: { kind: 'plain', hide: true, every: [{ rate: 20, puff: body('puff', 'shade', [0.4, 0.75], { to: undefined, y: [0.05, 0.5], speed: [0.1, 0.4], fall: -0.4 }) }, { rate: 13, puff: body('streak', 'ice', [0.11, 0.03], { stretch: 0.3, y: [0.4, 1.3] }) }], lamp: { ink: 'ice', power: 5, range: 4, life: 1, y: 1.1 } },
  },
  'good-hunt': {
    sounds: [''],
    effects: { '': { puffs: [flash('gold', 1.1, 0.9), puff('splinter', 'gold', 2, [0.75, 0.6], [0.5, 0.5], { from: 0.35, speed: [0.5, 1], lift: 1, y: [0.7, 1.1], to: 'hero', key: true }), puff('leaf', 'leaf', 10, [0.22, 0.13], [0.6, 1.1], { speed: [1.2, 3], lift: 0.6, fall: 3, drag: 1.6, y: [0.4, 1.1], spin: 0.7 }), motes('gold', 10, { to: 'hero' })], marks: [ring('gold', 1.6)], lamp: { ink: 'gold', power: 7, range: 5, life: 0.35 } } },
  },

  // ───────────── Herbalist's robes
  'mint-wind': {
    sounds: [''],
    effects: { '': { r: 'value', marks: [{ shape: 'ring', ink: 'heal', size: [0.1, 1.03], life: 0.5, wide: true, band: 0.3 }, { shape: 'ring', ink: 'ice', size: [0.08, 0.85], life: 0.55, wide: true, band: 0.18, delay: 0.08 }, { shape: 'swirl', ink: 'mist', size: [0.4, 2], life: 0.6, wide: true, spin: 4, alpha: 0.25 }], puffs: [puff('leaf', 'heal', 30, [0.32, 0.18], [0.5, 0.95], { speed: [5, 10], drag: 2.2, lift: 0.2, fall: 0.5, y: [0.3, 1.2], spin: 0.7 }), puff('leaf', 'leaf', 16, [0.3, 0.18], [0.6, 1.1], { speed: [3, 8], drag: 2, lift: 0.3, fall: 1, y: [0.3, 1.2], spin: 0.7 }), motes('ice', 12, { speed: [2, 5] })], lamp: { ink: 'heal', power: 11, range: 8, life: 0.5 } } },
  },
  'tea-for-two': {
    sounds: [''],
    effects: { '': { puffs: [flash('gold', 1.1, 1.1), puff('puff', 'dust', 12, [0.35, 0.9], [0.6, 1.1], { from: 0.3, speed: [0.6, 1.6], lift: 1, fall: -1, y: [0.6, 1.3] }), motes('gold', 14)], marks: [ring('gold', 1.9, { band: 0.24 }), ring('warm', 1.4, { delay: 0.1 })], lamp: { ink: 'gold', power: 9, range: 6, life: 0.45 } } },
    // Shield: golden circle at the feet and steam over the shoulders
    zone: { kind: 'plain', edge: 'safe', alpha: 0.9, every: [{ rate: 12, puff: body('arc', 'gold', [0.45, 0.6], { from: 0.62, speed: [0.05, 0.15], y: [0.4, 1.2], life: [0.3, 0.5], fall: 0 }) }, { rate: 7, puff: body('puff', 'dust', [0.2, 0.5], { from: 0.3, y: [1, 1.6], fall: -0.8 }) }], lamp: { ink: 'gold', power: 6, range: 4.5, life: 1, y: 1 } },
  },

  // ───────────── Miner's jackets
  'last-lamp': {
    sounds: [''],
    effects: { '': { puffs: [flash('light', 1.3, 1.7), motes('gold', 20, { speed: [1.5, 4] })], marks: [ring('light', 8, { life: 0.5, band: 0.26 }), ring('gold', 6.4, { life: 0.55, delay: 0.08 })], lamp: { ink: 'light', power: 15, range: 9, life: 0.6 } } },
    zone: { kind: 'light', edge: 'safe', alpha: 0.9, every: [{ rate: 0.55, perArea: true, puff: motes('gold', 1, { from: 0, size: [0.16, 0.06] }) }, { rate: 5, puff: body('mote', 'light', [0.2, 0.08], { y: [1.3, 1.8] }) }], lamp: { ink: 'light', power: 13, range: 8, life: 1, y: 1.7 } },
  },
  bedrock: {
    sounds: [''],
    effects: { '': { puffs: [flash('gem', 1.3, 1.1), puff('splinter', 'gem', 14, [0.5, 0.3], [0.5, 0.9], { on: 'ring', from: 0.7, speed: [0.8, 2], lift: 1, fall: 1.5, y: [0, 0.4], upright: true }), puff('chip', 'stone', 14, [0.24, 0.17], [0.5, 0.9], { from: 0.7, speed: [1, 2.6], lift: 1, fall: 6, y: [0, 0.2], spin: 0.7 }), motes('gem', 12)], marks: [{ shape: 'crack', ink: 'gem', size: [2, 2.4], life: 1 }, ring('gem', 2.2, { band: 0.22 })], lamp: { ink: 'gem', power: 11, range: 6, life: 0.7 } } },
  },

  // ───────────── Mantles
  'short-circuit': {
    sounds: [''],
    effects: {
      '': { aim: 'actor', rays: [{ style: 'bolt', ink: 'shock', width: 0.3, life: 0.3, y: [1.3, 0.8] }, { style: 'bolt', ink: 'gold', width: 0.16, life: 0.36, y: [1.2, 0.9], delay: 0.05 }], puffs: [flash('shock', 0.9, 1.3)], lamp: { ink: 'shock', power: 10, range: 7, life: 0.3 } },
      hit: { puffs: [flash('shock', 0.9, 0), sparks('shock', 9, { y: [-0.2, 0.2] })], marks: [{ shape: 'scorch', ink: 'soot', size: [0.7, 0.75], life: 1.6 }] },
    },
  },
  'fox-stars': {
    sounds: ['.1', '.2', ''],
    effects: {
      '.1': { puffs: [...stars(1, 'ember', 0.5), motes('ember', 5)] },
      '.2': { puffs: [...stars(2, 'ember', 0.5), motes('ember', 8)] },
      '': { puffs: [...stars(3, 'ember', 0.56), puff('star', 'ember', 14, [0.36, 0.12], [0.5, 0.9], { speed: [3, 7], drag: 2.5, y: [0.6, 1.3], spin: 0.4 }), flash('gold', 1.3, 1.2)], marks: [ring('ember', 2.8, { band: 0.24 }), ring('gold', 2, { delay: 0.08 })], lamp: { ink: 'ember', power: 13, range: 7, life: 0.6 } },
    },
  },
});

/** Everything but the look: hooked up in index.ts. */
export const effects: ViewContent = { mobs: { 'legend.draft': twin }, zones: things.zones, shots: things.shots, fx: things.fx, sounds: things.sounds };
