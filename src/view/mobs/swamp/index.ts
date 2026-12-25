// Топи: Утопец, Головастик, Гнилушка, стражи Омутник и Звонарь.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { gnilushkaKind } from './gnilushka.ts';
import { golovastikKind } from './golovastik.ts';
import { omutnikKind } from './omutnik.ts';
import { utopetsKind } from './utopets.ts';
import { zvonarKind } from './zvonar.ts';

const drops = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'drop', ink: 'teal', n, size: [0.16, 0.06], life: [0.3, 0.6], speed: [2, 4.5], lift: 0.6, fall: 10, from: 0.3, y: [0.15, 0.5], stretch: 0.12, ...o });
const mud = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'dust', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.7], speed: [1.5, 4], lift: 0.15, drag: 3.2, y: [0.05, 0.2], ...o });
const goo = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'slime', n, size: [0.3, 0.75], life: [0.3, 0.55], speed: [1.2, 2.8], drag: 3, y: [0.05, 0.3], spin: 0.1, ...o });
const bubbles = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'bubble', ink: 'poison', n, size: [0.1, 0.3], life: [0.3, 0.6], speed: [0.2, 0.5], lift: 1, from: 0.3, y: [0.1, 0.3], ...o });

export const look: ViewContent = {
  mobs: {
    utopets: { model: 'mobs/swamp/utopets', elite: 'mobs/swamp/utopets-elite', kind: utopetsKind, tall: 1.7, death: 0.9 },
    golovastik: { model: 'mobs/swamp/golovastik', elite: 'mobs/swamp/golovastik-elite', kind: golovastikKind, tall: 0.8, death: 0.7 },
    gnilushka: { model: 'mobs/swamp/gnilushka', elite: 'mobs/swamp/gnilushka-elite', kind: gnilushkaKind, tall: 1.7, death: 0.85 },
    omutnik: { model: 'mobs/swamp/omutnik', kind: omutnikKind, tall: 3.2, death: 2.4 },
    zvonar: { model: 'mobs/swamp/zvonar', kind: zvonarKind, tall: 3.1, death: 2.4 },
  },
  // предмет нужен sim, чтобы лужу можно было поджечь; рисует её зона
  props: { 'gnilushka.pool': {} },
  fx: [{
    effects: {
      'touch.utopets.grab': { aim: 'face', puffs: [drops(3, { on: 'line', per: true, from: 0 }), mud(6, 0.35)] },
      // стена брызг дугой перед ним
      'touch.utopets.wave': { slashes: [{ ink: 'teal', inner: 0.6, r: 3.2, arc: 2.1, sweep: 0.14, life: 0.28, y: 0.4 }], puffs: [drops(22, { dir: 'along', cone: 1, speed: [4, 8], from: 0.8, size: [0.2, 0.07] }), { shape: 'puff', ink: 'teal', n: 9, size: [0.35, 0.9], life: [0.25, 0.5], speed: [4, 6.5], dir: 'along', cone: 0.9, drag: 3.5, from: 0.8, y: [0.1, 0.5] }], marks: [{ shape: 'splash', ink: 'teal', size: [1, 1.6], life: 0.8, alpha: 0.45 }] },
      'touch.gnilushka.slap': { puffs: [goo(14, { from: 0.8, speed: [2.5, 4.5] }), drops(14, { ink: 'poison', speed: [3, 6] }), bubbles(5, { over: 0.3, from: 1.2 })], marks: [{ shape: 'ring', ink: 'poison', size: [0.4, 2.4], life: 0.3, band: 0.3 }, { shape: 'splash', ink: 'slime', size: [1.4, 1.9], life: 1, alpha: 0.55 }] },
      'utopets.hold': { puffs: [drops(12, { from: 0.1 }), { shape: 'star', ink: 'teal', n: 1, size: [0.9, 0.3], life: [0.14, 0.2], y: [0.6, 0.6], key: true }], marks: [{ shape: 'ring', ink: 'teal', size: [0.5, 1.1], life: 0.4, band: 0.12 }] },
      'utopets.release': { puffs: [drops(6)] },
      'touch.golovastik.leap': { slashes: [{ ink: 'teal', inner: 0.5, r: 1, arc: 1.4, sweep: 0.06, life: 0.15, y: 0.35 }], puffs: [drops(6, { size: [0.11, 0.04], dir: 'along', cone: 0.9 })] },
      // ком летит полсекунды и шлёпается лужей
      'gnilushka.splash': {
        r: 'value',
        puffs: [goo(12, { on: 'circle' }), drops(12, { ink: 'poison', speed: [2.5, 5.5] }), bubbles(6, { over: 0.4, from: 1 })],
        marks: [{ shape: 'splash', ink: 'slime', size: [0.7, 1], wide: true, life: 1.2, alpha: 0.6 }],
      },
      'gnilushka.fire': {
        r: 'value',
        puffs: [{ shape: 'flame', ink: 'fire', n: 16, size: [0.5, 0.15], life: [0.35, 0.7], speed: [0.5, 1.5], lift: 0.8, fall: -2, on: 'circle', y: [0.05, 0.2], upright: true }],
        marks: [{ shape: 'ring', ink: 'fire', size: [0.2, 1], wide: true, life: 0.3, band: 0.25 }], lamp: { ink: 'fire', power: 10, range: 6, life: 0.5 },
      },
      // куда ляжет рука: вода бурлит весь замах, потом шлепок
      'omutnik.hand': { puffs: [bubbles(5, { ink: 'teal', over: 0.7, from: 0.5 }), drops(12, { delay: 0.9, speed: [2.5, 5] }), mud(7, 0.5, { delay: 0.9 })], marks: [{ shape: 'splash', ink: 'teal', size: [0.8, 1.2], life: 0.7, delay: 0.9, alpha: 0.6 }] },
      // звук виден: воздух над колоколом вздрагивает, лампа мигает медью
      'zvonar.toll': { puffs: [{ shape: 'mote', ink: 'gold', n: 14, size: [0.14, 0.04], life: [0.3, 0.6], speed: [3, 6], lift: 0.3, from: 0.7, y: [1.8, 2.4] }, mud(10, 0.4, { from: 1, speed: [3, 5] })], marks: [{ shape: 'ring', ink: 'gold', size: [1, 2.6], life: 0.35, band: 0.16 }], lamp: { ink: 'gold', power: 8, range: 7, life: 0.35, y: 2.4 } },
    },
    zones: {
      'gnilushka.pool': { kind: 'poison', every: [{ rate: 5, puff: bubbles(1, { from: 1.4, y: [0.02, 0.06] }) }] },
      'gnilushka.fire': { kind: 'fire', every: [{ rate: 22, puff: { shape: 'flame', ink: 'fire', n: 1, size: [0.45, 0.12], life: [0.4, 0.7], speed: [0.2, 0.6], lift: 1, fall: -1.5, from: 1.6, y: [0.02, 0.1], upright: true } }], lamp: { ink: 'fire', power: 7, range: 5, life: 1 } },
      'zvonar.wave': { kind: 'warn', priority: 3 },
    },
    shots: { 'gnilushka.glob': { ink: 'slime', head: 'dab', size: 0.34, y: 1.3, arc: 2.6, tail: 0.5, width: 0.16, every: [{ rate: 30, puff: { shape: 'drop', ink: 'poison', n: 1, size: [0.12, 0.05], life: [0.25, 0.45], speed: [0.2, 0.7], fall: 7, y: [0, 0.1] } }] } },
    matter: { omutnik: 'slime', zvonar: 'metal' },
  }],
  sounds: {
    'windup.utopets.grab': 'utopets.windup', 'touch.utopets.grab': 'utopets.grab', 'cue.utopets.hold': 'utopets.hold', 'cue.utopets.release': 'utopets.release', 'voice.utopets': 'utopets.voice', 'kill.utopets': 'utopets.death',
    ...Object.fromEntries(['utopets.wave', 'gnilushka.slap'].flatMap((id) => [[`windup.${id}`, `${id}.windup`], [`touch.${id}`, id]])),
    'windup.golovastik.leap': 'golovastik.windup', 'touch.golovastik.leap': 'golovastik.leap', 'voice.golovastik': 'golovastik.voice', 'kill.golovastik': 'golovastik.death',
    'windup.gnilushka.puddle': 'gnilushka.windup', 'cue.gnilushka.splash': 'gnilushka.splash', 'cue.gnilushka.fire': 'gnilushka.fire', 'voice.gnilushka': 'gnilushka.voice', 'kill.gnilushka': 'gnilushka.death',
    'windup.omutnik.hands': 'omutnik.hands', 'touch.omutnik.hands': 'omutnik.slap', 'voice.omutnik': 'omutnik.voice', 'kill.omutnik': 'omutnik.death',
    'windup.zvonar.bell': 'zvonar.bell', 'cue.zvonar.toll': 'zvonar.toll', 'voice.zvonar': 'zvonar.voice', 'kill.zvonar': 'zvonar.death', 'hit.zvonar': 'metal',
  },
};
