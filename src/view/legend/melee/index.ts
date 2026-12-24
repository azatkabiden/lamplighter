// Шестнадцать легендарных вещей ближнего боя: облик, свет и то, по чему видно свойство. Хват и удары у них от семейства.
import type { Puff } from '../../fx/look.ts';
import type { LampLook, V3, WeaponLook } from '../../stage/types.ts';
import { gather } from './kit.ts';
import { orbit, thrown } from './things.ts';

type Ink = Puff['ink'];
/** Ближний и дальний край следа и место огня, в осях вещи. */
const HOLD: Readonly<Record<string, readonly [V3, V3, V3]>> = {
  sword: [[0, 0.35, 0], [0, 1, 0], [0, 0.6, 0]], daggers: [[0, 0.14, 0], [0, 0.53, 0], [0, 0.32, 0]], hammer: [[0, 0.5, 0], [0, 0.92, 0], [0, 0.72, 0]], axe: [[0.1, 0.5, 0], [0.32, 0.76, 0], [0, 0.66, 0]],
  spear: [[-0.08, 1.4, 0], [0.08, 1.78, 0], [0, 1.6, 0]], scythe: [[0.12, 1.28, 0], [0.6, 1.16, 0], [0.3, 1.2, 0]], gloves: [[0.14, -0.08, 0], [0.14, 0.08, 0], [0.12, 0, 0]], censer: [[0, 0.7, 0], [0, 1, 0], [0, 0.6, 0]],
};
function weapon(family: string, id: string, color: string, ink: Ink, power: number, lamp: LampLook = {}): WeaponLook {
  const model = `legend/melee/${family}-${id}`, [from, to, at] = HOLD[family];
  return { model, family, ...(family === 'daggers' || family === 'gloves' ? { offhand: model } : {}), trail: { from, to, ink }, lamp: { at, color, power, range: 3, ...lamp } };
}

const puff = (shape: Puff['shape'], ink: Ink, n: number, size: Puff['size'], life: Puff['life'], o: Partial<Puff> = {}): Puff => ({ shape, ink, n, size, life, ...o });
const sparks = (ink: Ink, n: number, o: Partial<Puff> = {}): Puff => puff('streak', ink, n, [0.1, 0.03], [0.18, 0.4], { speed: [4, 9], drag: 4, lift: 0.35, fall: 6, stretch: 0.4, y: [0.3, 0.9], ...o });
const motes = (ink: Ink, n: number, o: Partial<Puff> = {}): Puff => puff('mote', ink, n, [0.15, 0.05], [0.5, 1], { speed: [0.6, 2], lift: 0.8, drag: 1.2, fall: -1, from: 0.4, y: [0.2, 0.9], ...o });
const dust = (n: number, o: Partial<Puff> = {}): Puff => puff('puff', 'dust', n, [0.35, 0.8], [0.4, 0.8], { speed: [1.2, 3], drag: 3, from: 0.5, y: [0.05, 0.3], ...o });
const flash = (ink: Ink, size: number, y = 0.9): Puff => puff('star', ink, 1, [size, size * 0.4], [0.15, 0.2], { y: [y, y], key: true });
const flames = (n: number, size: number, o: Partial<Puff> = {}): Puff => puff('flame', 'fire', n, [size, size * 0.3], [0.35, 0.7], { speed: [0.3, 0.9], lift: 1, fall: -2, y: [0.05, 0.15], upright: true, ...o });

export const look = gather({
  // ───────────── Молоты
  forge: {
    weapon: weapon('hammer', 'forge', '#ff5a1c', 'fire', 7),
    sounds: [''],
    effects: {
      '': { marks: [{ shape: 'crack', ink: 'ember', size: [4.2, 4.6], life: 4 }, { shape: 'scorch', ink: 'soot', size: [4.6, 5], life: 5 }, { shape: 'ring', ink: 'fire', size: [0.6, 2.7], life: 0.4, band: 0.24 }], puffs: [flames(22, 0.6, { speed: [2, 5], drag: 3, from: 0.6 }), sparks('ember', 16, { speed: [5, 11] })], lamp: { ink: 'fire', power: 16, range: 8, life: 0.6 } },
      hit: { puffs: [flames(4, 0.32, { from: 0.25, y: [-0.4, 0.1] })] },
    },
    zone: { kind: 'fire', edge: 'safe', alpha: 0.85, every: [{ rate: 1.7, perArea: true, puff: flames(1, 0.46) }, { rate: 0.5, perArea: true, puff: motes('ember', 1, { from: 0, y: [0.1, 0.3] }) }], lamp: { ink: 'fire', power: 12, range: 6, life: 1, y: 0.9 } },
  },
  'deep-breath': {
    weapon: weapon('hammer', 'deep-breath', '#5fa8ff', 'ice', 5),
    sounds: ['.full', ''],
    effects: {
      '.full': { puffs: [flash('ice', 1.4, 1.3), sparks('shock', 14, { y: [1, 1.5] })], marks: [{ shape: 'ring', ink: 'shock', size: [5.2, 4.4], life: 0.3, band: 0.22 }], lamp: { ink: 'shock', power: 14, range: 8, life: 0.35 } },
      '': { r: 'value', marks: [{ shape: 'ring', ink: 'shock', size: [0.15, 1.05], life: 0.42, wide: true, band: 0.3 }, { shape: 'ring', ink: 'ice', size: [0.1, 0.85], life: 0.5, wide: true, band: 0.16, delay: 0.07 }, { shape: 'swirl', ink: 'mist', size: [0.5, 1.9], life: 0.45, wide: true, spin: 3, alpha: 0.5 }],
        puffs: [puff('puff', 'mist', 9, [0.3, 0.7], [0.25, 0.45], { speed: [7, 12], drag: 3.2, from: 0.8, lift: 0.1, y: [0.1, 0.5] }), puff('puff', 'dust', 14, [0.3, 0.7], [0.4, 0.7], { on: 'ring', speed: [0.6, 1.5], lift: 0.4, drag: 2, y: [0.05, 0.3] })], lamp: { ink: 'shock', power: 14, range: 9, life: 0.4 } },
    },
    // Меха втягивают воздух: чем шире круг, тем дальше начинают путь мазки
    zone: { kind: 'pull', edge: 'safe', alpha: 0.7, every: [{ rate: 46, puff: puff('streak', 'ice', 1, [0.03, 0.012], [0.3, 0.45], { dir: 'in', from: 1, wide: true, speed: [1.4, 2.2], stretch: 0.3, y: [0.2, 1] }) }, { rate: 14, puff: puff('puff', 'mist', 1, [0.13, 0.03], [0.35, 0.5], { dir: 'in', from: 0.9, wide: true, speed: [1.2, 1.7], y: [0.2, 0.8] }) }], lamp: { ink: 'shock', power: 8, range: 6, life: 1, y: 1.4 } },
  },

  // ───────────── Мечи
  dawn: {
    weapon: weapon('sword', 'dawn', '#ffae38', 'light', 6),
    sounds: ['shot'],
    effects: {
      shot: { puffs: [flash('light', 1.3, 0), sparks('gold', 12, { dir: 'along', cone: 0.9, y: [-0.4, 0.2] })], lamp: { ink: 'light', power: 14, range: 8, life: 0.35 } },
      hit: { puffs: [flash('light', 0.8, 0), motes('light', 7, { y: [-0.5, 0.2] })] },
      'end.range': { puffs: [motes('gold', 16, { from: 0.9, y: [0.3, 0.8] })] },
      'end.wall': { puffs: [flash('gold', 1.2, 0.6), sparks('gold', 14)] },
    },
    flight: { ink: 'gold', size: 0.01, every: [{ rate: 60, puff: motes('light', 1, { from: 0.9, speed: [0.2, 0.7], y: [-0.4, 0.1] }) }, { rate: 26, puff: puff('dab', 'gold', 1, [0.34, 0.06], [0.2, 0.36], { from: 0.8, y: [-0.4, -0.1] }) }], lamp: { ink: 'gold', power: 12, range: 7, life: 1 } },
    shot: { model: 'legend/melee/sunrise', y: 0.65 },
  },
  debt: {
    weapon: weapon('sword', 'debt', '#ff2a3a', 'hurt', 4.5),
    sounds: ['', '.paid'],
    effects: {
      '': { marks: [{ shape: 'ring', ink: 'hurt', size: [2.6, 0.8], life: 0.35, stay: true, band: 0.16 }], puffs: [flash('hurt', 0.9, 1.1), sparks('hurt', 9, { dir: 'in', from: 1.4, speed: [3, 5] })], lamp: { ink: 'hurt', power: 7, range: 5, life: 0.4 } },
      '.paid': { slashes: [{ ink: 'hurt', kind: 'arc', r: 3, inner: 0.3, arc: 2.5, tilt: 0.7, y: 0.9, sweep: 0.06, life: 0.42 }, { ink: 'gold', kind: 'arc', r: 3, inner: 0.82, arc: 2.5, tilt: -0.7, dir: -1, y: 0.9, sweep: 0.06, life: 0.34, delay: 0.05 }], puffs: [puff('leaf', 'hood', 12, [0.26, 0.14], [0.6, 1.1], { dir: 'along', cone: 0.9, speed: [2, 6], lift: 0.5, drag: 2, fall: 4, spin: 0.8, y: [0.7, 1.2] })], lamp: { ink: 'hurt', power: 14, range: 7, life: 0.35 } },
    },
    // Пока счёт открыт, у ног горит печать
    zone: { kind: 'plain', hide: true, every: [{ rate: 26, puff: puff('streak', 'hurt', 1, [0.13, 0.05], [0.3, 0.5], { from: 0.62, speed: [0.3, 0.6], lift: 1, fall: -3, stretch: 0.3, y: [0.05, 0.3], to: 'stay' }) }, { rate: 9, puff: puff('dab', 'hurt', 1, [0.3, 0.08], [0.3, 0.5], { from: 0.6, y: [0.06, 0.1], to: 'stay' }) }], lamp: { ink: 'hurt', power: 8, range: 4.5, life: 1, y: 1 } },
  },

  // ───────────── Кинжалы
  whisper: {
    weapon: { ...weapon('daggers', 'whisper', '#9fcbff', 'ice', 4), offhand: 'legend/melee/daggers-scream' },
    sounds: [''],
    effects: {
      '': { marks: [{ shape: 'ring', ink: 'ice', size: [0.4, 5.6], life: 0.4, band: 0.14 }, { shape: 'ring', ink: 'ember', size: [0.4, 5.9], life: 0.46, delay: 0.08, band: 0.2 }], puffs: [puff('arc', 'ice', 7, [0.4, 0.9], [0.25, 0.4], { speed: [8, 12], drag: 3, y: [0.8, 1] }), puff('arc', 'ember', 7, [0.4, 0.9], [0.25, 0.4], { speed: [8, 12], drag: 3, y: [0.8, 1], delay: 0.07 })], lamp: { ink: 'ice', power: 9, range: 7, life: 0.3 } },
      hit: { puffs: [flash('ice', 1.1, 0.05), { ...flash('ember', 0.9, 0.05), delay: 0.07 }, sparks('ember', 7, { y: [-0.1, 0.2] }), sparks('ice', 7, { y: [-0.1, 0.2] })], marks: [{ shape: 'claw', ink: 'ice', size: [1.2, 1.35], life: 0.35, turn: 'any' }] },
    },
  },
  wasp: {
    weapon: weapon('daggers', 'wasp', '#c9f03a', 'poison', 3.5),
    sounds: [''],
    effects: { '': { puffs: [flash('poison', 0.8, 1), puff('drop', 'poison', 13, [0.19, 0.08], [0.4, 0.75], { speed: [2, 4.5], lift: 0.6, fall: 9, stretch: 0.12, y: [0.7, 1.1] }), puff('splinter', 'gold', 5, [0.42, 0.24], [0.2, 0.32], { speed: [3, 6], drag: 4, y: [0.8, 1.1] }), puff('bubble', 'poison', 6, [0.14, 0.34], [0.5, 0.9], { speed: [0.2, 0.7], lift: 1, from: 0.35, y: [0.4, 1.1], to: 'stay' })], marks: [{ shape: 'splash', ink: 'poison', size: [0.6, 1.7], life: 0.7 }], lamp: { ink: 'poison', power: 7, range: 4.5, life: 0.35 } } },
  },

  // ───────────── Копья
  needle: {
    weapon: weapon('spear', 'needle', '#ffc255', 'gold', 6, { at: [0, 1.62, 0], range: 3.6 }),
    sounds: ['shot'],
    effects: {
      shot: { puffs: [flash('gold', 1.1, 0), sparks('gold', 10, { dir: 'along', cone: 0.4, y: [-0.1, 0.1] }), dust(4)] },
      hit: { puffs: [flash('gold', 0.9, 0), sparks('gold', 9, { dir: 'along', cone: 0.7, y: [-0.1, 0.1] })] },
      'end.range': { puffs: [flash('light', 1.2, 0.95), sparks('gold', 8)], marks: [{ shape: 'ring', ink: 'gold', size: [0.3, 1.5], life: 0.3, band: 0.12 }] },
      'end.caught': { puffs: [flash('gold', 1.1, 1), motes('gold', 6)], lamp: { ink: 'gold', power: 8, range: 5, life: 0.25 } },
    },
    flight: { ink: 'gold', size: 0.01, tail: 2.6, width: 0.24, every: [{ rate: 40, puff: motes('gold', 1, { from: 0.1, speed: [0.1, 0.4], y: [-0.1, 0.1] }) }], lamp: { ink: 'light', power: 12, range: 7, life: 1 } },
    shot: thrown('legend/melee/spear-needle', 1),
  },
  hitch: {
    weapon: weapon('spear', 'hitch', '#ff8a30', 'ember', 4),
    sounds: [''],
    effects: {
      '': { puffs: [flash('gold', 1, 0.9), sparks('ember', 14, { speed: [5, 9] }), puff('chip', 'stone', 12, [0.17, 0.12], [0.4, 0.8], { speed: [2, 5], lift: 0.8, fall: 12, from: 0.6, y: [0, 0.1], spin: 1.2 }), dust(9)], marks: [{ shape: 'crack', ink: 'soot', size: [2.4, 2.6], life: 2.2 }, { shape: 'ring', ink: 'ember', size: [0.6, 3], life: 0.35, band: 0.16 }], lamp: { ink: 'ember', power: 9, range: 5, life: 0.3 } },
      hit: { puffs: [flash('ember', 0.8, 0), sparks('ember', 7, { y: [-0.2, 0.2] })] },
    },
    zone: { kind: 'plain', hide: true, every: [{ rate: 7, puff: motes('ember', 1, { from: 0.7, y: [0.1, 0.3] }) }] },
    // Подкова падает сверху и ложится вокруг ног: из неё не выйти
    thing: { model: 'legend/melee/shoe', fit: 'radius', size: 0.4, south: true, move(out, t, f) { const k = Math.min(1, (f.time - t.since) / 0.12), left = Math.min(1, Math.max(0, (t.until - f.time) / 0.15)); out.y = 0.32 + 2 * (1 - k * k); out.scale = 0.6 + 0.4 * left; } },
  },

  // ───────────── Косы
  harvest: {
    weapon: weapon('scythe', 'harvest', '#ffb02e', 'gold', 5),
    sounds: [''],
    effects: { '': { marks: [{ shape: 'ring', ink: 'gold', size: [5, 0.9], life: 0.42, band: 0.3 }, { shape: 'ring', ink: 'sand', size: [4, 0.6], life: 0.42, band: 0.18, delay: 0.07 }, { shape: 'swirl', ink: 'gold', size: [5.6, 1.4], life: 0.5, spin: -5, alpha: 0.4 }], puffs: [puff('leaf', 'gold', 34, [0.3, 0.16], [0.35, 0.6], { dir: 'in', from: 5, speed: [8, 12], y: [0.2, 1.1], spin: 0.8 }), puff('streak', 'sand', 30, [0.12, 0.05], [0.3, 0.5], { dir: 'in', from: 5, speed: [9, 13], stretch: 0.35, y: [0.2, 0.9] }), dust(14, { dir: 'in', from: 4.2, speed: [6, 9] })], lamp: { ink: 'gold', power: 10, range: 8, life: 0.4 } } },
  },
  'moon-sickle': {
    weapon: weapon('scythe', 'moon-sickle', '#b9ccff', 'ice', 5.5),
    sounds: [''],
    effects: { '': { r: 'value', marks: [{ shape: 'ring', ink: 'ice', size: [1.2, 3], life: 0.35, wide: true, stay: true, band: 0.14 }], puffs: [puff('arc', 'ice', 3, [0.9, 1.5], [0.2, 0.32], { speed: [1, 3], y: [0.6, 1], to: 'stay' }), puff('star', 'light', 7, [0.34, 0.1], [0.4, 0.75], { speed: [1.5, 3.5], drag: 2, lift: 0.5, y: [0.6, 1.4], spin: 0.4 })], lamp: { ink: 'ice', power: 9, range: 6, life: 0.35 } } },
  },

  // ───────────── Топоры
  woodcutter: {
    weapon: weapon('axe', 'woodcutter', '#a6f05a', 'heal', 3.5),
    sounds: ['.1', '.2', '.3'],
    // Годовые кольца: сколько ударов подряд, столько колец над целью
    effects: Object.fromEntries([1, 2, 3].map((n) => [`.${n}`, {
      puffs: [puff('splinter', 'wood', 5 + n * 4, [0.24, 0.17], [0.4, 0.8], { speed: [2.5, 4 + n * 1.3], lift: 0.6, fall: 11, y: [0.7, 1], spin: 1.6 }), puff('leaf', 'leaf', n * 4, [0.2, 0.13], [0.6, 1.1], { speed: [1, 3], lift: 0.7, fall: 3, drag: 1.6, y: [0.8, 1.2], spin: 0.7 }), ...Array.from({ length: n }, (_, i) => puff('ring', i === 2 ? 'gold' : 'heal', 1, [0.24 + i * 0.3, 0.34 + i * 0.34], [0.7, 0.7], { y: [1.9, 1.9], delay: i * 0.05, to: 'stay', key: true }))],
      lamp: { ink: 'heal', power: 3 + n * 2, range: 4, life: 0.4 },
    }])),
  },
  'two-smokes': {
    weapon: weapon('axe', 'two-smokes', '#ff6a3a', 'ember', 5),
    sounds: [''],
    effects: {
      '': { slashes: [{ ink: 'smoke', kind: 'chop', r: 2.5, inner: 0.25, y: 0.4, sweep: 0.08, life: 0.6 }, { ink: 'ember', kind: 'chop', r: 2.4, inner: 0.6, y: 0.42, sweep: 0.08, life: 0.36 }], puffs: [puff('puff', 'smoke', 13, [0.4, 1], [0.6, 1.1], { dir: 'along', cone: 0.5, speed: [2, 5], drag: 3, lift: 0.25, y: [0.2, 0.7] }), puff('puff', 'rag', 9, [0.35, 0.9], [0.6, 1.1], { dir: 'along', cone: 0.5, speed: [2, 5], drag: 3, lift: 0.25, y: [0.2, 0.7] }), sparks('ember', 12, { dir: 'along', cone: 0.6 })], lamp: { ink: 'ember', power: 9, range: 6, life: 0.3 } },
      hit: { puffs: [flash('ember', 0.9, 0), puff('puff', 'smoke', 3, [0.3, 0.7], [0.4, 0.7], { speed: [0.5, 1.2], y: [-0.2, 0.2] })] },
    },
    // Два дыма, светлый и тёмный, набухают там, где ударит эхо
    zone: { kind: 'plain', hide: true, every: [{ rate: 26, puff: puff('puff', 'smoke', 1, [0.2, 0.6], [0.4, 0.7], { speed: [0.2, 0.5], lift: 1, fall: -1.5, y: [0.05, 0.2] }) }, { rate: 20, puff: puff('puff', 'rag', 1, [0.2, 0.55], [0.4, 0.7], { speed: [0.2, 0.5], lift: 1, fall: -1.5, y: [0.05, 0.2] }) }, { rate: 24, puff: motes('ember', 1, { from: 0 }) }] },
  },

  // ───────────── Кадила
  'easter-smoke': {
    weapon: weapon('censer', 'easter-smoke', '#ffb765', 'warm', 5),
    sounds: [''],
    effects: { '': { puffs: [puff('puff', 'dust', 9, [0.5, 1.2], [0.6, 1.1], { speed: [1.5, 3], drag: 2.5, y: [0.1, 0.4] }), puff('leaf', 'petal', 8, [0.18, 0.12], [0.7, 1.3], { speed: [1, 2.6], lift: 0.7, fall: 1.6, drag: 1.5, y: [0.4, 1], spin: 0.5 })] } },
    zone: { kind: 'plain', edge: 'safe', alpha: 0.8, every: [{ rate: 0.4, perArea: true, puff: puff('puff', 'warm', 1, [0.25, 0.6], [0.7, 1.2], { speed: [0.1, 0.4], lift: 0.6, fall: -0.4, y: [0.1, 0.4] }) }, { rate: 2.4, perArea: true, puff: puff('puff', 'dust', 1, [0.5, 1.15], [0.8, 1.4], { speed: [0.1, 0.4], lift: 0.6, fall: -0.25, y: [0.05, 0.3] }) }, { rate: 0.22, perArea: true, puff: puff('puff', 'petal', 1, [0.25, 0.55], [0.8, 1.3], { speed: [0.1, 0.4], lift: 0.7, fall: -0.3, y: [0.05, 0.3] }) }, { rate: 0.6, perArea: true, puff: motes('gold', 1, { from: 0 }) }], lamp: { ink: 'warm', power: 7, range: 5, life: 1, y: 0.8 } },
  },
  constellation: {
    weapon: weapon('censer', 'constellation', '#a9c6ff', 'ice', 5),
    sounds: [''],
    effects: {
      '': { marks: [{ shape: 'ring', ink: 'ice', size: [0.5, 3.2], life: 0.4, stay: true, band: 0.16 }], puffs: [puff('star', 'ice', 12, [0.36, 0.12], [0.5, 0.9], { speed: [3, 7], drag: 2.5, y: [0.6, 1.2], spin: 0.3 })], lamp: { ink: 'shock', power: 10, range: 7, life: 0.4 } },
      hit: { puffs: [flash('ice', 1, 0), puff('star', 'light', 5, [0.24, 0.08], [0.3, 0.5], { speed: [2, 4], drag: 3, y: [-0.1, 0.3] })] },
    },
    zone: { kind: 'plain', edge: 'safe', alpha: 0.35, every: [{ rate: 1, perArea: true, puff: puff('star', 'ice', 1, [0.16, 0.05], [0.4, 0.8], { y: [0.1, 0.9], spin: 0.2 }) }], lamp: { ink: 'shock', power: 7, range: 6, life: 1, y: 1.2 } },
    thing: orbit('legend/melee/star', 'ice'),
  },

  // ───────────── Перчатки
  'ember-fists': {
    weapon: weapon('gloves', 'ember-fists', '#ff5a1e', 'fire', 5),
    sounds: [''],
    effects: { '': { puffs: [puff('burst', 'fire', 1, [1.2, 2], [0.16, 0.2], { y: [0.9, 0.9], key: true }), flames(20, 0.5, { speed: [1.5, 3.5], lift: 0.7, from: 0.4, y: [0.4, 1] }), sparks('ember', 12)], marks: [{ shape: 'ring', ink: 'fire', size: [0.4, 1.9], life: 0.35, stay: true, band: 0.16 }], lamp: { ink: 'fire', power: 16, range: 8, life: 0.5 } } },
    zone: { kind: 'plain', hide: true, every: [{ rate: 34, puff: flames(1, 0.42, { from: 0.55, y: [0.55, 0.95], speed: [0.4, 1], to: 'stay' }) }, { rate: 14, puff: motes('ember', 1, { from: 0.5, y: [0.6, 1.2] }) }], lamp: { ink: 'fire', power: 11, range: 6, life: 1, y: 1 } },
  },
  thunderclap: {
    weapon: weapon('gloves', 'thunderclap', '#8fd0ff', 'shock', 5),
    sounds: [''],
    effects: { '': { r: 'value', marks: [{ shape: 'ring', ink: 'shock', size: [0.1, 1.05], life: 0.32, wide: true, band: 0.3 }, { shape: 'ring', ink: 'light', size: [0.1, 0.8], life: 0.36, wide: true, band: 0.14, delay: 0.06 }, { shape: 'crack', ink: 'shock', size: [1.2, 1.9], life: 0.3, wide: true, turn: 'any' }], puffs: [flash('shock', 1.5, 1.1), puff('arc', 'shock', 12, [0.5, 1.1], [0.22, 0.34], { speed: [6, 10], drag: 3, y: [0.6, 1.1] }), sparks('shock', 22, { speed: [6, 12] }), dust(12)], lamp: { ink: 'shock', power: 13, range: 8, life: 0.35 } } },
  },
});
