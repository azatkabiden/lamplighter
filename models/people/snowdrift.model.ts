// Snowdrift: a huge white cat from the hill, blue eyes, smoky ears and tail.
import { ss, V } from '../kit/index.ts';
import { cat, collar } from './cat.ts';
const W = [0.98, 0.98, 1], G = [0.42, 0.48, 0.58];
export default cat({ iris: '#4fb0e8', fat: 1.25, fluff: 0.85, tail: 1, ear: 0.82, size: 1.2, extra: () => collar('#3f6f9a', '#dfe6f2'), coat: { base: W, nose: '#c98a94', inner: '#e8b8b8', paint: (_x, y, z, p) => (p === 'ear' ? G : p === 'tail' ? V.mix(G, W, 0.5 + 0.5 * Math.sin(y * 70)) : p === 'body' ? V.mix(W, G, ss(0.29, 0.34, y) * ss(0.12, -0.05, z) * 0.55) : W) } });
