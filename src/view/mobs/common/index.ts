// Общие враги: движения одни, облик у каждого мира свой. Лес без приставки в имени модели, он же запасной.
import type { MobLook, ViewContent } from '../../stage/types.ts';
import { plevunKind } from './plevun.ts';
import { schitnikKind } from './schitnik.ts';
import { shorohKind } from './shoroh.ts';
import { svechkoduvKind } from './svechkoduv.ts';

const WORLDS = ['swamp', 'mines', 'pass', 'city'] as const;
const dressed = (id: string, base: Omit<MobLook, 'model' | 'elite'>): Record<string, MobLook> => {
  const look = (tail: string): MobLook => ({ ...base, model: `mobs/common/${id}${tail}`, elite: `mobs/common/${id}${tail}-elite` });
  return { [id]: look(''), ...Object.fromEntries(WORLDS.map((w) => [`${id}@${w}`, look(`-${w}`)])) };
};
export const look: ViewContent = {
  mobs: {
    ...dressed('shoroh', { kind: shorohKind, tall: 1.2 }),
    ...dressed('plevun', { kind: plevunKind, tall: 1.5, death: 0.8 }),
    ...dressed('schitnik', { kind: schitnikKind, tall: 1.75, death: 0.85 }),
    ...dressed('svechkoduv', { kind: svechkoduvKind, tall: 2.05, death: 0.85 }),
  },
  fx: [{
    effects: {
      'touch.plevun.spit': { puffs: [{ shape: 'drop', ink: 'teal', n: 9, size: [0.12, 0.05], life: [0.2, 0.4], speed: [2.5, 5], dir: 'along', cone: 0.4, lift: 0.25, fall: 9, from: 0.7, y: [0.9, 1.1], stretch: 0.15 }] },
      'touch.schitnik.push': {
        slashes: [{ ink: 'teal', inner: 0.72, sweep: 0.08, life: 0.18, y: 0.7 }],
        puffs: [{ shape: 'puff', ink: 'dust', n: 8, size: [0.25, 0.6], life: [0.3, 0.6], speed: [2, 4.5], dir: 'along', cone: 0.7, drag: 3.5, from: 0.7, y: [0.1, 0.3] }, { shape: 'splinter', ink: 'wood', n: 4, size: [0.12, 0.08], life: [0.3, 0.5], speed: [2, 4], dir: 'along', cone: 0.6, lift: 0.5, fall: 11, from: 0.8, y: [0.5, 0.9], spin: 1.5 }],
      },
      // приземлился: пыль кольцом
      'touch.shoroh.leap': { puffs: [{ shape: 'puff', ink: 'dust', n: 9, size: [0.2, 0.55], life: [0.3, 0.55], speed: [2.2, 4], drag: 4, from: 0.35, y: [0.05, 0.2] }], marks: [{ shape: 'ring', ink: 'dust', size: [0.3, 1.3], life: 0.25, band: 0.14 }] },
      'touch.plevun.fan': { puffs: [{ shape: 'drop', ink: 'teal', n: 16, size: [0.14, 0.05], life: [0.25, 0.45], speed: [2.5, 5.5], dir: 'along', cone: 0.8, lift: 0.3, fall: 9, from: 0.7, y: [0.8, 1.1], stretch: 0.15 }] },
      'touch.plevun.shove': { puffs: [{ shape: 'puff', ink: 'dust', n: 8, size: [0.25, 0.6], life: [0.25, 0.5], speed: [2.5, 5], dir: 'along', cone: 0.8, drag: 4, from: 0.6, y: [0.2, 0.7] }, { shape: 'star', ink: 'teal', n: 1, size: [0.9, 0.3], life: [0.12, 0.18], from: 0.9, dir: 'along', y: [0.8, 0.8], key: true }] },
      'touch.schitnik.rush': { puffs: [{ shape: 'puff', ink: 'dust', n: 12, size: [0.3, 0.75], life: [0.35, 0.7], speed: [2, 4.5], dir: 'back', cone: 0.6, drag: 3, over: 0.3, to: 'stay', y: [0.08, 0.3] }, { shape: 'splinter', ink: 'wood', n: 5, size: [0.13, 0.08], life: [0.3, 0.5], speed: [2, 4], dir: 'along', cone: 0.6, lift: 0.5, fall: 11, from: 0.7, y: [0.5, 0.9], spin: 1.5 }] },
      // порыв: полосы ветра и сорванные листья летят в героя
      'touch.svechkoduv.gust': {
        puffs: [{ shape: 'streak', ink: 'light', n: 14, size: [0.14, 0.05], life: [0.25, 0.45], speed: [7, 11], dir: 'along', cone: 0.75, drag: 3, from: 0.5, y: [0.4, 1.5], stretch: 0.5 }, { shape: 'puff', ink: 'dust', n: 10, size: [0.3, 0.9], life: [0.35, 0.65], speed: [4, 7], dir: 'along', cone: 0.75, drag: 3, from: 0.6, y: [0.1, 0.6] }, { shape: 'leaf', ink: 'leaf', n: 5, size: [0.14, 0.1], life: [0.4, 0.8], speed: [4, 7], dir: 'along', cone: 0.7, drag: 2, fall: 3, from: 0.6, y: [0.3, 1], spin: 1.2 }],
      },
      'touch.svechkoduv.thread': {
        puffs: [{ shape: 'puff', ink: 'ward', n: 7, size: [0.12, 0.45], life: [0.3, 0.6], speed: [2, 3.6], dir: 'along', cone: 0.35, drag: 2.5, from: 0.4, y: [1.1, 1.3] }, { shape: 'mote', ink: 'teal', n: 8, size: [0.12, 0.04], life: [0.4, 0.8], speed: [0.6, 1.6], lift: 0.8, from: 0.4, y: [1.4, 1.9] }],
        lamp: { ink: 'teal', power: 6, range: 4, life: 0.35, y: 1.6 },
      },
    },
  }],
  sounds: {
    ...Object.fromEntries(([['shoroh', 'bite', 'rustle'], ['plevun', 'spit', 'spitter'], ['schitnik', 'push', 'shield'], ['svechkoduv', 'thread', 'snuffer']] as const).flatMap(([id, attack, voice]) => [[`windup.${id}.${attack}`, `${voice}.windup`], [`voice.${id}`, `${voice}.voice`], [`kill.${id}`, `${voice}.death`]])),
    ...Object.fromEntries(['shoroh.leap', 'plevun.fan', 'plevun.shove', 'schitnik.rush', 'svechkoduv.gust'].flatMap((id) => [[`windup.${id}`, `${id}.windup`], [`touch.${id}`, id]])),
    'touch.shoroh.bite': 'swing.daggers', 'touch.plevun.spit': 'sling.launch', 'touch.schitnik.push': 'wood', 'touch.svechkoduv.thread': 'swing.scythe',
    'cue.schitnik.open': 'wood', 'cue.svechkoduv.cut': 'swing.daggers', 'hit.schitnik': 'metal',
  },
};
