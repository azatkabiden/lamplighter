// Warm things on the pass snow: heather, juniper, lichened scree, lantern waymarks along the trail, distant cabins with a window. Places are told apart by these patches.
import { at, define, fell, hex, M, mix, rng, type Part, type V3 } from '../kit/index.ts';
import type { Defined } from '../kit/define.ts';
import { batten, board, Bunch, GOLD, hangLamp, lathe, ribbon, shade, WOOD } from '../common/lib.ts';
import { cloth2, flag, mul, paving, X } from '../camp/kit.ts';
import { Pile } from '../city/street.ts';
import { caps, FLAGS } from './snow.ts';

const free = (p: Part[]): Part[] => p.map((q) => ({ ...q, loose: true }));

/** Patch of dry heather: ochre and gray-brown candles. No red: on snow it looks like blood and fights with hit zones. */
export const heather = (k: number): Defined => define({ kind: 'prop', size: [1.3, 0.42, 1.2], slack: 0.6, tris: 620, lods: 3, options: { ground: -0.3 }, parts(lod) {
  const R = rng(k + 141), b = new Bunch(), C = [['#8f7f6c', '#a4937a', '#75695f'], ['#a98b52', '#bfa368', '#8a7350']][k];
  for (let i = 0; i < [64, 30, 14][lod]; i++) { const a = i * 2.4, r = 0.58 * Math.sqrt(R()), x = Math.cos(a) * r, z = Math.sin(a) * r * 0.9, h = R.r(0.18, 0.4) * (1.15 - r), l = R.r(0.03, 0.14), c = hex(R.pick(C)); b.add(ribbon([[x, -0.03, z], [x + Math.cos(a) * l * 0.5, h * 0.55, z + Math.sin(a) * l * 0.5], [x + Math.cos(a) * l, h, z + Math.sin(a) * l]], [0.045, 0.062, 0.09][lod], [Math.cos(a), 0.4, Math.sin(a)], { prof: (t) => [0.4, 1, 0.1][Math.round(t * 2)], nor: [0, 1, 0], nk: 0.7, ao: 0.55 }), shade(hex('#4a3a34'), 1), shade(c, R.r(0.85, 1.2))); }
  return [b.part({ name: 'heather' })];
} });
/** Knee-high juniper: dark, with rusty tips and a handful of snow. */
export const juniper = define({ kind: 'prop', size: [1.5, 0.75, 1.4], slack: 0.6, tris: 900, lods: 3, options: { ground: -0.2 }, parts(lod) {
  const R = rng(151), b = new Bunch(), n = [70, 34, 16][lod];
  for (let i = 0; i < n; i++) { const a = i * 2.4, r = 0.2 + 0.45 * R(), h = R.r(0.25, 0.72), c = Math.cos(a), s = Math.sin(a), g = hex(R.pick(['#2f6a58', '#3f8068', '#28564e', '#a8643a'])); b.add(ribbon([[c * 0.1, 0, s * 0.1], [c * r * 0.7, h * 0.8, s * r * 0.7], [c * r * 1.15, h, s * r * 1.15]], [0.075, 0.1, 0.15][lod], [0, 1, 0], { prof: (t) => [0.5, 1, 0.1][Math.round(t * 2)], ao: 0.5 }), shade(g, 0.45), shade(g, 1.25)); }
  return [b.part({ name: 'juniper' }), caps([[0.12, 0.6, 0.06, 0.34, 0.1, 0.27], [-0.3, 0.45, 0.2, 0.2, 0.07, 0.17]], lod ? 30 : 60, 0.06)];
} });
/** Scree: warm flagstone with rusty lichen, snow blown off. */
export const scree = (k: number): Defined => define({ kind: 'prop', size: [[2.1, 0.3, 1.8], [1.4, 0.22, 1.2]][k] as V3, slack: 0.7, tris: 620, lods: 2, options: { ground: -0.3 }, parts(lod) {
  const R = rng(k + 161), p: Part[] = [], C = ['#8a7a78', '#9a8a80', '#776a72', '#a5907c'];
  for (let i = 0; i < [[9, 6], [5, 4]][k][lod]; i++) { const a = i * 2.4, r = [0.82, 0.52][k] * Math.sqrt((i + 0.3) / 9), w = R.r(0.18, 0.36); p.push({ name: 'flagstone', n: at(fell(w, 0.09, w * 0.75, 9, 0.02, i + k * 20 + 3, 0.35), [Math.cos(a) * r * 1.1, 0.04, Math.sin(a) * r], [R.r(-0.15, 0.15), i, R.r(-0.15, 0.15)]), mat: 'stone', moss: 0, col: (x, _y, z, up) => { const l = Math.sin(x * 11 + i) * Math.sin(z * 13 + i * 2); return (up > 0.6 && l > 0.45 ? hex('#d0863a') : hex(C[i % 4])) as V3; }, h: 0.05, tris: lod ? 40 : 62, wear: 0.04 }); }
  return free(p);
} });
/** Trail slabs: warm stone worn by feet. */
export const pave = (k: number): Defined => define({ kind: 'prop', size: [1.5, 0.12, 1.2], slack: 0.6, tris: 300, lods: 2, options: { ground: -0.2 }, parts(lod) { const R = rng(k + 171), b = new Bunch(); for (let i = 0; i < (lod ? 4 : 7); i++) { const a = i * 2.4, r = i ? 0.26 + i * 0.06 : 0; flag(Math.cos(a) * r, Math.sin(a) * r * 0.75, R.r(0.16, 0.27), 0.035, R, hex(R.pick(['#a08c84', '#8f7f80', '#b39a88', '#86787c'])) as V3, b); } return [{ ...paving(b, 'path'), moss: 0 }]; } });
/** Waymark: a red pole with a lantern and a rag, followed in a blizzard. */
export const post = (k: number): Defined => define({ kind: 'prop', size: [1.1, 2.3, 0.7], slack: 0.6, tris: 1300, lods: 2, options: { ground: 0 }, parts(lod) {
  const p: Part[] = [batten([0, -0.1, 0], [0.04, 2.1, 0], 0.045, 0.045, { name: 'marker', col: '#c0452f', b: 0.012 }), ...[0.75, 1.3].map((y) => board(0.05, 0.1, 0.05, X([0.02, y, 0]), { name: 'stripe', col: '#eadcc0' })), batten([0.02, 1.95, 0], [0.42, 2.02, 0], 0.026, 0.026, { name: 'slat', col: WOOD.mid }), caps([[0, 0, 0, 0.36, 0.2, 0.32], [0.05, 2.12, 0, 0.1, 0.05, 0.09]], 50, 0.06)];
  if (!lod) p.push(...hangLamp(X([0.36, 1.97, 0]), true, 0.55)); else p.push({ name: 'flame', mesh: lathe([[0.1, 1.45, 1], [0.12, 1.6, 1], [0.06, 1.75, 1]], 6, X([0.36, 0, 0])), glow: 'lantern', col: '#ffb050', noAO: true });
  p.push({ name: 'scrap', mesh: cloth2((u, v): V3 => [-0.02 - u * 0.5, 1.92 - v * 0.26 * (1 - u * 0.5) - 0.1 * u * u, 0.07 * Math.sin(u * 5) * u], lod ? 3 : 6, 2), mat: 'cloth', col: FLAGS[[1, 2][k]], tuck: true, sway: (x) => Math.max(0, -x) * 0.06 });
  return free(p);
} });
/** Distant skiers' cabin: a triangular roof to the ground and a warm window. Placed past the map edge. */
export const chalet = (k: number): Defined => define({ kind: 'tree', size: [[3.8, 3.9, 3.6], [3.2, 3.1, 3]][k] as V3, slack: 1, tris: 2400, lods: 3, options: { ground: 0, ao: 1.4 }, parts(lod) {
  const s = k ? 0.8 : 1, R = rng(k + 181), H = 3.3 * s, W = 1.5 * s, L = 1.45 * s, wood = new Pile(), red = new Pile(), p: Part[] = [], a = Math.atan2(W, H), len = Math.hypot(W, H);
  // plank gables, slopes to the ground
  for (const z of [-L + 0.12, L - 0.12]) for (let i = 0; i < (lod > 1 ? 3 : 7); i++) { const n = lod > 1 ? 3 : 7, x = mix(-W * 0.86, W * 0.86, (i + 0.5) / n), h = Math.max(0.2, (H - 0.25) * (1 - Math.abs(x) / W)); wood.add(X([x, h / 2, z]), (W * 0.86) / n - 0.01, h / 2, 0.05, shade(hex(['#8a4a34', '#9c5a3c', '#7a4030'][i % 3]), R.r(0.9, 1.1)) as unknown as V3); }
  for (const q of [-1, 1]) red.add(mul(X([q * W * 0.5, H * 0.5, 0], [0, 0, q * a])), 0.06, len * 0.5, L, '#6a3a4a');
  if (lod < 2) { red.add(X([0, 0.62 * s, L - 0.04]), 0.3 * s, 0.6 * s, 0.03, '#2f7f78').add(X([W * 0.24, H * 0.86, -L * 0.3]), 0.14, 0.45 * s, 0.14, '#7d88a2'); for (const q of [-1, 1]) wood.add(mul(X([q * W * 0.52, H * 0.52, L + 0.06], [0, 0, q * a])), 0.06, len * 0.56, 0.05, '#e8dcc8'); }
  p.push(...wood.part({ name: 'boards', mat: 'wood' }), ...red.part({ name: 'roof slopes', mat: 'wood' }));
  p.push(caps([-1, 1].flatMap((q) => [0.12, 0.42, 0.72].flatMap((t) => (lod > 1 ? [0] : [-0.5, 0.5]).map((z) => [q * W * (t + 0.06), H * (1 - t) + 0.04, z * L * 1.2, 0.4 * s, 0.34 * s, L * (lod > 1 ? 1.15 : 0.66)]))), [420, 200, 90][lod], [0.08, 0.11, 0.15][lod]));
  const glass = new Pile(); for (const z of [L - 0.06, -L + 0.06]) { glass.add(X([0, 1.72 * s, z]), 0.24 * s, 0.22 * s, 0.03, '#ffffff'); if (lod < 2) for (const q of [-1, 1]) glass.add(X([q * 0.66 * s, 0.72 * s, z]), 0.15 * s, 0.2 * s, 0.03, '#ffffff'); }
  p.push(...glass.part({ name: 'windows', mat: undefined, glow: 'lantern', noAO: true }).map((q) => ({ ...q, col: '#ffb558' })));
  p.push(caps([[0, 0, L + 0.1, 1.3 * s, 0.22, 0.4], [0, 0, -L - 0.1, 1.3 * s, 0.24, 0.4]], lod ? 40 : 90, 0.09)); if (!lod) p.push({ name: 'cockerel', mesh: lathe([[0.03, H + 0.1, 1], [0.07, H + 0.22, 1, 0.8], [0.001, H + 0.4, 1]], 6, X([0, 0, L])), mat: 'metal', col: GOLD });
  return free(p);
} });
