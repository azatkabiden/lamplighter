// Beacon Needle: a beacon on a shaft. A striped tower, a glass room with fire, a spire instead of a point.
import { at, box, prism, TAU, torus, tube, U } from '../../kit/index.ts';
import { dark, outline, ring, sword, weapon } from '../../melee/parts.ts';
import { gold, HAFT, lit, mass } from './deck.ts';

const w = outline([[1.64, 0.034], [1.74, 0.056], [2.08, 0.002]]);
export default weapon([0.27, 2.52, 0.27], 1.72, () => [
  HAFT.spear({ wood: '#4f3a34', leather: '#7a2f2a' }),
  ...[0, 1, 2, 3, 4].map((i) => mass('tower', at(prism(0.074, 0.118 - i * 0.0094, 0.1086 - i * 0.0094, 14, 0.006), [0, 1.0 + i * 0.07, 0]), i % 2 ? '#b8332a' : '#eadfcb', 130, { mat: 'plain', wear: 0.012 })),
  { name: 'foundation', n: U(0.008, ring(0.97, 1.02, 0.128, 0.01, 10), at(prism(0.09, 0.044, 0.108, 10, 0.01), [0, 0.89, 0])), ...dark, h: 0.0105, tris: 240 },
  { name: 'gallery', n: U(0.004, ring(1.345, 1.375, 0.128, 0.006, 10), at(torus(0.12, 0.0095), [0, 1.425, 0]), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * TAU; return tube([[Math.sin(a) * 0.12, 1.365, Math.cos(a) * 0.12], [Math.sin(a) * 0.12, 1.425, Math.cos(a) * 0.12]], 0.008); })), ...gold, h: 0.008, tris: 780 },
  lit(ring(1.37, 1.545, 0.086, 0.008, 8), '#ffc255', 120, 0.45),
  { name: 'uprights', n: U(0.003, ...Array.from({ length: 4 }, (_, i) => { const a = ((i + 0.5) / 4) * TAU; return at(box(0.0095, 0.092, 0.0095, 0.003), [Math.sin(a) * 0.09, 1.458, Math.cos(a) * 0.09]); })), ...dark, h: 0.008, tris: 160 },
  mass('roof', U(0.006, at(prism(0.14, 0.128, 0.036, 8, 0.01), [0, 1.54, 0]), ring(1.53, 1.555, 0.134, 0.006, 8)), '#9a3529', 260, { mat: 'metal' }),
  mass('spire', sword(w, 1.64, 2.08, 0.026, 0.034), '#d9dbe6', 420, { h: 0.0095 }),
], { grip2: [0, 0.46, 0] });
