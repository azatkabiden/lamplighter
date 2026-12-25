// Лес: Кустарь, Рогач, Споровик, стражи Косолап и Матка спор.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { kosolapKind } from './kosolap.ts';
import { kustarKind } from './kustar.ts';
import { matkaKind } from './matka.ts';
import { rogachKind } from './rogach.ts';
import { sporovikKind } from './sporovik.ts';

const leaves = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'leaf', ink: 'leaf', n, size: [0.17, 0.12], life: [0.5, 1], speed: [1, 2.6], lift: 0.7, drag: 2, fall: 3.5, from: 0.4, y: [0.5, 1], spin: 0.8, ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.8], speed: [1.5, 4], lift: 0.15, drag: 3.2, y: [0.08, 0.25], ...o });
const chips = (n: number): Puff => ({ shape: 'splinter', ink: 'wood', n, size: [0.2, 0.13], life: [0.4, 0.8], speed: [2.5, 6], lift: 0.6, fall: 12, y: [0.5, 1.2], spin: 1.6 });
const spores = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'poison', n, size: [0.14, 0.05], life: [0.5, 1.1], speed: [0.4, 1.4], lift: 0.7, fall: -0.6, y: [0.2, 0.9], ...o });

export const look: ViewContent = {
  mobs: {
    kustar: { model: 'mobs/forest/kustar', elite: 'mobs/forest/kustar-elite', kind: kustarKind, tall: 1.6, death: 0.85 },
    rogach: { model: 'mobs/forest/rogach', elite: 'mobs/forest/rogach-elite', kind: rogachKind, tall: 2.7, death: 1.1 },
    sporovik: { model: 'mobs/forest/sporovik', elite: 'mobs/forest/sporovik-elite', kind: sporovikKind, tall: 1.35, death: 0.8 },
    kosolap: { model: 'mobs/forest/kosolap', kind: kosolapKind, tall: 3.4, death: 2.4 },
    matka: { model: 'mobs/forest/matka', kind: matkaKind, tall: 3.7, death: 2.4, lamp: { at: [0, 1.7, 0.6], color: '#5fe9f2', power: 7, range: 6 } },
  },
  fx: [{
    effects: {
      // куст выдаёт себя: листья сыплются, в глубине мелькают глаза
      'kustar.rustle': { puffs: [leaves(7, { over: 0.6 }), { shape: 'mote', ink: 'teal', n: 2, size: [0.12, 0.05], life: [0.3, 0.5], speed: [0.1, 0.2], from: 0.25, y: [0.35, 0.5] }] },
      'touch.kustar.lunge': { slashes: [{ ink: 'teal', inner: 0.5, r: 1.5, arc: 2.2, sweep: 0.08, life: 0.2, y: 0.6 }], puffs: [leaves(12, { dir: 'along', cone: 1, speed: [2, 5] }), dust(6, 0.4)] },
      // колючки по кругу: две дуги дают полный оборот
      'touch.kustar.spin': { slashes: [{ ink: 'teal', inner: 0.55, r: 2, arc: 3.3, sweep: 0.12, life: 0.22, y: 0.7 }, { ink: 'teal', inner: 0.55, r: 2, arc: 6.2, sweep: 0.22, life: 0.2, y: 0.55, delay: 0.06 }], puffs: [leaves(16, { from: 1, speed: [2, 4.5] }), { shape: 'splinter', ink: 'wood', n: 8, size: [0.16, 0.1], life: [0.25, 0.45], speed: [4, 7], from: 0.6, fall: 8, y: [0.5, 0.9], spin: 1.6 }, dust(6, 0.4)] },
      'touch.rogach.gore': { slashes: [{ ink: 'teal', inner: 0.5, r: 3, arc: 2.6, sweep: 0.1, life: 0.24, y: 0.9 }], puffs: [dust(12, 0.55, { dir: 'along', cone: 1.2, speed: [3, 6], from: 1 }), leaves(10, { dir: 'along', cone: 1.2, speed: [3, 6], from: 1 })] },
      // удар копыт, а мигом позже из-под них веером летят камни
      'touch.rogach.stomp': {
        puffs: [dust(18, 0.75, { from: 0.8, speed: [3, 6] }), { shape: 'chip', ink: 'stone', n: 14, size: [0.26, 0.18], life: [0.35, 0.55], speed: [9, 14], dir: 'along', cone: 0.62, lift: 0.25, drag: 1.5, fall: 9, from: 1.6, y: [0.1, 0.3], spin: 1.8, delay: 0.1 }, dust(12, 0.5, { dir: 'along', cone: 0.65, speed: [8, 12], drag: 3, from: 1.6, delay: 0.1 })],
        marks: [{ shape: 'crack', ink: 'soot', size: [1.9, 2.2], life: 2.2 }, { shape: 'ring', ink: 'dust', size: [0.6, 2.4], life: 0.28, band: 0.24 }],
      },
      'touch.rogach.charge': { puffs: [dust(12, 0.6, { dir: 'back', cone: 0.6, speed: [2, 5] }), leaves(6, { dir: 'back', cone: 0.8 })] },
      'rogach.crash': {
        puffs: [dust(16, 0.7), chips(12), { shape: 'chip', ink: 'stone', n: 12, size: [0.2, 0.14], life: [0.4, 0.8], speed: [2.5, 6], lift: 0.7, fall: 12, y: [0.4, 1.4], spin: 1.4 }, { shape: 'star', ink: 'gold', n: 1, size: [1.4, 0.5], life: [0.16, 0.22], y: [1.2, 1.2], key: true }],
        marks: [{ shape: 'crack', ink: 'soot', size: [1.3, 1.5], life: 2.4 }],
      },
      'touch.kosolap.roar': {
        puffs: [dust(20, 0.7, { from: 1.2, speed: [3, 6] }), leaves(14, { from: 1, speed: [3, 6], y: [1.5, 2.6] })],
        marks: [{ shape: 'ring', ink: 'teal', size: [1, 6], life: 0.55, band: 0.22 }, { shape: 'ring', ink: 'teal', size: [0.8, 4.5], life: 0.6, delay: 0.14, band: 0.14 }],
        lamp: { ink: 'teal', power: 10, range: 7, life: 0.5, y: 2 },
      },
      'sporovik.swell': { puffs: [spores(18, { over: 0.85, from: 0.4 }), { shape: 'bubble', ink: 'poison', n: 7, size: [0.12, 0.34], life: [0.3, 0.5], over: 0.6, speed: [0.2, 0.5], lift: 1, from: 0.3, y: [0.2, 0.4] }] },
      'sporovik.cloud': {
        r: 'value',
        puffs: [{ shape: 'puff', ink: 'slime', n: 11, size: [0.35, 0.85], life: [0.25, 0.5], speed: [1.2, 2.6], on: 'circle', drag: 3, y: [0.05, 0.3], spin: 0.1 }, spores(26, { on: 'circle' })],
        marks: [{ shape: 'ring', ink: 'poison', size: [0.2, 1], wide: true, life: 0.32, band: 0.2 }, { shape: 'splash', ink: 'slime', size: [0.5, 0.6], wide: true, life: 1.6, alpha: 0.6 }],
        lamp: { ink: 'poison', power: 7, range: 5, life: 0.4 },
      },
      'touch.matka.ring': { puffs: [spores(30, { from: 1.2, speed: [2, 5], y: [1.4, 2.4] })], lamp: { ink: 'poison', power: 9, range: 8, life: 0.5, y: 2 } },
      // спора зреет в точке всю секунду замаха и лопается
      'matka.spore': {
        puffs: [spores(10, { over: 0.9, from: 1 }), { shape: 'bubble', ink: 'poison', n: 6, size: [0.15, 0.5], life: [0.4, 0.6], over: 0.5, speed: [0.1, 0.4], lift: 1, from: 0.7, y: [0.05, 0.15] }, { shape: 'puff', ink: 'slime', n: 7, size: [0.35, 0.8], life: [0.25, 0.5], speed: [1.2, 2.6], delay: 1, from: 0.7, drag: 3, y: [0.05, 0.3] }],
      },
    },
    matter: { kosolap: 'bark', matka: 'slime' },
  }],
  sounds: {
    'windup.kustar.lunge': 'kustar.windup', 'touch.kustar.lunge': 'kustar.lunge', 'voice.kustar': 'kustar.voice', 'kill.kustar': 'kustar.death', 'cue.kustar.rustle': 'kustar.rustle',
    ...Object.fromEntries(['kustar.spin', 'rogach.gore', 'rogach.stomp'].flatMap((id) => [[`windup.${id}`, `${id}.windup`], [`touch.${id}`, id]])),
    'windup.rogach.charge': 'rogach.windup', 'touch.rogach.charge': 'rogach.charge', 'voice.rogach': 'rogach.voice', 'kill.rogach': 'rogach.death', 'cue.rogach.crash': 'rogach.crash',
    'windup.sporovik.cloud': 'sporovik.windup', 'voice.sporovik': 'sporovik.voice', 'kill.sporovik': 'sporovik.death', 'cue.sporovik.swell': 'sporovik.windup', 'cue.sporovik.cloud': 'sporovik.cloud',
    'windup.kosolap.roar': 'kosolap.breath', 'touch.kosolap.roar': 'kosolap.roar', 'voice.kosolap': 'kosolap.voice', 'kill.kosolap': 'kosolap.death',
    'windup.matka.ring': 'matka.ring', 'touch.matka.ring': 'matka.burst', 'voice.matka': 'matka.voice', 'kill.matka': 'matka.death',
  },
};
