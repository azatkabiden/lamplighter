// Редкий молот: боёк-фонарь. Золотая клетка с огнём внутри, по бокам рубленые наковальни с рогами, сверху гребень.
import { at, box, fell, poly, prism, tube, U, type Part, type Sdf } from '../kit/index.ts';
import { collar, dark, EMBER, gold, pommel, shaft, weapon } from './parts.ts';

const HEAD = 0.7;
/** Восьмигранник вдоль X: половина длины a, радиус r. */
const oct = (a: number, r: number, k: number, x: number): Sdf => at(poly([[1, 0, 0, a], [-1, 0, 0, a], ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => [0, Math.cos((i * Math.PI) / 4), Math.sin((i * Math.PI) / 4), r])], k, Math.hypot(a, r * 1.1)), [x, HEAD, 0]);
function head(): Part[] {
  const out: Part[] = [{ name: 'огонь', n: oct(0.1, 0.115, 0.02, 0), mat: 'gem', col: EMBER, shine: 0.45, h: 0.0125, tris: 160 }];
  out.push({ name: 'клетка', n: U(0.006, ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const a = (i * Math.PI) / 4 + 0.3927; return at(box(0.12, 0.014, 0.014, 0.006), [0, HEAD + Math.cos(a) * 0.132, Math.sin(a) * 0.132], [a, 0, 0]); }), oct(0.014, 0.142, 0.008, 0)), ...gold, h: 0.0095, tris: 620 });
  for (const s of [-1, 1]) out.push(
    { name: 'обойма', n: U(0.004, oct(0.024, 0.172, 0.01, s * 0.118), oct(0.01, 0.184, 0.006, s * 0.118)), ...gold, h: 0.0115, tris: 300, asym: true },
    { name: 'боёк', n: U(0.016, oct(0.05, 0.15, 0.014, s * 0.18), oct(0.085, 0.2, 0.03, s * 0.28), oct(0.02, 0.15, 0.012, s * 0.375)), ...dark, col: '#66718f', h: 0.0125, tris: 560, wear: 0.034, asym: true },
    { name: 'рог', n: U(0.012, ...[1, -1].map((u) => tube([[s * 0.2, HEAD + u * 0.17, 0], [s * 0.27, HEAD + u * 0.235, 0], [s * 0.36, HEAD + u * 0.25, 0]], [0.04, 0.03, 0.006], 0.012))), ...gold, h: 0.0115, tris: 320, asym: true },
  );
  out.push({ name: 'гребень', n: U(0.01, at(box(0.09, 0.03, 0.024, 0.01), [0, HEAD + 0.15, 0]), at(prism(0.1, 0.045, 0.006, 6, 0.008), [0, HEAD + 0.165, 0])), ...gold, h: 0.0105, tris: 180 });
  return out;
}
export default weapon([0.8, 1.24, 0.4], HEAD, () => [
  shaft(-0.17, HEAD - 0.12, -0.17, 0.225, { wood: '#5b3a2a', leather: '#7a2f2a' }), pommel(-0.185, gold, 0.06), collar(0.225, gold),
  { name: 'шейка', n: U(0.02, at(prism(0.12, 0.05, 0.095, 8, 0.012, { ph: 0.3927 }), [0, HEAD - 0.25, 0]), at(fell(0.056, 0.03, 0.056, 14, 0.01, 2), [0, HEAD - 0.26, 0])), ...gold, h: 0.0105, tris: 240 },
  head(),
], { grip2: [0, 0.3, 0] });
