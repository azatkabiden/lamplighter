// Observatory roof, the Owl arena: roofing flush with the ground, a brass limb underfoot, the removed dome as ribs, a telescope at the edge.
import { define, empty, hex, M, rng, TAU, V, type Frame, type Mesh, type Part, type V3 } from '../kit/index.ts';
import { batten, BRASS, Bunch, GOLD, lathe } from '../common/lib.ts';
import { X } from '../camp/kit.ts';
import { Pile } from '../city/street.ts';
import { caps, icicles } from './snow.ts';
import { tubeAt } from './built.ts';

const SHEET = ['#3d6474', '#477083', '#365a6c', '#416a70', '#4b7488'],
  /** Floor slabs are close in color: on a calm floor hit zones show. */
  SLAB = ['#62728f', '#6a7b98', '#5c6c8a', '#677a94', '#70819c'], loose = { loose: true, noAO: true } as const;
/** A model fits 8 m to a side, so the roof sits shrunk in the file and the stand places it with scale 1/SMALL. */
export const SMALL = 0.4;
/** Point on the circle: angle from north, clockwise from above. */
const on = (a: number, r: number, y = 0): V3 => [Math.sin(a) * r, y, -Math.cos(a) * r];
const flat = (a: number, r: number, y: number): Frame => X(on(a, r, y), [0, -a, 0]);

/** Roofing circle of radius 13.9 m. Large stone slabs in three rows, brass limb. */
export const roofTop = define({ kind: 'house', size: [14, 0.8, 14], slack: 1.4, tris: 18000, options: { ground: -9 }, parts() {
  const R = rng(911), sheet = new Bunch(), seam = new Pile(), sign = new Pile(), snow: V3[] = [], p: Part[] = [];
  const rows: readonly (readonly [number, number, number])[] = [[3.1, 6.2, 9], [6.2, 9.9, 14], [9.9, 13.9, 20]];
  for (const [a, b, n] of rows) for (let i = 0; i < n; i++) {
    const t = ((i + 0.5) / n) * TAU, r = (a + b) / 2, k = R.r(0.95, 1.05), h = Math.PI / n, c = V.mul(hex(R.pick(SLAB)) as V3, k);
    // a large slab is built from narrow slices: otherwise its far edge would be straight
    for (let j = 0; j < 4; j++) sheet.add(sector(t + (j - 1.5) * (h / 2), h / 4 - (j === 0 || j === 3 ? 0.006 / r : 0), a + 0.03, b - 0.03, 0.012), c);
    seam.add(flat((i / n) * TAU, r, 0.004), 0.03, 0.012, (b - a) / 2, '#3c4a68', 0.2);
  }
  const ring = (r: number, w: number, n: number, col: string, y = 0.016): void => { for (let i = 0; i < n; i++) sign.add(flat(((i + 0.5) / n) * TAU, r, y), Math.tan(Math.PI / n) * (r + w), 0.012, w, col); };
  ring(3.1, 0.05, 40, GOLD); ring(9.9, 0.045, 80, BRASS); ring(13.75, 0.09, 88, GOLD);
  for (let i = 0; i < 24; i++) sign.add(flat((i / 24) * TAU, 13.35, 0.016), 0.03, 0.012, i % 6 ? 0.16 : 0.32, i % 6 ? BRASS : GOLD);
  // wind rose in the middle, the Owl waits on it
  for (let i = 0; i < 14; i++) sheet.add(sector((i / 14) * TAU, Math.PI / 14, 0.001, 3.1, 0.01), V.mul(hex('#2c3f66') as V3, R.r(0.85, 1.1)));
  p.push({ name: 'rose', mesh: star(8, 2.85, 0.62, 0.028), mat: 'horn', col: '#c89a4a', ...loose }, { name: 'small rose', mesh: star(8, 1.75, 0.5, 0.036, Math.PI / 8), mat: 'horn', col: '#d8cdb8', ...loose });
  p.push(sheet.part({ name: 'slabs', mat: 'stone', moss: 0, group: undefined, sway: undefined, ...loose }), ...seam.part({ name: 'seams', mat: 'stone', moss: 0, ...loose }), ...sign.part({ name: 'limb', mat: 'metal', ...loose }));

  // edge: a brass gutter outside the parapet and the roof slope down into darkness
  const eave = new Pile(), slope = new Pile();
  for (let i = 0; i < 56; i++) {
    const t = ((i + 0.5) / 56) * TAU; if (Math.abs(t - 1.5 * Math.PI) < 0.32) continue;
    eave.add(flat(t, 15.75, 0.28), 0.87, 0.09, 0.13, i % 2 ? BRASS : '#b8823a');
    for (let k = 0; k < 2; k++) slope.add(X(on(t, 16.25 + k * 0.7, -0.35 - k * 1.05), [-0.98, -t, 0], 1), 0.9 + k * 0.03, 0.04, 0.68, V.mul(hex(R.pick(SHEET)) as V3, 0.9 - k * 0.35));
  }
  p.push(...eave.part({ name: 'gutter', mat: 'metal', ...loose }), ...slope.part({ name: 'pitch', mat: 'horn', ...loose }));

  for (let i = 0; i < 22; i++) { const t = R.r(0, TAU); if (Math.abs(t - 1.5 * Math.PI) < 0.4) continue; const q = on(t, 13.75); snow.push([q[0], q[2], R.r(0.5, 1.1)]); }
  p.push(caps(snow.map(([x, z, s]) => [x, 0, z, s, 0.16, s * 0.6].map((v) => v * SMALL)), 900, 0.045));
  return small(p);
} });
/** Everything is shrunk in the file. */
const small = (p: Part[]): Part[] => p.map((q) => (q.mesh ? { ...q, mesh: { ...q.mesh, pos: q.mesh.pos.map((v) => v * SMALL) } } : q));

/** Ribs of the removed dome and a large telescope. They stand on the side farthest from the camera, however the piece lands. */
export const roofDome = define({ kind: 'house', size: [12.6, 3.6, 5.2], slack: 1.6, tris: 9000, options: { ground: 0 }, parts() {
  const p: Part[] = [];
  // glass removed, arcs break off: none over the battlefield, they do not reach forward
  const arc = (t: number, end: number, w: number): void => {
    const P = Array.from({ length: 11 }, (_, i): V3 => { const e = (i / 10) * end; return on(t, 15.55 * Math.cos(e), 0.3 + 8.4 * Math.sin(e)); });
    for (let i = 0; i < 10; i++) p.push(batten(P[i], P[i + 1], w, w * 1.5, { name: 'rib', mat: 'metal', col: i % 3 === 2 ? GOLD : BRASS, b: 0.02, z: on(t, 1), ...loose }));
  };
  [-1.36, -1.0, -0.66, -0.33, 0.33, 0.66, 1.0, 1.36].forEach((t, i) => arc(t, [0.62, 0.8, 0.92, 0.98, 0.98, 0.7, 0.9, 0.56][i], 0.11));
  for (const e of [0.3, 0.6]) for (let i = 0; i < 26; i++) { const a = -1.36 + (i / 26) * 2.72, b = a + 2.72 / 26, r = 15.55 * Math.cos(e), y = 0.3 + 8.4 * Math.sin(e); if (e === 0.6 && Math.abs(i - 12.5) > 9.5) continue; p.push(batten(on(a, r, y), on(b, r, y), 0.07, 0.07, { name: 'rim', mat: 'metal', col: BRASS, b: 0.015, z: [0, 1, 0], ...loose })); }

  // large telescope in the northeast: looks at the sky over the parapet
  const B = on(0.86, 14.6);
  p.push({ name: 'bollard base', mesh: lathe([[1.15, -0.1, 0.7, 0.3], [1.05, 0.5, 1, 0.8], [0.7, 0.62, 1, 0.6], [0.5, 1.7, 1, 0.7], [0.62, 1.86, 1, 0.8], [0.001, 1.9, 1]], 18, X(B)), mat: 'metal', col: '#4a5a86', loose: true });
  p.push(...tubeAt(M.mul(X([B[0], 2.5, B[2]], [0, -0.5, 0]), X([0, 0, 0], [0.62, 0, 0.5])), 2.1).map((q) => ({ ...q, loose: true })));
  for (const s of [-1, 1]) p.push(batten([B[0] + s * 0.55, 1.7, B[2]], [B[0] + s * 0.6, 2.7, B[2]], 0.12, 0.16, { name: 'prong fork', mat: 'metal', col: BRASS, b: 0.02, loose: true }));
  p.push(icicles(on(-0.5, 15.9, 0.24), on(0.2, 15.9, 0.24), 20, 0.5, 5));
  return small(p);
} });
/** Roof sheet: a ring piece from radius a to b, half angle h around t. */
const sector = (t: number, h: number, a: number, b: number, y: number): Mesh => kites([[on(t - h, a, y), on(t - h, b, y), on(t + h, b, y), on(t + h, a, y)]]);
/** Flat star: n rays from the middle. */
const star = (n: number, r: number, w: number, y: number, turn = 0): Mesh => kites(Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + turn, s = (Math.PI / n) * 0.98; return [[0, y, 0], on(a - s, w, y), on(a, r, y), on(a + s, w, y)]; }));
/** Quads facing up, points around the circle. */
function kites(list: readonly (readonly V3[])[]): Mesh {
  const m = empty();
  for (const kite of list) { const o = m.pos.length / 3; for (const q of kite) { m.pos.push(...q); m.nor.push(0, 1, 0); m.paint.push(q[0] * 0.3, q[1], q[2] * 0.3); m.ao.push(1); m.edge.push(0.2); m.gap.push(0); } m.idx.push(o, o + 2, o + 1, o, o + 3, o + 2); }
  return m;
}
