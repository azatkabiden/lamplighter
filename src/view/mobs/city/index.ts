// Город: Тень, Манекен, Фонарник, стражи Дворник и Близнецы.
import type { Puff } from '../../fx/look.ts';
import type { ViewContent } from '../../stage/types.ts';
import { bliznetsyKind } from './bliznetsy.ts';
import { dvornikKind } from './dvornik.ts';
import { fonarnikKind } from './fonarnik.ts';
import { manekenKind } from './maneken.ts';
import { tenKind } from './ten.ts';

const smoke = (n: number, size: number, o: Partial<Puff> = {}): Puff => ({ shape: 'puff', ink: 'shade', n, size: [size * 0.6, size * 1.4], life: [0.35, 0.8], speed: [1, 3], lift: 0.25, drag: 3, y: [0.05, 0.4], ...o });
const dust = (n: number, size: number, o: Partial<Puff> = {}): Puff => smoke(n, size, { ink: 'dust', ...o });
const chips = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'chip', ink: 'stone', n, size: [0.18, 0.08], life: [0.3, 0.65], speed: [2.5, 5.5], lift: 0.7, fall: 12, from: 0.3, y: [0.1, 0.3], spin: 2, ...o });
const sparks = (n: number, o: Partial<Puff> = {}): Puff => ({ shape: 'mote', ink: 'gold', n, size: [0.16, 0.05], life: [0.25, 0.55], speed: [1.5, 4], lift: 0.6, fall: 6, y: [0.6, 1.4], ...o });
/** Клубы тьмы над площадью: по мазку на метр в секунду хватает, рисунок держит сама зона. */
const murk = (rate: number): { rate: number; perArea: boolean; puff: Puff } => ({ rate, perArea: true, puff: smoke(1, 0.7, { life: [0.9, 1.6], speed: [0.2, 0.7], lift: 0.5, y: [0.1, 0.8] }) });

export const look: ViewContent = {
  mobs: {
    ten: { model: 'mobs/city/ten', elite: 'mobs/city/ten-elite', kind: tenKind, tall: 2.1, death: 0.9 },
    maneken: { model: 'mobs/city/maneken', elite: 'mobs/city/maneken-elite', kind: manekenKind, tall: 2.7, death: 1.3 },
    fonarnik: { model: 'mobs/city/fonarnik', elite: 'mobs/city/fonarnik-elite', kind: fonarnikKind, tall: 2.4, death: 1.1 },
    dvornik: { model: 'mobs/city/dvornik', kind: dvornikKind, tall: 3, death: 2.4 },
    bliznetsy: { model: 'mobs/city/bliznetsy', kind: bliznetsyKind, tall: 2.9, death: 2.2 },
  },
  fx: [{
    effects: {
      'touch.ten.strike': { slashes: [{ ink: 'shock', inner: 0.55, r: 1.9, arc: 1.75, tilt: 0.25, y: 0.9, sweep: 0.08, life: 0.2 }], puffs: [smoke(6, 0.4, { dir: 'along', cone: 0.8 })] },
      // метка: здесь вырастет. Дым вьётся всё время замаха
      'ten.mark': { puffs: [smoke(9, 0.5, { life: [0.75, 0.9], speed: [0.2, 0.7], from: 0.35 }), smoke(5, 0.4, { delay: 0.35, fall: -2, speed: [0.3, 0.8] })], marks: [{ shape: 'swirl', ink: 'shade', size: [0.5, 1.1], life: 0.9, alpha: 0.95 }] },
      'touch.ten.blink': { slashes: [{ ink: 'shock', kind: 'thrust', r: 3.6, y: 0.9, sweep: 0.07, life: 0.22 }], puffs: [smoke(12, 0.5, { from: 0.4 }), smoke(8, 0.4, { dir: 'along', cone: 0.4, speed: [4, 8] })] },
      'ten.roll': { puffs: [smoke(12, 0.55, { from: 0.4 })] },
      'ten.fade': { puffs: [{ shape: 'star', ink: 'light', n: 3, size: [0.4, 0.1], life: [0.25, 0.4], speed: [0.5, 1.4], y: [1.2, 1.8] }, smoke(9, 0.45, { fall: -1.5, y: [0.6, 1.6] })] },
      'touch.maneken.slam': { puffs: [chips(14, { speed: [3, 6.5] }), dust(12, 0.65), chips(4, { ink: 'wood' })], marks: [{ shape: 'crack', ink: 'soot', size: [1.1, 1.6], life: 1.4, turn: 'any', alpha: 0.75 }, { shape: 'ring', ink: 'sand', size: [0.5, 2.3], life: 0.25, band: 0.2 }] },
      'touch.maneken.spin': { slashes: [{ ink: 'light', inner: 0.7, r: 2.6, arc: 5.9, y: 1.5, sweep: 0.16, life: 0.3 }], puffs: [dust(16, 0.6, { from: 0.8, speed: [3, 6] }), chips(6, { ink: 'wood', speed: [3, 6] })], marks: [{ shape: 'ring', ink: 'sand', size: [0.8, 2.6], life: 0.28, band: 0.2 }] },
      // щелчок шарниров: видно, что поймал
      'maneken.freeze': { puffs: [{ shape: 'star', ink: 'shock', n: 1, size: [0.9, 0.2], life: [0.16, 0.22], y: [1.9, 1.9], key: true }, dust(5, 0.3)] },
      'maneken.wake': { puffs: [chips(5, { ink: 'wood', size: [0.12, 0.05], y: [1.2, 1.8], speed: [1, 2.5] })] },
      'touch.fonarnik.strike': { slashes: [{ ink: 'gold', inner: 0.6, r: 1.8, arc: 1.6, y: 0.5, sweep: 0.07, life: 0.17 }], puffs: [dust(5, 0.35, { dir: 'along', cone: 0.7 })] },
      // стекло, искры и пятно тьмы на месте удара
      'touch.fonarnik.toss': { puffs: [smoke(16, 0.75, { speed: [2, 5] }), chips(10, { ink: 'shock', speed: [2.5, 5] }), sparks(8, { y: [0.1, 0.5] })], marks: [{ shape: 'splash', ink: 'shade', size: [0.9, 1.7], life: 1.1, turn: 'any', alpha: 0.85 }, { shape: 'ring', ink: 'shade', size: [0.5, 1.9], life: 0.3, band: 0.22 }] },
      'fonarnik.out': { puffs: [smoke(12, 0.5, { fall: -2, speed: [0.4, 1.4], y: [0.8, 1.8] }), sparks(12)], marks: [{ shape: 'ring', ink: 'shade', size: [0.4, 2.2], life: 0.5, band: 0.25 }] },
      'touch.dvornik.sweep': { slashes: [{ ink: 'shade', inner: 0.3, r: 5.8, arc: 2.79, y: 0.5, sweep: 0.2, life: 0.42 }, { ink: 'shock', inner: 0.88, r: 6, arc: 2.79, y: 0.45, sweep: 0.2, life: 0.32 }], puffs: [smoke(30, 0.9, { on: 'sector', speed: [2, 5], dir: 'along', cone: 0.6 }), dust(14, 0.6, { dir: 'along', cone: 1.2, speed: [3, 7] })] },
      'dvornik.dark': { puffs: [{ shape: 'leaf', ink: 'soot', n: 14, size: [0.22, 0.1], life: [0.6, 1.2], speed: [2.5, 6], dir: 'along', cone: 1.3, lift: 0.35, fall: 3, spin: 1.5, from: 1.5, y: [0.2, 0.8] }] },
      'touch.bliznetsy.pincer': { slashes: [{ ink: 'light', inner: 0.6, r: 2.7, arc: 2.6, tilt: 0.2, y: 0.9, sweep: 0.07, life: 0.2 }, { ink: 'light', inner: 0.6, r: 2.7, arc: 2.6, dir: -1, tilt: -0.2, y: 0.9, sweep: 0.07, life: 0.2 }], puffs: [{ shape: 'star', ink: 'light', n: 1, size: [1.5, 0.3], life: [0.14, 0.2], y: [1, 1], key: true }, sparks(16, { speed: [3, 7] })], marks: [{ shape: 'crack', ink: 'soot', size: [0.9, 1.3], life: 1.2, turn: 'any', alpha: 0.7 }] },
    },
    zones: {
      // тьма вокруг Фонарника едет с ним, без опасного контура: сама она не бьёт
      'fonarnik.dark': { kind: 'dark', edge: 'soft', alpha: 0.75, priority: 2, every: [murk(0.12)] },
      'dvornik.dark': { kind: 'dark', edge: 'soft', priority: 2, every: [murk(0.3)] },
    },
    throws: { 'fonarnik.toss': { ink: 'shade', head: 'dab', size: 0.55, spin: 5, arc: 1.6, every: [{ rate: 34, puff: smoke(1, 0.35, { life: [0.3, 0.5], speed: [0.1, 0.4] }) }, { rate: 14, puff: sparks(1, { speed: [0.3, 1] }) }] } },
    matter: { dvornik: 'rag', bliznetsy: 'metal' },
  }],
  sounds: {
    'windup.ten.strike': 'ten.windup', 'touch.ten.strike': 'ten.strike', 'windup.ten.blink': 'ten.sink', 'touch.ten.blink': 'ten.stab', 'cue.ten.mark': 'ten.mark', 'cue.ten.roll': 'ten.roll', 'cue.ten.fade': 'ten.fade', 'voice.ten': 'ten.voice', 'kill.ten': 'ten.death',
    'windup.maneken.slam': 'maneken.windup', 'touch.maneken.slam': 'maneken.slam', 'windup.maneken.spin': 'maneken.coil', 'touch.maneken.spin': 'maneken.spin', 'cue.maneken.freeze': 'maneken.freeze', 'cue.maneken.wake': 'maneken.wake', 'voice.maneken': 'maneken.voice', 'kill.maneken': 'maneken.death',
    'windup.fonarnik.strike': 'fonarnik.windup', 'touch.fonarnik.strike': 'fonarnik.strike', 'windup.fonarnik.toss': 'fonarnik.whirl', 'touch.fonarnik.toss': 'fonarnik.crash', 'windup.fonarnik.snuff': 'fonarnik.breath', 'cue.fonarnik.out': 'fonarnik.out', 'voice.fonarnik': 'fonarnik.voice', 'kill.fonarnik': 'fonarnik.death',
    'windup.dvornik.sweep': 'dvornik.windup', 'touch.dvornik.sweep': 'dvornik.sweep', 'cue.dvornik.dark': 'dvornik.dark', 'voice.dvornik': 'dvornik.voice', 'kill.dvornik': 'dvornik.death',
    'windup.bliznetsy.pincer': 'bliznetsy.open', 'touch.bliznetsy.pincer': 'bliznetsy.snip', 'voice.bliznetsy': 'bliznetsy.voice', 'kill.bliznetsy': 'bliznetsy.death',
  },
};
