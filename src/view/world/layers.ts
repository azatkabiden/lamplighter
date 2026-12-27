// Water and weather layers: meshes, pools and shader values. Each layer is one call.
import * as THREE from 'three';
import * as SRC from './glsl.ts';
import type { Level } from '../render/quality.ts';
import type { Sheet } from './shores.ts';

const SPAN = SRC.SPAN, MIST_CELLS = 22;
export const RINGS = 48, CLOUDS = 24;
export type Uniforms = Record<string, THREE.IUniform>;
/** Each layer's place. All ordinary, without depth: the renderer draws those strictly by number without changing target.
 *  Darkness and fog below danger zones and trails (effects' 5.1–5.15) and transparent obstacles (5.2–5.4): zone visible in haze and darkness.
 *  Precipitation above sparks but below damage numbers (9). */
export const ORDER = { water: 5, wet: 5.02, rings: 5.04, tint: 5.06, mist: 5.08, gas: 5.09, splash: 5.7, leaves: 8.4, motes: 8.5, fall: 8.6 } as const;

export type Detail = { rain: number; snow: number; splash: number; leaves: number; motes: number; mist: 1 | 2; mistTaps: 1 | 2; clouds: boolean };
export const DETAIL: Record<Level, Detail> = {
  high: { rain: 1300, snow: 1900, splash: 340, leaves: 90, motes: 150, mist: 2, mistTaps: 2, clouds: true },
  medium: { rain: 850, snow: 1200, splash: 200, leaves: 60, motes: 110, mist: 1, mistTaps: 2, clouds: true },
  low: { rain: 480, snow: 650, splash: 90, leaves: 30, motes: 70, mist: 1, mistTaps: 1, clouds: false },
};

const v3 = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
const v4 = (): THREE.IUniform<THREE.Vector4> => ({ value: new THREE.Vector4() });
const many4 = (n: number): THREE.IUniform<THREE.Vector4[]> => ({ value: Array.from({ length: n }, () => new THREE.Vector4(0, 0, 0, 0)) });
export const makeValues = () => ({
  uT: { value: 0 }, uSpan: { value: SPAN }, uHero: v4(), uCenter: v3(), uDrift: v3(), uDust: v3(), uCloud: v4(), uSlide: v4(),
  uLevel: { value: 0 }, uSoaked: { value: 0 }, uDeep: v3(), uShallow: v3(), uFoam: v3(), uGlint: v3(), uFlow: v4(), uWeed: { value: 0 }, uMirror: { value: 1 }, uWet: v4(),
  uAmount: { value: new THREE.Vector2() }, uPits: { value: Array.from({ length: SRC.PITS }, () => new THREE.Vector4()) }, uPitTurn: { value: Array.from({ length: SRC.PITS }, () => new THREE.Vector2()) }, uPitCount: { value: 0 }, uFall: v3(), uKind: v4(), uWind: v3(),
  uLeafA: v3(), uLeafB: v3(), uLeaf: { value: new THREE.Vector2(0, 1) }, uBreeze: v3(),
  uMoteA: v3(), uMoteB: v3(), uMotes: { value: 0 }, uFlock: many4(SRC.FLOCKS), uFlocks: { value: 0 }, uWave: v4(), uCrest: { value: 0 }, uFlash: { value: 0 },
  uMistCol: v3(), uMist: v4(), uWay: { value: new THREE.Vector2(1, 0) },
  uTint: v4(), uDarkness: v4(), uOuter: v3(), uInner: v3(), uDark: v3(), uPrism: many4(SRC.PRISMS), uBright: many4(SRC.BRIGHTS), uBrights: { value: 0 },
});
export type Values = ReturnType<typeof makeValues>;

const attr = (a: Float32Array, n: number): THREE.BufferAttribute => new THREE.BufferAttribute(a, n);
/** Quads: corners ±1 in the xy or xz plane, third number gives z or y. */
function quads(list: readonly (readonly ['xy' | 'xz', number])[]): THREE.InstancedBufferGeometry {
  const p: number[] = [], index: number[] = [];
  list.forEach(([plane, mark], i) => {
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) p.push(a, plane === 'xy' ? b : mark, plane === 'xy' ? mark : b);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => k + i * 4));
  });
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', attr(Float32Array.from(p), 3));
  g.setIndex(index);
  return g;
}
function plane(cells: number, heights: readonly number[]): THREE.BufferGeometry {
  const p: number[] = [], index: number[] = [], n = cells + 1;
  heights.forEach((y, k) => {
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) p.push((i / cells) * 2 - 1, y, (j / cells) * 2 - 1);
    for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) { const a = k * n * n + j * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', attr(Float32Array.from(p), 3));
  g.setIndex(index);
  return g;
}
/** Whole screen as a grid: cell about 30 points. */
function screen(cols = 96, rows = 54): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), p: number[] = [], index: number[] = [], n = cols + 1;
  for (let j = 0; j <= rows; j++) for (let i = 0; i < n; i++) p.push((i / cols) * 2 - 1, (j / rows) * 2 - 1);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const a = j * n + i; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  g.setAttribute('position', attr(Float32Array.from(p), 2)).setIndex(index);
  return g;
}
/** Same scatter every launch: screenshots comparable, and the frame doesn't depend on Math.random. */
export function scatter(n: number, seed: number): THREE.InstancedBufferAttribute {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = i + 1 + seed * 97; a[i * 4] = (k * 0.7548777) % 1; a[i * 4 + 1] = (k * 0.5698403) % 1; a[i * 4 + 2] = (k * 0.8191725) % 1; a[i * 4 + 3] = (i + 0.5) / n; }
  // the order for particle share mustn't match the order of places
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(((i * 0.6180339 + seed * 0.37) % 1) * (i + 1)), t = a[i * 4 + 3]; a[i * 4 + 3] = a[j * 4 + 3]; a[j * 4 + 3] = t; }
  // by ascending share: whatever part is needed, draw that many first ones
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) out.set(a.subarray(i * 4, i * 4 + 4), Math.round(a[i * 4 + 3] * n - 0.5) * 4);
  return new THREE.InstancedBufferAttribute(out, 4);
}
/** Draws the first share of the pool. */
export const share = (m: THREE.Mesh, k: number): void => { const g = m.geometry as THREE.InstancedBufferGeometry; g.instanceCount = Math.min(g.getAttribute('iRnd').count, Math.ceil(g.getAttribute('iRnd').count * k) + 1); };

/** Side of a water chunk and margin around the view: camera looks north, farther shows. */
const TILE = 8, WIDE = 30, NORTH = 42, SOUTH = 14;
/** Draws only water near the frame: a whole level may have tens of thousands of triangles of it. */
export function makeTiles(sheet: Sheet): { index: Uint32Array; /** returns how many indices to draw, or −1 if nothing changed */ pick: (x: number, z: number) => number } {
  const { place, index } = sheet, groups = new Map<string, { x: number; z: number; list: number[] }>();
  for (let i = 0; i < index.length; i += 3) {
    const v = index[i] * 4, x = Math.floor(place[v] / TILE), z = Math.floor(place[v + 1] / TILE), key = `${x},${z}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { x: x * TILE, z: z * TILE, list: [] }));
    g.list.push(index[i], index[i + 1], index[i + 2]);
  }
  const tiles = [...groups.values()].map((g) => ({ x: g.x, z: g.z, index: Uint32Array.from(g.list) })), out = new Uint32Array(index.length);
  let atX = Infinity, atZ = Infinity;
  return {
    index: out,
    pick(x, z) {
      if (Math.abs(x - atX) < 3 && Math.abs(z - atZ) < 3) return -1;
      atX = x; atZ = z;
      let n = 0;
      for (const t of tiles) if (t.x < x + WIDE && t.x + TILE > x - WIDE && t.z < z + SOUTH && t.z + TILE > z - NORTH) { out.set(t.index, n); n += t.index.length; }
      return n;
    },
  };
}

export type Layers = ReturnType<typeof makeLayers>;
export function makeLayers(shared: Uniforms, values: Values, detail: Detail, o: { sheet: Sheet | null; wet: boolean; gas: boolean; rainbow: boolean; add: (m: THREE.Mesh, order: number) => () => void }) {
  const owned: { dispose: () => void }[] = [], off: (() => void)[] = [];
  const uniforms = { ...shared, ...values };
  const layer = (g: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, order: number, p: THREE.ShaderMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...p,
    });
    owned.push(g, m);
    const mesh = new THREE.Mesh(g, m);
    mesh.visible = mesh.matrixAutoUpdate = false;
    off.push(o.add(mesh, order));
    return mesh;
  };
  const near = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

  let water: THREE.Mesh | null = null, look: (x: number, z: number) => void = () => {};
  if (o.sheet) {
    const g = new THREE.BufferGeometry(), { place, kind } = o.sheet, tiles = makeTiles(o.sheet), index = new THREE.BufferAttribute(tiles.index, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aPlace', attr(place, 4)).setAttribute('aKind', attr(kind, 2)).setIndex(index);
    g.setDrawRange(0, 0);
    look = (x, z) => { const n = tiles.pick(x, z); if (n < 0) return; g.setDrawRange(0, n); index.clearUpdateRanges(); index.addUpdateRange(0, n); index.needsUpdate = true; };
    water = layer(g, SRC.WATER_VS, SRC.WATER_FS, ORDER.water);
  }
  const wet = o.wet ? layer(plane(1, [0]), SRC.WET_VS, SRC.WET_FS, ORDER.wet, near) : null;

  const ringAt = new THREE.InstancedBufferAttribute(new Float32Array(RINGS * 4).fill(-99), 4), ringPower = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1);
  const rg = quads([['xz', 0]]);
  rg.setAttribute('iAt', ringAt.setUsage(THREE.DynamicDrawUsage)).setAttribute('iPower', ringPower.setUsage(THREE.DynamicDrawUsage));
  rg.instanceCount = RINGS;
  const rings = layer(rg, SRC.RING_VS, SRC.RING_FS, ORDER.rings, near);

  const many = (list: Parameters<typeof quads>[0], n: number, seed: number, vs: string, fs: string, order: number): THREE.Mesh => {
    const g = quads(list);
    g.setAttribute('iRnd', scatter(n, seed));
    g.instanceCount = n;
    return layer(g, vs, fs, order);
  };
  const one = [['xy', 0]] as const;
  const splash = many([['xz', 0], ['xy', 1]], detail.splash, 1, SRC.SPLASH_VS, SRC.SPLASH_FS, ORDER.splash);
  // splash corner lies in x and z, so bring the standing quad to the same layout
  { const p = splash.geometry.getAttribute('position'); for (let i = 4; i < 8; i++) p.setXYZ(i, p.getX(i), 1, p.getY(i)); }
  const fall = many(one, Math.max(detail.rain, detail.snow), 2, SRC.FALL_VS, SRC.FALL_FS, ORDER.fall);
  const leaves = many(one, detail.leaves, 3, SRC.LEAF_VS, SRC.LEAF_FS, ORDER.leaves);
  const motes = many(one, detail.motes, 4, SRC.MOTE_VS, SRC.MOTE_FS, ORDER.motes);

  const tint = layer(screen(), SRC.TINT_VS, SRC.TINT_FS, ORDER.tint, { depthTest: false, defines: o.rainbow ? { RAINBOW: 1 } : {}, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
  const mist = layer(plane(MIST_CELLS, detail.mist > 1 ? [0.1, 0.38] : [0.22]), SRC.MIST_VS, SRC.MIST_FS, ORDER.mist, { defines: { MIST_TAPS: detail.mistTaps, MIST_CELLS: `${MIST_CELLS}.` } });

  const gasAt = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  let gas: THREE.Mesh | null = null;
  if (o.gas) {
    const g = quads([['xy', 0], ...Array.from({ length: 8 }, (_, i) => ['xy', i + 1] as const)]);
    g.setAttribute('iAt', gasAt);
    g.instanceCount = 0;
    gas = layer(g, SRC.GAS_VS, SRC.GAS_FS, ORDER.gas, near);
  }
  const dispose = (): void => { for (const f of off) f(); for (const x of owned) x.dispose(); };
  for (const [name, m] of Object.entries({ water, wet, rings, splash, fall, leaves, motes, mist, tint, gas })) if (m) m.name = name;
  return { water, look, wet, rings, ringAt, ringPower, splash, fall, leaves, motes, mist, tint, gas, gasAt, dispose, all: [water, wet, rings, splash, fall, leaves, motes, mist, tint, gas].filter((m) => m !== null) };
}
