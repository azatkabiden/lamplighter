// Записка: пожелтевший лист под камешком, с сургучной печатью.
import { at, box, define, disp, ell, fell, M, strip, type Part } from '../kit/index.ts';
import { lathe, linear } from './lib.ts';

export default define({ kind: 'prop', size: [0.42, 0.13, 0.5], slack: 0.06, tris: 700, options: { ground: 0 }, parts: (): Part[] => {
  const ink = linear('#6a5238'), sheet = disp(box(0.17, 0.015, 0.23, 0.008), (x, _y, z) => 0.008 * Math.sin(x * 9 + z * 5), 0.01);
  const lines = [0, 1, 2, 3].map((i) => ({ name: 'строки', mesh: strip([[-0.12, 0.052, -0.14 + i * 0.06], [0, 0.053, -0.137 + i * 0.06], [0.06 + (i % 2) * 0.05, 0.05, -0.14 + i * 0.06]], 0.009, [0, 1, 0], { prof: () => 1, fold: 0.05, ao: 1 }), mat: 'plain' as const, col: ink, noAO: true, loose: true }));
  return [{ name: 'лист', n: at(sheet, [0, 0.034, 0], [0.03, 0.25, 0.04]), mat: 'cloth', col: '#f0deb0', h: 0.0105, tris: 340, wear: 0.012, loose: true, shine: 0.06 }, ...lines, { name: 'камешек', n: at(fell(0.06, 0.045, 0.055, 12, 0.01, 4, 0.5), [-0.11, 0.065, -0.17]), mat: 'stone', col: '#8a8c9c', h: 0.0125, tris: 80, moss: 0.3, loose: true }, { name: 'печать', mesh: lathe([[0.034, 0, 0.7, 0.2], [0.036, 0.014, 1, 0.8], [0.024, 0.018, 0.8, 0.2], [0.001, 0.013, 0.9]], 9, M.euler([0.09, 0.05, 0.15])), mat: 'gem', col: '#c8342a', loose: true }, { name: 'завиток', n: at(ell(0.02, 0.015, 0.2), [0.185, 0.05, 0.04], [0, 0.25, 0]), mat: 'cloth', col: '#d9c08a', h: 0.0115, tris: 60, loose: true }];
} });
