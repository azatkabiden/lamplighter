// What glows and what appears during the fight: belly with a beacon inside, poisonous and burning warts, light from the maw, and after the fight a water lily. All in the toad's axes.
import { at, define, ell, fell, hex, M, rng, ss, strip, tm, tube, U, V, type Part, type V3 } from '../../kit/index.ts';
import { join } from '../../kit/sheet.ts';
import { WARTS, wart } from './old.ts';

const wrap = (tris: number, parts: () => Part[]) => define({ kind: 'prop', size: [3, 2, 3], slack: 3, tris, options: { ao: 1 }, parts });
/** The throat sac glows from inside, against the light a black tower with burning windows: that is where the marsh beacon went. */
export const belly = wrap(5400, () => [{ name: 'belly', n: at(ell(1.23, 0.7, 0.86), [0, 0.86, 0.86]), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.04, tris: 5200, col: (x, y, z) => {
  const r = Math.hypot(x / 1.2, (y - 0.8) / 0.72), side = ss(1.0, 0.3, z), light = V.mix(V.mix(hex('#fff0b0'), hex('#f08a28'), ss(0.02, 0.55, r)), hex('#5c1e44'), Math.max(ss(0.5, 0.98, r), side));
  const wide = 0.33 - 0.1 * y, tower = ss(wide + 0.035, wide, Math.abs(x)) * ss(0.9, 1.1, z), rim = ss(0.05, 0.02, Math.abs(y - 0.94)) * ss(0.36, 0.33, Math.abs(x)) * ss(0.9, 1.1, z);
  const window = Math.max(ss(0.075, 0.05, Math.hypot(x + 0.03, (y - 0.74) * 0.7)), ss(0.07, 0.045, Math.hypot(x - 0.05, (y - 0.5) * 0.7)));
  return V.mix(light, hex('#2a0c20'), Math.max(tower * (1 - window), rim) * 0.96);
} }]);
const lit = (k: number, low: string, high: string): Part => ({ name: 'warts', n: U(0, WARTS.map((w) => { const q = wart(w, 1); return at(ell(w[3] * k, w[3] * k, w[3] * k), [q.c[0], q.c[1], q.c[2]]); })), mirror: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.03, tris: 1600, col: (_x, y) => V.mix(hex(low), hex(high), ss(1.2, 2.2, y)) });
/** Phase 2: warts filled with venom. */
export const venom = wrap(3400, () => [lit(1.12, '#0f6a12', '#48d422')]);
/** Phase 3: the beacon is breaking out, light runs in cracks between the warts. */
export const blaze = wrap(5200, () => {
  const web = WARTS.flatMap((a, i) => WARTS.slice(i + 1).filter((b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.72).map((b) => { const m = V.mix([a[0], a[1], a[2]], [b[0], b[1], b[2]], 0.5); return [a, m, b].map((p): V3 => [p[0], p[1], p[2]]); }));
  const seat = (p: V3): V3 => { const q = wart([p[0], p[1], p[2], 0.1] as unknown as V3, 1).c; return [q[0], q[1], q[2]]; };
  return [lit(1.18, '#ff7a1e', '#ffe08a'), { name: 'light in the slits', mesh: join(...web.map((p) => { const q = p.map(seat), up = V.norm(V.sub(q[1], [0, 0.9, -0.4])); return strip([q[0], V.add(q[1], V.mul(up, 0.05)), q[2]], 0.075, up, { prof: (t) => 0.45 + 0.55 * Math.sin(t * 3.14), fold: 0.25 }); })), mirror: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, col: (_x, y) => V.mix(hex('#ff6a1a'), hex('#ffd97a'), ss(1.2, 2.2, y)) }];
});
/** Light in the maw: visible when open. Sits on the jaw. */
export const maw = wrap(500, () => [{ name: 'light', n: at(ell(1.12, 0.13, 0.86), [0, 1.52, 0.6]), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.05, tris: 400, col: (x, _y, z) => V.mix(hex('#fff2c0'), hex('#ff8a26'), ss(0, 1.1, Math.hypot(x, z - 0.5))) }]);

/** The tongue is made of meter pieces along +Z, a sticky pad at the end. */
const pink = (_x: number, y: number): V3 => V.mix(hex('#8e2a55'), hex('#f07fa0'), ss(-0.1, 0.14, y));
export const tongue = define({ kind: 'prop', size: [0.5, 0.26, 1.2], slack: 0.3, tris: 400, options: {}, parts: () => [{ name: 'tongue', n: U(0.04, at(ell(0.24, 0.12, 0.6)), tube([[0, 0.09, -0.5], [0, 0.1, 0], [0, 0.09, 0.5]], 0.05, 0.02)), asym: true, mat: 'skin', paint: () => [0, -1, -1], h: 0.032, tris: 320, col: pink }] });
export const tip = define({ kind: 'prop', size: [1.1, 0.42, 1], slack: 0.4, tris: 900, options: {}, parts: () => [
  { name: 'tip', n: U(0.08, at(fell(0.4, 0.2, 0.42, 18, 0.06, 3), [0, 0, 0]), at(fell(0.22, 0.15, 0.24, 12, 0.05, 5), [0.3, 0, 0.24]), at(fell(0.22, 0.15, 0.24, 12, 0.05, 6), [-0.3, 0, 0.24])), asym: true, mat: 'skin', paint: () => [0, -1, -1], h: 0.032, tris: 620, col: pink },
  { name: 'saliva', n: U(0, [[0.2, 0.17, 0.1, 0.07], [-0.14, 0.19, 0.2, 0.09], [0.02, 0.2, -0.16, 0.06]].map(([x, y, z, r]) => at(ell(r, r * 0.6, r), [x, y, z]))), asym: true, loose: true, mat: 'gem', shine: 0.2, h: 0.022, tris: 160, col: '#ffd0e0' },
] });
export const glob = define({ kind: 'prop', size: [0.8, 0.8, 0.8], slack: 0.5, tris: 600, options: {}, parts: () => [{ name: 'spit', n: U(0.1, ell(0.32, 0.3, 0.32), [0, 1, 2, 3, 4].map((i) => at(ell(0.15, 0.15, 0.15), [Math.sin(i * 1.9) * 0.24, Math.cos(i * 2.7) * 0.2, Math.cos(i * 1.3) * 0.24]))), asym: true, mat: 'plain', glow: 'fire', noAO: true, h: 0.034, tris: 460, col: (_x, y) => V.mix(hex('#3f8a1c'), hex('#d6ff6a'), ss(-0.35, 0.35, y)) }] });
/** Wave crest: water with foam, curled outward, toward +Z. Width along X. */
export const crest = define({ kind: 'prop', size: [2.1, 1.1, 1.2], slack: 0.5, tris: 900, options: {}, parts: () => {
  const R = rng(4), arc = (k: number): V3[] => Array.from({ length: 7 }, (_, i): V3 => { const x = (i - 3) * 0.33, h = 0.85 * Math.cos((i - 3) * 0.42) * k; return [x, h - 0.12, 0.1 + 0.3 * k - 0.05 * (i - 3) ** 2]; });
  return [
    { name: 'water', n: U(0.16, [0.25, 0.55, 0.8].map((k, i) => tube(arc(k), [0.3, 0.24, 0.17][i], 0.05)), at(ell(1.0, 0.2, 0.42), [0, 0, 0])), asym: true, loose: true, mat: 'gem', shine: 0.12, h: 0.05, tris: 420, col: (_x, y) => V.mix(hex('#123f52'), hex('#5fd0c4'), ss(0, 0.9, y)) },
    { name: 'foam', n: U(0.03, arc(1).flatMap((p) => [0, 1].map(() => at(ell(0.1, 0.07, 0.1), [p[0] + R.r(-0.1, 0.1), p[1] + R.r(-0.03, 0.08), p[2] + R.r(-0.05, 0.14)])))), asym: true, loose: true, mat: 'plain', shine: 0.25, h: 0.032, tris: 420, col: '#e6fff4' },
  ];
} });
/** Water lily: two bowl-shaped rings of petals and a yellow middle. */
const lotus = (p: V3, tilt: V3, s: number): Part[] => { const X = M.euler(p, tilt, s), ring = (n: number, l: number, up: number, ph: number) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + ph, d = (r: number, y: number): V3 => M.pt(X, [Math.sin(a) * r, y, Math.cos(a) * r]); return strip([d(0.06, 0), d(l * 0.6, up * 0.35), d(l, up)], 0.21 * s, M.dir(X, [-Math.sin(a) * up, 1, -Math.cos(a) * up]), { prof: (t) => [0.4, 1, 0.12][Math.round(t * 2)], fold: 0.22, ao: 0.85 }); }); return [
  { name: 'petals', mesh: join(...ring(9, 0.86, 0.3, 0), ...ring(8, 0.66, 0.52, 0.4), ...ring(6, 0.4, 0.62, 0.2)), asym: true, loose: true, mat: 'plain', shine: 0.08, col: (_x, _y, _z, _u, i) => V.mix(hex('#e0609c'), hex('#fff0f6'), Math.floor((i % 9) / 3) / 2) },
  { name: 'center', n: tm(at(ell(0.17, 0.2, 0.17), [0, 0.22, 0]), X), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, h: 0.03, tris: 90, col: '#ffcf4a' },
]; };
/** Kind: a big water lily bloomed on its crown, fireflies around. */
export const bloom = wrap(1800, () => [
  ...lotus([0.62, 2.32, 1.12], [0.35, 0, -0.16], 0.62), ...lotus([-0.42, 2.42, 1.0], [0.3, 0.7, 0.14], 0.42),
  { name: 'leaves', mesh: join(...([[0.1, 2.36, 1.16, 0.36], [1.02, 2.2, 0.86, 0.32], [-0.8, 2.34, 0.9, 0.26]] as const).map(([x, y, z, r], k) => join(...[0, 1, 2, 3, 4, 5].map((i) => { const a = (i / 7) * 6.283 + k; return strip([[x, y, z], [x + Math.sin(a) * r * 0.6, y + 0.03, z + Math.cos(a) * r * 0.6], [x + Math.sin(a) * r, y - 0.03, z + Math.cos(a) * r]], r * 0.52, [0, 1, 0.2], { prof: (t) => [0.1, 0.8, 0.85][Math.round(t * 2)], fold: 0.05, ao: 0.8 }); })))), asym: true, loose: true, mat: 'leaf', col: (_x, y) => V.mix(hex('#2f7a45'), hex('#8fd06a'), ss(2.15, 2.4, y)) },
  { name: 'fireflies', n: U(0, ([[0.9, 2.75, 1.1], [-0.4, 2.86, 1.2], [0.3, 3.0, 0.7], [-1.1, 2.6, 0.5], [1.3, 2.5, 0.2]] as const).map((p) => at(ell(0.055, 0.055, 0.055), [...p]))), asym: true, loose: true, mat: 'plain', glow: 'fire', noAO: true, cull: false, h: 0.022, tris: 200, col: '#ffe9a0' },
]);
