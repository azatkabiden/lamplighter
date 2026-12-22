// Слои воды и погоды: сетки, пулы и величины для шейдеров. Каждый слой это один вызов.
import * as THREE from 'three';
import * as SRC from './glsl.ts';
import type { Uniforms } from './link.ts';
import type { Level } from '../render/quality.ts';
import type { Sheet } from './shores.ts';

/** Полуширина места, где живёт погода: весь видимый кадр камеры игры, м. */
export const SPAN = 26;
export const RINGS = 48, CLOUDS = 24;

export type Detail = { rain: number; snow: number; splash: number; leaves: number; motes: number; mist: 1 | 2; mistTaps: 1 | 2; clouds: boolean };
export const DETAIL: Record<Level, Detail> = {
  high: { rain: 1300, snow: 1900, splash: 340, leaves: 90, motes: 150, mist: 2, mistTaps: 2, clouds: true },
  medium: { rain: 850, snow: 1200, splash: 200, leaves: 60, motes: 110, mist: 1, mistTaps: 2, clouds: true },
  low: { rain: 480, snow: 650, splash: 90, leaves: 30, motes: 70, mist: 1, mistTaps: 1, clouds: false },
};

const v3 = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
const v4 = (): THREE.IUniform<THREE.Vector4> => ({ value: new THREE.Vector4() });
export const makeValues = () => ({
  uT: { value: 0 }, uSpan: { value: SPAN }, uHero: v4(), uCenter: v3(), uDrift: v3(),
  uLevel: { value: 0 }, uSoaked: { value: 0 }, uDeep: v3(), uShallow: v3(), uFoam: v3(), uGlint: v3(), uFlow: v4(), uWeed: { value: 0 }, uMirror: { value: 1 }, uWet: v4(),
  uAmount: { value: new THREE.Vector2() }, uFall: v3(), uKind: v4(), uWind: v3(),
  uLeafA: v3(), uLeafB: v3(), uLeaf: { value: new THREE.Vector2(0, 1) }, uBreeze: v3(),
  uMoteA: v3(), uMoteB: v3(), uMotes: { value: 0 }, uWave: v4(), uCrest: { value: 0 }, uFlash: { value: 0 },
  uMistCol: v3(), uMist: v4(), uWay: { value: new THREE.Vector2(1, 0) },
  uTint: v4(), uDarkness: v4(), uOuter: v3(), uInner: v3(), uDark: v3(), uPrism: { value: Array.from({ length: SRC.PRISMS }, () => new THREE.Vector3(0, 0, 0)) },
});
export type Values = ReturnType<typeof makeValues>;

const attr = (a: Float32Array, n: number): THREE.BufferAttribute => new THREE.BufferAttribute(a, n);
/** Четырёхугольники: углы ±1 в плоскости xy или xz, третье число отдаёт z или y. */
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
/** Одинаковая россыпь при каждом запуске: снимки сравнимы, а кадр не зависит от Math.random. */
function scatter(n: number, seed: number): THREE.InstancedBufferAttribute {
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const k = i + 1 + seed * 97; a[i * 4] = (k * 0.7548777) % 1; a[i * 4 + 1] = (k * 0.5698403) % 1; a[i * 4 + 2] = (k * 0.8191725) % 1; a[i * 4 + 3] = (i + 0.5) / n; }
  // порядок для доли частиц не должен совпадать с порядком мест
  for (let i = n - 1; i > 0; i--) { const j = Math.floor(((i * 0.6180339 + seed * 0.37) % 1) * (i + 1)), t = a[i * 4 + 3]; a[i * 4 + 3] = a[j * 4 + 3]; a[j * 4 + 3] = t; }
  return new THREE.InstancedBufferAttribute(a, 4);
}

export type Layers = ReturnType<typeof makeLayers>;
export function makeLayers(shared: Uniforms, values: Values, detail: Detail, o: { sheet: Sheet | null; wet: boolean; gas: boolean; add: (m: THREE.Mesh, order: number) => void }) {
  const owned: { dispose: () => void }[] = [];
  const uniforms = { ...shared, ...values };
  const layer = (g: THREE.BufferGeometry, vertexShader: string, fragmentShader: string, order: number, p: THREE.ShaderMaterialParameters = {}): THREE.Mesh => {
    const m = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...p,
    });
    owned.push(g, m);
    const mesh = new THREE.Mesh(g, m);
    mesh.visible = false;
    o.add(mesh, order);
    return mesh;
  };
  const near = { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 };

  let water: THREE.Mesh | null = null;
  if (o.sheet) {
    const g = new THREE.BufferGeometry(), { place, kind, index } = o.sheet;
    g.setAttribute('aPlace', attr(place, 4)).setAttribute('aKind', attr(kind, 2)).setIndex(new THREE.BufferAttribute(index, 1));
    water = layer(g, SRC.WATER_VS, SRC.WATER_FS, 5);
  }
  const wet = o.wet ? layer(plane(1, [0]), SRC.WET_VS, SRC.WET_FS, 5.05, near) : null;

  const ringAt = new THREE.InstancedBufferAttribute(new Float32Array(RINGS * 4).fill(-99), 4), ringPower = new THREE.InstancedBufferAttribute(new Float32Array(RINGS), 1);
  const rg = quads([['xz', 0]]);
  rg.setAttribute('iAt', ringAt.setUsage(THREE.DynamicDrawUsage)).setAttribute('iPower', ringPower.setUsage(THREE.DynamicDrawUsage));
  rg.instanceCount = RINGS;
  const rings = layer(rg, SRC.RING_VS, SRC.RING_FS, 5.1, near);

  const many = (list: Parameters<typeof quads>[0], n: number, seed: number, vs: string, fs: string, order: number): THREE.Mesh => {
    const g = quads(list);
    g.setAttribute('iRnd', scatter(n, seed));
    g.instanceCount = n;
    return layer(g, vs, fs, order);
  };
  const one = [['xy', 0]] as const;
  const splash = many([['xz', 0], ['xy', 1]], detail.splash, 1, SRC.SPLASH_VS, SRC.SPLASH_FS, 5.7);
  // угол брызг лежит в x и z, поэтому стоячий четырёхугольник приводим к той же раскладке
  { const p = splash.geometry.getAttribute('position'); for (let i = 4; i < 8; i++) p.setXYZ(i, p.getX(i), 1, p.getY(i)); }
  const fall = many(one, Math.max(detail.rain, detail.snow), 2, SRC.FALL_VS, SRC.FALL_FS, 8.6);
  const leaves = many(one, detail.leaves, 3, SRC.LEAF_VS, SRC.LEAF_FS, 8.4);
  const motes = many(one, detail.motes, 4, SRC.MOTE_VS, SRC.MOTE_FS, 8.5);

  const tint = layer(new THREE.BufferGeometry().setAttribute('position', attr(Float32Array.of(-1, -1, 3, -1, -1, 3), 2)), SRC.TINT_VS, SRC.TINT_FS, 5.5, { depthTest: false, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor });
  const mist = layer(plane(22, detail.mist > 1 ? [0.3, 1] : [0.5]), SRC.MIST_VS, SRC.MIST_FS, 5.6, { defines: { MIST_TAPS: detail.mistTaps } });

  const gasAt = new THREE.InstancedBufferAttribute(new Float32Array(CLOUDS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  let gas: THREE.Mesh | null = null;
  if (o.gas) {
    const g = quads([['xy', 0], ...Array.from({ length: 8 }, (_, i) => ['xy', i + 1] as const)]);
    g.setAttribute('iAt', gasAt);
    g.instanceCount = 0;
    gas = layer(g, SRC.GAS_VS, SRC.GAS_FS, 5.8, near);
  }
  const dispose = (): void => { for (const x of owned) x.dispose(); };
  for (const [name, m] of Object.entries({ water, wet, rings, splash, fall, leaves, motes, mist, tint, gas })) if (m) m.name = name;
  return { water, wet, rings, ringAt, ringPower, splash, fall, leaves, motes, mist, tint, gas, gasAt, dispose, all: [water, wet, rings, splash, fall, leaves, motes, mist, tint, gas].filter((m) => m !== null) };
}
