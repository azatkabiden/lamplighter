// Движок эффектов: семь слоёв, семь вызовов отрисовки. Что рисовать, решают книги и index.ts.
import * as THREE from 'three';
import type { Lamp, View } from '../render/index.ts';
import { ATLAS, GLYPHS, GRAIN, paintAtlas, paintGrain, SHAPE, type Shape } from './atlas.ts';
import * as SRC from './glsl.ts';
import { fillInks, INK, INK_NAMES, lampColor, type Ink, type Scheme } from './inks.ts';
import { Layer, Ring } from './layer.ts';
import type { Effect, Glow, Mark, Puff, Ray, RayStyle, Slash } from './look.ts';

/** Где и как сыграть. Объект один на всех: engine.at(x, z) возвращает его чистым. */
export interface Place { x: number; y: number; z: number; face: number; r: number; arc: number; tx: number; ty: number; tz: number; /** Якорь хозяина, −1 нет. */ anchor: number; dir: 1 | -1; scale: number; /** Пол под ногами: на нём кольца и гарь. */ floor: number; /** Через сколько секунд начать. */ wait: number }
export interface Tuning { density: number; calm: boolean; still: boolean; scheme: Scheme }

const RAY: Record<RayStyle, number> = { beam: 0, bolt: 1, thread: 2, pillar: 3, god: 4, rope: 5, tail: 6 };
const SLASH = { arc: 0, thrust: 1, chop: 2 };
const TAU = Math.PI * 2, LIVE = 512, LAMPS = 6;
export const MAX_PUFFS = 5000;
/** Точек клинка в ленте и промежутков между двумя точками. */
const POINTS = 20, SMOOTH = 3, RIBBONS = 6;

type Mesh = THREE.Mesh<THREE.InstancedBufferGeometry | THREE.BufferGeometry, THREE.RawShaderMaterial>;
type Slot = { layer: Layer | Ring; buffer: THREE.InstancedInterleavedBuffer; mesh: Mesh; range: { start: number; count: number } };
export type Ribbon = { ink: number; life: number; on: boolean; n: number; readonly p: Float32Array; readonly t: Float64Array };

export function createEngine(view: View) {
  const tuning: Tuning = { density: 1, calm: false, still: false, scheme: 'plain' };
  const puffs = new Ring(MAX_PUFFS, LIVE, 20), marks = new Layer(192, 16), zones = new Layer(96, 16), slashes = new Layer(64, 16), rays = new Layer(128, 12), digits = new Layer(256, 12);
  let now = 0, seed = 1;
  /** Своя случайность: снимки повторяются, а игру она не трогает. */
  const rnd = (): number => { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; };
  const span = (a: number, b: number): number => a + (b - a) * rnd();

  // ---------- видеокарта ----------
  const texture = (data: Uint8Array, size: number, wrap: THREE.Wrapping): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  const atlas = texture(paintAtlas(), ATLAS, THREE.ClampToEdgeWrapping), grain = texture(paintGrain(), GRAIN, THREE.RepeatWrapping), numerals = drawDigits();
  const hot = new Float32Array(INK_NAMES.length * 4), cool = new Float32Array(INK_NAMES.length * 4), anchors = new Float32Array(SRC.ANCHORS * 4);
  const uniforms = {
    uTime: { value: 0 }, uLit: { value: 1 }, uCalm: { value: 0 }, uEye: { value: new THREE.Vector3() },
    uHot: { value: hot }, uCool: { value: cool }, uAnchor: { value: anchors }, tAtlas: { value: atlas }, tGrain: { value: grain }, tDigits: { value: numerals },
  };
  fillInks(hot, cool, 'plain');
  const meshes: Mesh[] = [], owned: { dispose(): void }[] = [atlas, grain, numerals];
  const material = (vertexShader: string, fragmentShader: string, o: THREE.ShaderMaterialParameters = {}): THREE.RawShaderMaterial => {
    const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...o });
    owned.push(m);
    return m;
  };
  const add = (g: THREE.BufferGeometry, m: THREE.RawShaderMaterial, order: number): Mesh => {
    const o = new THREE.Mesh(g, m) as Mesh;
    g.boundingSphere = new THREE.Sphere(undefined, Infinity);
    o.frustumCulled = false; o.renderOrder = order; o.matrixAutoUpdate = false;
    meshes.push(o); owned.push(g);
    return o;
  };
  const quad = { p: new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), i: new Uint16Array([0, 1, 2, 0, 2, 3]) }, strip = makeStrip(64);
  const slot = (layer: Layer | Ring, shape: { p: Float32Array; i: Uint16Array }, vs: string, fs: string, order: number, o?: THREE.ShaderMaterialParameters): Slot => {
    const g = new THREE.InstancedBufferGeometry(), buffer = new THREE.InstancedInterleavedBuffer(layer.data, layer.stride);
    buffer.setUsage(THREE.DynamicDrawUsage);
    if (layer instanceof Ring) buffer.onUpload(() => layer.sent());
    g.setAttribute('position', new THREE.BufferAttribute(shape.p, 3)).setIndex(new THREE.BufferAttribute(shape.i, 1));
    for (let i = 0; i < layer.stride / 4; i++) g.setAttribute('i' + 'ABCDE'[i], new THREE.InterleavedBufferAttribute(buffer, 4, i * 4));
    g.instanceCount = 0;
    return { layer, buffer, mesh: add(g, material(vs, fs, o), order), range: { start: 0, count: 0 } };
  };
  // Порядок рендера: 4 земля, 5 вода, 6 стекло, 8 светлячки.
  const slots = [
    slot(marks, quad, SRC.MARK_VS, SRC.MARK_FS, 5.1), slot(zones, strip, SRC.ZONE_VS, SRC.ZONE_FS, 5.15), slot(slashes, strip, SRC.SLASH_VS, SRC.SLASH_FS, 7.1),
    slot(rays, strip, SRC.RAY_VS, SRC.RAY_FS, 7.2), slot(puffs, quad, SRC.PUFF_VS, SRC.PUFF_FS, 7.5), slot(digits, quad, SRC.DIGIT_VS, SRC.DIGIT_FS, 9, { depthTest: false }),
  ];

  // ---------- ленты ----------
  const ROW = (POINTS - 1) * SMOOTH + 1, ribbonPos = new Float32Array(RIBBONS * ROW * 6), ribbonInfo = new Float32Array(RIBBONS * ROW * 8), ribbonIndex = new Uint16Array(RIBBONS * (ROW - 1) * 6);
  const ribbons: Ribbon[] = Array.from({ length: RIBBONS }, () => ({ ink: 0, life: 0.2, on: false, n: 0, p: new Float32Array(POINTS * 6), t: new Float64Array(POINTS) }));
  const ribbonGeometry = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(ribbonPos, 3).setUsage(THREE.DynamicDrawUsage), aInfo = new THREE.BufferAttribute(ribbonInfo, 4).setUsage(THREE.DynamicDrawUsage);
  for (let q = 0, i = 0; q < RIBBONS * (ROW - 1); q++, i += 6) ribbonIndex.set([q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 1, q * 2 + 3, q * 2 + 2], i);
  ribbonGeometry.setAttribute('position', aPos).setAttribute('aInfo', aInfo).setIndex(new THREE.BufferAttribute(ribbonIndex, 1));
  const ribbonMesh = add(ribbonGeometry, material(SRC.RIBBON_VS, SRC.SLASH_FS), 7.15);
  const curve = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function weave(): void {
    let row = 0;
    for (const r of ribbons) {
      let keep = 0;
      while (keep < r.n && now - r.t[keep] > r.life) keep++;
      if (keep) { r.p.copyWithin(0, keep * 6, r.n * 6); r.t.copyWithin(0, keep, r.n); r.n -= keep; }
      if (r.n < 2) continue;
      const total = (r.n - 1) * SMOOTH + 1;
      for (let i = 0; i < ROW; i++) {
        // Лишние строки сжаты в последнюю точку: вырожденные треугольники ничего не стоят.
        const f = Math.min(i, total - 1) / SMOOTH, k = Math.min(r.n - 2, Math.floor(f)), t = f - k, a = Math.max(0, k - 1) * 6, b = k * 6, c = b + 6, d = Math.min(r.n - 1, k + 2) * 6;
        for (let j = 0; j < 6; j++) ribbonPos[row * 6 + j] = curve(r.p[a + j], r.p[b + j], r.p[c + j], r.p[d + j], t);
        const age = (now - (r.t[k] + (r.t[k + 1] - r.t[k]) * t)) / r.life, o = row * 8;
        ribbonInfo[o] = ribbonInfo[o + 4] = Math.min(i, total - 1) / (total - 1); ribbonInfo[o + 1] = 0; ribbonInfo[o + 5] = 1;
        ribbonInfo[o + 2] = ribbonInfo[o + 6] = r.ink; ribbonInfo[o + 3] = ribbonInfo[o + 7] = Math.max(0, 1 - age);
        row++;
      }
    }
    ribbonMesh.visible = row > 0;
    ribbonGeometry.setDrawRange(0, Math.max(0, (row - 1) * 6));
    // Между лентами полоса не тянется: её четырёхугольник сжимаем.
    aPos.needsUpdate = aInfo.needsUpdate = row > 0;
  }
  for (let i = 1; i < RIBBONS; i++) ribbonIndex.fill(0, (i * ROW - 1) * 6, i * ROW * 6);

  // ---------- якоря: за кем следовать ----------
  const owner = new Int32Array(SRC.ANCHORS).fill(-1), used = new Float64Array(SRC.ANCHORS);
  function anchor(id: number): number {
    let best = 1;
    for (let i = 1; i < SRC.ANCHORS; i++) { if (owner[i] === id) { used[i] = now; return i; } if (used[i] < used[best]) best = i; }
    owner[best] = id; used[best] = now;
    return best;
  }

  // ---------- лампы ----------
  type Live = { lamp: Lamp; color: THREE.Color; born: number; life: number; power: number };
  const lampPool: Live[] = Array.from({ length: LAMPS }, () => { const color = new THREE.Color(); return { lamp: { at: [0, 0, 0], color, power: 0, range: 1 }, color, born: 0, life: 0, power: 0 }; });
  const lamps: Lamp[] = [];
  const tone = Object.fromEntries(INK_NAMES.map((n) => [n, lampColor(n)])) as Record<Ink, [number, number, number]>;
  function lamp(g: Glow, at: Place): void {
    let l = lampPool[0];
    for (const it of lampPool) if (it.born + it.life < l.born + l.life) l = it;
    const [r, gr, b] = tone[g.ink], p = l.lamp.at;
    p[0] = at.x; p[1] = at.y + (g.y ?? 0.8); p[2] = at.z;
    l.color.setRGB(r, gr, b);
    l.lamp.range = g.range; l.born = now + at.wait + (g.delay ?? 0); l.life = g.life; l.power = g.power * (tuning.calm ? 0.3 : 1);
  }

  // ---------- мазки ----------
  const here: Place = { x: 0, y: 0, z: 0, face: 0, r: 1, arc: 2, tx: 0, ty: 0, tz: 0, anchor: -1, dir: 1, scale: 1, floor: 0, wait: 0 };
  function at(x: number, z: number, y = 0): Place {
    here.x = here.tx = x; here.y = here.ty = here.floor = y; here.z = here.tz = z;
    here.face = 0; here.r = 1; here.arc = 2; here.anchor = -1; here.dir = 1; here.scale = 1; here.wait = 0;
    return here;
  }
  /** Дробное число штук: остаток по жребию, поэтому и редкие капли идут ровно. */
  const some = (n: number): number => Math.floor(n + rnd());

  function puff(p: Puff, a: Place, times = 1): void {
    const wide = p.wide ? a.r : 1, calm = tuning.still ? 0.6 : 1, n = some(p.n * times * (p.key ? 1 : tuning.density * calm)), d = puffs.data;
    const from = (p.from ?? 0) * wide * a.scale, lift = p.lift ?? 0, dir = p.dir ?? 'out', cone = p.cone ?? 0.5, stay = p.to === 'stay', hero = p.to === 'hero', y0 = p.y?.[0] ?? 0.1, y1 = p.y?.[1] ?? y0, sizes = a.scale * (p.wide ? Math.sqrt(a.r) : 1);
    for (let i = 0; i < n; i++) {
      const turn = dir === 'along' ? a.face + span(-cone, cone) : dir === 'back' ? a.face + Math.PI + span(-cone, cone) : rnd() * TAU, c = Math.cos(turn), s = Math.sin(turn);
      const life = span(p.life[0], p.life[1]), v = p.speed ? span(p.speed[0], p.speed[1]) * wide * calm : 0, el = Math.min(1.5, Math.max(-0.2, lift * 1.45 + span(-0.28, 0.28) * (lift > 0 && lift < 1 ? 1 : 0))), h = Math.cos(el) * v * (dir === 'in' ? -1 : 1);
      const ring = from * (dir === 'in' ? 1 : Math.sqrt(span(0.15, 1))), off = dir === 'along' || dir === 'back' ? rnd() * TAU : turn, k = span(0.72, 1.28) * sizes, born = now + a.wait + (p.delay ?? 0) + (p.over ? rnd() * p.over : 0), o = puffs.add(born + life, p.key);
      const bx = stay ? 0 : a.x, by = stay ? 0 : a.y, bz = stay ? 0 : a.z;
      d[o] = bx + Math.cos(off) * ring; d[o + 1] = by + span(y0, y1) * (a.scale > 1 ? a.scale : 1); d[o + 2] = bz + Math.sin(off) * ring; d[o + 3] = born;
      d[o + 4] = c * h; d[o + 5] = Math.sin(el) * v; d[o + 6] = s * h; d[o + 7] = life;
      d[o + 8] = p.size[0] * k; d[o + 9] = p.size[1] * k; d[o + 10] = p.upright ? span(-0.22, 0.22) : rnd() * TAU; d[o + 11] = tuning.still ? 0 : (p.spin ?? 0) * TAU * (rnd() < 0.5 ? -1 : 1);
      d[o + 12] = p.drag ?? 0; d[o + 13] = p.fall ?? 0; d[o + 14] = SHAPE[p.shape]; d[o + 15] = INK[p.ink];
      d[o + 16] = stay ? a.anchor : hero ? 0 : -1; d[o + 17] = hero ? 1 : 0; d[o + 18] = p.stretch ?? 0; d[o + 19] = stay || hero ? -9 : a.floor + 0.04;
    }
  }
  function mark(m: Mark, a: Place): void {
    const wide = m.wide ? a.r : 1, born = now + a.wait + (m.delay ?? 0), o = marks.add(born + m.life), d = marks.data, stay = !!m.stay && a.anchor >= 0;
    d[o] = stay ? 0 : a.x; d[o + 1] = stay ? 0 : a.floor; d[o + 2] = stay ? 0 : a.z; d[o + 3] = m.turn === 'face' ? a.face - Math.PI / 2 : rnd() * TAU;
    d[o + 4] = m.size[0] * wide * a.scale; d[o + 5] = m.size[1] * wide * a.scale; d[o + 6] = born; d[o + 7] = m.life;
    d[o + 8] = SHAPE[m.shape]; d[o + 9] = INK[m.ink]; d[o + 10] = stay ? a.anchor : -1; d[o + 11] = tuning.still ? 0 : (m.spin ?? 0);
    d[o + 12] = (m.alpha ?? 1) * (m.flash && tuning.calm ? 0.35 : 1);
  }
  function slash(s: Slash, a: Place): void {
    const born = now + a.wait + (s.delay ?? 0), o = slashes.add(born + s.life), d = slashes.data, r = s.r ?? a.r, kind = s.kind ?? 'arc';
    const stay = a.anchor >= 0;
    d[o] = stay ? 0 : a.x; d[o + 1] = (stay ? 0 : a.y) + (s.y ?? 0.85); d[o + 2] = stay ? 0 : a.z; d[o + 3] = a.face;
    d[o + 4] = r * (s.inner ?? 0.5); d[o + 5] = r; d[o + 6] = kind === 'thrust' ? (s.width ?? 0.5) : (s.arc ?? a.arc); d[o + 7] = s.tilt ?? 0;
    d[o + 8] = born; d[o + 9] = s.sweep; d[o + 10] = s.life; d[o + 11] = (s.dir ?? 1) * a.dir;
    d[o + 12] = INK[s.ink]; d[o + 13] = SLASH[kind]; d[o + 14] = stay ? a.anchor : -1; d[o + 15] = rnd();
  }
  function ray(r: Ray, a: Place): void {
    const born = now + a.wait + (r.delay ?? 0), o = rays.add(born + r.life), y0 = r.y?.[0] ?? 0.9, y1 = r.y?.[1] ?? y0;
    line(o, a.x, a.y + (r.up ? 0 : y0), a.z, r.up ? a.x : a.tx, r.up ? a.y + r.up : a.ty + y1, r.up ? a.z : a.tz, r.width, born, r.life, r.ink, r.style, rnd());
  }
  function line(o: number, x: number, y: number, z: number, x2: number, y2: number, z2: number, width: number, born: number, life: number, ink: Ink, style: RayStyle, grainAt: number): void {
    const d = rays.data;
    d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = width; d[o + 4] = x2; d[o + 5] = y2; d[o + 6] = z2; d[o + 7] = born; d[o + 8] = life; d[o + 9] = INK[ink]; d[o + 10] = RAY[style]; d[o + 11] = grainAt;
  }

  const taken = meshes.map((m) => { const order = m.renderOrder; m.renderOrder = 0; return view.addLayer(m, order); });

  const engine = {
    /** Для замеров. */
    meshes: meshes as readonly Mesh[],
    tuning, at, puff, mark, slash, ray, lamp, anchor, rnd, some, lamps: lamps as readonly Lamp[],
    get now() { return now; },
    /** Всё из описания сразу. */
    play(e: Effect, a: Place, times = 1): void {
      if (e.marks) for (const m of e.marks) mark(m, a);
      if (e.slashes) for (const s of e.slashes) slash(s, a);
      if (e.rays) for (const r of e.rays) ray(r, a);
      if (e.puffs) for (const p of e.puffs) puff(p, a, times);
      if (e.lamp) lamp(e.lamp, a);
    },
    // ---------- на один кадр ----------
    sprite(shape: Shape, ink: Ink, x: number, y: number, z: number, size: number, turn = 0): void {
      const o = puffs.put(), d = puffs.data;
      if (o < 0) return;
      d.fill(0, o, o + 20);
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 7] = -1; d[o + 8] = d[o + 9] = size; d[o + 10] = turn; d[o + 14] = SHAPE[shape]; d[o + 15] = INK[ink]; d[o + 16] = -1; d[o + 19] = -9;
    },
    decal(shape: Shape, ink: Ink, x: number, y: number, z: number, size: number, alpha = 1, turn = 0, spin = 0): void {
      const o = marks.put(), d = marks.data;
      if (o < 0) return;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = turn; d[o + 4] = d[o + 5] = size; d[o + 6] = 0; d[o + 7] = -1; d[o + 8] = SHAPE[shape]; d[o + 9] = INK[ink]; d[o + 10] = -1; d[o + 11] = tuning.still ? 0 : spin; d[o + 12] = alpha;
    },
    beam(style: RayStyle, ink: Ink, x: number, y: number, z: number, x2: number, y2: number, z2: number, width: number, grainAt = 0): void {
      const o = rays.put();
      if (o >= 0) line(o, x, y, z, x2, y2, z2, width, 0, -1, ink, style, grainAt);
    },
    /** kind: 0 круг, 1 сектор, 2 кольцо, 3 полоса. edge: 0 опасно, 1 помощь, 2 без контура. */
    zone(x: number, y: number, z: number, face: number, kind: number, r: number, r0: number, w: number, fill: number, alpha: number, pattern: number, strike: number, ink: Ink, edgeInk: Ink, edge: number): void {
      const o = zones.put(), d = zones.data;
      if (o < 0) return;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = face; d[o + 4] = kind; d[o + 5] = r; d[o + 6] = r0; d[o + 7] = w; d[o + 8] = fill; d[o + 9] = alpha; d[o + 10] = pattern; d[o + 11] = strike * (tuning.calm ? 0.3 : 1); d[o + 12] = INK[ink]; d[o + 13] = INK[edgeInk]; d[o + 14] = edge; d[o + 15] = 0;
    },
    digit(glyph: number, ink: Ink, x: number, y: number, z: number, size: number, ox: number, oy: number, alpha: number, lean = 0): void {
      const o = digits.put(), d = digits.data;
      if (o < 0) return;
      d[o] = x; d[o + 1] = y; d[o + 2] = z; d[o + 3] = size; d[o + 4] = ox; d[o + 5] = oy; d[o + 6] = glyph; d[o + 7] = INK[ink]; d[o + 8] = alpha; d[o + 9] = lean;
    },
    /** Лента за клинком: взять, каждый кадр push(основание, острие), в конце on = false. Нет свободной: null. */
    ribbon(ink: Ink, life = 0.16): Ribbon | null {
      const r = ribbons.find((it) => !it.on && (!it.n || now - it.t[it.n - 1] > it.life)) ?? null;
      if (r) { r.ink = INK[ink]; r.life = life; r.on = true; r.n = 0; }
      return r;
    },
    push(r: Ribbon, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
      if (r.n && now <= r.t[r.n - 1]) r.n--; else if (r.n === POINTS) { r.p.copyWithin(0, 6); r.t.copyWithin(0, 1); r.n--; }
      const o = r.n * 6;
      r.p[o] = ax; r.p[o + 1] = ay; r.p[o + 2] = az; r.p[o + 3] = bx; r.p[o + 4] = by; r.p[o + 5] = bz;
      r.t[r.n++] = now;
    },
    /** Взмах сорвали: мазки хозяина, которые ещё не начались, не появятся. */
    cancelSlashes(anchorAt: number): void {
      const d = slashes.data;
      for (let i = 0; i < slashes.timed; i++) if (d[i * 16 + 14] === anchorAt && d[i * 16 + 8] > now) { d[i * 16 + 8] = 1e9; slashes.ends[i] = 0; }
    },
    /** Замах ещё доводится: мазок ляжет туда, куда повернётся рука. */
    aimSlashes(anchorAt: number, face: number): void {
      const d = slashes.data;
      for (let i = 0; i < slashes.timed; i++) if (d[i * 16 + 14] === anchorAt && d[i * 16 + 8] > now) d[i * 16 + 3] = face;
    },
    setAnchor(i: number, x: number, y: number, z: number): void { anchors[i * 4] = x; anchors[i * 4 + 1] = y; anchors[i * 4 + 2] = z; },
    anchorOf(id: number): number { for (let i = 1; i < SRC.ANCHORS; i++) if (owner[i] === id && now - used[i] < 6) return i; return -1; },

    begin(dt: number, warm: number, eye: THREE.Vector3): void {
      now += dt;
      uniforms.uTime.value = now; uniforms.uLit.value = 0.6 + warm * 0.75; uniforms.uCalm.value = tuning.calm ? 1 : 0; uniforms.uEye.value.copy(eye);
      puffs.begin(now);
      for (const s of slots) if (s.layer instanceof Layer) s.layer.begin(now);
    },
    finish(): void {
      weave();
      for (const s of slots) {
        const { layer, buffer, range, mesh } = s;
        const drawn = layer.count;
        buffer.updateRanges.length = 0;
        if (layer instanceof Ring) { const n = layer.finish(7); for (let i = 0; i < n; i++) buffer.updateRanges.push(layer.dirty[i]); if (n) buffer.needsUpdate = true; } else if (layer.count) { range.start = 0; range.count = layer.count * layer.stride; buffer.updateRanges.push(range); buffer.needsUpdate = true; }
        mesh.visible = layer instanceof Ring ? !layer.idle(now) : drawn > 0;
        (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = drawn;
      }
      lamps.length = 0;
      for (const l of lampPool) {
        const k = (now - l.born) / l.life;
        if (k < 0 || k >= 1 || !l.life) continue;
        l.lamp.power = l.power * (1 - k) * (1 - k) * Math.min(1, k * 12 + 0.4);
        lamps.push(l.lamp);
      }
    },
    /** Другой мир: от прошлого на экране ничего не остаётся. */
    clear(): void { for (const s of slots) s.layer.clear(); for (const l of lampPool) l.life = 0; for (const r of ribbons) { r.n = 0; r.on = false; } owner.fill(-1); },
    recolor(): void { fillInks(hot, cool, tuning.scheme); },
    /** Сколько живёт и сколько слоёв рисуется. */
    stats(): { puffs: number; marks: number; zones: number; slashes: number; rays: number; digits: number; calls: number } {
      return { puffs: puffs.alive(now), marks: marks.count, zones: zones.count, slashes: slashes.count, rays: rays.count, digits: digits.count, calls: meshes.filter((o) => o.visible).length };
    },
    layers: { puffs, marks, zones, slashes, rays, digits },
    dispose(): void { for (const off of taken) off(); for (const x of owned) x.dispose(); },
  };
  return engine;
}
export type Engine = ReturnType<typeof createEngine>;

function makeStrip(n: number): { p: Float32Array; i: Uint16Array } {
  const p = new Float32Array((n + 1) * 6), i = new Uint16Array(n * 6);
  for (let k = 0; k <= n; k++) p.set([k / n, 0, 0, k / n, 1, 0], k * 6);
  for (let k = 0; k < n; k++) i.set([k * 2, k * 2 + 2, k * 2 + 1, k * 2 + 1, k * 2 + 2, k * 2 + 3], k * 6);
  return { p, i };
}

/** Цифры: красный канал тело, зелёный тёмный оклад. */
function drawDigits(): THREE.Texture {
  const W = 64, H = 80, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W * GLYPHS.length; c.height = H;
  g.font = `800 62px ui-rounded, "SF Pro Rounded", Nunito, "Segoe UI", system-ui, sans-serif`;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 15;
  [...GLYPHS].forEach((ch, i) => { const x = (i + 0.5) * W; g.strokeStyle = '#0f0'; g.strokeText(ch, x, 62); g.fillStyle = '#ff0'; g.fillText(ch, x, 62); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
