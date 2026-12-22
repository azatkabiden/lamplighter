// Процедурные рельефы: массив текстур (градиент высоты, высота, поправка цвета) и рисованные ветки/листья.
import * as THREE from 'three';
import { mix, ss, clamp } from './core.js';
const H = new Float32Array(65536); { let s = 9; for (let i = 0; i < 65536; i++) { s = (s * 16807) % 2147483647; H[i] = s / 2147483647; } }
const md = (a, n) => ((a % n) + n) % n, h = (i, j, s) => { let q = Math.imul(i + 1, 374761393) + Math.imul(j + 1, 668265263) + Math.imul(s + 1, 1274126177) | 0; q = Math.imul(q ^ (q >>> 13), 1103515245); q ^= q >>> 16; q = Math.imul(q, 2246822519); return H[(q ^ (q >>> 15)) & 65535]; };
const pn = (u, v, fx, fy, s) => { const x = u * fx, y = v * fy, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * f * (f * (f * 6 - 15) + 10); g = g * g * g * (g * (g * 6 - 15) + 10); const a = md(i, fx), b = md(i + 1, fx), c = md(j, fy), d = md(j + 1, fy); return mix(mix(h(a, c, s), h(b, c, s), f), mix(h(a, d, s), h(b, d, s), f), g); };
const fb = (u, v, fx, fy, s, o = 4) => { let a = 0.5, r = 0, t = 0; for (let i = 0; i < o; i++) { r += pn(u, v, fx, fy, s + i) * a; t += a; a *= 0.5; fx *= 2; fy *= 2; } return r / t; };
const W = [0, 0, 0]; const wo = (u, v, nx, ny, s) => { const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9, id = 0; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const I = md(i + p, nx), J = md(j + q, ny), dx = i + p + 0.1 + h(I, J, s) * 0.8 - x, dy = j + q + 0.1 + h(I, J, s + 1) * 0.8 - y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; id = h(I, J, s + 2); } else if (d < b) b = d; } W[0] = a; W[1] = b; W[2] = id; return W; };
const rg = (x) => 1 - Math.abs(x * 2 - 1);
// каждая функция: [высота 0..1, поправка цвета 0..1], amp — размах высоты в долях плитки
const LAY = [
  [0.01, (u, v) => { const a = fb(u, v, 4, 4, 1, 5); return [a, a]; }],
  [0.028, (u, v) => { const w = (fb(u, v, 5, 5, 3, 3) - 0.5) * 0.12, a = fb(u + w, v - w, 5, 5, 7, 6), c = ss(0.98, 1, rg(fb(u + w, v, 3, 3, 21, 5))) * ss(0.5, 0.68, pn(u, v, 4, 4, 41)); wo(u, v, 26, 26, 5); const pit = W[2] > 0.72 ? ss(0.42, 0.1, W[0]) : 0; return [clamp(a * 1.05 - c * 0.45 - pit * 0.22 + pn(u, v, 120, 120, 4) * 0.07), 0.5 + (a - 0.5) * 0.9 - c * 0.25 - pit * 0.12]; }],
  [0.06, (u, v) => { const w = (fb(u, v, 4, 4, 3, 4) - 0.5) * 0.3; wo(u + w, v + w * 0.7, 5, 6, 9); const f = W[2], e = W[1] - W[0], b = fb(u, v, 8, 8, 5, 5); return [clamp(0.25 + f * 0.3 + ss(0, 0.25, e) * 0.25 + (b - 0.5) * 0.6), 0.35 + b * 0.35 + f * 0.1]; }],
  [0.085, (u, v) => { const w = (fb(u, v, 5, 4, 3, 4) - 0.5) * 0.14; wo(u + w, v + w * 2, 11, 3, 9); const e = ss(0.02, 0.45, W[1] - W[0]), b = fb(u, v, 24, 7, 5, 4); return [clamp(e * 0.7 + (b - 0.3) * 0.55), 0.18 + e * 0.35 + b * 0.25]; }],
  [0.016, (u, v) => { const w = (fb(u, v, 2, 2, 3, 3) - 0.5) * 0.16, g = fb(u + w, v, 34, 2, 5, 4), r = 0.5 + 0.5 * Math.sin((u + w * 1.6) * 6.283 * 9), c = ss(0.86, 1, rg(fb(u + w * 0.7, v, 9, 1, 11, 2))) * ss(0.45, 0.6, pn(u, v, 6, 3, 13)); return [clamp(g * 0.7 + r * 0.22 - c * 0.7 + 0.1), 0.24 + g * 0.42 + r * 0.14 - c * 0.35]; }],
  [0.02, (u, v) => { const n = 30, x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), o = (i + j) % 2, f = x - i - 0.5, g = y - j - 0.5, t = o ? Math.cos(f * 3.1) * (0.75 + 0.25 * Math.cos(g * 3)) : Math.cos(g * 3.1) * (0.75 + 0.25 * Math.cos(f * 3)), b = fb(u, v, 4, 4, 3, 4); return [clamp(t * 0.55 + b * 0.4), 0.3 + t * 0.16 + b * 0.28]; }],
  [0.02, (u, v) => { const w = (fb(u, v, 6, 6, 3, 3) - 0.5) * 0.08; wo(u + w, v - w, 24, 24, 9); const e = ss(0.02, 0.4, W[1] - W[0]), b = fb(u, v, 4, 4, 5, 5), c = ss(0.93, 1, rg(fb(u, v, 5, 5, 31, 4))); return [clamp(e * 0.4 + b * 0.55 - c * 0.35), 0.3 + e * 0.1 + b * 0.32 - c * 0.12]; }],
  [0.018, (u, v) => { wo(u, v, 7, 7, 9); const d = ss(0, 0.7, W[0]), s = ss(0.94, 1, rg(fb(u, v, 3, 40, 5, 2))) * 0.12, b = fb(u, v, 10, 10, 15, 4); return [clamp(d * 0.55 + b * 0.3 - s), 0.36 + d * 0.1 + b * 0.2 + s * 0.5]; }],
  [0.06, (u, v) => { const w = (fb(u, v, 9, 9, 13, 3) - 0.5) * 0.07, b = fb(u, v, 4, 4, 3, 4); wo(u + w, v - w, 54, 54, 19); const c = 1 - W[0], f = fb(u, v, 46, 46, 25, 3); return [clamp(b * 0.62 + c * 0.17 + f * 0.24 - 0.03), clamp(b * 0.42 + c * 0.16 + f * 0.3)]; }],
  [0.05, (u, v) => { const b = fb(u, v, 5, 5, 3, 6); let a = 0, id = 0; wo(u, v, 15, 15, 9); if (W[2] > 0.62) { a = Math.sqrt(Math.max(0, 1 - (W[0] / 0.4) ** 2)); id = W[2]; } wo(u, v, 40, 40, 29); const s = W[2] > 0.5 ? Math.max(0, 1 - W[0] / 0.4) : 0; return [clamp(b * 0.5 + a * 0.42 + s * 0.14), 0.24 + b * 0.38 + (a > 0 ? 0.1 + (id - 0.62) * 0.7 : 0) + s * 0.08]; }],
  [0.05, (u, v) => { const w = (fb(u, v, 5, 5, 3, 3) - 0.5) * 0.2, r = rg(fb(u + w, v, 7, 4, 5, 3)); wo(u + w, v + w, 18, 18, 9); const e = ss(0, 0.4, W[1] - W[0]); return [clamp(0.9 - r * r * 0.55 + e * 0.25 - 0.25), 0.55 - r * r * 0.25 + e * 0.12]; }],
  [0.03, (u, v) => { const w = (pn(u, v, 3, 2, 3) - 0.5) * 0.06, a = fb(u + w, v, 42, 1, 5, 3), b = fb(u + w, v, 11, 1, 8, 2); return [a * 0.55 + b * 0.5, 0.18 + a * 0.4 + b * 0.24]; }],
  [0.05, (u, v) => { let a = 0; for (let k = 0; k < 4; k++) { const c = [1, 0, 1, 1][k], d = [0, 1, 1, -1][k], x = u * c + v * d, y = v * c - u * d; const f = pn(md(x, 1), md(y, 1), 70, 9, 30 + k); a = Math.max(a, f * (0.6 + 0.4 * pn(u, v, 9, 9, 40 + k))); } const b = fb(u, v, 5, 5, 3, 5); return [clamp(a * 0.6 + b * 0.45 - 0.1), 0.08 + a * 0.42 + b * 0.3]; }],
  [0.02, (u, v) => { const a = fb(u, v, 5, 8, 3, 5), b = fb(u, v, 40, 3, 13, 2); return [a * 0.8 + b * 0.2, 0.2 + a * 0.5 + b * 0.1]; }],
  [0.05, (u, v) => { const n = 12, x = u * n, y = v * n * 1.3333, i = Math.floor(x), f = Math.abs(x - i - 0.5) * 2, g = y + f * 0.55, q = g - Math.floor(g), t = Math.sin(q * 3.1416) ** 0.6 * Math.sqrt(Math.max(0, 1 - (f * 0.98) ** 4)); return [clamp(t * 0.85 + pn(u, v, 60, 60, 3) * 0.12), 0.26 + t * 0.26 + pn(u, v, 8, 8, 5) * 0.1]; }],
  [0.004, (u, v) => { const a = fb(u, v, 24, 24, 3, 3); return [a, 0.42 + a * 0.16]; }],
];
export function reliefs(N = 512) {
  const D = new Uint8Array(N * N * 4 * LAY.length), h0 = new Float32Array(N * N), a0 = new Float32Array(N * N);
  LAY.forEach(([amp, f], l) => {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const q = f(x / N, y / N); h0[y * N + x] = q[0]; a0[y * N + x] = q[1]; }
    const o = l * N * N * 4, m = N - 1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x, gx = (h0[y * N + ((x + 1) & m)] - h0[y * N + ((x - 1) & m)]) * amp * N / 2, gy = (h0[((y + 1) & m) * N + x] - h0[((y - 1) & m) * N + x]) * amp * N / 2; D[o + i * 4] = clamp(gx * 0.25 + 0.5) * 255; D[o + i * 4 + 1] = clamp(gy * 0.25 + 0.5) * 255; D[o + i * 4 + 2] = clamp(h0[i]) * 255; D[o + i * 4 + 3] = clamp(a0[i]) * 255; }
  });
  const t = new THREE.DataArrayTexture(D, N, N, LAY.length); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
// Рисованные карты с прозрачностью. Поля вокруг рисунка залиты тем же цветом, чтобы края не светились.
function card(w, hh, bg, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d', { willReadFrequently: true }); draw(x, w, hh);
  const im = x.getImageData(0, 0, w, hh), d = im.data; for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * Math.min(1, a * 1.5) + bg[k] * (1 - Math.min(1, a * 1.5)); }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), w, hh); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = false; t.needsUpdate = true; return t;
}
let sd = 5; const r = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, R = (a, b) => a + (b - a) * r();
export const spruceCard = () => card(512, 1024, [38, 62, 44], (x, w, hh) => { // v=0 у ствола, v=1 на кончике
  x.lineCap = 'round';
  const needle = (px, py, a, l, t) => { const q = R(-14, 14); x.strokeStyle = `rgb(${mix(34, 122, t) + q},${mix(66, 158, t) + q},${mix(48, 78, t) + q * 0.5})`; x.lineWidth = R(2.2, 3.4); x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.55, py + Math.sin(a) * l * 0.55 + 1, px + Math.cos(a + 0.12) * l, py + Math.sin(a + 0.12) * l); x.stroke(); };
  const twig = (x0, y0, a, l, wd, t0) => { const n = Math.floor(l / 3.1); let px = x0, py = y0, b = a; x.strokeStyle = '#4c3a2a'; for (let i = 0; i < n; i++) { const t = i / n; b += R(-0.025, 0.025) + (Math.PI / 2 - b) * 0.004; const qx = px + Math.cos(b) * 3.1, qy = py + Math.sin(b) * 3.1; x.strokeStyle = '#4c3a2a'; x.lineWidth = wd * (1 - t * 0.75); x.beginPath(); x.moveTo(px, py); x.lineTo(qx, qy); x.stroke(); px = qx; py = qy; const nl = 24 * (1 - t * 0.45) * R(0.75, 1.1), k = clamp(t0 + t * 0.55 + R(-0.12, 0.12)); needle(px, py, b - R(0.55, 0.95), nl, k); needle(px, py, b + R(0.55, 0.95), nl, k); if (i % 2) needle(px, py, b + R(-0.35, 0.35), nl * 0.8, clamp(k + 0.12)); } };
  const n = 15; for (let i = 0; i < n; i++) { const t = i / n, y = 26 + t * 850, l = (w * 0.47) * (1 - t ** 1.7 * 0.8) * (t < 0.12 ? 0.6 + t * 3 : 1) * R(0.88, 1.06); for (const s of [-1, 1]) twig(w / 2, y + R(-10, 10) + (s > 0 ? 18 : 0), Math.PI / 2 - s * R(0.82, 0.98), l, 5, t * 0.3); }
  twig(w / 2, 0, Math.PI / 2, 985, 13, 0.05);
});
export const fernCard = () => card(256, 1024, [52, 92, 40], (x, w, hh) => { // вайя папоротника
  const leaf = (px, py, a, l, wd, c) => { x.fillStyle = c; x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(l * 0.35, -wd, l, 0); x.quadraticCurveTo(l * 0.35, wd, 0, 0); x.fill(); x.restore(); };
  const n = 30; for (let i = 0; i < n; i++) { const t = i / n, y = 70 + t * 920, L = 122 * Math.sin(Math.PI * (0.16 + t * 0.84)) ** 0.8 * 1.0 + 6; for (const s of [-1, 1]) { const a = s > 0 ? 0.32 : Math.PI - 0.32, m = 11; for (let j = 0; j < m; j++) { const q = j / m, px = w / 2 + Math.cos(a) * L * q, py = y + Math.sin(a) * L * q, ll = 20 * (1 - q * 0.75) * (0.4 + Math.min(1, L / 100) * 0.6), g = R(-10, 10); const c = `rgb(${62 + t * 55 + g},${112 + t * 50 + g},${44 + g * 0.5})`; leaf(px, py, a - 1.05, ll, 5.5, c); leaf(px, py, a + 1.05, ll, 5.5, c); } leaf(w / 2 + Math.cos(a) * L * 0.8, y + Math.sin(a) * L * 0.8, a, L * 0.26, 6, `rgb(${80 + t * 50},${130 + t * 40},52)`); x.strokeStyle = 'rgb(84,112,48)'; x.lineWidth = 2.6; x.beginPath(); x.moveTo(w / 2, y); x.lineTo(w / 2 + Math.cos(a) * L * 0.95, y + Math.sin(a) * L * 0.95); x.stroke(); } }
  x.strokeStyle = 'rgb(108,104,52)'; x.lineWidth = 6; x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, 1000); x.stroke();
});
