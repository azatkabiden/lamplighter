// Ground under a boss fight: a great tree's cut face (Old Man Stump) and a light shoal (Pool Lurker). Flat, so hit zones read.
import { bez, define, empty, fell, at, hex, M, rng, TAU, tube, V, type Mesh, type Part, type V3 } from '../kit/index.ts';
import { barked, Bunch, lathe } from './lib.ts';
import { glowcapAt } from '../forest/houses.ts';

/** A model fits 8 m to a side, so it sits shrunk in the file and the view places it with scale 1/SMALL. */
export const SMALL = 0.5;
const on = (a: number, r: number, y = 0): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r];
/** Ring facing up: inner and outer edges depend on angle. Painting larger than usual so the floor stays calm. */
function ring(a: (t: number) => number, b: (t: number) => number, n: number, ya: number, yb = ya, from = 0, to = TAU, big = 0.35): Mesh {
  const m = empty();
  for (let i = 0; i <= n; i++) { const t = from + ((to - from) * i) / n; for (const [r, y] of [[a(t), ya], [b(t), yb]]) { const p = on(t, r, y); m.pos.push(...p); m.nor.push(0, 1, 0); m.paint.push(p[0] * big, p[1], p[2] * big); m.ao.push(1); m.edge.push(0.15); m.gap.push(0); } }
  for (let i = 0; i < n; i++) { const o = i * 2; m.idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3); }
  return m;
}
const flat = (b: Bunch, o: Part): Part => b.part({ group: undefined, sway: undefined, ...o });
const small = (p: Part[]): Part[] => p.map((q) => (q.mesh ? { ...q, mesh: { ...q.mesh, pos: q.mesh.pos.map((v) => v * SMALL) } } : q));

/** Great tree cut face flush with the ground: light annual rings, bark, roots to the sides, families of glow mushrooms along the edge. */
export const stumpRing = define({ kind: 'house', size: [11.3, 0.9, 11.3], slack: 1.4, tris: 15000, options: { ground: -9 }, parts() {
  const R = rng(77), wood = new Bunch(), bark = new Bunch(), glow: Part[] = [], p: Part[] = [];
  /** The tree grew unevenly: wavy edge. */
  const wave = (t: number): number => 1 + 0.05 * Math.sin(3 * t + 0.6) + 0.035 * Math.sin(5 * t + 2) + 0.018 * Math.sin(11 * t);
  const years = [0, 0.7, 1.5, 2.5, 3.4, 4.5, 5.5, 6.7, 7.7], tones = ['#8d6a52', '#a98667', '#987458', '#b29070', '#9d7a5e', '#b08c6c', '#94705a', '#a5815f'];
  for (let k = 0; k < tones.length; k++) {
    wood.add(ring((t) => years[k] * wave(t), (t) => (years[k + 1] - 0.05) * wave(t), 64, 0.035), hex(tones[k]) as V3);
    if (k) wood.add(ring((t) => (years[k] - 0.05) * wave(t), (t) => years[k] * wave(t), 64, 0.034), hex('#5d4338') as V3);
  }
  // cracks from the heart, moss in them
  for (const [t, r0, r1, w] of [[0.5, 0.9, 7.2, 0.13], [2.3, 3, 7.4, 0.1], [3.6, 0.6, 5.4, 0.09], [4.9, 2.2, 7.5, 0.12]]) {
    const m = empty(), n = 9;
    for (let i = 0; i <= n; i++) { const u = i / n, r = r0 + (r1 - r0) * u, a = t + 0.05 * Math.sin(u * 9 + t * 5), h = (w * (0.25 + u) * (i === 0 ? 0.1 : 1)) / r; for (const s of [-1, 1]) { const q = on(a + s * h, r, 0.042); m.pos.push(...q); m.nor.push(0, 1, 0); m.paint.push(q[0], 0, q[2]); m.ao.push(0.8); m.edge.push(0); m.gap.push(0); } if (i < n) { const o = i * 2; m.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); } }
    bark.add(m, hex('#33402f') as V3);
  }
  // bark: a low roll, slopes into the ground outward
  const rim: readonly (readonly [number, number, number, number, string])[] = [[7.62, 7.95, 0.035, 0.12, '#6d4c3a'], [7.95, 8.35, 0.12, 0.1, '#59402f'], [8.35, 8.95, 0.1, -0.1, '#453227']];
  for (const [a, b, ya, yb, c] of rim) bark.add(ring((t) => a * wave(t), (t) => b * wave(t) * (b > 8.5 ? 1 + 0.03 * Math.sin(17 * t) : 1), 72, ya, yb, 0, TAU, 0.6), hex(c) as V3);
  p.push(flat(wood, { name: 'circles', mat: 'stone', moss: 0 }), flat(bark, { name: 'bark', mat: 'wood', moss: 0.5 }));
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * TAU + R.r(-0.16, 0.16), l = R.r(10.4, 12.8), bend = R.r(-0.22, 0.22), P = bez([on(t, 7.9 * wave(t), 0.02), on(t + bend * 0.4, 9.4, 0.34), on(t + bend, l, -0.16)], 9);
    p.push({ name: 'root', n: barked(tube(P.map((q) => V.mul(q, SMALL) as unknown as V3), P.map((_, j) => (0.3 - 0.23 * (j / 9)) * SMALL), 0.02), 0.006), mat: 'wood', col: i % 3 ? '#5a4030' : '#6a4a38', h: 0.036, tris: 190, wear: 0.03, loose: true });
  }
  // mushrooms in clusters on the bark, passages between them
  for (let i = 0; i < 9; i++) { const t = (i / 9) * TAU + 0.35 + R.r(-0.12, 0.12); for (let j = 0; j < 3; j++) { const q = on(t + (j - 1) * 0.055 + R.r(-0.015, 0.015), 8.5 * wave(t) + R.r(-0.1, 0.35)); glow.push(...glowcapAt(i % 3 === 0 ? 0 : 1, q[0], q[2], [0.75, 1.15, 0.6][j] * R.r(0.85, 1.15), [R.r(-0.15, 0.15), R.r(-0.15, 0.15)], R.r(0, 6), true)); } }
  p.push(...glow.map((q) => ({ ...q, loose: true })));
  return small(p);
} });

/** Shoal: dry light sand with ripples, dark wet edge, stones, shells and stakes with little lanterns along the edge. */
export const shoal = define({ kind: 'house', size: [9.2, 0.9, 9.2], slack: 1.4, tris: 9000, options: { ground: -9 }, parts() {
  const R = rng(83), sand = new Bunch(), wave = (t: number): number => 1 + 0.08 * Math.sin(2 * t + 1) + 0.06 * Math.sin(3 * t + 0.4) + 0.03 * Math.sin(7 * t), p: Part[] = [];
  const bands: readonly (readonly [number, number, number, number, string])[] = [[0, 3.4, 0.05, 0.05, '#a68b7e'], [3.4, 6, 0.05, 0.045, '#a18578'], [6, 7.6, 0.045, 0.035, '#917673'], [7.6, 8.5, 0.035, 0.015, '#7f6a70'], [8.5, 9.4, 0.015, -0.08, '#554c5c']];
  for (const [a, b, ya, yb, c] of bands) sand.add(ring((t) => a * wave(t), (t) => b * wave(t), 60, ya, yb), hex(c) as V3);
  // ripples: short light arcs, sparse
  for (let i = 0; i < 26; i++) { const t = R.r(0, TAU), r = R.r(1.8, 7), l = R.r(0.5, 1.1) / r, w = R.r(0.035, 0.06), k = (x: number): number => Math.max(0.05, 1 - (Math.abs(x - t) / l) ** 2); sand.add(ring((x) => r - w * k(x) + 0.12 * Math.sin(x * 9), (x) => r + w * k(x) + 0.12 * Math.sin(x * 9), 8, 0.056, 0.056, t - l, t + l), hex(i % 3 ? '#dcc2a8' : '#a88c80') as V3); }
  p.push(flat(sand, { name: 'sand', mat: 'stone', moss: 0 }));
  // film of water in the middle, the sky in it: lilac far off, teal at your feet, peach cloud bands
  const film = new Bunch(), pool = (x: number, z: number, r: number, k: number): void => {
    const R1 = (t: number): number => r * (1 + 0.2 * Math.sin(2 * t + k) + 0.13 * Math.sin(3 * t + 2 * k) + 0.05 * Math.sin(7 * t + k));
    for (let n = 0; n < 6; n++) { const m = ring((t) => R1(t) * Math.max(0.001, n / 6), (t) => (R1(t) * (n + 1)) / 6, 36, 0.062); for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] += x; m.pos[i + 2] += z; } film.add(m, hex('#7f9cc4') as V3); }
  };
  pool(-0.4, 0.3, 2.7, 1); pool(3.9, -2.2, 1.1, 2.4); pool(-3.6, 3.4, 0.9, 4); pool(1.6, 4.4, 0.7, 5.2);
  const far = hex('#a99be0') as V3, near = hex('#4f93a8') as V3, cloud = hex('#f0c4b4') as V3;
  const sky = (x: number, _y: number, z: number): V3 => { const t = Math.min(1, Math.max(0, (z / SMALL + 3.4) / 7.5)), c = Math.max(0, Math.sin(z / SMALL * 2.3 + Math.sin(x / SMALL * 0.9) * 0.9) - 0.55) * 1.5; return [0, 1, 2].map((a) => (far[a] + (near[a] - far[a]) * t) * (1 - c) + cloud[a] * c) as unknown as V3; };
  p.push({ ...flat(film, { name: 'water film', mat: 'plain' }), col: sky });
  for (let i = 0; i < 26; i++) { const t = (i / 26) * TAU + R.r(-0.08, 0.08), r = R.r(0.16, 0.42), q = on(t, 8.6 * wave(t) + R.r(-0.25, 0.4)); p.push({ name: 'stone', n: at(fell(r * SMALL, r * 0.55 * SMALL, r * 0.8 * SMALL, 11, 0.012, i, 0.4), [q[0] * SMALL, r * 0.2 * SMALL, q[2] * SMALL], [0, R.r(0, 6), 0]), mat: 'stone', col: R.pick(['#8a86a0', '#a094a4', '#74789a']), h: 0.03, tris: 60, loose: true }); }
  const shell = new Bunch();
  for (let i = 0; i < 18; i++) { const q = on(R.r(0, TAU), R.r(4.5, 7.8), 0.05); shell.add(lathe([[0.1, 0, 0.7], [0.085, 0.04, 1, 0.6], [0.001, 0.09, 1, 0.4]], 6, M.euler(q, [R.r(-0.3, 0.3), 0, R.r(-0.3, 0.3)], R.r(0.7, 1.4))), hex(R.pick(['#f0dcd0', '#e8b8b4', '#d8d4ee'])) as V3); }
  p.push(flat(shell, { name: 'seashells', mat: 'horn' }));
  // stakes: a post, a crossbar and a light; they cast no light, one view lamp lights them
  const pole = new Bunch(), light = new Bunch();
  for (let i = 0; i < 6; i++) { const t = (i / 6) * TAU + 0.4, q = on(t, 8.9 * wave(t)), h = R.r(1.2, 1.55); pole.add(lathe([[0.06, -0.2, 0.6], [0.05, h * 0.6, 1, 0.3], [0.042, h, 1, 0.6], [0.001, h + 0.05, 1]], 6, M.euler(q, [R.r(-0.09, 0.09), 0, R.r(-0.09, 0.09)])), hex('#6a4a38') as V3); light.add(lathe([[0.05, h - 0.3, 1], [0.1, h - 0.2, 1], [0.1, h - 0.06, 1], [0.04, h + 0.02, 1]], 7, M.euler(q)), hex('#ffb050') as V3); }
  p.push(flat(pole, { name: 'markers', mat: 'wood', moss: 0 }), flat(light, { name: 'glows', mat: undefined, glow: 'lantern' }));
  return small(p);
} });
