// Terrain and layout: the same trail, stream, beacon and forest as in round 1.
import { ss, mix } from './core.js';
const h2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; };
export const fbm = (x, y) => noise(x, y) * 0.55 + noise(x * 2.1, y * 2.1) * 0.3 + noise(x * 4.3, y * 4.3) * 0.15; export { h2 };
export const pathX = (z) => -3.6 * ss(1, -7, z) + 0.9 * Math.sin(z * 0.42 + 0.6) * ss(-8, -2, z);
export const streamZ = (x) => 4.4 + 0.28 * x + 0.75 * Math.sin(x * 0.55);
export const streamD = (x, z) => Math.abs(z - streamZ(x)) / 1.05;
export const pathD = (x, z) => (z < -8 ? 9 : Math.abs(x - pathX(z)));
export const towerP = [-4.2, -7.6], RU = { p: [5.6, -4.6], r: -0.55 }, HP = [0.5, -0.4], WL = -0.46;
export const ruinL = (x, z) => { const dx = x - RU.p[0], dz = z - RU.p[1], c = Math.cos(RU.r), s = Math.sin(RU.r); return [dx * c - dz * s, dx * s + dz * c]; };
export const ruinD = (x, z) => { const [a, b] = ruinL(x, z), q = Math.max(-2.7, Math.min(4.1, a)); return Math.hypot(a - q, b); };
export const height = (x, z) => {
  let h = (fbm(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5; const rim = Math.max(ss(7.5, 15, Math.abs(x - 0.5)), ss(-10, -20, z));
  h += rim * ss(1.0, 4.2, streamD(x, z)) * (1.6 + fbm(x * 0.16, z * 0.16 + 4) * 3.6); h *= 1 - 0.85 * ss(1.8, 0.6, pathD(x, z)); h -= 0.1 * ss(1.18, 0.85, pathD(x, z)) * ss(1.6, 2.2, streamD(x, z));
  const t = Math.hypot(x - towerP[0], z - towerP[1]); h = mix(h, 0.35, ss(3.6, 2, t)); h = mix(h, 0.08, ss(3.0, 1.5, ruinD(x, z))); h -= 1.05 * ss(1.55, 0.35, streamD(x, z)); return h;
};
