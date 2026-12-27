// Cinder: the forge's sleek black cat, amber eyes, tan marks like embers, a copper jingle bell.
import { ss, V } from '../kit/index.ts';
import { cat, collar } from './cat.ts';
const K = [0.028, 0.026, 0.036], EMBER = [0.3, 0.075, 0.02];
export default cat({ iris: '#ffab2e', fat: 0.97, fluff: 0.45, tail: 1, ear: 1.12, size: 1, extra: () => collar('#b8483a', '#e8a13a'), coat: { base: K, nose: '#4a3038', inner: '#6b4048', paint: (_x, y, z, p) => (p === 'leg' ? V.mix(EMBER, K, ss(0.02, 0.09, y)) : p === 'tail' ? V.mix(K, EMBER, ss(0.52, 0.61, y)) : p === 'head' ? V.mix(K, EMBER, ss(0.35, 0.39, z) * 0.6) : K) } });
