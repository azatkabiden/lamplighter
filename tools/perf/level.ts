// Converts F2 reference models and placement into the new renderer format: .cache/T02/probe-0.json, probe-1.json.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { GLOW, MAT, PAINT_PERIOD, packModel, UNIT, type Group, type Lod, type Model } from '../../src/view/render/model.ts';
import type { ProbeData } from './probe.ts';

const cache = join(import.meta.dirname, '../../.cache/T02');
type Old = { pos: Float32Array; nor: Float32Array; col: Float32Array; bake: Float32Array; uvw: Float32Array; idx: ArrayLike<number> };
const { unpack } = await import('../../references/src/F2/core.js' as string) as { unpack: (b: ArrayBuffer) => Record<string, Old> };
const b64 = (a: ArrayBufferView): string => Buffer.from(a.buffer, a.byteOffset, a.byteLength).toString('base64');
const i16 = (v: number): number => Math.max(-32768, Math.min(32767, Math.round(v / UNIT)));
const u8 = (v: number): number => Math.max(0, Math.min(255, Math.round(v * 255)));

type Rule = { mat?: number; glow?: number; shine?: number };
const RULES: Record<string, Rule> = {
  gold: { shine: 0.16 }, gem: { shine: 0.45 }, gem2: { shine: 0.02 }, crystal: { shine: 0.2 },
  eye: { glow: GLOW.eye }, spot: { glow: GLOW.spot }, window: { glow: GLOW.window }, lens: { glow: GLOW.lens }, flame: { glow: GLOW.lamp }, glass: { glow: GLOW.lamp },
};
const swayOf = (name: string, x: number, y: number, z: number): number =>
  /grass|fern|flower|tuft|clover|dock|bells|reed/.test(name) ? Math.max(0, y) * 0.1 : /pine|far|horizon/.test(name) ? Math.hypot(x, z) * 0.012 + Math.max(0, y) * 0.003 : 0;

/** Connected pieces: paint offset is one within a piece, can be wrapped by period. */
function pieces(n: number, idx: ArrayLike<number>): Int32Array {
  const p = Int32Array.from({ length: n }, (_, i) => i);
  const root = (i: number): number => { while (p[i] !== i) i = p[i] = p[p[i]]; return i; };
  for (let i = 0; i < idx.length; i += 3) { const a = root(idx[i]); p[root(idx[i + 1])] = a; p[root(idx[i + 2])] = a; }
  return p.map((_, i) => root(i));
}

function convert(name: string, parts: [string, Old][], mossy: boolean): Group {
  const nv = parts.reduce((s, [, g]) => s + g.pos.length / 3, 0), ni = parts.reduce((s, [, g]) => s + g.idx.length, 0);
  const out: Group = { position: new Int16Array(nv * 4), normal: new Int8Array(nv * 4), color: new Uint8Array(nv * 4), bake: new Uint8Array(nv * 4), paint: new Int16Array(nv * 4), index: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni) };
  let ov = 0, oi = 0;
  for (const [layer, g] of parts) {
    const r = RULES[layer] ?? {}, n = g.pos.length / 3, piece = pieces(n, g.idx), low = new Map<number, number[]>();
    for (let i = 0; i < n; i++) {
      const l = low.get(piece[i]) ?? [Infinity, Infinity, Infinity];
      for (let k = 0; k < 3; k++) l[k] = Math.min(l[k], g.uvw[i * 3 + k]);
      low.set(piece[i], l);
    }
    for (let i = 0; i < n; i++) {
      const o = (ov + i) * 4, id = g.bake[i * 4 + 3], base = Math.floor(id + 0.001);
      for (let k = 0; k < 3; k++) {
        out.position[o + k] = i16(g.pos[i * 3 + k]);
        out.normal[o + k] = Math.round(Math.max(-1, Math.min(1, g.nor[i * 3 + k])) * 127);
        const white = r.glow !== undefined && layer !== 'eye';
        out.color[o + k] = white ? 255 : u8(Math.sqrt(Math.max(0, g.col[i * 3 + k])));
        const shift = low.get(piece[i])![k] > 8 - 1e-3 || low.get(piece[i])![k] < -6 ? Math.floor(low.get(piece[i])![k] / PAINT_PERIOD) * PAINT_PERIOD : 0;
        out.paint[o + k] = i16(g.uvw[i * 3 + k] - shift);
      }
      out.position[o + 3] = i16(swayOf(name, g.pos[i * 3], g.pos[i * 3 + 1], g.pos[i * 3 + 2]));
      out.normal[o + 3] = base === MAT.stone || (base === MAT.wood && mossy) ? 127 : 0;
      out.color[o + 3] = u8(r.shine ?? 0);
      out.bake[o] = u8(g.bake[i * 4]);
      out.bake[o + 1] = u8(g.bake[i * 4 + 1]);
      out.bake[o + 2] = u8(g.bake[i * 4 + 2]);
      out.bake[o + 3] = base;
      if (base === MAT.skin) out.bake[o + 2] = u8(id - MAT.skin);
      if (r.glow !== undefined) {
        out.bake[o + 2] = /^hero/.test(name) ? GLOW.lantern : name === 'arch_tower' && layer === 'glass' ? GLOW.window : r.glow;
        out.bake[o + 3] = MAT.glow;
      }
    }
    for (let i = 0; i < g.idx.length; i++) out.index[oi + i] = g.idx[i] + ov;
    ov += n;
    oi += g.idx.length;
  }
  return out;
}

/** Far simplification: part of boughs or blades, remaining boughs wider. */
function thin(g: Old, keepIf: (i: number) => boolean, wider = 0.3): Old {
  const n = g.pos.length / 3, piece = pieces(n, g.idx), order = [...new Set(piece)], keep = new Set(order.filter((_, i) => i === 0 || keepIf(i))), idx: number[] = [], pos = g.pos.slice();
  for (let i = 0; i < g.idx.length; i += 3) if (keep.has(piece[g.idx[i]])) idx.push(g.idx[i], g.idx[i + 1], g.idx[i + 2]);
  for (const id of order.slice(1)) {
    const own: number[] = [];
    piece.forEach((p, i) => { if (p === id) own.push(i); });
    // bough width lies across the direction from trunk
    const c = [0, 2].map((k) => own.reduce((s, i) => s + g.pos[i * 3 + k], 0) / own.length), l = Math.hypot(c[0], c[1]);
    if (l < 0.15) continue;
    const s = [-c[1] / l, c[0] / l];
    for (const i of own) { const d = g.pos[i * 3] * s[0] + g.pos[i * 3 + 2] * s[1]; pos[i * 3] += s[0] * d * wider; pos[i * 3 + 2] += s[1] * d * wider; }
  }
  const map = new Int32Array(n).fill(-1), used: number[] = [], cut = (a: Float32Array, k: number): Float32Array => Float32Array.from(used.flatMap((i) => Array.from(a.subarray(i * k, i * k + k))));
  const index = idx.map((i) => { if (map[i] < 0) { map[i] = used.length; used.push(i); } return map[i]; });
  return { pos: cut(pos, 3), nor: cut(g.nor, 3), col: cut(g.col, 3), bake: cut(g.bake, 4), uvw: cut(g.uvw, 3), idx: index };
}

/** Second level of a living one: vertices in one cell merge, empty triangles drop. Stand-in for levels the game model bakes itself. */
function coarse(g: Group, cell: number): Group {
  const n = g.position.length / 4, first = new Map<string, number>(), to = new Int32Array(n), keep: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const key = [0, 1, 2].map((k) => Math.round((g.position[i * 4 + k] * UNIT) / cell)).join() + g.bake[i * 4 + 3];
    let k = first.get(key);
    if (k === undefined) { first.set(key, (k = keep.length)); keep.push(i); }
    to[i] = k;
  }
  const seen = new Set<string>();
  for (let i = 0; i < g.index.length; i += 3) {
    const t = [0, 1, 2].map((k) => to[g.index[i + k]]), key = [...t].sort((a, b) => a - b).join();
    if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2] || seen.has(key)) continue;
    seen.add(key);
    idx.push(...t);
  }
  const pick = <T extends Int16Array | Int8Array | Uint8Array>(a: T): T => (a.constructor as unknown as { from: (v: number[]) => T }).from(keep.flatMap((i) => Array.from(a.subarray(i * 4, i * 4 + 4))));
  return { position: pick(g.position), normal: pick(g.normal), color: pick(g.color), bake: pick(g.bake), paint: pick(g.paint), ...(g.skin ? { skin: pick(g.skin) } : {}), index: Uint16Array.from(idx) };
}

/** Dummy skeleton for load: 16 bones at the farthest points, each point has two nearest. */
function rig(g: Group, count: number): { skin: Uint8Array; bones: Model['bones'] } {
  const n = g.position.length / 4, P = g.position, at = (i: number): number[] => [P[i * 4] * UNIT, P[i * 4 + 1] * UNIT, P[i * 4 + 2] * UNIT], d2 = (a: number[], b: number[]): number => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const centers = [[0, 0.5, 0]], far = Array.from({ length: n }, (_, i) => d2(at(i), centers[0]));
  while (centers.length < count) {
    const best = far.indexOf(Math.max(...far));
    centers.push(at(best).map((v, k) => v * 0.7 + centers[0][k] * 0.3));
    for (let i = 0; i < n; i++) far[i] = Math.min(far[i], d2(at(i), centers.at(-1)!));
  }
  const skin = new Uint8Array(n * 4);
  for (let i = 0; i < n; i++) {
    const [a, b] = centers.map((c, k) => [Math.sqrt(d2(at(i), c)), k]).sort((x, y) => x[0] - y[0]);
    skin.set([a[1], b[1], Math.round((255 * b[0]) / (a[0] + b[0] + 1e-6)), 0], i * 4);
  }
  return { skin, bones: centers.map((c, i) => ({ name: 'b' + i, parent: i ? 0 : -1, at: c as [number, number, number] })) };
}

const files = readdirSync(join(cache, 'm')).filter((f) => f.endsWith('.bin')).map((f) => f.slice(0, -4));
const raw = Object.fromEntries(files.map((n) => { const b = readFileSync(join(cache, 'm', n + '.bin')); return [n, unpack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer)]; }));
function model(name: string, base: string): Model {
  // name with "~" is the same model thinned twice
  const half = name.endsWith('~');
  name = name.replace('~', '');
  const src = Object.entries(raw[name]).map(([k, g]) => [k, /horizon/.test(name) ? (half ? thin(g, (i) => i % 4 === 1, 0.8) : thin(g, (i) => i % 2 > 0)) : half ? thin(g, (i) => i % 2 === 0) : g] as [string, Old]);
  const lod: Lod = {}, solid = src.filter(([k]) => k !== 'glass'), glass = src.filter(([k]) => k === 'glass');
  if (base === 'leaf') lod.leaf = convert(name, src, false);
  else {
    lod.solid = convert(name, solid, base === 'std');
    if (/shroom/.test(name)) lod.solid = coarse(lod.solid, 0.02); // from camera height a finger-sized mushroom takes a dozen pixels
    if (glass.length) lod.glass = convert(name, glass, false);
  }
  const m: Model = { lods: [lod], radius: 2.5 };
  if (base === 'mob' || base === 'hero') {
    const r = rig(lod.solid!, 16);
    lod.solid!.skin = r.skin;
    if (lod.glass) lod.glass.skin = new Uint8Array((lod.glass.position.length / 4) * 4).fill(0).map((_, i) => (i % 4 === 2 ? 255 : 0));
    m.bones = r.bones;
    m.lods.push({ ...lod, solid: coarse(lod.solid!, base === 'hero' ? 0.022 : /brute/.test(name) ? 0.05 : 0.042) });
  }
  return m;
}

type Rec = { kind: 'put' | 'many' | 'lod'; n?: string; m?: number[]; base: string; names?: [string, number][]; list?: number[][]; shadow?: boolean };
type Dump = { rec: Rec[]; own: { attrs: Record<string, number[]>; index: number[] }[]; fx: { attrs: Record<string, number[]>; index: number[] | null; points: boolean }[]; cam: ProbeData['cam']; lamp: number[]; head: number[]; posts: number[][] };

/** The reference didn't draw firs past the frame edge, and they cast no shadow. To match light, remove them here too. */
function inFrame(c: ProbeData['cam'], m: number[]): boolean {
  const sub = (a: number[], b: number[]): number[] => a.map((v, i) => v - b[i]), dot = (a: number[], b: number[]): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: number[]): number[] => a.map((v) => v / Math.hypot(...a));
  const f = unit(sub(c.t, c.p)), r = unit([-f[2], 0, f[0]]), u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const p = sub([m[12], m[13], m[14]], c.p), ty = Math.tan((c.f * Math.PI) / 360), tx = (ty * 16) / 9, z = dot(p, f), R = 5;
  return z > -R && Math.abs(dot(p, r)) < z * tx + R * Math.hypot(1, tx) && Math.abs(dot(p, u)) < z * ty + R * Math.hypot(1, ty);
}

/** 4×4 matrix without axis shear into a placement row. */
function item(m: number[]): number[] {
  const s = Math.hypot(m[0], m[1], m[2]), r = (c: number, k: number): number => m[c * 4 + k] / s;
  const [a, b, c, d, e, f, g, h, i] = [r(0, 0), r(1, 0), r(2, 0), r(0, 1), r(1, 1), r(2, 1), r(0, 2), r(1, 2), r(2, 2)], t = a + e + i;
  let q: number[];
  if (t > 0) { const k = Math.sqrt(t + 1) * 2; q = [(h - f) / k, (c - g) / k, (d - b) / k, k / 4]; }
  else if (a > e && a > i) { const k = Math.sqrt(1 + a - e - i) * 2; q = [k / 4, (b + d) / k, (c + g) / k, (h - f) / k]; }
  else if (e > i) { const k = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / k, k / 4, (f + h) / k, (c - g) / k]; }
  else { const k = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / k, (f + h) / k, k / 4, (d - b) / k]; }
  return [m[12], m[13], m[14], s, ...q, m[16], m[17], m[18]];
}

const CELL = 12, GROUND_SCALE = 3;
function groundChunks(o: Dump['own'][0]): ProbeData['ground'] {
  const { position: P, normal: N, aBake: B, aUvw: T } = o.attrs, cells = new Map<string, number[]>(), tris = P.length / 27;
  for (let t = 0; t < tris; t++) {
    const x = (P[t * 27] + P[t * 27 + 3] + P[t * 27 + 6]) / 3, z = (P[t * 27 + 2] + P[t * 27 + 5] + P[t * 27 + 8]) / 3, key = Math.floor(x / CELL) + ',' + Math.floor(z / CELL);
    (cells.get(key) ?? cells.set(key, []).get(key)!).push(t);
  }
  return [...cells].map(([key, list]) => {
    const [cx, cz] = key.split(',').map((v) => (+v + 0.5) * CELL);
    const make = (rich: boolean): Group => {
      const per = rich ? 9 : 3, nv = list.length * per, g: Group = { position: new Int16Array(nv * 4), normal: new Int8Array(nv * 4), color: new Uint8Array(nv * 4), bake: new Uint8Array(nv * 4), paint: new Int16Array(nv * 4), index: new Uint32Array(0) }, idx: number[] = [];
      list.forEach((t, j) => {
        for (let v = 0; v < per; v++) {
          const s = t * 9 + (rich ? v : 3 + v * 2), sn = rich ? s : t * 9, d = (j * per + v) * 4;
          g.position.set([P[s * 3] - cx, P[s * 3 + 1], P[s * 3 + 2] - cz].map((q) => i16(q / GROUND_SCALE)), d);
          g.normal.set([0, 1, 2].map((k) => Math.round(N[sn * 3 + k] * 127)), d);
          g.bake.set([u8(B[s * 4]), rich ? u8(B[s * 4 + 1]) : 0, rich ? u8(B[s * 4 + 2]) : 0, 0], d);
          g.paint.set([0, 1, 2].map((k) => i16(Math.min(7.9, T[s * 3 + k]))), d);
        }
        if (rich) for (let k = 0; k < 21; k++) idx.push(o.index[t * 21 + k] - t * 9 + j * 9); else idx.push(j * 3, j * 3 + 1, j * 3 + 2);
      });
      g.index = nv > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx);
      return g;
    };
    return { lods: [[true, 14], [false, 999]].map(([rich, until]) => ({ model: b64(packModel({ lods: [{ solid: make(rich as boolean) }], radius: 0 })), until: until as number })), at: [cx, 0, cz], scale: GROUND_SCALE, water: false };
  });
}
function waterSheet(o: Dump['own'][0]): ProbeData['ground'][0] {
  const P = o.attrs.position, T = o.attrs.aUvw, n = P.length / 3, scale = 6;
  const g: Group = { position: new Int16Array(n * 4), normal: new Int8Array(n * 4), color: new Uint8Array(n * 4), bake: new Uint8Array(n * 4).fill(255), paint: new Int16Array(n * 4), index: Uint16Array.from(o.index) };
  for (let i = 0; i < n; i++) { g.position.set([0, 1, 2].map((k) => i16(P[i * 3 + k] / scale)), i * 4); g.normal.set([0, 127, 0, 0], i * 4); g.paint.set([i16(T[i * 3 + 1]), i16(T[i * 3 + 2]), 0, 0], i * 4); }
  return { lods: [{ model: b64(packModel({ lods: [{ solid: g }], radius: 0 })), until: 999 }], at: [0, 0, 0], scale, water: true };
}

const HEIGHT: [RegExp, number][] = [[/pine|far|horizon/, 4.6], [/reed/, 1.2], [/fern/, 0.8], [/./, 0.5]];
for (const shot of [0, 1]) {
  const d = JSON.parse(readFileSync(join(cache, `dump-${shot}.json`), 'utf8')) as Dump;
  const models: Record<string, string> = {}, use = (n: string, base: string): string => { const key = n + ':' + base; models[key] ??= b64(packModel(model(n, base))); return key; };
  const out: ProbeData = { models, statics: [], scatters: [], actors: [], ground: [...groundChunks(d.own[0]), waterSheet(d.own[1])], fx: [], sparks: { at: '', color: '' }, cam: d.cam, lamp: d.lamp, posts: d.posts, warm: shot };
  for (const r of d.rec) {
    if (r.kind === 'put') {
      if (r.base === 'mob' || r.base === 'hero') out.actors.push({ model: use(r.n!, r.base), kind: r.base, item: item([...r.m!, 1, 1, 1]) });
      else out.statics.push({ model: use(r.n!, r.base), m: r.m! });
    } else if (r.base === 'leaf') {
      // levels chosen so swapping isn't visible; probe limits are measured by verify.ts in seven places
      const steps = (n: string, until: number): [string, number][] => {
        if (/mgrass|mfern|clover/.test(n)) return [[n, 19], [n + '~', Math.min(until, /clover/.test(n) ? 25 : /grass/.test(n) ? 28 : 99)]];
        if (/horizon/.test(n)) return [[n, 34], [n + '~', until]];
        return [[n, /pine/.test(n) ? 17 : /far/.test(n) ? 25 : until]];
      };
      const names = r.names!.filter(([, until]) => until > 0).flatMap(([n, until]) => steps(n, until));
      out.scatters.push({ lods: names.map(([n, until]) => [use(n, 'leaf'), until]), items: b64(Float32Array.from(r.list!.filter((m) => !/pine/.test(names[0][0]) || inFrame(d.cam, m)).flatMap(item))), shadow: !!r.shadow, grass: /grass/.test(names[0][0]), height: HEIGHT.find(([e]) => e.test(names[0][0]))![1] });
    } else for (const m of r.list!) out.statics.push({ model: use(r.names![0][0], r.base), m: m.slice(0, 16), far: /shroom|cone|pebble/.test(r.names![0][0]) ? 23 : undefined });
  }
  for (const f of d.fx) {
    if (f.points) {
      const n = f.attrs.position.length / 3;
      out.sparks = { at: b64(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 3 ? f.attrs.sz[i >> 2] : f.attrs.position[(i >> 2) * 3 + (i % 4)]))), color: b64(Float32Array.from(f.attrs.color)) };
    } else out.fx.push({ positions: b64(Float32Array.from(f.attrs.position)), colors: b64(Float32Array.from(f.attrs.rgba)), index: b64(Uint32Array.from(f.index!)) });
  }
  // load margin: the warm frame has no foes, but a crowd is needed
  for (const n of ['mob_a', 'mob_b', 'mob_c']) use(n, 'mob');
  const text = JSON.stringify(out);
  writeFileSync(join(cache, `probe-${shot}.json`), text);
  console.log(`probe-${shot}: ${(text.length / 1e6).toFixed(1)} MB, props ${out.statics.length}, alive ${out.actors.length}`);
}
