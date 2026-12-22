// Рендер мира. Снаружи: createView, наполнение, render(). Устройство описано в docs/RENDER.md.
import * as THREE from 'three';
import * as SRC from './glsl.ts';
import type { Group, Model } from './model.ts';
import { makeEnvironment, makePaint, materialTable, type Paint } from './paint.ts';
import { makePost } from './post.ts';
import { chooseLevel, QUALITY, type Level, type Quality } from './quality.ts';
import { LanternShadow, SunShadow } from './shadows.ts';
import { Batch, bound, CHUNK_SCALE, geometryOf, ITEM, mergeStatic, ScatterField, type Placement, type Scatter } from './world.ts';
import { BoneTexture, Crowd } from './crowd.ts';
import { skyLight, type Mood } from './mood.ts';

export type { Placement, Scatter, Mood };
export type Lamp = { at: [number, number, number]; color: THREE.ColorRepresentation; power: number; range: number; /** не светит круче вниз, чем это: 0 везде, 0.25 только в стороны */ under?: number };
export type Kind = 'hero' | 'mob';
export type Stats = { calls: number; triangles: number; shadowCalls: number; shadowTriangles: number; cpu: number; fullscreen: number; passes: number; postTaps: number };
export type FxMesh = { positions: Float32Array; colors: Float32Array; index: Uint32Array };

/** Кто умеет становиться прозрачным: кусок с предметами или поле копий. */
type Host = { fade: (on: boolean) => void; add?: (row: number) => void };
type Spot = { x: number; z: number; row: number; host: Host };
export type Fade = { id: number; opacity: number };
type Field = { field: ScatterField; batches: Batch[]; shadow?: Batch; near?: Batch };
type Meshed = THREE.Mesh<THREE.BufferGeometry, THREE.RawShaderMaterial>;

export function createView(canvas: HTMLCanvasElement, start: { quality: Quality | Level; cold: Mood; warm: Mood }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  renderer.info.autoReset = false;
  renderer.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || a.z - b.z);
  let quality: Quality = typeof start.quality === 'string' ? QUALITY[start.quality] : start.quality;
  let width = 1, height = 1;
  const scene = new THREE.Scene(), still = new THREE.Scene(), live = new THREE.Scene(), around = new THREE.Scene();
  for (const s of [scene, still, live, around]) s.matrixWorldAutoUpdate = false;
  const bones = new BoneTexture(), sun = new SunShadow(), lantern = new LanternShadow();
  let paint: Paint, env: ReturnType<typeof makeEnvironment>, post: ReturnType<typeof makePost>;

  const v3 = (): THREE.IUniform<THREE.Vector3> => ({ value: new THREE.Vector3() });
  const U = {
    uTime: { value: 0 }, uWarm: { value: 0 }, uEye: v3(), uSunDir: v3(), uSunCol: v3(), uGaze: v3(), uFill: v3(), uShade: { value: 1 }, uAmb: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) },
    uLan: { value: new THREE.Vector4(0, -99, 0, 16) }, uLanCol: v3(), uLampPos: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLampCol: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) }, uLamps: { value: 0 },
    uFogCol: v3(), uFog: { value: 0 }, uSunMat: { value: sun.matrix }, tSun: sun.map, tLan: lantern.map, uTexel: sun.texel, uLanSize: lantern.size,
    tPaint: { value: null as THREE.Texture | null }, tBump: { value: null as THREE.Texture | null }, tNoise: { value: null as THREE.Texture | null }, tEnv: { value: null as THREE.Texture | null }, uEnv: { value: 0.3 },
    uMat: { value: materialTable() }, uDetail: { value: 20 }, uGlow: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) }, uSoil: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uFade: { value: Array.from({ length: SRC.MAX_FADES }, () => new THREE.Vector4()) }, uFades: { value: 0 },
    tBones: { value: bones.texture }, uPush: { value: new THREE.Vector4(0, -99, 0, 0) },
  };
  const soft = (): string => String(quality.sunTaps > 1); // строкой: false Three выбросил бы из define
  const material = (vertexShader: string, fragmentShader: string, defines: Record<string, unknown> = {}, o: THREE.ShaderMaterialParameters = {}, own: Record<string, THREE.IUniform> = {}): THREE.RawShaderMaterial =>
    new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, defines: { SOFT: soft(), ...defines }, uniforms: { ...U, ...own }, ...o });
  const rim = { hero: { uRim: { value: new THREE.Vector4() } }, mob: { uRim: { value: new THREE.Vector4() } }, none: { uRim: { value: new THREE.Vector4() } } };
  const twoSided = { side: THREE.DoubleSide }, glassy = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  // Прозрачная преграда: сначала её глубина, потом цвет ближней поверхности. Без discard: он отключает на Apple отсечение скрытого.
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
  const M = {
    solid: material(SRC.SOLID_VS, SRC.SOLID_FS, {}, {}, rim.none),
    solidInst: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1 }, {}, rim.none),
    hero: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, SKIN: 1, CHAR: 1, HERO: 1 }, twoSided, rim.hero),
    mob: material(SRC.SOLID_VS, SRC.SOLID_FS, { INST: 1, SKIN: 1, CHAR: 1 }, {}, rim.mob),
    leaf: material(SRC.LEAF_VS, SRC.LEAF_FS, { INST: 1, SWAY: 1 }, twoSided),
    ground: material(SRC.GROUND_VS, SRC.GROUND_FS),
    water: material(SRC.GROUND_VS, SRC.WATER_FS, {}, { transparent: true, depthWrite: false }),
    glass: material(SRC.SOLID_VS, SRC.GLASS_FS, { FADE: 3 }, glassy),
    glassLive: material(SRC.SOLID_VS, SRC.GLASS_FS, { INST: 1, SKIN: 1 }, glassy),
    fx: new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'in vec3 position;in vec4 rgba;out vec3 c;uniform mat4 projectionMatrix,viewMatrix;void main(){c=rgba.rgb*rgba.a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'precision highp float;in vec3 c;out vec4 o;void main(){o=vec4(c,1.);}' }),
  };
  const spark = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'in vec3 position,iCol;in vec4 iPos;out vec3 c;out vec2 q;uniform mat4 projectionMatrix,viewMatrix;void main(){c=iCol;q=position.xy;vec4 p=viewMatrix*vec4(iPos.xyz,1.);p.xy+=q*iPos.w;p.z+=.05;gl_Position=projectionMatrix*p;}', fragmentShader: 'precision highp float;in vec3 c;in vec2 q;out vec4 o;void main(){o=vec4(c*pow(max(1.-length(q),0.),2.2),1.);}' });
  const shadowMaterial = (defines: Record<string, unknown>, side: THREE.Side = THREE.DoubleSide): [THREE.RawShaderMaterial, THREE.RawShaderMaterial] => [
    material(SRC.SUN_SHADOW_VS, SRC.DEPTH_FS, defines, { side, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 2 }),
    material(SRC.LAN_SHADOW_VS, SRC.LAN_SHADOW_FS, defines, { side, colorWrite: false }),
  ];
  const [sunStill, lanStill] = shadowMaterial({}), [sunInst, lanInst] = shadowMaterial({ INST: 1 }), [sunSkin, lanSkin] = shadowMaterial({ INST: 1, SKIN: 1 });

  const mesh = (to: THREE.Scene, g: THREE.BufferGeometry, m: THREE.RawShaderMaterial, culled = true, order = 0): Meshed => {
    g.boundingSphere ??= new THREE.Sphere(); // копии и частицы отсекаем сами, Three считать границы незачем
    const o = new THREE.Mesh(g, m);
    o.frustumCulled = culled;
    o.renderOrder = order;
    o.matrixAutoUpdate = false;
    to.add(o);
    return o;
  };

  // ---------- наполнение ----------
  const chunks: { meshes: Meshed[]; lan?: Meshed; box: THREE.Box3; far: number }[] = [];
  const fields: Field[] = [];
  const crowds: { crowd: Crowd; meshes: Meshed[] }[] = [];
  const disposables: { dispose: () => void }[] = [];
  const spots = new Map<number, Spot[]>(), thinned = new Set<Host>();
  let fades: readonly Fade[] = [];
  const mark = (id: number, s: Spot): void => { const l = spots.get(id); if (l) l.push(s); else spots.set(id, [s]); };
  /** Пара прозрачных сеток: после земли и воды, до стекла и огней. */
  const ghosts = (g: THREE.BufferGeometry, kind: keyof typeof see, culled: boolean): Meshed[] => [mesh(scene, g, see[kind].depth, culled, 5.2), mesh(scene, g, see[kind].ghost, culled, 5.4)];
  const soil: { mesh: Meshed; box: THREE.Box3; from: number; until: number }[] = [];

  function addStatic(list: Placement[]): void {
    for (const c of mergeStatic(list)) {
      disposables.push(c.geometry);
      const at = (o: Meshed): Meshed => { o.position.copy(c.origin); o.scale.setScalar(CHUNK_SCALE); o.updateMatrix(); o.matrixWorld.copy(o.matrix); return o; };
      const box = c.geometry.boundingBox!.clone();
      box.min.multiplyScalar(CHUNK_SCALE).add(c.origin);
      box.max.multiplyScalar(CHUNK_SCALE).add(c.origin);
      if (c.kind === 'glass') { chunks.push({ meshes: [at(mesh(scene, c.geometry, M.glass, true, 6))], box, far: c.far }); continue; }
      at(mesh(still, c.geometry, sunStill));
      const main = at(mesh(scene, c.geometry, M.solid, true, 1));
      if (c.marks.length) {
        const pair = ghosts(c.geometry, 'solid', true).map(at);
        const host: Host = { fade(on) { main.material = on ? see.solid.cut : M.solid; for (const o of pair) o.visible = on && main.visible; } };
        host.fade(false);
        for (const m of c.marks) mark(m.id, { x: m.x, z: m.z, row: -1, host });
      }
      chunks.push({ meshes: [main], lan: c.far < Infinity ? undefined : at(mesh(around, c.geometry, lanStill, false)), box, far: c.far });
    }
    sun.touch();
  }

  function addScatter(s: Scatter, kind: 'leaf' | 'solid' = 'leaf'): void {
    const field = new ScatterField(s);
    if (!field.count) return;
    const bases = s.lods.map((l) => geometryOf(l.group));
    const own: Meshed[] = [], name = kind === 'leaf' ? 'leaf' : 'solidInst';
    const batch = (g: THREE.BufferGeometry, to: THREE.Scene, m: THREE.RawShaderMaterial, order = 0): Batch => {
      const b = new Batch(g, field.count);
      disposables.push(b.geometry);
      const o = mesh(to, b.geometry, m, false, order);
      if (to === scene) own.push(o);
      return b;
    };
    const f: Field = { field, batches: bases.map((g) => batch(g, scene, M[name], s.grass ? 3 : 2)) };
    if (s.ids) {
      const few = bases.map((g) => { const b = new Batch(g, SRC.MAX_FADES); disposables.push(b.geometry); return { b, pair: ghosts(b.geometry, name, false) }; });
      const host: Host = {
        fade(on) {
          for (const o of own) o.material = on ? see[name].cut : M[name];
          for (const { b, pair } of few) { if (on) b.flush(); for (const o of pair) o.visible = on && b.count > 0; if (!on) b.count = 0; }
        },
        add(row) {
          const p = s.items, a = row * ITEM, e = U.uEye.value, d = Math.hypot(p[a] - e.x, p[a + 1] - e.y, p[a + 2] - e.z);
          const lod = s.lods.findIndex((l) => d < l.until * (l.until < 90 ? quality.lod : 1));
          if (lod >= 0) few[lod].b.put(p, row);
        },
      };
      host.fade(false);
      for (let i = 0; i < field.count; i++) if (s.ids[i] >= 0) mark(s.ids[i], { x: s.items[i * ITEM], z: s.items[i * ITEM + 2], row: i, host });
    }
    if (s.shadow) {
      // в тень идёт средний уровень: силуэт тот же, вершин вчетверо меньше
      const g = bases[Math.min(1, bases.length - 1)];
      f.shadow = batch(g, still, sunInst);
      f.near = batch(g, around, lanInst);
    }
    fields.push(f);
    dirtyScatter = true;
    sun.touch();
  }

  /** Земля и вода: сетки в мировых метрах, см. docs/RENDER.md. */
  function addGround(lods: { group: Group; until: number }[], o: { at?: [number, number, number]; scale?: number; water?: boolean } = {}): void {
    let from = 0;
    for (const { group, until } of lods) {
      const geometry = geometryOf(group);
      bound(geometry);
      disposables.push(geometry);
      const m = mesh(scene, geometry, o.water ? M.water : M.ground, true, o.water ? 5 : 4);
      m.position.set(...(o.at ?? [0, 0, 0]));
      m.scale.setScalar(o.scale ?? 1);
      m.updateMatrix();
      m.matrixWorld.copy(m.matrix);
      soil.push({ mesh: m, box: geometry.boundingBox!.clone().applyMatrix4(m.matrix), from, until });
      from = until;
    }
  }

  /** Искры и светлячки одним вызовом: x, y, z, радиус и цвет, умноженный на яркость. */
  function addSparks(at: Float32Array, color: Float32Array): THREE.InstancedBufferGeometry {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)).setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iPos', new THREE.InstancedBufferAttribute(at, 4)).setAttribute('iCol', new THREE.InstancedBufferAttribute(color, 3));
    g.instanceCount = at.length / 4;
    disposables.push(g);
    mesh(scene, g, spark, false, 8);
    return g;
  }

  function addCrowd(model: Model, kind: Kind, capacity: number): Crowd {
    const lod = model.lods[0], parts: [Group, 'solid' | 'glass'][] = [];
    if (lod.solid) parts.push([lod.solid, 'solid']);
    if (lod.glass) parts.push([lod.glass, 'glass']);
    const crowd = new Crowd(parts.map(([g]) => geometryOf(g)), bones, model.radius, capacity), meshes: Meshed[] = [];
    crowd.geometries.forEach((g, i) => {
      disposables.push(g);
      if (parts[i][1] === 'glass') { meshes.push(mesh(scene, g, M.glassLive, false, 6)); return; }
      meshes.push(mesh(scene, g, M[kind], false, 0), mesh(live, g, sunSkin, false), mesh(around, g, lanSkin, false));
    });
    crowds.push({ crowd, meshes });
    return crowd;
  }

  /** Светящиеся сетки в мировых координатах; цвет уже умножен на яркость. */
  function addFx(f: FxMesh): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(f.positions, 3)).setAttribute('rgba', new THREE.BufferAttribute(f.colors, 4)).setIndex(new THREE.BufferAttribute(f.index, 1));
    disposables.push(g);
    mesh(scene, g, M.fx, false, 7);
    return g;
  }

  // ---------- свет ----------
  let warm = 0, envWarm = -1;
  const look = { focus: [18, 6.5, 0.336, 3.7] as [number, number, number, number], grade: new THREE.Vector3(1, 1, 1), exposure: 1, bloom: 0.38 };
  let allLamps: Lamp[] = [];
  const mixV = (out: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3): THREE.Vector3 => out.lerpVectors(a, b, warm);
  const L = [start.cold, start.warm].map(skyLight);
  function setWarm(w: number): void {
    warm = Math.min(1, Math.max(0, w));
    const [a, b] = L, mix = (k: 'fog' | 'exposure' | 'env' | 'shade'): number => a[k] + (b[k] - a[k]) * warm;
    U.uWarm.value = warm;
    U.uFog.value = mix('fog');
    U.uEnv.value = mix('env');
    U.uShade.value = mix('shade');
    look.exposure = mix('exposure');
    for (const [to, k] of [[U.uSunCol, 'sun'], [U.uFogCol, 'haze'], [U.uFill, 'fill']] as const) mixV(to.value, a[k], b[k]);
    mixV(U.uSunDir.value, a.dir, b.dir).normalize();
    mixV(look.grade, a.grade, b.grade);
    for (const k of ['ambient', 'glow', 'soil'] as const) (k === 'ambient' ? U.uAmb : k === 'glow' ? U.uGlow : U.uSoil).value.forEach((v, i) => mixV(v, a[k][i], b[k][i]));
    for (const k of ['hero', 'mob'] as const) rim[k].uRim.value.lerpVectors(a.rim[k], b.rim[k], warm);
  }
  function setLantern(at: THREE.Vector3, color: THREE.ColorRepresentation, power: number, range: number): void {
    U.uLan.value.set(at.x, at.y, at.z, range);
    const c = new THREE.Color(color);
    U.uLanCol.value.set(c.r, c.g, c.b).multiplyScalar(power / Math.PI);
  }
  const lampColor = new THREE.Color();
  function pickLamps(focus: THREE.Vector3): void {
    const near = allLamps.map((l) => ({ l, d: Math.hypot(l.at[0] - focus.x, l.at[1] - focus.y, l.at[2] - focus.z) - l.range })).sort((a, b) => a.d - b.d).slice(0, quality.lamps);
    U.uLamps.value = near.length;
    near.forEach(({ l }, i) => {
      U.uLampPos.value[i].set(...l.at, l.range);
      lampColor.set(l.color).multiplyScalar(l.power / Math.PI);
      U.uLampCol.value[i].set(lampColor.r, lampColor.g, lampColor.b, l.under ? l.under : -1);
    });
  }

  // ---------- кадр ----------
  const frustum = new THREE.Frustum(), wide = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), reach = new THREE.Sphere();
  const lastEye = new THREE.Vector3(Infinity), lastTurn = new THREE.Quaternion(), lastLan = new THREE.Vector3(Infinity);
  let dirtyScatter = true, time = 0;
  const count: Stats = { calls: 0, triangles: 0, shadowCalls: 0, shadowTriangles: 0, cpu: 0, fullscreen: 0, passes: 0, postTaps: 0 };
  /** Запас к пирамиде вида, чтобы не собирать траву заново каждый кадр, метры. */
  const SLACK = 0.6;

  function refill(camera: THREE.PerspectiveCamera): void {
    const turned = camera.quaternion.angleTo(lastTurn) > 0.002;
    if (!dirtyScatter && !turned && camera.position.distanceTo(lastEye) < SLACK) return;
    dirtyScatter = false;
    lastEye.copy(camera.position);
    lastTurn.copy(camera.quaternion);
    wide.copy(frustum);
    for (const p of wide.planes) p.constant += SLACK;
    for (const f of fields) {
      const s = f.field.source, until = s.lods.map((l) => l.until * (l.until < 90 ? quality.lod : 1));
      if (s.grass) { const cut = until.length - 1; for (let i = 0; i < cut; i++) until[i] = Math.min(until[i], quality.grass); }
      f.field.fill(f.batches, until, (b) => wide.intersectsBox(b), camera.position);
    }
  }

  function applyFades(): void {
    for (const h of thinned) h.fade(false);
    thinned.clear();
    let n = 0;
    for (const f of fades) {
      if (f.opacity >= 1) continue;
      for (const s of spots.get(f.id) ?? []) {
        if (n >= SRC.MAX_FADES) break;
        U.uFade.value[n++].set(s.x, s.z, f.opacity, 0);
        s.host.add?.(s.row);
        thinned.add(s.host);
      }
    }
    U.uFades.value = n;
    for (const h of thinned) h.fade(true);
  }

  function render(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, out: THREE.WebGLRenderTarget | null = null): void {
    const t0 = performance.now(), info = renderer.info;
    info.reset();
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    U.uEye.value.copy(camera.position);
    camera.getWorldDirection(U.uGaze.value);
    U.uTime.value = time;
    if (Math.abs(envWarm - warm) > 0.04 || (envWarm !== warm && (warm === 0 || warm === 1))) env.update((envWarm = warm));
    pickLamps(focus);
    refill(camera);
    for (const c of chunks) for (const m of c.meshes) m.visible = c.box.distanceToPoint(camera.position) < c.far * quality.lod;
    applyFades();
    for (const s of soil) { const d = s.box.distanceToPoint(camera.position); s.mesh.visible = d >= s.from * quality.lod && d < s.until * quality.lod; }
    for (const c of crowds) c.crowd.update((p, r) => { ball.center.copy(p); ball.radius = r; return frustum.intersectsSphere(ball); });
    bones.texture.needsUpdate = true;

    sun.update(renderer, focus, U.uSunDir.value, still, live, (c) => {
      const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse));
      for (const s of fields) s.shadow && s.field.fill([s.shadow], [Infinity], (b) => f.intersectsBox(b), focus);
    });
    U.uTexel.value.y = quality.lanternSize ? 1 / (quality.lanternSize * 3) : 0;
    if (quality.lanternSize && U.uLanCol.value.x > 0) {
      const l = U.uLan.value;
      reach.set(ball.center.set(l.x, l.y, l.z), Math.min(l.w, 7));
      for (const c of chunks) if (c.lan) c.lan.visible = c.box.intersectsSphere(reach);
      if (lastLan.distanceTo(reach.center) > 0.7) {
        lastLan.copy(reach.center);
        for (const s of fields) s.near?.geometry && s.field.fill([s.near], [8], (b) => b.intersectsSphere(reach), reach.center);
      }
      lantern.update(renderer, around);
    } else lantern.clear(renderer);
    count.shadowCalls = info.render.calls;
    count.shadowTriangles = info.render.triangles;

    renderer.setClearColor(haze.setRGB(U.uFogCol.value.x, U.uFogCol.value.y, U.uFogCol.value.z), 1);
    renderer.setRenderTarget(post.target);
    if (!warmed) { warmed = true; renderer.compile(rehearsal, camera); } // иначе первая же ель перед героем дёрнет кадр
    renderer.render(scene, camera);
    count.triangles = info.render.triangles - count.shadowTriangles;
    post.finish(camera, look, out);
    count.calls = info.render.calls;
    count.cpu = performance.now() - t0;
  }
  const haze = new THREE.Color(), rehearsal = new THREE.Scene(), blank = new THREE.BufferGeometry();
  for (const s of Object.values(see)) for (const m of [s.cut, s.ghost]) rehearsal.add(new THREE.Mesh(blank, m));
  let warmed = false;

  // ---------- размер, качество, потеря контекста ----------
  function resize(w: number, h: number): void {
    width = w;
    height = h;
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    post.resize(w, h, quality);
  }
  function setQuality(q: Quality | Level): void {
    quality = typeof q === 'string' ? QUALITY[q] : q;
    U.uDetail.value = quality.detail;
    sun.resize(quality.sunSize);
    lantern.resize(quality.lanternSize);
    for (const m of [...Object.values(M), ...Object.values(see).flatMap((x) => Object.values(x))]) if (m.defines && 'SOFT' in m.defines && m.defines.SOFT !== soft()) { m.defines.SOFT = soft(); m.needsUpdate = true; }
    dirtyScatter = true;
    post.resize(width, height, quality);
    warmed = false;
  }
  function build(): void {
    paint = makePaint(renderer, Math.min(4, renderer.capabilities.getMaxAnisotropy()));
    env = makeEnvironment(renderer);
    post = makePost(renderer);
    U.tPaint.value = paint.paint;
    U.tBump.value = paint.bump;
    U.tNoise.value = paint.noise;
    U.tEnv.value = env.texture;
    envWarm = -1;
    lastLan.setX(Infinity);
    setQuality(quality);
  }
  // Сетки и расстановку Three зальёт заново сам, а всё нарисованное на старте и карты теней строим сами.
  let lost = false;
  const free = (): void => { for (const x of [paint, env, post, sun, lantern, bones.texture, ...disposables, ...Object.values(M), ...Object.values(see).flatMap((x) => Object.values(x)), spark, sunStill, lanStill, sunInst, lanInst, sunSkin, lanSkin]) x.dispose(); };
  // Освобождаем сразу при потере: после возврата старые объекты принадлежат мёртвому контексту, и их удаление ругается.
  const onLost = (e: Event): void => { e.preventDefault(); lost = true; free(); };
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
    renderer, canvas, look, addStatic, addScatter, addGround, addCrowd, addFx, addSparks, setWarm, setLantern, resize, setQuality,
    setLamps(l: Lamp[]): void { allLamps = l; },
    /** Прозрачные сейчас преграды: fader.list камеры. Список читается каждый кадр, копию не держим. */
    setFade(list: readonly Fade[]): void { fades = list; },
    setPush(at: THREE.Vector3, radius: number): void { U.uPush.value.set(at.x, at.y, at.z, radius); },
    render(camera: THREE.PerspectiveCamera, focus: THREE.Vector3, dt = 0): void {
      if (lost) return;
      time += dt;
      render(camera, focus);
    },
    /** Ждёт, пока видеокарта дорисует: чтение пикселя не вернётся раньше. */
    sync(): void { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); renderer.resetState(); },
    /** «Авто»: по три десятка кадров на качество, выбирает и включает лучшее гладкое. Звать в меню, не в бою. */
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
        return (performance.now() - t0) / done;
      });
      setQuality(r.level);
      return r;
    },
    get quality(): Quality { return quality; },
    get lost(): boolean { return lost; },
    get sunRebuilds(): number { return sun.rebuilds; },
    touchShadows(): void { sun.touch(); },
    stats(): Stats { const c = post.cost(); return { ...count, fullscreen: c.fullscreen, passes: c.passes, postTaps: c.taps }; },
    dispose(): void {
      canvas.removeEventListener('webglcontextlost', onLost);
      canvas.removeEventListener('webglcontextrestored', onRestored);
      free();
      renderer.dispose();
    },
  };
}
export type View = ReturnType<typeof createView>;
