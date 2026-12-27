// Effects engine: seven layers, seven draw calls. What to draw is decided by the books and index.ts.
import * as THREE from 'three';
import type { Lamp, View } from '../render/index.ts';
import { ATLAS, GLYPHS, GRAIN, paintAtlas, paintGrain, SHAPE, type Shape } from './atlas.ts';
import * as SRC from './glsl.ts';
import { fillInks, INK, INK_NAMES, lampColor, type Ink, type Scheme } from './inks.ts';
import { Layer, Ring } from './layer.ts';
import type { Drip, Effect, Glow, Mark, Puff, Ray, RayStyle, Slash } from './look.ts';
import { RAYS, ROWS } from './shade.ts';

/** Where and how to play. One object for all: engine.at(x, z) returns it clean. */
export interface Place { x: number; y: number; z: number; face: number; r: number; arc: number; tx: number; ty: number; tz: number; /** Owner anchor, −1 none. */ anchor: number; dir: number; scale: number; /** Floor underfoot: rings and scorch go on it. */ floor: number; /** Delay before start, seconds. */ wait: number }
/** What draws one frame: fields first, then sprite, decal, beam, zone or digit. Fractional numbers go through fields, not arguments: otherwise each one becomes garbage. */
export interface Pen { x: number; y: number; z: number; x2: number; y2: number; z2: number; size: number; turn: number; alpha: number; spin: number; width: number; grain: number; face: number; r: number; r0: number; /** Sector and arc angle, strip width. */ w: number; fill: number; strike: number; pattern: number; priority: number; ox: number; oy: number; lean: number; k: number; /** Wall shadow row + 1, 0: the whole zone is open. */ shade: number }
export interface Tuning { density: number; calm: boolean; still: boolean; scheme: Scheme; bold: boolean }

const RAY: Record<RayStyle, number> = { beam: 0, bolt: 1, thread: 2, pillar: 3, god: 4, rope: 5, tail: 6 };
const SLASH = { arc: 0, thrust: 1, chop: 2 }, BAND = 3;
const TAU = Math.PI * 2, LIVE = 512, LAMPS = 6, HELD = 4;
/** Zones on screen and numbers per entry. */
export const MAX_ZONES = 256;
const Z = 16, DICE = 8192;
export const MAX_PUFFS = 5000;
/** Blade points in a ribbon and segments between two points. */
const POINTS = 20, SMOOTH = 3, RIBBONS = 6;

/** A puff brought to one shape. Descriptions in the books vary in shape and mix integers, and the JS engine would box every number read. */
type Brew = { n: number; size0: number; size1: number; life0: number; life1: number; speed0: number; speed1: number; cone: number; lift: number; drag: number; fall: number; from: number; y0: number; y1: number; spin: number; stretch: number; delay: number; over: number; shape: number; ink: number; dir: number; on: number; wide: boolean; per: boolean; key: boolean; upright: boolean; stay: boolean; hero: boolean };
const OUT = 0, ALONG = 1, BACK = 2, IN = 3, LINE = 1, CIRCLE = 2, SECTOR = 3, RIM = 4;
const brews = new Map<Puff, Brew>();
const brewed = (p: Puff): Brew => ({
  n: p.n, size0: p.size[0], size1: p.size[1], life0: p.life[0], life1: p.life[1], speed0: p.speed?.[0] ?? 0, speed1: p.speed?.[1] ?? 0, cone: p.cone ?? 0.5, lift: p.lift ?? 0, drag: p.drag ?? 0, fall: p.fall ?? 0, from: p.from ?? 0,
  y0: p.y?.[0] ?? 0.1, y1: p.y?.[1] ?? p.y?.[0] ?? 0.1, spin: p.spin ?? 0, stretch: p.stretch ?? 0, delay: p.delay ?? 0, over: p.over ?? 0, shape: SHAPE[p.shape], ink: INK[p.ink],
  dir: p.dir === 'along' ? ALONG : p.dir === 'back' ? BACK : p.dir === 'in' ? IN : OUT, on: p.on === 'line' ? LINE : p.on === 'circle' ? CIRCLE : p.on === 'sector' ? SECTOR : p.on === 'ring' ? RIM : 0,
  wide: !!p.wide, per: !!p.per, key: !!p.key, upright: !!p.upright, stay: p.to === 'stay', hero: p.to === 'hero',
});
function brew(p: Puff): Brew { let b = brews.get(p); if (!b) brews.set(p, (b = brewed(p))); return b; }
// The first entry sets fractional fields for all the rest.
brewed({ shape: 'dab', ink: 'gold', n: 0.5, size: [0.5, 0.5], life: [0.5, 0.5], speed: [0.5, 0.5], cone: 0.5, lift: 0.5, drag: 0.5, fall: 0.5, from: 0.5, y: [0.5, 0.5], spin: 0.5, stretch: 0.5, delay: 0.5, over: 0.5 });

type Mesh = THREE.Mesh<THREE.InstancedBufferGeometry | THREE.BufferGeometry, THREE.RawShaderMaterial>;
type Slot = { layer: Layer | Ring; buffer: THREE.InstancedInterleavedBuffer; mesh: Mesh; range: { start: number; count: number } };
export type Ribbon = { ink: number; life: number; on: boolean; n: number; readonly p: Float32Array; readonly t: Float64Array };

/** One particle texture for all levels: takes 100 ms to compute, so only on first load. */
let atlasPixels: Uint8Array | null = null, grainPixels: Uint8Array | null = null;
export function createEngine(view: View) {
  const tuning: Tuning = { density: 1, calm: false, still: false, scheme: 'plain', bold: false };
  const puffs = new Ring(MAX_PUFFS, LIVE, 20), marks = new Layer(192, 16), zones = new Layer(MAX_ZONES, Z), slashes = new Layer(80, 16), rays = new Layer(128, 12), digits = new Layer(256, 12);
  let now = 0, die = 0, tick = 0;
  /** Own randomness: screenshots are repeatable and it doesn't touch the game. A table: hot spots read numbers straight from it, with no call or garbage. */
  const dice = new Float64Array(DICE);
  for (let i = 0, seed = 1; i < DICE; i++) { seed = Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9 | 0; dice[i] = ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; }
  const rnd = (): number => dice[die++ & (DICE - 1)];

  // ---------- GPU ----------
  const texture = (data: Uint8Array, size: number, wrap: THREE.Wrapping): THREE.DataTexture => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
    t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
    return t;
  };
  const atlas = texture((atlasPixels ??= paintAtlas()), ATLAS, THREE.ClampToEdgeWrapping), grain = texture((grainPixels ??= paintGrain()), GRAIN, THREE.RepeatWrapping), numerals = drawDigits();
  /** Distances to walls along each zone's rays, see shade.ts. */
  const shadeMap = new THREE.DataTexture(new Float32Array(RAYS * ROWS), RAYS, ROWS, THREE.RedFormat, THREE.FloatType);
  shadeMap.needsUpdate = true;
  const hot = new Float32Array(INK_NAMES.length * 4), cool = new Float32Array(INK_NAMES.length * 4), anchors = new Float32Array(SRC.ANCHORS * 4);
  const uniforms = {
    uTime: { value: 0 }, uLit: { value: 1 }, uCalm: { value: 0 }, uBold: { value: 0 }, uEye: { value: new THREE.Vector3() },
    uHot: { value: hot }, uCool: { value: cool }, uAnchor: { value: anchors }, tAtlas: { value: atlas }, tGrain: { value: grain }, tDigits: { value: numerals }, tShade: { value: shadeMap },
  };
  fillInks(hot, cool, 'plain');
  const meshes: Mesh[] = [], owned: { dispose(): void }[] = [atlas, grain, numerals, shadeMap];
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
    // We keep the segment list ourselves: clearing and refilling every frame is garbage.
    buffer.clearUpdateRanges = () => {};
    if (layer instanceof Ring) buffer.onUpload(() => layer.sent());
    g.setAttribute('position', new THREE.BufferAttribute(shape.p, 3)).setIndex(new THREE.BufferAttribute(shape.i, 1));
    for (let i = 0; i < layer.stride / 4; i++) g.setAttribute('i' + 'ABCDE'[i], new THREE.InterleavedBufferAttribute(buffer, 4, i * 4));
    g.instanceCount = 0;
    return { layer, buffer, mesh: add(g, material(vs, fs, o), order), range: { start: 0, count: 0 } };
  };
  // Render order: 4 ground, 5 water, 6 glass, 8 fireflies.
  const slots = [
    slot(marks, quad, SRC.MARK_VS, SRC.MARK_FS, 5.1), slot(zones, strip, SRC.ZONE_VS, SRC.ZONE_FS, 5.15), slot(slashes, strip, SRC.SLASH_VS, SRC.SLASH_FS, 7.1),
    slot(rays, strip, SRC.RAY_VS, SRC.RAY_FS, 7.2), slot(puffs, quad, SRC.PUFF_VS, SRC.PUFF_FS, 7.5), slot(digits, quad, SRC.DIGIT_VS, SRC.DIGIT_FS, 9, { depthTest: false }),
  ];

  // ---------- ribbons ----------
  const ROW = (POINTS - 1) * SMOOTH + 1, ribbonPos = new Float32Array(RIBBONS * ROW * 6), ribbonInfo = new Float32Array(RIBBONS * ROW * 8), ribbonIndex = new Uint16Array(RIBBONS * (ROW - 1) * 6);
  const ribbons: Ribbon[] = Array.from({ length: RIBBONS }, () => ({ ink: 0, life: 0.2, on: false, n: 0, p: new Float32Array(POINTS * 6), t: new Float64Array(POINTS) }));
  const ribbonGeometry = new THREE.BufferGeometry(), aPos = new THREE.BufferAttribute(ribbonPos, 3).setUsage(THREE.DynamicDrawUsage), aInfo = new THREE.BufferAttribute(ribbonInfo, 4).setUsage(THREE.DynamicDrawUsage);
  for (let q = 0, i = 0; q < RIBBONS * (ROW - 1); q++, i += 6) ribbonIndex.set([q * 2, q * 2 + 1, q * 2 + 2, q * 2 + 1, q * 2 + 3, q * 2 + 2], i);
  ribbonGeometry.setAttribute('position', aPos).setAttribute('aInfo', aInfo).setIndex(new THREE.BufferAttribute(ribbonIndex, 1));
  const ribbonMesh = add(ribbonGeometry, material(SRC.RIBBON_VS, SRC.SLASH_FS), 7.15);
  const curve = (a: number, b: number, c: number, d: number, t: number): number => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  function weave(): void {
    let row = 0;
    for (let q = 0; q < RIBBONS; q++) {
      const r = ribbons[q];
      let keep = 0;
      while (keep < r.n && now - r.t[keep] > r.life) keep++;
      if (keep) { r.p.copyWithin(0, keep * 6, r.n * 6); r.t.copyWithin(0, keep, r.n); r.n -= keep; }
      if (r.n < 2) continue;
      const total = (r.n - 1) * SMOOTH + 1;
      for (let i = 0; i < ROW; i++) {
        // Extra rows are collapsed into the last point: degenerate triangles cost nothing.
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
    // No strip stretches between ribbons: its quad is collapsed.
    aPos.needsUpdate = aInfo.needsUpdate = row > 0;
  }
  for (let i = 1; i < RIBBONS; i++) ribbonIndex.fill(0, (i * ROW - 1) * 6, i * ROW * 6);

  // ---------- anchors: whom to follow ----------
  const owner = new Int32Array(SRC.ANCHORS).fill(-1), used = new Float64Array(SRC.ANCHORS).fill(-1);
  function anchor(id: number): number {
    let best = 1;
    for (let i = 1; i < SRC.ANCHORS; i++) { if (owner[i] === id) { used[i] = now; return i; } if (used[i] < used[best]) best = i; }
    owner[best] = id; used[best] = now;
    return best;
  }

  // ---------- lamps ----------
  type Live = { lamp: Lamp; color: THREE.Color; born: number; life: number; power: number };
  const lampPool: Live[] = Array.from({ length: LAMPS }, () => { const color = new THREE.Color(); return { lamp: { at: [0.5, 0.5, 0.5], color, power: 0.5, range: 1.5 }, color, born: -9.5, life: 0, power: 0.5 }; });
  const lamps: Lamp[] = [];
  const tone = Object.fromEntries(INK_NAMES.map((n) => [n, lampColor(n)])) as Record<Ink, [number, number, number]>;
  function lamp(g: Glow, at: Place): void {
    let l = lampPool[0];
    if (g.power <= 0) return;
    for (const it of lampPool) if (it.born + it.life < l.born + l.life) l = it;
    const [r, gr, b] = tone[g.ink], p = l.lamp.at;
    p[0] = at.x; p[1] = at.y + (g.y ?? 0.8); p[2] = at.z;
    l.color.setRGB(r, gr, b);
    l.lamp.range = g.range; l.born = now + at.wait + (g.delay ?? 0); l.life = g.life; l.power = g.power * (tuning.calm ? 0.3 : 1);
  }

  const heldPool: Live[] = Array.from({ length: HELD }, () => { const color = new THREE.Color(); return { lamp: { at: [0.5, 0.5, 0.5], color, power: 0.5, range: 1.5 }, color, born: 0.5, life: 0.5, power: 0.5 }; });
  let held = 0;
  /** Lamp while called every frame: place and strength k at the pen. Four slots, far ones yield to those near the hero. */
  function hold(g: Glow): void {
    const dx = pen.x - anchors[0], dz = pen.z - anchors[2], d = dx * dx + dz * dz;
    let i = held;
    if (held === HELD) { i = 0; for (let k = 1; k < HELD; k++) if (heldPool[k].born > heldPool[i].born) i = k; if (heldPool[i].born <= d) return; } else held++;
    const l = heldPool[i], c = tone[g.ink], p = l.lamp.at;
    p[0] = pen.x; p[1] = pen.y + (g.y ?? 0.8); p[2] = pen.z;
    l.color.r = c[0]; l.color.g = c[1]; l.color.b = c[2];
    // born here is the distance to the hero
    l.born = d; l.lamp.range = g.range; l.lamp.power = g.power * pen.k * (tuning.calm ? 0.6 : 1);
  }

  // ---------- strokes ----------
  const pen: Pen = { x: 0.5, y: 0.5, z: 0.5, x2: 0.5, y2: 0.5, z2: 0.5, size: 0.5, turn: 0.5, alpha: 0.5, spin: 0.5, width: 0.5, grain: 0.5, face: 0.5, r: 0.5, r0: 0.5, w: 0.5, fill: 0.5, strike: 0.5, pattern: 0.5, priority: 0.5, ox: 0.5, oy: 0.5, lean: 0.5, k: 0.5, shade: 0 };
  const here: Place = { x: 0, y: 0, z: 0, face: 0, r: 1, arc: 2, tx: 0, ty: 0, tz: 0, anchor: -1, dir: 1, scale: 1, floor: 0, wait: 0 };
  // Fields are fractional from the start: integers would later change the object's shape.
  for (const k of ['x', 'y', 'z', 'face', 'r', 'arc', 'tx', 'ty', 'tz', 'scale', 'floor', 'wait'] as const) here[k] = 0.5;
  function at(x: number, z: number, y = 0): Place {
    here.x = here.tx = x; here.y = here.ty = here.floor = y; here.z = here.tz = z;
    here.face = 0; here.r = 1; here.arc = 2; here.anchor = -1; here.dir = 1; here.scale = 1; here.wait = 0;
    return here;
  }
  /** Fractional count: the remainder is rolled, so even rare drops come evenly. */
  const some = (n: number): number => Math.floor(n + rnd());

  function puff(look: Puff, a: Place, times = 1, exact = 0): void {
    const p = brew(look), { on, dir } = p, wide = p.wide ? a.r : 1, calm = tuning.still ? 0.6 : 1, lx = a.tx - a.x, ly = a.ty - a.y, lz = a.tz - a.z, M = DICE - 1;
    const much = !on || !p.per ? 1 : on === LINE ? Math.sqrt(lx * lx + lz * lz) : on === RIM ? TAU * a.r : (on === SECTOR ? a.arc / 2 : Math.PI) * a.r * a.r;
    let q = die;
    const n = exact || Math.floor(p.n * times * much * (p.key ? 1 : tuning.density * calm) + dice[q++ & M]), d = puffs.data, from = p.from * wide * a.scale, { lift, cone } = p, stay = p.stay && a.anchor >= 0, sizes = a.scale * (p.wide ? Math.sqrt(a.r) : 1), high = a.scale > 1 ? a.scale : 1;
    for (let i = 0; i < n; i++) {
      const spot = on === SECTOR ? a.face + (dice[q++ & M] - 0.5) * a.arc : dice[q++ & M] * TAU, turn = on > LINE && (dir === OUT || dir === IN) ? spot : dir === ALONG ? a.face + (dice[q++ & M] * 2 - 1) * cone : dir === BACK ? a.face + Math.PI + (dice[q++ & M] * 2 - 1) * cone : dice[q++ & M] * TAU, c = Math.cos(turn), s = Math.sin(turn);
      const life = p.life0 + (p.life1 - p.life0) * dice[q++ & M], v = (p.speed0 + (p.speed1 - p.speed0) * dice[q++ & M]) * wide * calm, el = Math.min(1.5, Math.max(-0.2, lift * 1.45 + (dice[q++ & M] * 0.56 - 0.28) * (lift > 0 && lift < 1 ? 1 : 0))), h = Math.cos(el) * v * (dir === IN ? -1 : 1);
      const ring = from * (dir === IN ? 1 : Math.sqrt(0.15 + 0.85 * dice[q++ & M])), off = dir === ALONG || dir === BACK ? dice[q++ & M] * TAU : turn, k = (0.72 + 0.56 * dice[q++ & M]) * sizes, born = now + a.wait + p.delay + dice[q++ & M] * p.over, o = puffs.add(born + life, p.key);
      let bx = stay ? 0 : a.x, by = stay ? 0 : a.y, bz = stay ? 0 : a.z;
      if (on === LINE) { const f = dice[q++ & M]; bx += lx * f; by += ly * f; bz += lz * f; } else if (on) { const f = on === RIM ? a.r : Math.sqrt(dice[q++ & M]) * a.r; bx += Math.cos(spot) * f; bz += Math.sin(spot) * f; }
      d[o] = bx + Math.cos(off) * ring; d[o + 1] = by + (p.y0 + (p.y1 - p.y0) * dice[q++ & M]) * high; d[o + 2] = bz + Math.sin(off) * ring; d[o + 3] = born;
      d[o + 4] = c * h; d[o + 5] = Math.sin(el) * v; d[o + 6] = s * h; d[o + 7] = life;
      d[o + 8] = p.size0 * k; d[o + 9] = p.size1 * k; d[o + 10] = p.upright ? dice[q++ & M] * 0.44 - 0.22 : dice[q++ & M] * TAU; d[o + 11] = tuning.still ? 0 : p.spin * TAU * (dice[q++ & M] < 0.5 ? -1 : 1);
      d[o + 12] = p.drag; d[o + 13] = p.fall; d[o + 14] = p.shape; d[o + 15] = p.ink;
      d[o + 16] = stay ? a.anchor : p.hero ? 0 : -1; d[o + 17] = p.hero ? 1 : 0; d[o + 18] = p.stretch; d[o + 19] = stay || p.hero ? -9 : a.floor + 0.04;
    }
    die = q & M;
  }
  /** Continuous source for this frame: the spot is already in here. Most often nothing is born in a frame, so roll first. */
  function drip(list: readonly Drip[]): void {
    for (let i = 0; i < list.length; i++) { const d = list[i], p = brew(d.puff), n = Math.floor(d.rate * tick * p.n * (p.key ? 1 : tuning.density * (tuning.still ? 0.6 : 1)) + dice[die++ & (DICE - 1)]); if (n) puff(d.puff, here, 1, n); }
  }
  function mark(m: Mark, a: Place): void {
    if (m.band) { band(m, a); return; }
    const wide = m.wide ? a.r : 1, born = now + a.wait + (m.delay ?? 0), o = marks.add(born + m.life), d = marks.data, stay = !!m.stay && a.anchor >= 0;
    d[o] = stay ? 0 : a.x; d[o + 1] = stay ? 0 : a.floor; d[o + 2] = stay ? 0 : a.z; d[o + 3] = m.turn === 'face' ? a.face - Math.PI / 2 : rnd() * TAU;
    d[o + 4] = m.size[0] * wide * a.scale; d[o + 5] = m.size[1] * wide * a.scale; d[o + 6] = born; d[o + 7] = m.life;
    d[o + 8] = SHAPE[m.shape]; d[o + 9] = INK[m.ink]; d[o + 10] = stay ? a.anchor : -1; d[o + 11] = tuning.still ? 0 : (m.spin ?? 0);
    d[o + 12] = (m.alpha ?? 1) * (m.flash && tuning.calm ? 0.35 : 1);
  }
  /** Ring of constant thickness: a strip, not a textured circle, so even a large one covers little screen. */
  function band(m: Mark, a: Place): void {
    const wide = (m.wide ? a.r : 1) * a.scale, born = now + a.wait + (m.delay ?? 0), o = slashes.add(born + m.life), d = slashes.data;
    const stay = !!m.stay && a.anchor >= 0;
    d[o] = stay ? 0 : a.x; d[o + 1] = (stay ? 0 : a.floor) + 0.05; d[o + 2] = stay ? 0 : a.z; d[o + 3] = rnd() * TAU; d[o + 4] = m.size[0] * wide; d[o + 5] = m.size[1] * wide; d[o + 6] = m.band!; d[o + 7] = 0;
    d[o + 8] = born; d[o + 9] = (m.alpha ?? 1) * (m.flash && tuning.calm ? 0.35 : 1); d[o + 10] = m.life; d[o + 11] = 1; d[o + 12] = INK[m.ink]; d[o + 13] = BAND; d[o + 14] = m.stay ? a.anchor : -1; d[o + 15] = rnd();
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
    const born = now + a.wait + (r.delay ?? 0), y0 = r.y?.[0] ?? 0.9;
    pen.x = a.x; pen.y = a.y + (r.up ? 0 : y0); pen.z = a.z; pen.width = r.width * (r.flash && tuning.calm ? 0.5 : 1); pen.grain = rnd();
    if (r.up) { pen.x2 = a.x; pen.y2 = a.y + r.up; pen.z2 = a.z; } else { pen.x2 = a.tx; pen.y2 = a.ty + (r.y?.[1] ?? y0); pen.z2 = a.tz; }
    const o = rays.add(born + r.life);
    line(o, r.style, r.ink);
    rays.data[o + 7] = born; rays.data[o + 8] = r.life;
  }
  /** Beam from the pen, lives one frame. */
  function line(o: number, style: RayStyle, ink: Ink): void {
    const d = rays.data;
    d[o] = pen.x; d[o + 1] = pen.y; d[o + 2] = pen.z; d[o + 3] = pen.width; d[o + 4] = pen.x2; d[o + 5] = pen.y2; d[o + 6] = pen.z2; d[o + 7] = 0; d[o + 8] = -1; d[o + 9] = INK[ink]; d[o + 10] = RAY[style]; d[o + 11] = pen.grain;
  }

  // ---------- zones: by importance ----------
  // Drawn from unimportant to important: a dangerous one goes on top, and if slots run out, the unimportant ones drop.
  const zoneData = new Float32Array(MAX_ZONES * Z), rank = new Float64Array(MAX_ZONES), order = new Int16Array(MAX_ZONES);
  let zoneCount = 0;
  /** From the pen. kind: 0 circle, 1 sector, 2 ring, 3 strip, 4 strip with round ends. edge: 0 danger, 1 help, 2 no outline, 3 outline fill only under a lane, 4 lane body. */
  function zone(kind: number, ink: Ink, edgeInk: Ink, edge: number): void {
    // Distance from the hero to the edge: for a strip, to its segment.
    let dx = anchors[0] - pen.x, dz = anchors[2] - pen.z, size = pen.r;
    if (kind > 2) { const c = Math.cos(pen.face), n = Math.sin(pen.face), q = Math.min(pen.r, Math.max(0, dx * c + dz * n)); dx -= c * q; dz -= n * q; size = pen.w / 2; }
    const value = pen.priority * 1000 - Math.min(400, Math.max(0, Math.sqrt(dx * dx + dz * dz) - size)) - (edge === 3 ? 500 : 0);
    let slotAt = zoneCount, i = zoneCount;
    if (zoneCount === MAX_ZONES) {
      if (value <= rank[order[0]]) return;
      slotAt = order[0]; i--;
      for (let k = 0; k < i; k++) order[k] = order[k + 1];
    } else zoneCount++;
    rank[slotAt] = value;
    for (; i > 0 && rank[order[i - 1]] > value; i--) order[i] = order[i - 1];
    order[i] = slotAt;
    const o = slotAt * Z, d = zoneData;
    d[o] = pen.x; d[o + 1] = pen.y; d[o + 2] = pen.z; d[o + 3] = pen.face; d[o + 4] = kind; d[o + 5] = pen.r; d[o + 6] = pen.r0; d[o + 7] = pen.w; d[o + 8] = pen.fill; d[o + 9] = pen.alpha; d[o + 10] = pen.pattern; d[o + 11] = pen.strike * (tuning.calm ? 0.3 : 1); d[o + 12] = INK[ink]; d[o + 13] = INK[edgeInk]; d[o + 14] = edge; d[o + 15] = pen.shade;
  }
  function layZones(): void {
    const { data } = zones;
    for (let i = 0; i < zoneCount; i++) { const to = zones.put(), from = order[i] * Z; for (let k = 0; k < Z; k++) data[to + k] = zoneData[from + k]; }
    zoneCount = 0;
  }

  const taken = meshes.map((m) => { const order = m.renderOrder; m.renderOrder = 0; return view.addLayer(m, order); });

  const engine = {
    /** For measurements. */
    meshes: meshes as readonly Mesh[],
    tuning, shadeMap, at, here, pen, puff, drip, mark, slash, ray, lamp, hold, zone, anchor, rnd, some, lamps: lamps as readonly Lamp[],
    get now() { return now; },
    /** Seconds in this frame. */
    get tick() { return tick; },
    /** Everything from the description at once. */
    play(e: Effect, a: Place, times = 1): void {
      if (e.marks) for (const m of e.marks) mark(m, a);
      if (e.slashes) for (const s of e.slashes) slash(s, a);
      if (e.rays) for (const r of e.rays) ray(r, a);
      if (e.puffs) for (const p of e.puffs) puff(p, a, times);
      if (e.lamp) lamp(e.lamp, a);
    },
    // ---------- for one frame ----------
    sprite(shape: Shape, ink: Ink): void {
      const o = puffs.put(), d = puffs.data;
      if (o < 0) return;
      for (let i = o + 3; i < o + 20; i++) d[i] = 0;
      d[o] = pen.x; d[o + 1] = pen.y; d[o + 2] = pen.z; d[o + 7] = -1; d[o + 8] = d[o + 9] = pen.size; d[o + 10] = pen.turn; d[o + 14] = SHAPE[shape]; d[o + 15] = INK[ink]; d[o + 16] = -1; d[o + 19] = -9;
    },
    decal(shape: Shape, ink: Ink): void {
      const o = marks.put(), d = marks.data;
      if (o < 0) return;
      d[o] = pen.x; d[o + 1] = pen.y; d[o + 2] = pen.z; d[o + 3] = pen.turn; d[o + 4] = d[o + 5] = pen.size; d[o + 6] = 0; d[o + 7] = -1; d[o + 8] = SHAPE[shape]; d[o + 9] = INK[ink]; d[o + 10] = -1; d[o + 11] = tuning.still ? 0 : pen.spin; d[o + 12] = pen.alpha;
    },
    beam(style: RayStyle, ink: Ink): void { const o = rays.put(); if (o >= 0) line(o, style, ink); },
    digit(glyph: number, ink: Ink): void {
      const o = digits.put(), d = digits.data;
      if (o < 0) return;
      d[o] = pen.x; d[o + 1] = pen.y; d[o + 2] = pen.z; d[o + 3] = pen.size; d[o + 4] = pen.ox; d[o + 5] = pen.oy; d[o + 6] = glyph; d[o + 7] = INK[ink]; d[o + 8] = pen.alpha; d[o + 9] = pen.lean;
    },
    /** Ribbon behind a blade: take it, push(base, tip) every frame, on = false at the end. None free: null. */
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
    /** The swing was cancelled: the owner's strokes that haven't started won't appear. */
    cancelSlashes(anchorAt: number): void {
      const d = slashes.data;
      for (let i = 0; i < slashes.timed; i++) if (d[i * 16 + 14] === anchorAt && d[i * 16 + 8] > now) { d[i * 16 + 8] = 1e9; slashes.ends[i] = 0; }
    },
    /** The windup is still aiming: the stroke will land where the arm turns. */
    aimSlashes(anchorAt: number, face: number): void {
      const d = slashes.data;
      for (let i = 0; i < slashes.timed; i++) if (d[i * 16 + 14] === anchorAt && d[i * 16 + 8] > now) d[i * 16 + 3] = face;
    },
    setAnchor(i: number, x: number, y: number, z: number): void { anchors[i * 4] = x; anchors[i * 4 + 1] = y; anchors[i * 4 + 2] = z; },
    anchorOf(id: number): number { for (let i = 1; i < SRC.ANCHORS; i++) if (owner[i] === id && now - used[i] < 6) return i; return -1; },

    begin(dt: number, warm: number, eye: THREE.Vector3): void {
      now += dt; tick = dt; zoneCount = held = 0;
      uniforms.uTime.value = now; uniforms.uLit.value = 0.6 + warm * 0.75; uniforms.uCalm.value = tuning.calm ? 1 : 0; uniforms.uBold.value = tuning.bold ? 1 : 0; uniforms.uEye.value.copy(eye);
      puffs.begin(now);
      for (let i = 0; i < slots.length; i++) { const l = slots[i].layer; if (l instanceof Layer) l.begin(now); }
    },
    finish(): void {
      weave(); layZones();
      for (let q = 0; q < slots.length; q++) {
        const { layer, buffer, range, mesh } = slots[q], list = buffer.updateRanges, drawn = layer.count;
        if (layer instanceof Ring) {
          const n = layer.finish(7);
          if (list.length !== n) list.length = n;
          for (let i = 0; i < n; i++) list[i] = layer.dirty[i];
          if (n) buffer.needsUpdate = true;
          mesh.visible = !layer.idle(now);
        } else {
          if (drawn) { range.start = 0; range.count = drawn * layer.stride; if (list.length !== 1) list.length = 1; list[0] = range; buffer.needsUpdate = true; }
          mesh.visible = drawn > 0;
        }
        (mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = drawn;
      }
      let n = 0;
      for (let i = 0; i < LAMPS; i++) {
        const l = lampPool[i], k = (now - l.born) / l.life;
        if (k < 0 || k >= 1 || !l.life) continue;
        l.lamp.power = l.power * (1 - k) * (1 - k) * Math.min(1, k * 12 + 0.4);
        lamps[n++] = l.lamp;
      }
      for (let i = 0; i < held; i++) lamps[n++] = heldPool[i].lamp;
      if (lamps.length !== n) lamps.length = n;
    },
    /** Another world: nothing from the previous one stays on screen. */
    clear(): void { for (const s of slots) s.layer.clear(); for (const l of lampPool) l.life = 0; for (const r of ribbons) { r.n = 0; r.on = false; } owner.fill(-1); used.fill(-1); held = zoneCount = 0; lamps.length = 0; },
    recolor(): void { fillInks(hot, cool, tuning.scheme); },
    /** How long it lives and how many layers are drawn. */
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

/** Digits: red channel body, green dark rim. */
function drawDigits(): THREE.Texture {
  const W = 64, H = 80, c = document.createElement('canvas'), g = c.getContext('2d')!;
  c.width = W * GLYPHS.length; c.height = H;
  g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.lineJoin = 'round'; g.lineWidth = 15;
  [...GLYPHS].forEach((ch, i) => { const x = (i + 0.5) * W; g.font = `800 ${i > 13 ? 44 : 62}px ui-rounded, "SF Pro Rounded", Nunito, "Segoe UI", system-ui, sans-serif`; g.strokeStyle = '#0f0'; g.strokeText(ch, x, 62); g.fillStyle = '#ff0'; g.fillText(ch, x, 62); });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  return t;
}
