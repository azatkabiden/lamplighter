// Combat: hits by material, weapon trails, projectiles, flash, statuses, death.
import type { AuraLook, Book, Effect, Puff, Slash } from '../look.ts';

/** Crumb: flies along the hit and falls. */
const bits = (shape: Puff['shape'], ink: Puff['ink'], n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape, ink, n, size: [size * 1.25, size * 0.95], life: [0.4, 0.75], speed: [2.2, 5.5], dir: 'along', cone: 0.85, lift: 0.5, drag: 1.5, fall: 13, from: 0.12, y: [0, 0.25], spin: 1.6, ...o });
const sparks = (ink: Puff['ink'], n: number, o: Partial<Puff> = {}): Puff =>
  ({ shape: 'streak', ink, n, size: [0.085, 0.03], life: [0.14, 0.32], speed: [4, 9], dir: 'along', cone: 0.95, lift: 0.35, drag: 4, fall: 7, stretch: 0.42, y: [0, 0.15], ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.3], life: [0.35, 0.75], speed: [1, 2.4], lift: 0.15, drag: 3.5, fall: -0.5, y: [0.08, 0.2], spin: 0.12, ...o });
const rising = (shape: Puff['shape'], ink: Puff['ink'], n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape, ink, n, size: [size, size * 0.4], life: [0.6, 1.2], speed: [0.5, 1.5], lift: 0.9, drag: 0.8, fall: -1.4, from: 0.4, y: [0.1, 0.6], ...o });

const matter: Record<string, Effect> = {
  'matter.bark': { puffs: [bits('splinter', 'wood', 6, 0.12), bits('leaf', 'leaf', 2, 0.1, { fall: 4, drag: 3 }), sparks('gold', 2)] },
  'matter.slime': { puffs: [bits('drop', 'slime', 8, 0.11, { spin: 0, stretch: 0.12 })] },
  'matter.stone': { puffs: [bits('chip', 'stone', 6, 0.12), sparks('gold', 5), dust(1, 0.3)] },
  'matter.ice': { puffs: [bits('chip', 'ice', 7, 0.11), sparks('ice', 3)] },
  'matter.rag': { puffs: [bits('leaf', 'rag', 5, 0.12, { fall: 5, drag: 3 }), dust(2, 0.28)] },
  'matter.metal': { puffs: [sparks('gold', 11), bits('chip', 'metal', 2, 0.07)] },
};

const hits: Record<string, Effect> = {
  hit: { puffs: [{ shape: 'star', ink: 'steel', n: 1, size: [0.5, 0.22], life: [0.1, 0.13], key: true }, sparks('teal', 3)] },
  'hit.heavy': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [0.8, 0.35], life: [0.13, 0.17], key: true }, dust(5, 0.4), sparks('gold', 4)], marks: [{ shape: 'ring', ink: 'dust', size: [0.35, 1.1], life: 0.35, band: 0.12 }] },
  'hit.crit': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [1.0, 0.5], life: [0.16, 0.2], spin: 0.35, key: true }, { shape: 'star', ink: 'light', n: 1, size: [0.55, 0.8], life: [0.12, 0.16], key: true }, sparks('gold', 9, { speed: [6, 12] })], lamp: { ink: 'gold', power: 5, range: 3.5, life: 0.18 } },
  'hit.small': { puffs: [{ shape: 'star', ink: 'steel', n: 1, size: [0.26, 0.12], life: [0.08, 0.12] }] },
  'hit.fire': { puffs: [{ shape: 'flame', ink: 'fire', n: 5, size: [0.26, 0.1], life: [0.25, 0.5], speed: [0.8, 2.4], lift: 0.7, fall: -2, upright: true, from: 0.2 }, sparks('ember', 4)] },
  'hit.cold': { puffs: [bits('flake', 'ice', 5, 0.13, { fall: 2, drag: 3, spin: 0.4 }), { shape: 'puff', ink: 'mist', n: 2, size: [0.25, 0.55], life: [0.3, 0.5], speed: [0.3, 1] }] },
  'hit.poison': { puffs: [bits('drop', 'poison', 6, 0.1, { stretch: 0.12, spin: 0 })] },
  'hit.light': { puffs: [rising('mote', 'light', 5, 0.14)] },
  'hit.shock': { puffs: [sparks('shock', 8, { dir: 'out', speed: [4, 9] }), { shape: 'star', ink: 'shock', n: 1, size: [0.7, 0.3], life: [0.1, 0.14] }] },
  // hit on the hero: scarlet claws and a red rim underfoot, face not covered
  'hero.hit': { puffs: [bits('leaf', 'hood', 4, 0.1, { fall: 6 }), sparks('hurt', 5)], marks: [{ shape: 'ring', ink: 'hurt', size: [0.35, 0.95], life: 0.32, stay: true, band: 0.09 }, { shape: 'claw', ink: 'hurt', size: [0.7, 0.8], life: 0.35, turn: 'face' }] },
  'hero.hit.heavy': { puffs: [bits('leaf', 'hood', 7, 0.12, { fall: 6 }), sparks('hurt', 9), dust(8, 0.5, { speed: [2, 4] })], marks: [{ shape: 'ring', ink: 'hurt', size: [0.5, 1.7], life: 0.42, stay: true, band: 0.12 }, { shape: 'crack', ink: 'soot', size: [0.9, 1], life: 1.6 }] },

  'blocked.shield': { puffs: [{ shape: 'arc', ink: 'steel', n: 1, size: [0.55, 0.75], life: [0.16, 0.2], upright: true, key: true }, sparks('gold', 8, { dir: 'back', cone: 1.1 })] },
  'blocked.dodge': { puffs: [{ shape: 'arc', ink: 'mist', n: 2, size: [0.4, 0.7], life: [0.2, 0.3], speed: [0.5, 1] }] },
  'blocked.mirror': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.9, 0.4], life: [0.16, 0.2], key: true }, { shape: 'chip', ink: 'steel', n: 7, size: [0.13, 0.05], life: [0.25, 0.5], speed: [2, 5], lift: 0.3, drag: 3, spin: 1 }] },
  'blocked.invulnerable': { puffs: [{ shape: 'arc', ink: 'stone', n: 2, size: [0.35, 0.5], life: [0.14, 0.2], speed: [0.5, 1] }] },
  'shield.up': { puffs: [{ shape: 'bubble', ink: 'ward', n: 1, size: [0.5, 1.15], life: [0.35, 0.4], to: 'stay', y: [0.8, 0.8], upright: true, key: true }, rising('mote', 'teal', 5, 0.11)] },
  'shield.up.hero': { puffs: [{ shape: 'bubble', ink: 'warm', n: 1, size: [0.5, 1.2], life: [0.35, 0.4], to: 'stay', y: [0.85, 0.85], upright: true, key: true }] },
  'shield.break': { puffs: [{ shape: 'chip', ink: 'teal', n: 13, size: [0.17, 0.09], life: [0.35, 0.7], speed: [2.5, 5.5], lift: 0.4, drag: 2, fall: 9, spin: 1.4, y: [0.5, 1.1] }], marks: [{ shape: 'ring', ink: 'teal', size: [0.5, 1.4], life: 0.35, band: 0.12 }] },
};

// ───────────── Melee weapon trails: name touch.<family>.<hit number>, no number: touch.<family>

const cut = (ink: Slash['ink'], sweep: number, life: number, o: Partial<Slash> = {}): Slash => ({ ink, sweep, life, ...o });
const swings: Record<string, Effect> = {
  'swing.sword': { slashes: [cut('steel', 0.09, 0.24, { inner: 0.52, tilt: 0.5 })] },
  'swing.sword.2': { slashes: [cut('steel', 0.11, 0.32, { inner: 0.38, tilt: 0.25 }), cut('gold', 0.12, 0.28, { inner: 0.86, tilt: 0.25, delay: 0.015 })] },
  'swing.daggers': { slashes: [cut('steel', 0.05, 0.2, { inner: 0.42, tilt: 0.8 })] },
  'swing.daggers.3': { slashes: [cut('steel', 0.06, 0.2, { inner: 0.45, tilt: 0.9 }), cut('steel', 0.06, 0.2, { inner: 0.45, tilt: -0.9, dir: -1, delay: 0.03 })] },
  'swing.hammer': { slashes: [cut('gold', 0.12, 0.3, { inner: 0.42, tilt: 0.9, y: 0.8 })] },
  'swing.hammer.2': { slashes: [cut('gold', 0.12, 0.26, { kind: 'chop', inner: 0.5, r: 1.9, y: 0.5 })] },
  'swing.spear': { slashes: [cut('steel', 0.08, 0.22, { kind: 'thrust', inner: 0.12, width: 0.42 })] },
  'swing.spear.2': { slashes: [cut('steel', 0.08, 0.3, { kind: 'thrust', inner: 0.1, width: 0.75 }), cut('gold', 0.08, 0.24, { kind: 'thrust', inner: 0.3, width: 0.24, delay: 0.02 })] },
  'swing.scythe': { slashes: [cut('teal', 0.15, 0.36, { inner: 0.62, tilt: 0.3, y: 0.55 }), cut('steel', 0.15, 0.32, { inner: 0.88, tilt: 0.3, y: 0.57 })] },
  'swing.axe': { slashes: [cut('ember', 0.09, 0.26, { inner: 0.58, tilt: 1.1, y: 0.9 })] },
  'swing.axe.2': { slashes: [cut('ember', 0.1, 0.34, { kind: 'chop', inner: 0.4, y: 0.35 })] },
  'swing.censer': { slashes: [cut('smoke', 0.16, 0.6, { inner: 0.62, tilt: 0.35, y: 0.7 }), cut('ember', 0.15, 0.32, { inner: 0.9, tilt: 0.35, y: 0.72 })] },
  'swing.gloves': { slashes: [cut('ember', 0.05, 0.15, { kind: 'thrust', inner: 0.3, width: 0.5 })] },
  'swing.gloves.5': { slashes: [cut('fire', 0.06, 0.26, { kind: 'thrust', inner: 0.25, width: 1.0 })] },

  'touch.hammer': { puffs: [{ ...dust(4, 0.35, { dir: 'along', cone: 1, speed: [2, 4] }), from: 0.6 }] },
  'touch.hammer.2': { marks: [{ shape: 'crack', ink: 'soot', size: [0.7, 0.72], life: 2.6, wide: true }, { shape: 'ring', ink: 'gold', size: [0.2, 1.08], life: 0.36, wide: true, flash: true, band: 0.18 }], puffs: [{ ...dust(18, 0.5, { speed: [2, 4.5] }), from: 0.7 }, bits('chip', 'stone', 14, 0.14, { dir: 'out', speed: [2, 6], from: 0.8, lift: 0.75 }), sparks('gold', 10, { dir: 'out', from: 0.4 })], lamp: { ink: 'gold', power: 8, range: 5, life: 0.25 } },
  'touch.axe.2': { puffs: [{ ...dust(6, 0.4, { dir: 'along', cone: 0.5, speed: [2, 5] }), from: 0.5 }, bits('chip', 'stone', 5, 0.11)] },
  'touch.censer.2': { puffs: [{ shape: 'puff', ink: 'smoke', n: 11, size: [0.4, 0.8], life: [0.6, 1.1], speed: [0.2, 0.5], from: 0.95, wide: true, y: [0.3, 0.7], drag: 2, fall: -0.4 }, { shape: 'mote', ink: 'ember', n: 14, size: [0.1, 0.03], life: [0.4, 0.9], speed: [0.3, 0.8], from: 0.95, wide: true, y: [0.4, 0.9], fall: -1 }] },
  'touch.gloves.5': { puffs: [{ shape: 'burst', ink: 'fire', n: 1, size: [0.9, 0.55], life: [0.14, 0.18], speed: [6, 6], dir: 'along', cone: 0, drag: 5, y: [0.85, 0.85], key: true }, sparks('ember', 10)], marks: [{ shape: 'ring', ink: 'ember', size: [0.4, 1.3], life: 0.3, band: 0.12 }], lamp: { ink: 'fire', power: 8, range: 4, life: 0.2 } },
};

// ───────────── Projectiles

const shots: Record<string, Effect> = {
  'shot.bow': { puffs: [{ shape: 'arc', ink: 'steel', n: 1, size: [0.35, 0.5], life: [0.12, 0.15] }] },
  'shot.crossbow': { puffs: [sparks('ember', 3, { cone: 0.4 }), dust(1, 0.22)] },
  'shot.sling': { puffs: [dust(2, 0.3), sparks('ember', 4)] },
  'shot.disc': { puffs: [{ shape: 'arc', ink: 'gold', n: 1, size: [0.4, 0.6], life: [0.14, 0.18] }] },
  'end.hit': { puffs: [sparks('gold', 4, { dir: 'out', y: [0.85, 0.95] })] },
  'end.wall': { puffs: [bits('splinter', 'wood', 4, 0.1, { dir: 'out', y: [0.8, 1] }), dust(2, 0.25, { y: [0.8, 1] })] },
  'end.range': { puffs: [dust(1, 0.2, { y: [0.6, 0.9] })] },
  'end.caught': { puffs: [{ shape: 'star', ink: 'gold', n: 1, size: [0.4, 0.15], life: [0.1, 0.14], y: [0.9, 0.9] }] },
  'end.parried': { puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.95, 0.4], life: [0.15, 0.19], y: [0.9, 0.9], key: true }, { shape: 'arc', ink: 'gold', n: 2, size: [0.4, 0.8], life: [0.16, 0.22], y: [0.9, 0.9], key: true }, sparks('gold', 10, { dir: 'out', y: [0.85, 0.95], speed: [5, 10] })], lamp: { ink: 'gold', power: 6, range: 4, life: 0.16 } },
  'end.landed': { puffs: [{ ...dust(8, 0.45), from: 0.5, wide: false }, bits('chip', 'stone', 5, 0.1, { dir: 'out' })] },
  'end.sling.landed': {
    puffs: [
      { shape: 'puff', ink: 'smoke', n: 9, size: [0.45, 1.15], life: [0.5, 1], speed: [0.8, 2], lift: 0.45, from: 0.55, y: [0.2, 0.6], drag: 2.5, fall: -0.8, wide: true, delay: 0.05 },
      { shape: 'flame', ink: 'fire', n: 11, size: [0.44, 0.16], life: [0.25, 0.5], speed: [0.6, 1.5], lift: 0.55, from: 0.6, drag: 4, fall: -2, upright: true, wide: true, key: true },
      { shape: 'burst', ink: 'gold', n: 1, size: [0.6, 0.9], life: [0.1, 0.13], y: [0.6, 0.6], key: true }, bits('chip', 'soot', 9, 0.13, { dir: 'out', speed: [3, 7], lift: 0.7 }), sparks('ember', 12, { dir: 'out', speed: [5, 11] }),
    ],
    marks: [{ shape: 'scorch', ink: 'soot', size: [0.85, 0.9], life: 3.5, wide: true }, { shape: 'ring', ink: 'fire', size: [0.3, 1.1], life: 0.3, wide: true, flash: true, band: 0.18 }], lamp: { ink: 'fire', power: 15, range: 7, life: 0.4 },
  },
  'end.spit.hit': { puffs: [bits('drop', 'teal', 8, 0.13, { dir: 'out', spin: 0, stretch: 0.1, y: [0.7, 1] })], marks: [{ shape: 'splash', ink: 'teal', size: [0.4, 0.6], life: 0.8, alpha: 0.6 }] },
  'beam.end': { puffs: [sparks('shock', 1.2, { dir: 'out', speed: [2, 5], y: [0.8, 1] }), { shape: 'mote', ink: 'gold', n: 0.4, size: [0.12, 0.05], life: [0.2, 0.4], speed: [0.5, 1.5], lift: 0.6, y: [0.8, 1] }] },
  'beam.end.fire': { puffs: [sparks('fire', 1.2, { dir: 'out', speed: [2, 5], y: [0.8, 1] }), { shape: 'mote', ink: 'ember', n: 0.4, size: [0.14, 0.05], life: [0.25, 0.45], speed: [0.5, 1.5], lift: 0.8, y: [0.8, 1] }] },
};
shots['end.ricochet-bomb.landed'] = shots['end.sling.landed'];
shots['end.spit.wall'] = shots['end.spit.range'] = shots['end.spit.hit'];

// ───────────── Flash and lenses: the spot's r is the flash radius

const wave = (ink: Puff['ink'], extra: Puff[], lamp: Puff['ink'] = ink, marks: Effect['marks'] = []): Effect => ({
  // The hero stays a dark figure in the center: light moves along the ground as a ring and from above, with no flash on the hero.
  marks: [{ shape: 'pool', ink, size: [0.4, 1], life: 0.26, wide: true, flash: true, alpha: 0.35 }, { shape: 'ring', ink, size: [0.2, 1.04], life: 0.4, wide: true, band: 0.24 }, ...marks],
  puffs: extra,
  lamp: { ink: lamp, power: 26, range: 11, life: 0.4, y: 3.4 },
});
/** Strokes scatter to the circle edge: speed and drag are tuned to the radius. */
const fly = (shape: Puff['shape'], ink: Puff['ink'], n: number, size: number, o: Partial<Puff> = {}): Puff =>
  ({ shape, ink, n, size: [size, size * 0.4], life: [0.4, 0.75], speed: [1.6, 3.4], wide: false, drag: 2.2, from: 0.8, y: [0.3, 1], lift: 0.1, ...o });
const flashes: Record<string, Effect> = {
  'flash.plain': wave('gold', [fly('streak', 'gold', 26, 0.13, { speed: [9, 13], stretch: 0.25, drag: 3 }), fly('mote', 'light', 14, 0.15, { fall: -1 })]),
  'flash.heat': wave('fire', [fly('flame', 'fire', 34, 0.42, { speed: [5, 11], upright: true, fall: -2.5, drag: 2.4, life: [0.45, 0.8] }), fly('mote', 'ember', 18, 0.1, { speed: [4, 10], fall: -2 })], 'fire', [{ shape: 'scorch', ink: 'soot', size: [0.8, 0.85], life: 2.5, wide: true, alpha: 0.5 }]),
  'flash.tide': wave('ice', [fly('drop', 'ice', 26, 0.2, { speed: [6, 12], stretch: 0.12, fall: 5, lift: 0.4 }), fly('puff', 'mist', 16, 0.5, { speed: [6, 11], size: [0.4, 0.9] })], 'ice', [{ shape: 'ring', ink: 'ice', size: [0.1, 0.9], life: 0.5, wide: true, delay: 0.1, band: 0.18 }]),
  'flash.prism': wave('warm', [fly('chip', 'light', 12, 0.16, { spin: 1 }), fly('chip', 'ice', 8, 0.14, { spin: 1 }), fly('chip', 'petal', 8, 0.14, { spin: 1 })]),
  'flash.rime': wave('ice', [fly('flake', 'ice', 24, 0.26, { speed: [5, 12], spin: 0.3 }), fly('puff', 'mist', 12, 0.5, { speed: [4, 9], size: [0.4, 1] })], 'ice', [{ shape: 'frost', ink: 'ice', size: [0.5, 1], life: 1.1, wide: true, alpha: 0.5 }]),
  'flash.sunrise': wave('gold', [fly('mote', 'light', 26, 0.16, { speed: [2, 9], fall: -1.5, life: [0.7, 1.3] }), fly('leaf', 'gold', 10, 0.14, { speed: [3, 8], spin: 0.5 })], 'gold', [{ shape: 'medal', ink: 'gold', size: [0.4, 1], life: 0.7, wide: true, alpha: 0.42 }]),
};

// ───────────── Death: the body crumbles into bark and embers, fireflies rise

const crumble = (k: number): Effect => ({
  puffs: [
    { shape: 'chip', ink: 'shade', n: 10 * k, size: [0.19, 0.09], life: [0.45, 0.85], speed: [0.8, 2.8], lift: 0.6, fall: 9, drag: 1.2, from: 0.3, y: [0.2, 1], spin: 1.2 },
    { shape: 'puff', ink: 'shade', n: 2 * k, size: [0.42, 0.5], life: [0.2, 0.42], speed: [0.4, 1.2], from: 0.2, y: [0.3, 0.8], drag: 2, fall: -0.7 },
    { shape: 'mote', ink: 'ember', n: 9 * k, size: [0.15, 0.05], life: [0.6, 1.3], speed: [0.5, 2], lift: 0.75, fall: -1.3, drag: 1.4, from: 0.3, y: [0.2, 0.9] },
    { shape: 'mote', ink: 'teal', n: 2 * k, size: [0.17, 0.12], life: [1.1, 1.9], speed: [0.3, 0.8], lift: 0.95, fall: -0.9, drag: 0.8, from: 0.3, y: [0.5, 1] },
  ],
  marks: [{ shape: 'pool', ink: 'ember', size: [0.5, 0.75], life: 0.7, alpha: 0.55 }],
});
const kills: Record<string, Effect> = {
  'kill.small': crumble(0.8), 'kill.normal': crumble(1.4), 'kill.heavy': { ...crumble(2.6), lamp: { ink: 'ember', power: 8, range: 5, life: 0.4 } },
  'kill.elite': { ...crumble(3), marks: [{ shape: 'ring', ink: 'teal', size: [0.4, 2.4], life: 0.6, band: 0.18 }, { shape: 'pool', ink: 'ember', size: [1, 1.5], life: 1 }], lamp: { ink: 'gold', power: 14, range: 7, life: 0.6 } },
  'kill.boss': { ...crumble(7), marks: [{ shape: 'ring', ink: 'gold', size: [0.6, 6.5], life: 0.8, delay: 0.15, band: 0.2 }, { shape: 'pool', ink: 'ember', size: [1.4, 2.6], life: 1, alpha: 0.45 }], rays: [{ style: 'pillar', ink: 'gold', width: 2.4, up: 9, life: 1.6, delay: 0.15 }], lamp: { ink: 'gold', power: 34, range: 13, life: 1.4, y: 2 } },
  // Boss and guardians: you hear and see that a different fight began
  phase: { marks: [{ shape: 'ring', ink: 'gold', size: [1, 5.5], life: 0.55, band: 0.18 }, { shape: 'crack', ink: 'soot', size: [2.6, 2.8], life: 3 }], puffs: [{ ...dust(22, 0.7, { speed: [4, 9] }), from: 1 }, { shape: 'mote', ink: 'teal', n: 20, size: [0.18, 0.05], life: [0.5, 1.1], speed: [2, 5], lift: 0.6, from: 1, y: [0.3, 1.6] }], lamp: { ink: 'teal', power: 26, range: 10, life: 0.5 } },
};

// ───────────── Statuses: readable by shape, not just color

const auras: Record<string, AuraLook> = {
  fire: { every: [{ rate: 20, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.36, 0.13], life: [0.35, 0.6], speed: [0.4, 0.9], lift: 1, fall: -1.5, from: 0.34, y: [0.15, 0.95], upright: true } }, { rate: 5, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.08, 0.03], life: [0.5, 0.9], speed: [0.6, 1.4], lift: 0.95, fall: -1.5, from: 0.3, y: [0.5, 1.1] } }], start: 'hit.fire' },
  cold: { every: [{ rate: 6, puff: { shape: 'flake', ink: 'ice', n: 1, size: [0.13, 0.07], life: [0.6, 1], speed: [0.1, 0.3], fall: 0.5, from: 0.45, y: [0.5, 1.2], spin: 0.2 } }, { rate: 4, puff: { shape: 'puff', ink: 'mist', n: 1, size: [0.3, 0.55], life: [0.5, 0.9], speed: [0.1, 0.4], from: 0.4, y: [0.1, 0.3] } }], mark: { shape: 'frost', ink: 'ice', size: 0.7, alpha: 0.75 } },
  frozen: { every: [{ rate: 4, puff: { shape: 'star', ink: 'ice', n: 1, size: [0.16, 0.05], life: [0.3, 0.5], from: 0.4, y: [0.3, 1.2] } }], orbit: { shape: 'chip', ink: 'ice', n: 5, size: 0.34, y: 0.45, r: 0.36, speed: 0 }, mark: { shape: 'frost', ink: 'ice', size: 0.95 }, start: 'frozen.start' },
  poison: { every: [{ rate: 6, puff: { shape: 'bubble', ink: 'poison', n: 1, size: [0.09, 0.17], life: [0.5, 0.9], speed: [0.3, 0.7], lift: 1, fall: -0.8, from: 0.32, y: [0.3, 1] } }, { rate: 4, puff: { shape: 'drop', ink: 'poison', n: 1, size: [0.09, 0.07], life: [0.4, 0.6], fall: 5, from: 0.3, y: [0.6, 0.9], upright: true } }], mark: { shape: 'puddle', ink: 'poison', size: 0.5, alpha: 0.6 } },
  slow: { mark: { shape: 'swirl', ink: 'mist', size: 0.8, spin: -1.6 } },
  stun: { orbit: { shape: 'five', ink: 'gold', n: 3, size: 0.17, y: 1.45, r: 0.36, speed: 5, upright: true }, start: 'stun.start' },
  light: { every: [{ rate: 4, puff: { shape: 'mote', ink: 'light', n: 1, size: [0.11, 0.05], life: [0.6, 1], speed: [0.3, 0.7], lift: 1, fall: -0.6, from: 0.4, y: [0.2, 0.9] } }], mark: { shape: 'medal', ink: 'light', size: 0.72, spin: 0.5, alpha: 0.5 } },
  smolder: { every: [{ rate: 9, puff: { shape: 'puff', ink: 'smoke', n: 1, size: [0.18, 0.42], life: [0.6, 1.1], speed: [0.3, 0.7], lift: 1, fall: -0.6, from: 0.25, y: [0.6, 1.1] } }, { rate: 12, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.11, 0.04], life: [0.4, 0.8], speed: [0.2, 0.6], lift: 0.8, from: 0.3, y: [0.3, 0.9] } }] },
};
const starts: Record<string, Effect> = {
  'frozen.start': { puffs: [{ shape: 'chip', ink: 'ice', n: 7, size: [0.18, 0.1], life: [0.25, 0.45], speed: [1, 2.5], lift: 0.5, fall: 7, y: [0.4, 1] }, { shape: 'puff', ink: 'mist', n: 3, size: [0.4, 0.9], life: [0.3, 0.5], speed: [0.5, 1.2], y: [0.2, 0.5] }] },
  'stun.start': { puffs: [{ shape: 'five', ink: 'gold', n: 5, size: [0.2, 0.08], life: [0.3, 0.5], speed: [1.5, 3], lift: 0.6, fall: 5, y: [1.1, 1.3], spin: 1 }] },
};

const hero: Record<string, Effect> = {
  dodge: { puffs: [{ ...dust(7, 0.36, { dir: 'back', cone: 0.6, speed: [1, 3] }) }], slashes: [{ ink: 'mist', kind: 'thrust', r: 1.6, inner: 0.1, width: 0.8, y: 0.45, sweep: 0.14, life: 0.34 }] },
  dodgedThrough: { marks: [{ shape: 'ring', ink: 'gold', size: [0.4, 1.4], life: 0.4, stay: true, band: 0.12 }], puffs: [{ shape: 'star', ink: 'light', n: 1, size: [0.6, 0.2], life: [0.18, 0.22], y: [1, 1], key: true }, rising('mote', 'gold', 6, 0.12)] },
  heroDown: { puffs: [{ shape: 'puff', ink: 'smoke', n: 12, size: [0.4, 1], life: [0.7, 1.4], speed: [0.3, 1], from: 0.4, y: [0.2, 1], fall: -0.6 }, rising('mote', 'ember', 26, 0.13, { life: [1, 2.2], from: 0.5 })], marks: [{ shape: 'pool', ink: 'ember', size: [1.3, 0.4], life: 1.6, alpha: 0.3 }] },
  revive: { puffs: [{ shape: 'flame', ink: 'fire', n: 16, size: [0.55, 0.2], life: [0.5, 0.9], speed: [0.6, 1.8], lift: 0.9, fall: -2, from: 0.6, upright: true }, { shape: 'mote', ink: 'gold', n: 26, size: [0.15, 0.05], life: [0.6, 1.1], speed: [1, 2], dir: 'in', from: 2.4, y: [0.2, 1.6], drag: 0.4 }], marks: [{ shape: 'medal', ink: 'gold', size: [0.6, 2], life: 1.3, alpha: 0.42 }, { shape: 'ring', ink: 'gold', size: [0.4, 3.4], life: 0.7, band: 0.18 }], lamp: { ink: 'fire', power: 13, range: 9, life: 1 } },
  'potion.resin': { puffs: [rising('leaf', 'heal', 9, 0.15, { to: 'stay', spin: 0.4, from: 0.5 }), rising('mote', 'gold', 9, 0.12, { to: 'stay', from: 0.5 })], marks: [{ shape: 'medal', ink: 'heal', size: [0.4, 1.1], life: 0.9, stay: true, alpha: 0.42 }] },
  'potion.mint-ice': { puffs: [rising('leaf', 'leaf', 8, 0.16, { to: 'stay', spin: 0.4, from: 0.5 }), rising('flake', 'ice', 9, 0.17, { to: 'stay', from: 0.55, spin: 0.2 })], marks: [{ shape: 'frost', ink: 'ice', size: [0.4, 1.1], life: 0.9, stay: true }] },
  'potion.boiler': { puffs: [rising('puff', 'mist', 9, 0.3, { to: 'stay', size: [0.25, 0.6], from: 0.4 }), rising('flame', 'fire', 7, 0.26, { to: 'stay', upright: true, from: 0.45 })], marks: [{ shape: 'ring', ink: 'fire', size: [0.3, 1.3], life: 0.5, stay: true, band: 0.12 }] },
  'potion.long-tea': { puffs: [rising('puff', 'warm', 8, 0.3, { to: 'stay', size: [0.2, 0.5], life: [1, 1.8] }), rising('leaf', 'heal', 6, 0.15, { to: 'stay', life: [1, 1.8] })], marks: [{ shape: 'medal', ink: 'warm', size: [0.5, 1], life: 1.6, stay: true, alpha: 0.42 }] },
  'potion.broken': { puffs: [bits('chip', 'ice', 8, 0.11, { dir: 'out', y: [0.8, 1] }), bits('drop', 'warm', 7, 0.12, { dir: 'out', spin: 0, y: [0.8, 1] })], marks: [{ shape: 'splash', ink: 'warm', size: [0.4, 0.6], life: 0.9 }] },
  heal: { puffs: [rising('mote', 'heal', 3, 0.13, { to: 'stay' }), rising('leaf', 'heal', 1.5, 0.13, { to: 'stay', spin: 0.3 })] },
  // thin jets in a ring: large white drops from one point clumped into a snowball
  'fall.deep': { puffs: [bits('drop', 'ice', 22, 0.085, { dir: 'out', speed: [2.6, 5.5], lift: 0.8, spin: 0, stretch: 0.16, from: 0.45 }), { shape: 'puff', ink: 'ward', n: 3, size: [0.16, 0.36], life: [0.3, 0.55], speed: [1, 2], from: 0.5 }], marks: [{ shape: 'ring', ink: 'ice', size: [0.3, 1.8], life: 0.8, band: 0.12 }, { shape: 'ring', ink: 'mist', size: [0.2, 1.4], life: 0.9, delay: 0.15, band: 0.12 }] },
  fall: { puffs: [dust(10, 0.5, { speed: [1, 3] })] },
};

// ───────────── Foes: shared book by attack kind. Windup pulls embers to the body, the strike slices the air

const gather = (rate: number, o: Partial<Puff> = {}): AuraLook['every'] => [{ rate, puff: { shape: 'mote', ink: 'teal', n: 1, size: [0.06, 0.14], life: [0.22, 0.36], speed: [1.8, 2.8], dir: 'in', from: 0.75, y: [0.3, 1.2], ...o } }];
const windups: Record<string, AuraLook> = {
  'windup.near': { every: gather(16) },
  'windup.line': { every: [...gather(10)!, { rate: 14, puff: dust(1, 0.26, { dir: 'back', cone: 0.5, speed: [1, 2.2], from: 0.3 }) }] },
  'windup.target': { every: gather(16, { y: [1.2, 2], from: 0.6 }) },
  'windup.shot': { every: gather(12), charge: { shape: 'dab', ink: 'teal', size: 0.26, y: 0.95, ahead: 0.5 } },
  'windup.cast': { every: gather(16, { ink: 'gold', y: [0.6, 1.6] }), mark: { shape: 'swirl', ink: 'teal', size: 0.8, spin: 3, alpha: 0.55 } },
};
const foes: Record<string, Effect> = {
  windup: { puffs: [{ shape: 'star', ink: 'teal', n: 1, size: [0.4, 0.14], life: [0.16, 0.2], y: [1.25, 1.25], key: true }] },
  'strike.near': { slashes: [{ ink: 'teal', inner: 0.72, sweep: 0.08, life: 0.18, y: 0.7 }] },
  'strike.line': { slashes: [{ ink: 'teal', kind: 'thrust', inner: 0.15, width: 0.45, sweep: 0.08, life: 0.2, y: 0.7 }] },
  'touch.elite.throw': { puffs: [dust(9, 0.5, { speed: [1.5, 3.5], from: 0.4 }), bits('chip', 'stone', 12, 0.15, { dir: 'out', speed: [2, 5.5], lift: 0.75 })], marks: [{ shape: 'crack', ink: 'soot', size: [0.9, 0.95], life: 1.8 }] },
  'layer.under': { puffs: [dust(9, 0.45), bits('chip', 'stone', 8, 0.12, { dir: 'out', lift: 0.7 })], marks: [{ shape: 'scorch', ink: 'soot', size: [0.9, 0.7], life: 1.4, alpha: 0.7 }] },
  'layer.out': { puffs: [dust(12, 0.55, { speed: [1.5, 3.5] }), bits('chip', 'stone', 14, 0.15, { dir: 'out', speed: [2.5, 6], lift: 0.85 })], marks: [{ shape: 'crack', ink: 'soot', size: [1, 1.15], life: 2 }] },
  'layer.air': { puffs: [dust(5, 0.35, { speed: [1, 2.4] })] },
  'layer.land': { puffs: [dust(7, 0.42, { speed: [1.4, 3] })] },
};
const flame: Puff = { shape: 'flame', ink: 'fire', n: 1, size: [0.42, 0.14], life: [0.4, 0.75], speed: [0.2, 0.6], lift: 1, fall: -1.6, upright: true, y: [0.05, 0.15] };
export const combat: Book = {
  effects: {
    ...matter, ...hits, ...swings, ...shots, ...flashes, ...kills, ...starts, ...hero, ...foes,
    'zone.out': { puffs: [{ shape: 'puff', ink: 'smoke', n: 4, size: [0.3, 0.7], life: [0.5, 0.9], speed: [0.2, 0.6], from: 0.7, wide: true, y: [0.05, 0.2], fall: -0.5 }] },
    'zone.strike': { puffs: [dust(1, 0.42, { speed: [0.8, 2.2] }), bits('chip', 'stone', 0.5, 0.1, { dir: 'out', speed: [1.5, 4], lift: 0.85 })] },
  },
  auras: { ...auras, ...windups },
  throws: { 'elite.throw': { ink: 'stone', head: 'chip', size: 0.34, spin: 6, arc: 1.8, every: [{ rate: 26, puff: dust(1, 0.2) }] } },
  zones: {
    warn: { kind: 'warn', edge: 'danger', strike: 'zone.strike' },
    wave: { kind: 'plain', edge: 'danger', every: [{ rate: 26, puff: dust(1, 0.35) }] },
    fire: { kind: 'fire', edge: 'danger', every: [{ rate: 3.2, perArea: true, puff: flame }, { rate: 0.8, perArea: true, puff: rising('mote', 'ember', 1, 0.08) }], lamp: { ink: 'fire', power: 5, range: 4, life: 1, y: 0.6 }, end: 'zone.out' },
    poison: { kind: 'poison', edge: 'danger', every: [{ rate: 1.1, perArea: true, puff: { shape: 'bubble', ink: 'poison', n: 1, size: [0.08, 0.24], life: [0.6, 1.1], speed: [0.1, 0.3], lift: 1, y: [0.05, 0.1] } }] },
    cold: { kind: 'cold', edge: 'danger', every: [{ rate: 1, perArea: true, puff: { shape: 'flake', ink: 'ice', n: 1, size: [0.13, 0.06], life: [0.7, 1.2], speed: [0.2, 0.5], lift: 0.6, y: [0.1, 0.7], spin: 0.2 } }] },
    light: { kind: 'light', edge: 'safe', every: [{ rate: 0.4, perArea: true, puff: rising('mote', 'light', 1, 0.11) }] },
    dark: { kind: 'dark', edge: 'soft' },
    wind: { kind: 'wind', edge: 'soft' },
    bush: { kind: 'plain', hide: true },
    // Prism beams and own light
    'prism-ray': { kind: 'plain', hide: true },
    sunrise: { kind: 'light', edge: 'safe', every: [{ rate: 0.55, perArea: true, puff: rising('mote', 'gold', 1, 0.13) }], lamp: { ink: 'gold', power: 11, range: 8, life: 1, y: 2 } },
  },
  shots: {
    bow: { ink: 'steel', head: 'streak', size: 0.12, tail: 1.5, width: 0.09 },
    'bow.drawn': { ink: 'gold', head: 'star', size: 0.26, tail: 2.6, width: 0.17, every: [{ rate: 40, puff: { shape: 'mote', ink: 'gold', n: 1, size: [0.1, 0.03], life: [0.2, 0.4], speed: [0.1, 0.5], y: [0, 0.1] } }], lamp: { ink: 'gold', power: 4, range: 3.5, life: 1 } },
    crossbow: { ink: 'ember', head: 'chip', size: 0.08, tail: 0.85, width: 0.07 },
    sling: { ink: 'soot', head: 'dab', size: 0.21, arc: 2.6, y: 0.5, lamp: { ink: 'ember', power: 3, range: 3, life: 1 }, every: [{ rate: 45, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.13, 0.04], life: [0.2, 0.4], speed: [0.2, 0.8], lift: 0.5, y: [0.15, 0.2] } }, { rate: 16, puff: { shape: 'puff', ink: 'smoke', n: 1, size: [0.12, 0.3], life: [0.3, 0.5], y: [0.1, 0.2] } }] },
    disc: { ink: 'gold', head: 'medal', size: 0.34, tail: 0.95, width: 0.3, spin: 14 },
    wand: { ink: 'shock' },
    ricochet: { ink: 'gold', head: 'star', size: 0.16, tail: 1, width: 0.08 },
    'ricochet-bomb': { ink: 'soot', head: 'dab', size: 0.13, arc: 1.6, y: 0.4, every: [{ rate: 35, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.11, 0.03], life: [0.2, 0.35], speed: [0.2, 0.6] } }] },
    spit: { ink: 'teal', head: 'drop', size: 0.24, tail: 0.7, width: 0.3, every: [{ rate: 22, puff: { shape: 'drop', ink: 'teal', n: 1, size: [0.1, 0.05], life: [0.25, 0.45], fall: 6, y: [-0.1, 0.1] } }] },
    // a foreign projectile without its own entry
    foe: { ink: 'teal', head: 'dab', size: 0.2, tail: 0.8, width: 0.26, every: [{ rate: 16, puff: { shape: 'mote', ink: 'teal', n: 1, size: [0.1, 0.04], life: [0.2, 0.4], speed: [0.1, 0.4] } }] },
    hero: { ink: 'gold', head: 'star', size: 0.18, tail: 1, width: 0.12 },
  },
  matter: {
    bushling: 'bark', antlerback: 'bark', sporeling: 'slime', drowner: 'slime', tadpole: 'slime', rotling: 'slime', shard: 'stone', stonemason: 'stone', flitter: 'rag',
    snowling: 'ice', icepick: 'ice', blizzard: 'ice', shade: 'rag', mannequin: 'rag', lampthief: 'metal',
  },
};
/** What common foes are made of in each world. */
export const WORLD_MATTER = { forest: 'bark', swamp: 'slime', mines: 'stone', pass: 'ice', city: 'rag', camp: 'bark' } as const;
