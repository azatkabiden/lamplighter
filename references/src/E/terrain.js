// Рельеф местности. Плавные функции те же, что в раунде 1; тропа утоплена, берега вырезаны.
import { ss, mix, fbm, noise } from './core.js';
export const pathX = (z) => -3.6 * ss(1, -7, z) + 0.9 * Math.sin(z * 0.42 + 0.6) * ss(-8, -2, z);
export const streamZ = (x) => 4.4 + 0.28 * x + 0.75 * Math.sin(x * 0.55);
export const streamD = (x, z) => Math.abs(z - streamZ(x)) / 1.05;
export const pathD = (x, z) => (z < -7.2 ? 9 : Math.abs(x - pathX(z)));
export const towerP = [-4.2, -7.6], WL = -0.42;
export const edgeN = (x, z) => (fbm(x * 1.4, z * 1.4) - 0.5) * 1.1;
export const pathMask = (x, z) => Math.max(ss(1.32, 0.82, pathD(x, z) + edgeN(x, z) * 0.7), ss(2.95, 2.25, Math.hypot(x - towerP[0], z - towerP[1]) + edgeN(x, z) * 0.5));
export const height = (x, z) => {
  let h = (fbm(x * 0.35 + 9, z * 0.35) - 0.5) * 0.5;
  const sd = streamD(x, z), rim = Math.max(ss(7.5, 15, Math.abs(x - 0.5)), ss(-10, -20, z));
  h += rim * ss(1.0, 4.2, sd) * (1.6 + fbm(x * 0.16, z * 0.16 + 4) * 3.6);
  h *= 1 - 0.85 * ss(1.9, 0.6, pathD(x, z));
  const t = Math.hypot(x - towerP[0], z - towerP[1]); h = mix(h, 0.35, ss(3.6, 2, t));
  h -= 0.13 * pathMask(x, z) * ss(1.2, 2, sd) * ss(1.7, 2.6, t); h += (noise(x * 2.7, z * 2.7) - 0.5) * 0.07;
  const w = sd + (fbm(x * 0.9 + 3, z * 0.9) - 0.5) * 0.5; h -= 1.02 * ss(1.5, 0.55, w); return h;
};
