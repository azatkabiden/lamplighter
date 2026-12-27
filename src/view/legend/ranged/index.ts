// Ten legendary ranged items: look, light, projectile and what shows the trait. Grip and shot come from the family.
import type { LampLook, V3, ViewContent, WeaponLook } from '../../stage/types.ts';
import { flames, flash, gather, motes, puff, sparks } from '../melee/kit.ts';
import { lamp, moon, stuck, tether } from './things.ts';

/** Where the item's flame is, in its axes. */
const FIRE: Readonly<Record<string, V3>> = { bow: [0, 0.2, 0], crossbow: [0.12, 0.44, 0], sling: [0, 0.3, 0], wand: [0, 0.55, 0], disc: [0, 0, 0.24] };
function weapon(family: string, id: string, color: string, power: number, o: LampLook = {}): WeaponLook {
  const model = `legend/ranged/${family}-${id}`;
  return { ...(family === 'bow' ? { model: null, offhand: model } : { model }), family, lamp: { at: FIRE[family], color, power, range: 3, ...o } };
}
const ring = (ink: 'gold' | 'ice' | 'fire' | 'ember' | 'heal' | 'hurt' | 'light' | 'shock', from: number, to: number, o: { life?: number; delay?: number; wide?: boolean; band?: number } = {}) => ({ shape: 'ring', ink, size: [from, to], life: o.life ?? 0.35, band: o.band ?? 0.18, delay: o.delay, wide: o.wide } as const);
/** Pumpkin explosion: pulp, seeds and orange flame. */
const burst = (k: number) => ({
  puffs: [puff('drop', 'ember', Math.round(14 * k), [0.3, 0.16], [0.4, 0.8], { speed: [2.5, 6], lift: 0.8, fall: 10, y: [0.2, 0.5] }), puff('chip', 'gold', Math.round(9 * k), [0.17, 0.12], [0.5, 0.9], { speed: [3, 7], lift: 0.9, fall: 11, spin: 1.2, y: [0.2, 0.5] }), flames(Math.round(10 * k), 0.42, { speed: [0.8, 2.2], from: 0.55, wide: true, drag: 3 }), puff('puff', 'smoke', Math.round(7 * k), [0.45, 1.1], [0.5, 0.9], { speed: [0.8, 2], lift: 0.45, drag: 2.5, from: 0.5, wide: true, y: [0.2, 0.6] }), flash('ember', 0.8 + 0.5 * k, 0.6)],
  marks: [{ shape: 'splash', ink: 'ember', size: [0.6, 0.9], life: 1.4, wide: true, alpha: 0.6 } as const, ring('ember', 0.3, 1.05, { wide: true })], lamp: { ink: 'ember', power: 8 + 7 * k, range: 6, life: 0.35 } as const,
});

const items = gather({
  // ───────────── Bows
  fan: {
    weapon: weapon('bow', 'fan', '#ff8a3c', 4),
    sounds: ['', '.far'],
    effects: {
      '': { puffs: [puff('leaf', 'hood', 12, [0.34, 0.2], [0.35, 0.7], { dir: 'along', cone: 0.75, speed: [4, 9], drag: 3.5, y: [0.8, 1.2], spin: 0.6 }), sparks('gold', 14, { dir: 'along', cone: 0.7, y: [0.8, 1.1] })], slashes: [{ ink: 'hurt', kind: 'arc', r: 2, inner: 0.35, arc: 1.3, y: 0.95, sweep: 0.05, life: 0.3 }, { ink: 'gold', kind: 'arc', r: 2.15, inner: 0.86, arc: 1.3, y: 0.97, sweep: 0.05, life: 0.34 }], lamp: { ink: 'ember', power: 8, range: 5, life: 0.25 } },
      '.far': { puffs: [flash('gold', 1.1, 1.05), sparks('gold', 12, { dir: 'along', cone: 0.16, speed: [9, 16], y: [0.95, 1.1] })], slashes: [{ ink: 'gold', kind: 'thrust', r: 3.4, inner: 0.1, y: 1, sweep: 0.04, life: 0.28 }], lamp: { ink: 'gold', power: 9, range: 6, life: 0.25 } },
    },
  },
  thread: {
    weapon: weapon('bow', 'thread', '#ff9ac0', 4),
    sounds: [''],
    effects: {
      '': { aim: 'actor', rays: [{ style: 'thread', ink: 'hurt', width: 0.5, life: 0.35, y: [1, 1] }], puffs: [flash('petal', 1.1, 1), puff('mote', 'petal', 12, [0.2, 0.07], [0.5, 0.9], { speed: [1, 2.6], lift: 0.6, y: [0.7, 1.2] })], marks: [ring('hurt', 1.6, 0.6)], lamp: { ink: 'hurt', power: 7, range: 5, life: 0.35 } },
      '.line': { rays: [{ style: 'thread', ink: 'petal', width: 0.3, life: 0.16, y: [1, 1] }, { style: 'thread', ink: 'light', width: 0.1, life: 0.13, y: [1.02, 1.02] }] },
      hit: { puffs: [flash('petal', 0.9, 0), puff('streak', 'petal', 8, [0.12, 0.04], [0.2, 0.4], { speed: [3, 6], drag: 4, stretch: 0.3, y: [-0.1, 0.2] })] },
    },
    zone: { kind: 'plain', hide: true, every: [{ rate: 9, puff: puff('mote', 'petal', 1, [0.16, 0.06], [0.5, 0.8], { from: 0.6, lift: 1, fall: -1, speed: [0.2, 0.5], y: [0.3, 1.1] }) }] },
    thing: tether('legend.thread.line', 0.06),
  },

  // ───────────── Crossbows
  clockmaker: {
    weapon: weapon('crossbow', 'clockmaker', '#ffb04a', 4),
    sounds: ['.1', '.2', ''],
    // The hand goes around: a third, two thirds, full hour and a free volley
    effects: {
      ...Object.fromEntries([1, 2].map((n) => [`.${n}`, { puffs: Array.from({ length: n }, (_, i) => puff('mote', 'gold', 1, [0.42, 0.34], [0.6, 0.6], { y: [2 + i * 0.4, 2 + i * 0.4], delay: i * 0.05, to: 'stay' as const, key: true, upright: true })) }])),
      '': { puffs: [flash('gold', 1.2, 1.1), puff('mote', 'gold', 3, [0.42, 0.34], [0.6, 0.6], { y: [2, 2.8], to: 'stay', key: true }), puff('chip', 'gold', 8, [0.24, 0.14], [0.5, 0.9], { speed: [2, 4.5], lift: 0.8, fall: 9, y: [0.8, 1.2], spin: 0.8 }), sparks('gold', 14)], marks: [ring('gold', 0.4, 2.4, { band: 0.2 }), ring('light', 0.3, 1.8, { delay: 0.08 }), { shape: 'burst', ink: 'gold', size: [1.4, 2.8], life: 0.4, spin: 2 }], lamp: { ink: 'gold', power: 12, range: 7, life: 0.4 } },
    },
  },
  'nail-puller': {
    weapon: weapon('crossbow', 'nail-puller', '#ff5a30', 4),
    sounds: [''],
    effects: {
      '': { puffs: [puff('burst', 'ember', 1, [1.3, 2.1], [0.14, 0.18], { y: [0.9, 0.9], key: true }), puff('splinter', 'steel', 16, [0.5, 0.3], [0.35, 0.7], { speed: [5, 11], lift: 0.5, drag: 1.5, fall: 10, y: [0.7, 1.2], spin: 1.2 }), sparks('ember', 20, { speed: [6, 12] })], marks: [ring('ember', 0.4, 2.2), { shape: 'claw', ink: 'hurt', size: [1.7, 2], life: 0.45, turn: 'any' }], lamp: { ink: 'ember', power: 14, range: 7, life: 0.3 } },
      hit: { puffs: [flash('ember', 1.2, 0)] },
    },
    zone: { kind: 'plain', hide: true, every: [{ rate: 5, puff: motes('ember', 1, { from: 0.5, y: [0.6, 1.2], size: [0.13, 0.05] }) }] },
    thing: stuck('ranged/bolt', 6),
  },

  // ───────────── Slings
  pumpkin: {
    weapon: weapon('sling', 'pumpkin', '#ff9a2c', 5),
    sounds: [''],
    effects: { '': { puffs: [flash('gold', 1.3, 0.8)] }, 'end.landed': burst(1) },
    flight: { ink: 'ember', size: 0.01, arc: 2, every: [{ rate: 34, puff: flames(1, 0.3, { from: 0.1, y: [0, 0.2] }) }, { rate: 14, puff: puff('puff', 'smoke', 1, [0.14, 0.4], [0.35, 0.6], { y: [0.1, 0.2] }) }], lamp: { ink: 'ember', power: 7, range: 5, life: 1 } },
    shot: { model: 'legend/ranged/pumpkin', scale: 1.5, spin: { how: 'tumble', speed: 1.3 } },
  },
  firefly: {
    weapon: weapon('sling', 'firefly', '#d8ff5a', 5.5),
    sounds: [''],
    effects: {
      '': { marks: [{ shape: 'ring', ink: 'heal', size: [0.5, 5], life: 0.6, band: 0.1 }, ring('light', 0.3, 2.4, { delay: 0.08 })], puffs: [flash('heal', 1.2, 0.5), motes('heal', 14, { speed: [1, 3] })], lamp: { ink: 'heal', power: 10, range: 8, life: 0.5 } },
      'end.landed': { puffs: [puff('mote', 'heal', 30, [0.32, 0.08], [0.5, 1.1], { speed: [3, 8], lift: 0.7, drag: 2.6, fall: -0.6, y: [0.2, 0.7] }), puff('burst', 'heal', 1, [1.6, 2.6], [0.14, 0.18], { y: [0.6, 0.6], key: true }), sparks('gold', 16, { speed: [6, 12] }), puff('puff', 'smoke', 7, [0.5, 1.2], [0.5, 0.9], { speed: [0.8, 2], drag: 2.5, from: 0.5, wide: true, y: [0.2, 0.6] })], marks: [ring('heal', 0.3, 1.1, { wide: true, band: 0.24 }), { shape: 'scorch', ink: 'soot', size: [0.8, 0.85], life: 2.5, wide: true }], lamp: { ink: 'heal', power: 16, range: 8, life: 0.4 } },
    },
    // Small things flock to light: sparks fly to the middle
    zone: { kind: 'light', edge: 'safe', alpha: 0.75, every: [{ rate: 26, puff: puff('mote', 'heal', 1, [0.2, 0.07], [0.6, 1], { dir: 'in', from: 1, wide: true, speed: [2.4, 4], y: [0.2, 1] }) }, { rate: 7, puff: motes('light', 1, { from: 0.2, y: [0.3, 0.6] }) }], lamp: { ink: 'heal', power: 13, range: 8, life: 1, y: 0.8 } },
    flight: { ink: 'heal', size: 0.01, arc: 2, every: [{ rate: 36, puff: motes('heal', 1, { from: 0.1, speed: [0.2, 0.7], y: [0, 0.2] }) }], lamp: { ink: 'heal', power: 8, range: 6, life: 1 } },
    shot: lamp('legend/ranged/firefly', 2.3),
  },

  // ───────────── Wands
  wick: {
    weapon: weapon('wand', 'wick', '#ff8a2c', 7, { range: 3.6 }),
    sounds: [''],
    effects: { hit: { puffs: [flames(4, 0.34, { from: 0.25, y: [-0.4, 0.1] })] } },
    zone: { kind: 'fire', edge: 'safe', join: true, alpha: 0.85, every: [{ rate: 2.6, perArea: true, puff: flames(1, 0.5) }, { rate: 0.8, perArea: true, puff: motes('ember', 1, { from: 0, y: [0.1, 0.4] }) }], lamp: { ink: 'fire', power: 10, range: 6, life: 1, y: 0.8 } },
  },
  'north-wire': {
    weapon: weapon('wand', 'north-wire', '#6fffd0', 6),
    sounds: [''],
    effects: {
      '': { aim: 'actor', rays: [{ style: 'bolt', ink: 'heal', width: 0.16, life: 0.32, y: [1.1, 0.9] }, { style: 'bolt', ink: 'heal', width: 0.1, life: 0.4, y: [1.2, 0.8], delay: 0.05 }], lamp: { ink: 'heal', power: 2.5, range: 5, life: 0.3 } },
      hit: { puffs: [flash('ice', 0.4, 0), sparks('heal', 6, { y: [-0.2, 0.2] })], marks: [{ shape: 'crack', ink: 'shock', size: [0.9, 1.2], life: 0.35, turn: 'any' }] },
    },
    // Charge builds on whoever the beam holds
    zone: { kind: 'plain', hide: true, every: [{ rate: 16, puff: puff('streak', 'heal', 1, [0.12, 0.04], [0.25, 0.4], { dir: 'in', from: 1.1, speed: [2, 3.5], stretch: 0.35, y: [0.3, 1.4] }) }, { rate: 9, puff: puff('arc', 'shock', 1, [0.4, 0.7], [0.12, 0.2], { from: 0.4, y: [0.5, 1.3] }) }], lamp: { ink: 'shock', power: 6, range: 4.5, life: 1, y: 1 } },
  },

  // ───────────── Discs
  'moon-pair': {
    weapon: weapon('disc', 'moon-pair', '#bcd2ff', 5.5),
    sounds: [''],
    effects: {
      '': { marks: [ring('ice', 0.3, 1.9, { band: 0.22 }), ring('gold', 1.9, 1.5, { life: 0.5, delay: 0.1 })], puffs: [flash('ice', 1.1, 1), puff('star', 'light', 7, [0.3, 0.1], [0.4, 0.7], { speed: [1.5, 3.5], drag: 2, y: [0.7, 1.2] })], lamp: { ink: 'ice', power: 9, range: 6, life: 0.4 } },
      hit: { puffs: [flash('ice', 0.9, 0), puff('star', 'light', 4, [0.2, 0.07], [0.3, 0.5], { speed: [2, 4], drag: 3, y: [-0.1, 0.3] })] },
    },
    zone: { kind: 'plain', edge: 'safe', alpha: 0.6, every: [{ rate: 18, puff: puff('star', 'ice', 1, [0.2, 0.06], [0.35, 0.6], { from: 0.9, wide: true, y: [0.4, 1.1], spin: 0.3 }) }], lamp: { ink: 'ice', power: 9, range: 6, life: 1, y: 1 } },
    flight: { ink: 'ice', size: 0.01, tail: 0.9, width: 0.3, every: [{ rate: 22, puff: puff('star', 'light', 1, [0.16, 0.05], [0.3, 0.5], { from: 0.2, y: [-0.1, 0.1] }) }], lamp: { ink: 'ice', power: 8, range: 6, life: 1 } },
    shot: moon('legend/ranged/moon-shot', 1.9, 2.4),
  },
  'galka-boomerang': {
    weapon: weapon('disc', 'galka-boomerang', '#ffd25a', 4),
    sounds: ['.1', '.2', '.3', ''],
    // As many golden buttons over the head as times caught
    effects: {
      ...Object.fromEntries([1, 2, 3].map((n) => [`.${n}`, { puffs: [...Array.from({ length: n }, (_, i) => puff('five', 'gold', 1, [0.34 + n * 0.04, 0.3], [0.6, 0.6], { y: [2 + i * 0.4, 2 + i * 0.4], delay: i * 0.05, to: 'stay' as const, key: true, upright: true })), puff('feather', 'rag', 3 + n * 2, [0.26, 0.17], [0.5, 1], { speed: [1, 2.6], lift: 0.6, drag: 2, fall: 1.6, y: [0.8, 1.3], spin: 0.5 })], lamp: { ink: 'gold', power: 3 + n * 2, range: 4, life: 0.35 } }])),
      '': { puffs: [flash('gold', 1.1, 1), puff('feather', 'rag', 8, [0.3, 0.18], [0.5, 0.9], { dir: 'along', cone: 0.8, speed: [2, 5], drag: 3, y: [0.8, 1.2], spin: 0.5 }), sparks('gold', 10, { dir: 'along', cone: 0.5, y: [0.9, 1.1] })], lamp: { ink: 'gold', power: 8, range: 5, life: 0.25 } },
    },
    flight: { ink: 'gold', size: 0.01, tail: 1.3, width: 0.26, every: [{ rate: 20, puff: puff('feather', 'rag', 1, [0.2, 0.12], [0.4, 0.7], { from: 0.2, speed: [0.2, 0.6], fall: 1.5, y: [-0.1, 0.1], spin: 0.4 }) }], lamp: { ink: 'gold', power: 5, range: 4.5, life: 1 } },
    shot: { model: 'legend/ranged/galka-shot', scale: 1.9, spin: { how: 'flat', speed: 2.8 } },
  },
});

/** Pumpkineer shards: the same pumpkin, smaller. */
const SEED = 'legend.pumpkin.seed', [book] = items.fx!;
export const look: ViewContent = {
  ...items,
  shots: { ...items.shots, [SEED]: { model: 'legend/ranged/pumpkin', scale: 0.85, spin: { how: 'tumble', speed: 2 } } },
  fx: [{ ...book, effects: { ...book.effects, [`end.${SEED}.landed`]: burst(0.3) }, shots: { ...book.shots, [SEED]: { ...book.shots!['legend.pumpkin'], lamp: undefined } } }],
};
