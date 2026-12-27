// Glove fist: four iron fingers as rings around the palm, plates on the knuckles (red-hot spikes on the rare one), a wide flare behind.
import { at, box, ell, fell, node, prism, smax, sub, TAU, torus, U, type Part, type Sdf } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { brass, dark, EMBER, gold, iron, weapon } from './parts.ts';

/** Clenched finger: a flattened ring around the Y axis with sloped edges. */
const finger = (a: number, c: number, half: number): Sdf => node((x, y, z) => { const r = Math.hypot(x / a, z / c), d = (r - 1) * Math.min(a, c), q = Math.abs(y) - half; return smax(d + 1.1 * Math.max(0, Math.abs(y) - half * 0.35) ** 2 / half, q, 0.012); }, [0, 0, 0], a + half);
export function shell(rare: boolean): Defined {
  const metal = rare ? { ...dark, col: '#5f6a86' } : { ...iron, col: '#767f90' }, trim = rare ? gold : brass, ys = [-0.087, -0.029, 0.029, 0.087], long = [0.112, 0.124, 0.126, 0.116];
  return weapon(rare ? [0.31, 0.27, 0.28] : [0.27, 0.27, 0.28], 0.02, () => {
    const hollow = at(ell(0.13, 0.112, 0.094), [-0.09, 0, 0]);
    const out: Part[] = [
      { name: 'fingers', n: sub(0.01, U(0.002, ys.map((y, i) => at(finger(long[i], 0.124 - Math.abs(i - 1.5) * 0.006, 0.032), [0.004, y, 0]))), hollow), ...metal, h: 0.0095, tris: 1100, wear: 0.024 },
      { name: 'border', n: at(sub(0.006, at(prism(0.045, 0.114, 0.126, 12, 0.014), [0.012, 0, 0], [0, 0, TAU / 4]), at(prism(0.2, 0.092, 0.092, 12, 0.01), [0.1, 0, 0], [0, 0, TAU / 4])), [-0.056, 0, 0]), ...trim, h: 0.0105, tris: 460 },
      { name: 'overlay', n: U(0.006, [1, -1].map((s) => at(box(0.045, 0.05, 0.012, 0.012), [-0.02, 0, s * 0.122]))), ...metal, col: rare ? '#4b536c' : '#8d96a5', h: 0.0105, tris: 220, wear: 0.022 },
    ];
    if (rare) out.push(
      { name: 'nests', n: U(0, ys.map((y) => at(torus(0.027, 0.01, 0.014, 0.005), [0.118, y * 0.93, 0], [0, 0, TAU / 4]))), ...gold, h: 0.0085, tris: 420 },
      { name: 'red-hot thorns', n: U(0, ys.map((y) => at(prism(0.07, 0.03, 0.004, 6, 0.006), [0.112, y * 0.93, 0], [0, 0, -TAU / 4]))), mat: 'gem', col: EMBER, shine: 0.4, h: 0.0085, tris: 320, wear: 0.01 },
      { name: 'crest', n: U(0.01, [1, -1].map((s) => at(fell(0.055, 0.034, 0.02, 16, 0.006, 3), [0, 0, s * 0.128]))), mat: 'gem', col: EMBER, shine: 0.22, h: 0.0085, tris: 160 },
    );
    else out.push({ name: 'knuckles', n: U(0.006, ys.map((y) => at(fell(0.028, 0.028, 0.034, 14, 0.008, 2), [0.118, y * 0.93, 0]))), ...iron, col: '#a0a9b8', h: 0.0095, tris: 380, wear: 0.022 });
    return [out];
  }, { hit: [0.12, 0, 0] });
}
