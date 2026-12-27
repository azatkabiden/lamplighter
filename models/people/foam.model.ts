// Foam: fluffy, cream with ginger patches, lives by the greenhouse, a green ribbon on the neck.
import { noise3, ss, V } from '../kit/index.ts';
import { cat, collar } from './cat.ts';
const C = [1, 0.87, 0.66], R = [0.66, 0.26, 0.075], B = [0.13, 0.075, 0.05];
export default cat({ iris: '#6fae4a', fat: 1.06, fluff: 0.8, tail: 1, ear: 0.95, size: 1, extra: () => collar('#4f8f56', '#e8d9ae'), coat: { base: C, nose: '#d9808a', inner: '#e8a8a0', paint: (x, y, z, p) => { if (p === 'leg') return C; if (p === 'ear') return x > 0 ? R : B; if (p === 'tail') return V.mix(R, C, ss(0.5, 0.56, y)); const n = noise3(x * 9 + 3.1, y * 8, z * 7 + 1.4); if (p === 'head') return y > 0.385 && Math.abs(x) > 0.018 ? (x > 0 ? R : B) : C; return y > 0.2 && n > 0.56 ? R : y > 0.22 && n < 0.36 ? B : C; } } });
