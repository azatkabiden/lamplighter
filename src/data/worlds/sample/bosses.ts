import { cos, hypot, sin, TAU } from '../../../core/math.ts';
import type { PieceDef } from '../../types.ts';
import { piece } from '../format.ts';

/** Арены боссов, которым нужна своя земля: остров с затопляемой кромкой, зал с колоколами, крыша обсерватории. Пробные, пока мир не нарисует свои. */
const W = 40, ROWS = 16, X = 20, Z = 16;
const rows = (sign: string, r: number, open: (x: number, z: number) => boolean): string[] => Array.from({ length: ROWS }, (_, i) => Array.from({ length: W }, (_, x) => (hypot(x + 0.5 - X, i * 2 + 1 - Z) < r || open(x + 0.5, i * 2 + 1) ? '.' : sign)).join(''));
/** Дорожки к выходам w2 и s3. */
const paths = (x: number, z: number): boolean => (x < X && z > 9 && z < 15) || (z > Z && x > 17 && x < 23);
/** Кромка острова: на обычной воде сухая, при уровне выше 1 тонет. Это около четверти площади. */
const rim = (r: number, wide: number, n = 24): string[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * 360, k = (i / n) * TAU, m = r - wide / 2; return `floor ${(X + cos(k) * m).toFixed(2)},${(Z + sin(k) * m).toFixed(2)} ${wide},${((TAU * r) / n + 0.3).toFixed(2)} face=${a} level=0`; });

export const bossArenas: Partial<Record<PieceDef['world'], PieceDef>> = {
  swamp: piece('swamp', {
    id: 'swamp.sample.boss', role: 'arena', size: [W, 32], exits: 'w2 s3', map: rows('~', 14.6, paths), grounds: rim(13.4, 1.8),
    spots: ['boss 22,16', 'beacon 30,16'], layouts: [['block 15,8@90 swamp.bitten w=3.2 d=3.2']],
  }),
  mines: piece('mines', {
    id: 'mines.sample.boss', role: 'arena', size: [W, 32], exits: 'w2 s3', map: rows('#', 15, paths),
    spots: ['boss 22,16', 'beacon 33,16'], layouts: [['prop 12.5,9 27.5,9 12.5,23 27.5,23 mines.bell solid r=0.8', 'prop 20,3.5 31,8 31,24 9,20 mines.crystal r=0.8 hp=1']],
  }),
  // Крыша обсерватории: купол и звёздная сфера за краем, три жаровни у парапета.
  pass: piece('pass', {
    id: 'pass.sample.boss', role: 'arena', size: [W, 32], exits: 'w2 s3', map: rows('#', 14.4, paths),
    spots: ['boss 20,17', 'beacon 20,4.4'], layouts: [['prop 28,10.8 28.4,22.4 11,18 owl.brazier solid r=0.7', 'decor 26.4,5.6 pass.spheres', 'decor 11.4,8.4@40 pass.dish', 'decor 32.2,15.6@-30 pass.ice-lamp', 'decor 8.4,13.6@20 pass.ice-lamp']],
  }),
  // Зал фонарей: восемь ламп по кругу, посередине мозаика.
  city: piece('city', {
    id: 'city.sample.boss', role: 'arena', size: [W, 32], exits: 'w2 s3', map: rows('#', 15, paths),
    spots: ['boss 22,16', 'beacon 32.5,16'], layouts: [[`prop ${Array.from({ length: 8 }, (_, i) => `${(X + cos(((i + 0.5) / 8) * TAU) * 9.6).toFixed(1)},${(Z + sin(((i + 0.5) / 8) * TAU) * 9.6).toFixed(1)}`).join(' ')} city.lamp solid r=0.6`, 'decor 20,16 city.mosaic']],
  }),
};
