// World renderer. From outside: createView, filling, render(). Design is described in docs/RENDER.md.
import * as THREE from 'three';
import * as SRC from './glsl.ts';
import { UNIT, type Group, type Model } from './model.ts';
import { makeLampSlots } from './lamps.ts';
import { makeEnvironment, makePaint, type Paint } from './paint.ts';
import { makePost, type DepthLinks, type Post } from './post.ts';
import { chooseLevel, FIGHT, QUALITY, type Level, type Quality } from './quality.ts';
import { LanternShadow, LIVE_REACH, SunShadow } from './shadows.ts';
import { Batch, bound, CHUNK_SCALE, geometryOf, ITEM, mergeStatic, ScatterField, slim, type Placement, type Scatter, show, type Shown } from './world.ts';
import { BoneTexture, Crowd, footOf, shadeOf, Spots, solidIndex } from './crowd.ts';
import { skyLight, type Mood } from './mood.ts';

export type { Placement, Scatter, Mood };
export type Lamp = { at: [number, number, number]; color: THREE.ColorRepresentation; power: number; range: number; /** doesn't shine steeply down and up, up almost twice as strict (roof over lamp): 0 everywhere, 0.25 narrow belt, 0.75 sideways only */ under?: number };
/** prop: movable object without bones. */
export type Kind = 'hero' | 'mob' | 'prop';
/** What was put into a view can be removed whole. */
export type Placed = { remove: () => void };
export type Sparks = THREE.InstancedBufferGeometry & Placed & { /** at and color arrays changed: upload the first count sparks */ refresh: (count?: number) => void };
export type Stats = { calls: number; triangles: number; shadowCalls: number; shadowTriangles: number; cpu: number; fullscreen: number; passes: number; postTaps: number };
export type FxMesh = { positions: Float32Array; colors: Float32Array; index: Uint32Array; /** light spot on ground: edge doesn't melt near the surface */ lies?: boolean };

/** Who can become transparent: chunk with props or copy field. */
type Host = { fade: (on: boolean) => void; add?: (row: number) => void };
type Spot = { x: number; z: number; row: number; host: Host };
export type Fade = { id: number; opacity: number };
type Field = Shown & { shadow?: Batch; near?: Batch };
type Chunk = { mesh: Meshed; lan?: Meshed; box: THREE.Box3 };
/** Foreign layer in frame. depth: true if the shader needs DEPTH_GLSL: such a layer is drawn after the whole world and decides what covers it. */
export type LayerOptions = { depth?: boolean };
type Meshed = THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>;
/** Everything the view created for one item: removed at once. */
type Undo = { mesh: <T extends THREE.Object3D>(o: T) => T; own: <T extends { dispose: () => void }>(d: T) => T; also: (f: () => void) => void; remove: () => void };

/** Triangles one tree has in the shadow map. */
const SHADE_TRIANGLES = 1200;
/** From this triangle count a transparent obstacle needs its own depth: a simple one has no branches behind each other, and no double color shows. */
const DEEP = 500;

/** Lives with the canvas and moves place to place: renderer, paint, environment, render targets and compiled programs. Recreating them per place piled up to 170 MB in the GPU process, and until the old left, it was there twice. */
type Kept = {
  renderer: THREE.WebGLRenderer; pins: Map<string, THREE.RawShaderMaterial>; sun: SunShadow; lantern: LanternShadow; links: DepthLinks; width: number; height: number;
  drawn?: { paint: Paint; env: ReturnType<typeof makeEnvironment>; post: Post };
};
const kept = new WeakMap<HTMLCanvasElement, Kept>();
function keepOf(canvas: HTMLCanvasElement): Kept {
  const known = kept.get(canvas);
  if (known) return known;
  const k: Kept = {
    renderer: new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' }), pins: new Map(), sun: new SunShadow(), lantern: new LanternShadow(),
    links: { tDepth: { value: null }, uNear: { value: new THREE.Vector2(1, 100) }, uPixel: { value: new THREE.Vector2(1, 1) } }, width: 1, height: 1,
  };
  kept.set(canvas, k);
  return k;
}
/** Three drops a program with its last material. So each has its own specimen: no values, but for the whole game. */
function pin(k: Kept, from: THREE.Object3D[], camera: THREE.Camera): void {
  const fresh = new THREE.Scene(), g = new THREE.BufferGeometry();
  for (const o of from) o.traverse((x) => {
    for (const m of [(x as THREE.Mesh).material ?? []].flat() as THREE.RawShaderMaterial[]) {
      const { glslVersion, vertexShader, fragmentShader, defines } = m, key = JSON.stringify([vertexShader, fragmentShader, defines]);
      if (k.pins.has(key)) continue;
      const it = new THREE.RawShaderMaterial({ glslVersion, vertexShader, fragmentShader, defines: { ...defines } });
      k.pins.set(key, it);
      fresh.add(new THREE.Mesh(g, it));
    }
  });
  if (fresh.children.length) k.renderer.compile(fresh, camera);
}

export function createView(canvas: HTMLCanvasElement, start: { quality: Quality | Level; cold: Mood; warm: Mood; /** points in a paint layer, usually 512 */ paint?: number }) {
  const keep = keepOf(canvas), { renderer, sun, lantern } = keep;
  renderer.autoClear = true;
  renderer.info.autoReset = false;
  // Same materials in a row: switching material uploads all shared values anew and costs more than a call. Apple needs no depth order, it culls hidden itself.
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.material.id - b.material.id || a.z - b.z);
  let quality: Quality = typeof start.quality === 'string' ? QUALITY[start.quality] : start.quality;
  const scene = new THREE.Scene(), late = new THREE.Scene(), still = new THREE.Scene(), live = new THREE.Scene(), around = new THREE.Scene();
  for (const s of [scene, late, still, live, around]) s.matrixWorldAutoUpdate = false;
  const bones = new BoneTexture();
  sun.reset();
  let paint: Paint, env: ReturnType<typeof makeEnvironment>, post: Post;

  const v3 = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
  const U = {
    uTime: { value: 0 }, uWarm: { value: 0 }, uEye: v3(), uSunDir: v3(), uSunCol: v3(), uGaze: v3(), uFill: v3(), uShade: { value: 1 }, uAmb: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uLan: { value: new THREE.Vector4(0, -99, 0, 16) }, uLanCol: v3(), uLampPos: { value: Array.from({ length: SRC.MAX_LAMPS }, () => new THREE.Vector4()) }, uLampCol: { value: Array.from({ length: SRC.MAX_LAMPS }, () => new THREE.Vector4()) }, uLamps: { value: 0 },
    uFogCol: v3(), uFog: { value: 0 }, uSunMat: { value: sun.matrix }, tSun: sun.map, tSunOld: sun.oldMap, uOldMat: { value: sun.oldMatrix }, tLive: sun.liveMap, uLiveMat: { value: sun.liveMatrix }, uSunMix: sun.mix, tLan: lantern.map, uTexel: sun.texel, uLanSize: lantern.size,
    tPaint: { value: null as THREE.Texture | null }, tBump: { value: null as THREE.Texture | null }, tNoise: { value: null as THREE.Texture | null }, tEnv: { value: null as THREE.Texture | null }, uEnv: { value: 0.3 }, uMoon: v3(),
    uDetail: { value: 20 }, uGlow: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uPane: { value: new THREE.Vector4(0, 0, -99, 0) }, uPaneOff: v3(), uPaneOn: v3(), uSoil: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uTone: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uFade: { value: Array.from({ length: SRC.MAX_FADES }, () => new THREE.Vector4()) }, uFades: { value: 0 },
    ...keep.links,
    tBones: { value: bones.texture }, uPush: { value: new THREE.Vector4(0, -99, 0, 0) }, uSwing: { value: new THREE.Vector3(1, 0, 1) }, uDot: { value: 0 },
  };
  const soft = (): string => String(quality.sunTaps > 1); // as a string: Three would drop false from define
  const material = (vertexShader: string, fragmentShader: string, defines: Record<string, unknown> = {}, o: THREE.ShaderMaterialParameters = {}, own: Record<string, THREE.IUniform> = {}): THREE.RawShaderMaterial =>
    new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, defines: { SOFT: soft(), ...defines }, uniforms: { ...U, ...own }, ...o });
  const rim = { hero: { uRim: { value: new THREE.Vector4() } }, mob: { uRim: { value: new THREE.Vector4() } }, none: { uRim: { value: new THREE.Vector4() } } };
  const twoSided = { side: THREE.DoubleSide }, glassy = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // Transparent obstacle: first its depth, then the color of the near surface. No discard: on Apple it disables hidden surface removal.
  const fading = (vs: string, fs: string, defines: Record<string, unknown>, side: THREE.Side, own: Record<string, THREE.IUniform>): { cut: THREE.RawShaderMaterial; depth: THREE.RawShaderMaterial; ghost: THREE.RawShaderMaterial } => ({
    cut: material(vs, fs, { ...defines, FADE: 1 }, { side }, own),
    depth: material(vs, fs, { ...defines, FADE: 2 }, { side, transparent: true, colorWrite: false }, own),
    ghost: material(vs, fs, { ...defines, FADE: 2 }, { side, transparent: true, depthWrite: false }, own),
  });
  const see = {
    solid: fading(SRC.SOLID_VS, SRC.SOLID_FS, {}, THREE.FrontSide, rim.none),
    solidInst: fading(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1 }, THREE.FrontSide, rim.none),
    leaf: fading(SRC.LEAF_VS, SRC.LEAF_FS, { INST: 1, SWAY: 1 }, THREE.DoubleSide, {}),
  };
  // same for crowd copies: each has its own transparency share
  const whole = (vs: string, fs: string, defines: Record<string, unknown>, side: THREE.Side, own: Record<string, THREE.IUniform>): THREE.RawShaderMaterial[] => [{ colorWrite: false }, { depthWrite: false }].map((o) => material(vs, fs, { ...defines, FADE: 4 }, { side, transparent: true, ...o }, own));
  const thin = { solid: whole(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, CHAR: 1 }, THREE.FrontSide, rim.none), leaf: whole(SRC.LEAF_VS, SRC.LEAF_FS, { INST: 1, SWAY: 1 }, THREE.DoubleSide, {}) };
  const seeing = (): THREE.RawShaderMaterial[] => [...Object.values(see).flatMap((x) => Object.values(x)), ...thin.solid, ...thin.leaf];
  const M = {
    solid: material(SRC.SOLID_VS, SRC.SOLID_FS, {}, {}, rim.none),
    solidInst: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1 }, {}, rim.none),
    hero: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, SKIN: 1, CHAR: 1, HERO: 1 }, twoSided, rim.hero),
    mob: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, SKIN: 1, CHAR: 1 }, {}, rim.mob),
    leaf: material(SRC.LEAF_VS, SRC.LEAF_FS, { INST: 1, SWAY: 1 }, twoSided),
    grass: material(SRC.LEAF_VS, SRC.LEAF_FS, { INST: 1, SWAY: 1, THIN: 1 }, twoSided),
    ground: material(SRC.GROUND_VS, SRC.GROUND_FS),
    prop: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, CHAR: 1 }, {}, rim.none),
    glass: material(SRC.SOLID_VS, SRC.GLASS_FS, { FADE: 3 }, glassy),
    glassProp: material(SRC.SOLID_VS, SRC.GLASS_FS, { INST: 1 }, glassy),
    glassLive: material(SRC.SOLID_VS, SRC.GLASS_FS, { INST: 1, SKIN: 1 }, glassy),
    fx: material(SRC.FX_VS, SRC.FX_FS, {}, { ...glassy, depthTest: false }),
    pool: material(SRC.FX_VS, SRC.FX_FS, { LIES: 1 }, { ...glassy, depthTest: false }),
  };
  const foot = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: SRC.SPOT_VS, fragmentShader: SRC.SPOT_FS });
  /** River flows along x by default. */
  const water = (flow: [number, number] = [0.18, 0]): THREE.RawShaderMaterial => {
    const speed = Math.hypot(...flow), k = speed || 1;
    return material(SRC.GROUND_VS, SRC.WATER_FS, {}, { transparent: true, depthWrite: false }, { uFlow: { value: new THREE.Vector3(speed ? flow[0] / k : 1, flow[1] / k, speed) } });
  };
  const spark = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'in vec3 position,iCol;in vec4 iPos;out vec3 c;out vec2 q;uniform mat4 projectionMatrix,viewMatrix;void main(){c=iCol;q=position.xy;vec4 p=viewMatrix*vec4(iPos.xyz,1.);p.xy+=q*iPos.w;p.z+=.05;gl_Position=projectionMatrix*p;}', fragmentShader: 'precision highp float;in vec3 c;in vec2 q;out vec4 o;void main(){o=vec4(c*pow(max(1.-length(q),0.),2.2),1.);}' });
  const shadowMaterial = (defines: Record<string, unknown>, side: THREE.Side = THREE.DoubleSide): [THREE.RawShaderMaterial, THREE.RawShaderMaterial] => [
    material(SRC.SUN_SHADOW_VS, SRC.DEPTH_FS, defines, { side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }),
    material(SRC.LAN_SHADOW_VS, SRC.LAN_SHADOW_FS, defines, { side, colorWrite: false }),
  ];
  const [sunStill, lanStill] = shadowMaterial({}), [sunInst, lanInst] = shadowMaterial({ INST: 1 }), [sunSkin, lanSkin] = shadowMaterial({ INST: 1, SKIN: 1 });

  const mesh = (to: THREE.Scene, g: THREE.BufferGeometry, m: THREE.RawShaderMaterial, culled = true, order = 0): Meshed => {
    g.boundingSphere ??= new THREE.Sphere(); // we cull copies and particles ourselves, Three needn't compute bounds
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = culled;
    o.renderOrder = order;
    o.matrixAutoUpdate = false;
    to.add(o);
    return o;
  };

  // ---------- filling ----------
  // above the film on the pavement, below darkness: darkness dims the spots too
  const feet = new Spots(), feetMesh = mesh(scene, feet.geometry, foot, false, 5.03);
  const chunks: Chunk[] = [];
  const fields: Field[] = [];
  const crowds: { crowd: Crowd; mob: boolean; hero: boolean; undo: Undo; ghosts: Meshed[]; /** shadow meshes: sun and lantern */ sun: Meshed[]; lan: Meshed[] }[] = [];
  const disposables = new Set<{ dispose: () => void }>();
  const spots = new Map<number, Spot[]>(), thinned = new Set<Host>();
  let fades: readonly Fade[] = [];
  const mark = (id: number, s: Spot): void => { const l = spots.get(id); if (l) l.push(s); else spots.set(id, [s]); };
  const waters = new Set<THREE.RawShaderMaterial>();
  /** Each view has its own order: same materials go in a row. */
  const KINDS = Object.keys(see);
  /** Transparent meshes: color, and for complex ones depth first. After sparks and beams: the obstacle is closest to the eye, and its depth would hide all behind it. */
  const ghosts = (g: THREE.BufferGeometry, kind: keyof typeof see, culled: boolean): Meshed[] => {
    const by = KINDS.indexOf(kind) / 100, color = mesh(scene, g, see[kind].ghost, culled, 8.4 + by);
    return g.index!.count / 3 < DEEP ? [color] : [mesh(scene, g, see[kind].depth, culled, 8.2 + by), color];
  };
  function undoer(): Undo {
    const steps: (() => void)[] = [];
    return {
      mesh(o) { steps.push(() => o.removeFromParent()); return o; },
      own(d) { disposables.add(d); steps.push(() => { d.dispose(); disposables.delete(d); }); return d; },
      also(f) { steps.push(f); },
      remove() { for (const f of steps) f(); steps.length = 0; },
    };
  }
  const drop = <T>(list: T[], it: T): void => { const i = list.indexOf(it); if (i >= 0) list.splice(i, 1); };
  const forget = (host: Host): void => { for (const [id, l] of spots) { const rest = l.filter((s) => s.host !== host); if (rest.length) spots.set(id, rest); else spots.delete(id); } thinned.delete(host); };
  const soil: { mesh: Meshed; box: THREE.Box3 }[] = [];

  /** Static. Removed only as the same set it was put: what breaks or moves, put separately or via addCrowd(…, 'prop'). */
  function addStatic(list: Placement[]): Placed {
    const undo = undoer();
    for (const c of mergeStatic(list)) {
      undo.own(c.geometry);
      const at = (o: Meshed): Meshed => { o.position.copy(c.origin); o.scale.setScalar(CHUNK_SCALE); o.updateMatrix(); o.matrixWorld.copy(o.matrix); return undo.mesh(o); };
      const box = c.geometry.boundingBox!.clone();
      box.min.multiplyScalar(CHUNK_SCALE).add(c.origin);
      box.max.multiplyScalar(CHUNK_SCALE).add(c.origin);
      const glass = c.kind === 'glass', main = at(mesh(scene, c.geometry, glass ? M.glass : M.solid, true, glass ? 6 : 1));
      if (!glass) at(mesh(still, c.geometry, sunStill));
      if (!glass && c.marks.length) {
        const pair = ghosts(c.geometry, 'solid', true).map(at);
        const host: Host = { fade(on) { main.material = on ? see.solid.cut : M.solid; for (const o of pair) o.visible = on && main.visible; } };
        host.fade(false);
        for (const m of c.marks) mark(m.id, { x: m.x, z: m.z, row: -1, host });
        undo.also(() => forget(host));
      }
      const chunk: Chunk = { mesh: main, lan: glass ? undefined : at(mesh(around, c.geometry, lanStill, false)), box };
      chunks.push(chunk);
      undo.also(() => drop(chunks, chunk));
    }
    undo.also(() => sun.touch());
    sun.touch();
    return undo;
  }

  function addScatter(from: Scatter, kind: 'leaf' | 'solid' = 'leaf'): Placed {
    const s = { ...from }, field = new ScatterField(s), undo = undoer(), first = Math.min(s.step ?? 0, s.lods.length - 1), used = s.lods.slice(first, first + 2);
    if (!field.count) return undo;
    const low = kind === 'leaf' && !s.ids && s.height < 2, shape = (g: Group): THREE.BufferGeometry => geometryOf(low ? slim(g) : g), bases = used.map(shape); // low: grass, flowers, ferns
    const own: Meshed[] = [], name = kind === 'leaf' ? 'leaf' : 'solidInst';
    const batch = (g: THREE.BufferGeometry, to: THREE.Scene, m: THREE.RawShaderMaterial, order = 0): Batch => {
      const b = new Batch(g, field.count);
      undo.own(b.geometry);
      const o = undo.mesh(mesh(to, b.geometry, m, false, order));
      if (to === scene) own.push(o);
      return b;
    };
    const f: Field = { field, steps: bases.map((g) => batch(g, scene, low ? M.grass : M[name], s.grass ? 3 : 2)) };
    if (s.ids) {
      const few = bases.map((g) => { const b = new Batch(g, SRC.MAX_FADES); undo.own(b.geometry); return { b, pair: ghosts(b.geometry, name, false).map((o) => undo.mesh(o)) }; });
      const host: Host = {
        fade(on) {
          for (const o of own) o.material = on ? see[name].cut : M[name];
          for (const { b, pair } of few) { if (on) b.flush(); for (const o of pair) o.visible = on && b.count > 0; if (!on) b.count = 0; }
        },
        add(row) {
          few[Math.min(quality.step, few.length - 1)].b.put(s.items, row);
        },
      };
      host.fade(false);
      for (let i = 0; i < field.count; i++) if (s.ids[i] >= 0) mark(s.ids[i], { x: s.items[i * ITEM], z: s.items[i * ITEM + 2], row: i, host });
      undo.also(() => forget(host));
    }
    if (s.shadow) {
      // shadow gets a simplified level: same silhouette, else the whole forest is one and a half million triangles per pass
      const easy = s.lods.find((l, i) => i > 0 && l.index.length / 3 <= SHADE_TRIANGLES) ?? s.lods.at(-1)!, g = bases[used.indexOf(easy)] ?? shape(easy);
      f.shadow = batch(g, still, sunInst);
      f.near = batch(g, around, lanInst);
    }
    // farther rows only read obstacle transparency: fields have their own, half as heavy
    if (!s.ids) s.items = new Float32Array(0);
    fields.push(f);
    dirtyScatter = true;
    lastLan.setX(Infinity); // otherwise the lantern shadow appears only once the hero moves
    sun.touch();
    undo.also(() => { drop(fields, f); sun.touch(); });
    return undo;
  }

  /** Ground and water: mesh in world meters, see docs/RENDER.md. */
  function addGround(group: Group, o: { at?: [number, number, number]; scale?: number; water?: boolean; /** where and how fast water flows, m/s in x and z */ flow?: [number, number] } = {}): Placed {
    const undo = undoer(), own = o.water ? undo.own(water(o.flow)) : M.ground, geometry = undo.own(geometryOf(group));
    if (o.water) { waters.add(own); undo.also(() => waters.delete(own)); }
    bound(geometry);
    const m = undo.mesh(mesh(scene, geometry, own, true, o.water ? 5 : 4));
    m.position.set(...(o.at ?? [0, 0, 0]));
    m.scale.setScalar(o.scale ?? 1);
    m.updateMatrix();
    m.matrixWorld.copy(m.matrix);
    const piece = { mesh: m, box: geometry.boundingBox!.clone().applyMatrix4(m.matrix) };
    soil.push(piece);
    undo.also(() => drop(soil, piece));
    return undo;
  }

  /** Sparks and fireflies in one call: x, y, z, radius and color multiplied by brightness. */
  function addSparks(at: Float32Array, color: Float32Array): Sparks {
    const undo = undoer(), g = undo.own(new THREE.InstancedBufferGeometry()), pos = new THREE.InstancedBufferAttribute(at, 4), col = new THREE.InstancedBufferAttribute(color, 3);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)).setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', pos).setAttribute('iCol', col);
    g.instanceCount = at.length / 4;
    undo.mesh(mesh(scene, g, spark, false, 8));
    return Object.assign(g, {
      remove: undo.remove,
      refresh(count = at.length / 4): void {
        g.instanceCount = count;
        for (const a of [pos, col]) { a.clearUpdateRanges(); a.addUpdateRange(0, count * a.itemSize); a.needsUpdate = count > 0; }
      },
    });
  }

  /** The outline takes no more calls than this: far levels go without. */
  const LINES = 10, lineSize = { value: new THREE.Vector2() }, lineColor = { value: new THREE.Vector3() };
  let line: THREE.RawShaderMaterial | null = null;
  const hulls: { mesh: Meshed; own: THREE.InstancedBufferGeometry; /** the level's own mesh: how many copies */ g: THREE.InstancedBufferGeometry; rank: number }[] = [];
  function hull(crowd: Crowd, solids: number, undo: Undo): void {
    crowd.ranks.slice(0, -1).forEach((rank, i) => rank.geometries.slice(0, solids).forEach((g) => {
      const own = undo.own(new THREE.InstancedBufferGeometry());
      for (const [k, a] of Object.entries(g.attributes)) own.setAttribute(k, a);
      own.setIndex(new THREE.BufferAttribute(solidIndex(g.attributes.position.array, g.index!.array), 1));
      const it = { mesh: undo.mesh(mesh(scene, own, line!, false, 0.5)), own, g, rank: i };
      hulls.push(it);
      hulls.sort((a, b) => a.rank - b.rank);
      undo.also(() => drop(hulls, it));
    }));
  }
  /** Living and movable: one call per model. One level for all, the second goes into shadow, coarsened for all but the hero. */
  function addCrowd(model: Model, kind: Kind, capacity: number): Crowd {
    const undo = undoer(), sunny: Meshed[] = [], lit: Meshed[] = [], boned = kind !== 'prop', names = boned ? (['solid', 'glass'] as const) : (['solid', 'leaf', 'glass'] as const);
    const lods = model.lods.map((lod) => names.filter((n) => lod[n]).map((n) => ({ n, g: geometryOf(lod[n]!) })));
    const second = Math.min(1, lods.length - 1), easy = (g: Group): Group['index'] | undefined => (boned ? (g.dark ?? (kind === 'hero' ? g.index : undefined)) : undefined);
    const shade = lods[second].filter((x) => x.n !== 'glass').map((x) => shadeOf(x.g, easy(model.lods[second][x.n]!)));
    const crowd = new Crowd(lods.map((l) => l.map((x) => x.g)), bones, model.radius, capacity, { shade, ghosts: boned ? undefined : lods[0].filter((x) => x.n !== 'glass').map((x) => x.g), foot: (model.bones?.length ?? 0) > 5 ? footOf(model.lods[model.lods.length - 1].solid?.position ?? [], UNIT) : 0, boned });
    crowd.ranks.forEach((rank, i) => rank.geometries.forEach((g, k) => {
      undo.own(g);
      const part = lods[i]?.[k].n;
      if (part) undo.mesh(mesh(scene, g, part === 'solid' ? M[kind] : part === 'leaf' ? M.leaf : boned ? M.glassLive : M.glassProp, false, part === 'glass' ? 6 : 0));
      else { sunny.push(undo.mesh(mesh(live, g, boned ? sunSkin : sunInst, false))); lit.push(undo.mesh(mesh(around, g, boned ? lanSkin : lanInst, false))); }
    }));
    const pale = boned ? [] : lods[0].filter((x) => x.n !== 'glass').flatMap((x, k) => {
      const g = undo.own(crowd.ghosts!.geometries[k]);
      return thin[x.n as 'solid' | 'leaf'].flatMap((m, i) => (i || g.index!.count / 3 >= DEEP ? [undo.mesh(mesh(scene, g, m, false, i ? 8.4 : 8.2))] : []));
    });
    for (const o of pale) o.visible = false;
    crowds.push({ crowd, mob: kind === 'mob', hero: kind === 'hero', undo, ghosts: pale, sun: sunny, lan: lit });
    if (line && kind === 'mob') hull(crowd, 1, undo);
    return crowd;
  }
  function removeCrowd(c: Crowd): void {
    const it = crowds.find((x) => x.crowd === c);
    if (!it) return;
    while (c.actors.length) c.remove(c.actors[0]);
    it.undo.remove();
    drop(crowds, it);
  }

  /** Glowing meshes in world coordinates; color already multiplied by brightness. */
  function addFx(f: FxMesh): THREE.BufferGeometry & Placed {
    const undo = undoer(), g = undo.own(new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(f.positions, 3)).setAttribute('rgba', new THREE.BufferAttribute(f.colors, 4)).setIndex(new THREE.BufferAttribute(f.index, 1));
    undo.mesh(mesh(late, g, f.lies ? M.pool : M.fx, false, 7));
    return Object.assign(g, { remove: undo.remove });
  }

  const layers = new Set<THREE.Object3D>();
  /** Own layer in the world frame. order: place among own ones, see docs/RENDER.md. Returns removal; the owner frees layer resources. */
  function addLayer(o: THREE.Object3D, order: number, options: LayerOptions = {}): () => void {
    o.traverse((x) => { if ((x as THREE.Sprite).isSprite) throw new Error('addLayer: Sprite is not supported, use Mesh, Points or Line'); });
    o.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.geometry) return; // Mesh, Points and Line
      m.renderOrder = order + m.renderOrder / 1000; // order within a group is kept
      m.frustumCulled = false;
      m.geometry.boundingSphere ??= new THREE.Sphere(new THREE.Vector3(), Infinity);
    });
    o.updateMatrixWorld(true);
    layers.add(o);
    (options.depth ? late : scene).add(o);
    warmed = false;
    return () => { layers.delete(o); o.removeFromParent(); };
  }
  /** On context loss all layer-owned stuff is uploaded anew. */
  function freeLayers(): void {
    for (const l of layers) l.traverse((x) => {
      const m = x as THREE.Mesh;
      if (!m.geometry) return;
      m.geometry.dispose();
      for (const s of [m.material].flat() as THREE.ShaderMaterial[]) {
        for (const u of Object.values(s.uniforms ?? {})) { const t = u.value as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture) t.dispose(); }
        s.dispose();
      }
    });
  }

  // ---------- light ----------
  let warm = 0, envWarm = -1, thick = 1;
  const look = { focus: [18, 6.5, 0.336, 3.7] as [number, number, number, number], grade: new THREE.Vector3(1, 1, 1), exposure: 1, bloom: 0.38 };
  let allLamps: Lamp[] = [];
  const mixV = (out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 => out.lerpVectors(a, b, warm);
  const mixAll = (out: THREE.Vector3[], a: THREE.Vector3[], b: THREE.Vector3[]): void => { for (let i = 0; i < out.length; i++) mixV(out[i], a[i], b[i]); };
  const L = [start.cold, start.warm].map(skyLight);
  function setWarm(w: number): void {
    warm = Math.min(1, Math.max(0, w));
    const [a, b] = L, mix = (k: 'fog' | 'exposure' | 'env' | 'shade'): number => a[k] + (b[k] - a[k]) * warm;
    U.uWarm.value = warm;
    U.uFog.value = mix('fog') * thick;
    U.uEnv.value = mix('env');
    U.uShade.value = mix('shade');
    look.exposure = mix('exposure');
    mixV(U.uSunCol.value, a.sun, b.sun);
    mixV(U.uFogCol.value, a.haze, b.haze);
    mixV(U.uFill.value, a.fill, b.fill);
    mixV(U.uSunDir.value, a.dir, b.dir).normalize();
    mixV(look.grade, a.grade, b.grade);
    mixAll(U.uAmb.value, a.ambient, b.ambient);
    mixAll(U.uGlow.value, a.glow, b.glow);
    mixAll(U.uSoil.value, a.soil, b.soil);
    mixAll(U.uTone.value, a.tone, b.tone);
    rim.hero.uRim.value.lerpVectors(a.rim.hero, b.rim.hero, warm);
    rim.mob.uRim.value.lerpVectors(a.rim.mob, b.rim.mob, warm);
  }
  /** Outline foes with this color, null removes it with meshes. */
  function setOutline(color: readonly [number, number, number] | null): void {
    if (color) lineColor.value.set(...color);
    if (!!color === !!line) return;
    if (color) {
      line = material(SRC.LINE_VS, SRC.LINE_FS, { INST: 1, SKIN: 1 }, { side: THREE.BackSide }, { uLine: lineSize, uLineCol: lineColor });
      for (const c of crowds) if (c.mob) hull(c.crowd, 1, c.undo);
    } else {
      for (const h of hulls.splice(0)) { h.mesh.removeFromParent(); h.own.dispose(); }
      line!.dispose();
      line = null;
    }
  }
  /** Fog thicker or thinner than in Mood: 1 as is. Holds through warmth changes too. */
  function setFog(k: number): void { thick = k; U.uFog.value = (L[0].fog + (L[1].fog - L[0].fog) * warm) * k; }
  /** City windows: share fraction lit, the rest lit by a wave of radius r from a point. share 0: all windows one color, as in Mood. */
  function setPanes(x: number, z: number, r: number, share: number): void { U.uPane.value.set(x, z, r, share); U.uPaneOff.value.copy(L[0].glow[2]); U.uPaneOn.value.copy(L[1].glow[2]); }
  /** Where it blows and how hard it sways grass and firs: 0 calm, 1 normal breeze, 4 storm. Length of (x, z) doesn't matter. */
  function setWind(x: number, z: number, strength: number): void {
    const l = Math.hypot(x, z) || 1;
    U.uSwing.value.set(x / l, z / l, Math.min(4, Math.max(0, strength)));
  }
  function setLantern(at: THREE.Vector3, color: THREE.ColorRepresentation, power: number, range: number): void {
    U.uLan.value.set(at.x, at.y, at.z, range);
    lampColor.set(color);
    U.uLanCol.value.set(lampColor.r, lampColor.g, lampColor.b).multiplyScalar(power / Math.PI);
  }
  const lampColor = new THREE.Color(), slots = makeLampSlots();
  function pickLamps(focus: THREE.Vector3, dt: number): void {
    slots.step(allLamps, focus.x, focus.y, focus.z, dt, quality.lamps);
    U.uLamps.value = slots.count;
    for (let i = 0; i < slots.count; i++) {
      const l = slots.lamp[i];
      U.uLampPos.value[i].set(l.at[0], l.at[1], l.at[2], l.range);
      lampColor.set(l.color).multiplyScalar((l.power * slots.k[i]) / Math.PI);
      U.uLampCol.value[i].set(lampColor.r, lampColor.g, lampColor.b, l.under ? l.under : -1);
    }
  }

  // ---------- frame ----------
  const frustum = new THREE.Frustum(), wide = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), reach = new THREE.Sphere();
  const lastEye = new THREE.Vector3(Infinity), lastTurn = new THREE.Quaternion(), lastLan = new THREE.Vector3(Infinity);
  let dirtyScatter = true, time = 0;
  const count: Stats = { calls: 0, triangles: 0, shadowCalls: 0, shadowTriangles: 0, cpu: 0, fullscreen: 0, passes: 0, postTaps: 0 };
  /** Margin around the view frustum so grass isn't rebuilt every frame, meters. */
  const SLACK = 0.25;

  function refill(camera: THREE.PerspectiveCamera): void {
    const turned = camera.quaternion.angleTo(lastTurn) > 0.002;
    if (!dirtyScatter && !turned && camera.position.distanceTo(lastEye) < SLACK) return;
    dirtyScatter = false;
    lastEye.copy(camera.position);
    lastTurn.copy(camera.quaternion);
    wide.copy(frustum);
    for (const p of wide.planes) p.constant += SLACK;
    for (const f of fields) {
      show(f, quality, inWide, wide.planes);
    }
  }
  const inWide = (b: THREE.Box3): boolean => wide.intersectsBox(b), inReach = (b: THREE.Box3): boolean => b.intersectsSphere(reach), inSun = (b: THREE.Box3): boolean => sunView.intersectsBox(b);
  const seen = (p: THREE.Vector3, r: number): boolean => { ball.center.copy(p); ball.radius = r; return frustum.intersectsSphere(ball); };
  const sunView = new THREE.Frustum(), NEAR = 8, near = new THREE.Sphere(new THREE.Vector3(), NEAR);
  const fillSun = (c: THREE.OrthographicCamera): void => {
    sunView.setFromProjectionMatrix(pv.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
    for (const s of fields) if (s.shadow) s.field.fill(s.shadow, inSun);
  };

  const picked = Array.from({ length: SRC.MAX_FADES }, () => ({ d: 0, opacity: 1, x: 0, z: 0, list: [] as readonly Spot[] }));
  function applyFades(focus: THREE.Vector3): void {
    for (const h of thinned) h.fade(false);
    thinned.clear();
    let n = 0;
    for (const f of fades) {
      if (f.opacity >= 1) continue;
      const list = spots.get(f.id);
      if (list) for (const s of list) {
        // out of slots: those near the hero stay, they're the ones covering the hero
        const d = (s.x - focus.x) ** 2 + (s.z - focus.z) ** 2;
        let i = 0;
        // trunk and crown of one fir lie in different meshes but take one slot
        while (i < n && (picked[i].list !== list || picked[i].x !== s.x || picked[i].z !== s.z)) i++;
        if (i < n) continue;
        while (i > 0 && picked[i - 1].d > d) i--;
        if (i >= SRC.MAX_FADES) continue;
        n = Math.min(n + 1, SRC.MAX_FADES);
        const free = picked[n - 1];
        for (let k = n - 1; k > i; k--) picked[k] = picked[k - 1];
        picked[i] = free;
        free.d = d; free.opacity = f.opacity; free.x = s.x; free.z = s.z; free.list = list;
      }
    }
    for (let i = 0; i < n; i++) {
      const { x, z, list, opacity } = picked[i];
      U.uFade.value[i].set(x, z, opacity, 0);
      for (const s of list) if (s.x === x && s.z === z) { s.host.add?.(s.row); thinned.add(s.host); }
    }
    U.uFades.value = n;
    for (const h of thinned) h.fade(true);
  }

  function render(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, dt: number): void {
    const t0 = performance.now(), info = renderer.info;
    info.reset();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    U.uEye.value.copy(camera.position);
    camera.getWorldDirection(U.uGaze.value);
    // shines from behind the figure, above and slightly left, wherever the camera looks: rim always on the top edge
    { const g = U.uGaze.value, l = Math.hypot(g.x, g.z) || 1; U.uMoon.value.set((g.x + 0.45 * g.z) / l, 1.1, (g.z - 0.45 * g.x) / l).normalize(); }
    U.uTime.value = time;
    U.uDot.value = (0.62 * 2 * Math.tan((camera.fov * Math.PI) / 360)) / (keep.height * quality.scale); // half width of 1.24 points
    U.uNear.value.set(camera.near, camera.far);
    if (Math.abs(envWarm - warm) > 0.04 || (envWarm !== warm && (warm === 0 || warm === 1))) env.update((envWarm = warm));
    pickLamps(focus, dt);
    refill(camera);
    // a sphere around a flat chunk is twice as wide as the chunk: box gives fewer extra calls
    for (const c of chunks) c.mesh.visible = frustum.intersectsBox(c.box);
    applyFades(focus);
    for (const s of soil) s.mesh.visible = frustum.intersectsBox(s.box);
    feet.clear();
    for (const c of crowds) { c.crowd.update(seen, c.hero ? 0 : quality.step, feet); for (const o of c.ghosts) o.visible = c.crowd.ghosts!.count > 0; }
    // each item is a call for sun and lantern, and only near ones get into the map. Items cast lantern shadow as near as scatter, living ones across the whole light
    for (const c of crowds) {
      const s = c.crowd.within(focus, LIVE_REACH * 1.5), l = c.crowd.within(ball.center.set(U.uLan.value.x, U.uLan.value.y, U.uLan.value.z), c.mob ? U.uLan.value.w : Math.min(U.uLan.value.w, NEAR));
      for (const o of c.sun) o.visible = s;
      for (const o of c.lan) o.visible = l;
    }
    if (line) {
      const wide = Math.max(2, 0.0034 * post.target.height);
      lineSize.value.set(wide * 2 / post.target.width, wide * 2 / post.target.height);
      let left = LINES;
      for (const h of hulls) { h.own.instanceCount = h.g.instanceCount; h.mesh.visible = h.g.instanceCount > 0 && left-- > 0; }
    }
    feet.flush();
    feetMesh.visible = feet.count > 0;
    bones.upload(renderer);
    if (!warmed) { prepare(camera); info.reset(); }

    sun.update(renderer, focus, U.uSunDir.value, still, live, fillSun);
    U.uTexel.value.y = quality.lanternSize ? 1 / (quality.lanternSize * 3) : 0;
    if (quality.lanternSize && U.uLanCol.value.x + U.uLanCol.value.y + U.uLanCol.value.z > 0) {
      const l = U.uLan.value;
      reach.set(ball.center.set(l.x, l.y, l.z), Math.min(l.w, 7));
      for (const c of chunks) if (c.lan) c.lan.visible = c.box.intersectsSphere(reach);
      if (lastLan.distanceTo(reach.center) > 0.7) {
        lastLan.copy(near.center.copy(reach.center));
        for (const s of fields) if (s.near) s.field.fill(s.near, inReach, { near });
      }
      lantern.update(renderer, around);
    } else lantern.clear(renderer);
    count.shadowCalls = info.render.calls;
    count.shadowTriangles = info.render.triangles;

    renderer.setClearColor(haze.setRGB(U.uFogCol.value.x, U.uFogCol.value.y, U.uFogCol.value.z), 1);
    renderer.setRenderTarget(post.target);
    renderer.render(scene, camera);
    if (late.children.length) {
      renderer.autoClear = false;
      renderer.setRenderTarget(post.late);
      renderer.render(late, camera);
      renderer.autoClear = true;
    }
    count.triangles = info.render.triangles - count.shadowTriangles;
    post.finish(camera, look, null);
    count.calls = info.render.calls;
    count.cpu = performance.now() - t0;
  }
  const haze = new THREE.Color();
  let warmed = false;

  /** Draws a point with each material: the GPU compiles them on first show, and without this the first foe or fir before the hero hitches the frame. */
  function prepare(camera: THREE.PerspectiveCamera): void {
    warmed = true;
    const four = <T extends ArrayLike<number>>(Type: new (n: number) => T): T => new Type(12);
    const dot: Group = { position: four(Int16Array), normal: four(Int8Array), color: four(Uint8Array), bake: four(Uint8Array), paint: four(Int16Array), skin: four(Uint8Array), index: new Uint16Array(3) };
    const plain = geometryOf({ ...dot, skin: undefined }), copies = new Batch(plain, 1), folk = new Crowd([[geometryOf(dot)]], bones, 1, 1, { boned: false });
    copies.count = 1;
    copies.flush();
    folk.add();
    folk.update(() => true);
    const boned = folk.ranks[0].geometries[0], color = new THREE.Scene(), sunny = new THREE.Scene(), lit = new THREE.Scene();
    const put = (to: THREE.Scene, m: THREE.RawShaderMaterial): void => { const d = m.defines; mesh(to, d?.SKIN ? boned : d?.INST ? copies.geometry : plain, m, false); };
    for (const m of [...Object.values(M), ...seeing(), ...waters, ...(line ? [line] : [])]) if (m !== M.fx && m !== M.pool) put(color, m);
    for (const m of [sunStill, sunInst, sunSkin]) put(sunny, m);
    for (const m of [lanStill, lanInst, lanSkin]) put(lit, m);
    // submit everything for compile first: the GPU compiles programs in parallel, and the first draw of each waits for readiness
    for (const s of [color, sunny, lit, scene, late]) renderer.compile(s, camera);
    pin(keep, [color, sunny, lit, scene, late, ...post.meshes], camera);
    sun.rehearse(renderer, sunny);
    lantern.update(renderer, lit);
    renderer.setRenderTarget(post.target);
    renderer.render(color, camera);
    // foreign layers are usually hidden until first show
    const hidden: { o: THREE.Object3D; visible: boolean; g?: THREE.InstancedBufferGeometry; count: number }[] = [];
    for (const l of layers) l.traverse((o) => {
      const g = (o as THREE.Mesh).geometry as THREE.InstancedBufferGeometry | undefined;
      hidden.push({ o, visible: o.visible, g, count: g?.instanceCount ?? 0 });
      o.visible = true;
      if (g?.isInstancedBufferGeometry && !g.instanceCount) g.instanceCount = 1;
    });
    const world = scene.children.filter((o) => !layers.has(o) && o.visible);
    for (const o of world) o.visible = false;
    renderer.render(scene, camera);
    for (const o of world) o.visible = true;
    if (late.children.length) { renderer.setRenderTarget(post.late); renderer.render(late, camera); }
    for (const h of hidden) { h.o.visible = h.visible; if (h.g?.isInstancedBufferGeometry) h.g.instanceCount = h.count; }
    for (const g of [plain, copies.geometry, ...folk.geometries]) g.dispose();
    lastLan.setX(Infinity);
  }

  // ---------- size, quality, context loss ----------
  function resize(w: number, h: number): void {
    if (w === keep.width && h === keep.height) return;
    keep.width = w;
    keep.height = h;
    dirtyScatter = true; // new area revealed at the sides
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    post.resize(w, h, quality);
  }
  function setQuality(q: Quality | Level): void {
    quality = typeof q === 'string' ? QUALITY[q] : q;
    U.uDetail.value = quality.detail;
    sun.resize(quality.sunSize);
    lantern.resize(quality.lanternSize);
    for (const m of [...Object.values(M), ...seeing(), ...waters]) if (m.defines && 'SOFT' in m.defines && m.defines.SOFT !== soft()) { m.defines.SOFT = soft(); m.needsUpdate = true; }
    dirtyScatter = true;
    post.resize(keep.width, keep.height, quality);
    warmed = false;
  }
  function build(): void {
    ({ paint, env, post } = keep.drawn ??= { paint: makePaint(renderer, Math.min(4, renderer.capabilities.getMaxAnisotropy()), start.paint), env: makeEnvironment(renderer), post: makePost(renderer, keep.links) });
    U.tPaint.value = paint.paint;
    U.tBump.value = paint.bump;
    U.tNoise.value = paint.noise;
    U.tEnv.value = env.texture;
    envWarm = -1;
    lastLan.setX(Infinity);
    setQuality(quality);
  }
  // Three re-uploads meshes and placement itself; everything drawn at start and shadow maps we build ourselves.
  let lost = false;
  const free = (): void => { for (const x of [bones.texture, ...disposables, ...Object.values(M), ...seeing(), spark, foot, feet.geometry, sunStill, lanStill, sunInst, lanInst, sunSkin, lanSkin, ...(line ? [line] : [])]) x.dispose(); };
  // Free right on loss: after restore old objects belong to a dead context and deleting them complains.
  const onLost = (e: Event): void => { e.preventDefault(); lost = true; free(); freeLayers(); for (const x of [paint, env, post, sun, lantern, ...keep.pins.values()]) x.dispose(); keep.drawn = undefined; keep.pins.clear(); };
  const onRestored = (): void => {
    build();
    lost = false;
  };
  canvas.addEventListener('webglcontextlost', onLost);
  canvas.addEventListener('webglcontextrestored', onRestored);
  const pixel = new Uint8Array(4), gl = renderer.getContext();

  setWarm(0);
  build();
  return {
    /** Shared values: light, time, fog, depth. Put into your layer's uniforms as is: { ...view.shared, own }. */
    shared: U as Record<string, THREE.IUniform>,
    renderer, canvas, look, addLayer, addStatic, addScatter, addGround, addCrowd, removeCrowd, addFx, addSparks, setWarm, setOutline, setFog, setPanes, setWind, setLantern, resize, setQuality,
    setLamps(l: Lamp[]): void { allLamps = l; },
    /** Currently transparent obstacles: camera's fader.list. List is read every frame, no copy kept. */
    setFade(list: readonly Fade[]): void { fades = list; },
    setPush(at: THREE.Vector3, radius: number): void { U.uPush.value.set(at.x, at.y, at.z, radius); },
    render(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, dt = 0): void {
      if (lost) return;
      time += dt;
      render(camera, focus, dt);
    },
    /** Waits for the GPU to finish drawing: reading a pixel won't return earlier. */
    sync(): void { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); renderer.resetState(); },
    /** "Auto": a few dozen frames per quality, picks and applies the best smooth one. Call in menu, not combat. */
    async auto(draw: () => void): ReturnType<typeof chooseLevel> {
      const sync = this.sync;
      const r = await chooseLevel(async (l) => {
        setQuality(l);
        for (let i = 0; i < 6; i++) draw();
        sync();
        await new Promise((ok) => setTimeout(ok));
        const t0 = performance.now(), n = 24;
        let done = 0;
        while (done < n && performance.now() - t0 < 900) { draw(); draw(); draw(); sync(); done += 3; }
        return ((performance.now() - t0) / done) * FIGHT;
      });
      setQuality(r.level);
      return r;
    },
    get quality(): Quality { return quality; },
    /** Canvas already drawn on: its size fits the new place too. */
    get sized(): boolean { return keep.width > 1; },
    get lost(): boolean { return lost; },
    get sunRebuilds(): number { return sun.rebuilds; },
    touchShadows(): void { sun.touch(); lastLan.setX(Infinity); },
    /** Compile all materials ahead, under the loading screen. Not called: the first frame does it. */
    prepare,
    stats(): Stats { const c = post.cost(); return { ...count, fullscreen: c.fullscreen, passes: c.passes, postTaps: c.taps }; },
    dispose(): void {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      free();
      renderer.setRenderTarget(null);
      renderer.renderLists.dispose();
      if (!lost) return;
      renderer.dispose();
      kept.delete(canvas);
    },
  };
}
export type View = ReturnType<typeof createView>;
