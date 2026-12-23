// Пробная сцена на каждый мир: предметы эталона F2 и простые предметы из world-props.ts на своей земле.
import * as THREE from 'three';
import { blankActor, blankZone } from '../src/core/make.ts';
import { FOREVER, type Env, type Ground } from '../src/core/types.ts';
import type { ProbeData } from '../tools/perf/probe.ts';
import { UNIT, unpackModel, type Group, type Model } from '../src/view/render/model.ts';
import { ITEM } from '../src/view/render/world.ts';
import type { Actor } from '../src/view/render/crowd.ts';
import type { Level } from '../src/view/render/quality.ts';
import { makeShores, PLACES, openWorld, type Place, type Shores, type World, type WorldLamp, type WorldState } from '../src/view/world/index.ts';
import * as P from './world-props.ts';

const bytes = (s: string): ArrayBuffer => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;
const floats = (s: string): Float32Array => new Float32Array(bytes(s));
type Mutable<T> = { -readonly [K in keyof T]: T[K] };
export type Scene = { world: World; state: Mutable<WorldState> & { env: Env }; focus: THREE.Vector3; hero: Actor; place: (x: number, z: number) => void; frame: (camera: THREE.PerspectiveCamera, dt: number) => void };

const G = (kind: Ground['kind'], x: number, z: number, hw: number, hd: number, face = 0, level = 0): Ground => ({ kind, x, z, hw, hd, face, level });
const LAND: Record<Place, Ground[]> = {
  forest: [],
  swamp: [G('deep', -11, 1, 8, 5, 0.35), G('shallow', -3, 5.5, 5, 2.2, 0.2), G('deep', 10, -8, 8, 5, -0.4), G('shallow', 6.5, -1.5, 3, 1.8, 0.5), G('deep', -8, -16, 11, 4.5, 0.15), G('shallow', 9, 5.5, 4, 2, 0.2), G('floor', 0, -5, 3.4, 2.6, 0, 0.4), G('deep', 14, -24, 12, 5, 0.2)],
  mines: [G('deep', -10.5, -3.5, 6, 4.5, 0.4), G('shallow', -5.5, -1, 2, 1.8, 0.4), G('deep', 10, 3, 3.6, 2.2, 0.2), G('deep', 9, -14, 7, 3.5, -0.2)],
  pass: [G('ice', -9, 1.5, 8, 3.1, 0.25), G('ice', 8.5, -8.5, 6, 3.6, -0.3), G('deep', -13, -15, 8, 3, 0.1)],
  city: [G('deep', -15, -2, 3.2, 26, 0)],
  camp: [], abyss: [G('deep', -9, 0, 6, 4, 0.4), G('shallow', 7, -5, 4, 2, -0.3), G('deep', 8, -13, 7, 3, 0.2)],
};

/** Земля сеткой 0,5 м по высоте дна; тропа вдоль z, как ждёт рендер. */
function soil(world: World, shores: Shores, pathX: (z: number) => number, height: (x: number, z: number) => number): void {
  const S = 12, N = 24;
  for (let cx = -48; cx < 48; cx += S) for (let cz = -54; cz < 30; cz += S) {
    const n = N + 1, g: Group = { position: new Int16Array(n * n * 4), normal: new Int8Array(n * n * 4), color: new Uint8Array(n * n * 4).fill(255), bake: new Uint8Array(n * n * 4), paint: new Int16Array(n * n * 4), index: new Uint16Array(N * N * 6) };
    const y = (x: number, z: number): number => shores.bed(x, z) + height(x, z) * (shores.bed(x, z) < -0.05 ? 0 : 1);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = (j * n + i) * 4, x = cx + (i / N) * S, z = cz + (j / N) * S, h = y(x, z), nx = y(x - 0.2, z) - y(x + 0.2, z), nz = y(x, z - 0.2) - y(x, z + 0.2), l = Math.hypot(nx, 0.4, nz), put = (a: Int16Array | Int8Array | Uint8Array, v: number[]): void => a.set(v.map(Math.round), k);
      put(g.position, [((i / N) * S - S / 2) / 2 / UNIT, h / 2 / UNIT, ((j / N) * S - S / 2) / 2 / UNIT, 0]);
      put(g.normal, [(nx / l) * 127, (0.4 / l) * 127, (nz / l) * 127, 0]);
      put(g.bake, [255 * Math.min(1, 1 + h * 0.4), 40, 0, 0]);
      const d = shores.bed(x, z) < -0.02 ? 0 : [0.4, 0.8, 1.2, 1.8].find((r) => [0, 1, 2, 3, 4, 5].some((q) => shores.bed(x + Math.cos(q * 1.047) * r, z + Math.sin(q * 1.047) * r) < -0.02)) ?? 7;
      put(g.paint, [Math.min(7.9, Math.abs(x - pathX(z))) / UNIT, d / UNIT, 7.9 / UNIT, 0]);
    }
    let o = 0;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * n + i; for (const v of [a, a + n, a + 1, a + 1, a + n, a + n + 1]) g.index[o++] = v; }
    world.view.addGround([{ group: g, until: 999 }], { at: [cx + S / 2, 0, cz + S / 2], scale: 2 });
  }
}

/** Вода эталона: глубина уже лежит в вершинах. */
function riverOf(d: ProbeData): Shores {
  const g = d.ground.find((x) => x.water)!, m = unpackModel(bytes(g.lods[0].model)).lods[0].solid!, n = m.position.length / 4, place = new Float32Array(n * 4), kind = new Float32Array(n * 2), nodes: number[][] = [];
  for (let i = 0; i < n; i++) { const [x, y, z] = [0, 1, 2].map((k) => m.position[i * 4 + k] * UNIT * g.scale), deep = m.paint[i * 4 + 1] * UNIT; place.set([x, z, y - deep, y], i * 4); kind[i * 2 + 1] = deep; nodes.push([x, z, deep, y]); }
  const near = (x: number, z: number): number[] => { let b = nodes[0], e = 1e9; for (const v of nodes) { const q = (v[0] - x) ** 2 + (v[1] - z) ** 2; if (q < e) { e = q; b = v; } } return e < 1 ? b : [0, 0, 0, 0]; };
  const bed = (x: number, z: number): number => { const v = near(x, z); return v[2] > 0 ? v[3] - v[2] : 0; };
  return { sheet: { place, kind, index: Uint32Array.from(m.index) }, bed, stand: bed, depth: (x, z) => Math.max(0, near(x, z)[2]), surface: (x, z) => near(x, z)[3], flow: [1, 0] };
}

const TREES = /pine|far|horizon/, GREEN = /grass|tuft|fern|clover|dock|bells|reed|lily|flower|leaf|twig|ivy/;
/** Перекрашивает листву: множитель и снег сверху. */
function recolor(g: Group, k: [number, number, number], snow = 0): Group {
  const c = g.color.slice();
  for (let i = 0; i < c.length; i += 4) {
    const y = Math.max(0, g.normal[i + 1] / 127), s = snow * Math.min(1, y * 1.5 + (g.bake[i + 1] / 255) * 0.35);
    for (let q = 0; q < 3; q++) { const v = (c[i + q] / 255) ** 2 * k[q]; c[i + q] = Math.min(255, Math.sqrt(v + ([0.62, 0.7, 0.84][q] - v) * s) * 255); }
  }
  return { ...g, color: c };
}

export function openScene(canvas: HTMLCanvasElement, data: ProbeData, place: Place, quality: Level, calm: boolean, crowd = 0): Scene {
  const forest = place === 'forest' || place === 'camp', grounds = LAND[place], shores = forest ? riverOf(data) : makeShores({ grounds });
  const beacon = { id: 'b', kind: 'beacon', x: -4.2, z: -7.6, face: 0, tags: [] };
  const world = openWorld(canvas, { map: { world: place === 'abyss' ? 'mines' : place, grounds, spots: [beacon] }, place, quality, calm, shores }), { view } = world;
  const models = new Map<string, Model>(), get = (n: string): Model => { let m = models.get(n); if (!m) models.set(n, (m = unpackModel(bytes(data.models[n])))); return m; };
  const at = (x: number, z: number, yaw = 0, s = 1, y = 0): THREE.Matrix4 => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));
  const statics: Parameters<typeof view.addStatic>[0] = [], dry = (x: number, z: number, m = 0.6): boolean => [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].every(([a, b]) => shores.bed(x + a, z + b) > -0.03);
  const path = (z: number): number => (forest ? 0 : place === 'city' ? 40 : 0.6 + Math.sin(z * 0.22) * 1.6);
  const keep = place === 'city' ? /tower|chest/ : place === 'mines' ? /tower|chest|rock|pebble|lamp/ : place === 'pass' ? /tower|ruins|chest|lamp|rock|fence/ : place === 'swamp' ? /tower|chest|lamp|rock|mush|stump|log|root|shroom|pebble/ : /tower|ruins|chest|rock|lamp|pebble|root/;
  const gray = place === 'pass' ? new Map<Model, Model>() : null;
  for (const s of data.statics) {
    if (!forest && (!keep.test(s.model) || (/pebble|paver|shroom|rock|root/.test(s.model) && !dry(s.m[12], s.m[14])))) continue;
    let model = get(s.model);
    if (gray) { let m = gray.get(model); if (!m) gray.set(model, (m = { ...model, lods: [{ ...model.lods[0], solid: recolor(model.lods[0].solid!, [1, 1, 1], /tower|ruins|rock/.test(s.model) ? 0.75 : 0.35) }] })); model = m; }
    statics.push({ model, at: new THREE.Matrix4().fromArray(s.m), far: s.far });
  }
  for (const s of data.scatters) {
    const name = s.lods[0][0], tree = TREES.test(name);
    if (!forest && !(place === 'swamp' || (place === 'pass' && tree) || (place === 'abyss' && tree))) continue;
    if (place === 'swamp' && /flower|ivy|bells/.test(name) || !tree && !GREEN.test(name)) continue;
    const src = floats(s.items), out: number[] = [];
    for (let i = 0; i < src.length; i += ITEM) {
      const x = src[i], z = src[i + 2], lily = /lily/.test(name), row = Array.from(src.subarray(i, i + ITEM));
      if (!forest) { if (tree && ((i / ITEM) % 5 < 1 || (Math.abs(x) < 6 && z > -9))) continue; if (dry(x, z, tree ? 1 : 0.2) === lily) continue; row[1] = lily ? -0.12 : 0; }
      out.push(...row);
    }
    const k: [number, number, number] = place === 'swamp' ? [0.85, 0.8, 0.55] : place === 'abyss' ? [0.9, 0.16, 0.95] : [1, 1, 1];
    if (out.length) view.addScatter({ lods: s.lods.map(([n, until]) => ({ group: forest ? get(n).lods[0].leaf! : recolor(get(n).lods[0].leaf!, k, place === 'pass' ? 0.95 : 0), until })), items: Float32Array.from(out), shadow: s.shadow, grass: s.grass, height: s.height });
  }
  if (forest) for (const g of data.ground) { if (!g.water) view.addGround(g.lods.map((l) => ({ group: unpackModel(bytes(l.model)).lods[0].solid!, until: l.until })), g); }
  else soil(world, shores, path, (x, z) => (place === 'city' ? -0.02 : (Math.sin(x * 0.7) * Math.cos(z * 0.6) + Math.sin(x * 0.31 + z * 0.4)) * (place === 'pass' ? 0.07 : 0.035)));

  // ---------- лампы: общие от эталона и свои ----------
  const lamps: WorldLamp[] = [{ at: [-0.05, 0.6, 2.35], color: '#ff9a45', power: 6, range: 4, cold: 1, warm: 0.2 }, { at: [1.4, 2.5, 2.3], color: '#ffb27a', power: 9, range: 7, cold: 1, warm: 0.3 }, { at: [-4.2, 5.6, -7.6], color: '#ffa54e', power: 85, range: 24, under: 0.42 }], T = '#46d8e0';
  const post = (x: number, y: number, z: number, color = '#ffa348', power = 11, range = 7, cold = 0): void => void lamps.push({ at: [x, y, z], color, power, range, cold, flicker: 0.12 });
  if (place !== 'city') for (const p of data.posts) post(p[0], p[1], p[2]);
  lamps.push({ at: [3.72, 1.25, -2.05], color: '#ffb03d', power: 4, range: 4, cold: 1, warm: 0.6 });
  if (forest || place === 'swamp') for (const [x, z, p] of [[-5.6, 1.4, 5], [6.1, 0.4, 5], [5, 2.6, 3]]) lamps.push({ at: [x, 0.8, z], color: T, power: p, range: 4, cold: 1, warm: 0 });
  const add = (model: Model, x: number, z: number, yaw = 0, s = 1, y = 0): void => void statics.push({ model, at: at(x, z, yaw, s, y) });

  if (place === 'swamp') { for (let i = 0; i < 6; i++) add(P.planks, -7.2 + Math.sin(i) * 0.12, 7 - i * 3.75, 0.06 * (i % 2 ? 1 : -1), 1, 0.05); for (const [x, z] of [[-6, 3], [8, -4.5], [-6, -13]]) { add(get('prop_lamp:std'), x, z, 1); post(x + 0.4, 1.6, z); } }
  if (place === 'mines') {
    const kinds = [P.crystal([0.35, 0.12, 0.85], 1), P.crystal([0.08, 0.5, 0.75], 4), P.crystal([0.8, 0.16, 0.5], 2)], tone = ['#8f5cff', '#46c8ff', '#ff6ac0'];
    for (const [i, [x, z, s]] of [[-6.6, 1.8, 1.1], [6.8, 0.8, 0.95], [5.6, -7, 1.3], [-9.5, -9.5, 1.5], [12, -4, 1.4], [-2.2, -13.5, 1.2], [3.6, 4.4, 0.55], [-3.8, 4.6, 0.6], [14, -14, 1.7], [-15, 2, 1.4], [6.2, -18, 1.4]].entries()) { add(kinds[i % 3], x, z, i, s); lamps.push({ at: [x, 0.9 * s, z], color: tone[i % 3], power: 7 * s, range: 4.5 + s, cold: 1, warm: 0.7, prism: true }); }
    const rocks = [P.cliff(1, [0.17, 0.145, 0.21]), P.cliff(2, [0.14, 0.13, 0.2]), P.cliff(5, [0.2, 0.16, 0.21])];
    for (let i = 0; i < 46; i++) { const a = (i / 46) * 6.283, r = 17 + ((i * 7) % 4) * 1.9, x = Math.cos(a) * r * 1.35 + 1, z = Math.sin(a) * r * 1.05 - 11; if (z < 5) add(rocks[i % 3], x, z, i, 1.15 + 0.25 * (i % 3)); }
    for (const [x, z] of [[-13, -8], [8.2, -10.5], [10.8, -1.4]]) add(rocks[(x + 20) % 3 | 0], x, z, x, 0.8);
    for (let i = 0; i < 11; i++) add(P.rail, 1.8, 7 - i * 3.98);
    for (const z of [-6.5, -14, -21]) { add(P.prop, 1.8, z); post(3.1, 2, z + 0.3); }
  }
  if (place === 'pass') {
    const rocks = [P.cliff(1, [0.2, 0.23, 0.31], true), P.cliff(3, [0.18, 0.2, 0.29], true)];
    for (const [i, [x, z, s]] of [[-13, -4, 1.1], [13, 1, 1], [15, -13, 1.7], [-17, -9, 1.5], [6, -17, 1.4], [-6, -21, 1.6], [20, -20, 2]].entries()) add(rocks[i % 2], x, z, i * 1.3, s);
    for (const [i, [x, z]] of [[-3.4, 2.6], [5.6, 3.2], [-7.6, -4.2], [7.4, -3.6], [1.5, -12], [-2, -17]].entries()) add(P.flag, x, z, i * 0.4 - 0.3, 0.95);
    add(P.brazier, 6.4, -1.6); lamps.push({ at: [6.4, 1.3, -1.6], color: '#ff8a3a', power: 7, range: 7, cold: 1, flicker: 0.25 });
    add(P.house(2.4, 2.4, 1.7, [0.36, 0.16, 0.1], [0.4, 0.1, 0.08], true), 11, -7.5, -0.45); post(9.9, 1.6, -5.2, '#ff9d48', 16, 7);
  }
  if (place === 'city') {
    const paint: [number, number, number][] = [[0.3, 0.15, 0.13], [0.24, 0.23, 0.29], [0.33, 0.21, 0.14], [0.2, 0.19, 0.27]], roofs: [number, number, number][] = [[0.13, 0.12, 0.19], [0.24, 0.09, 0.09]];
    const row: [number, number, number, number, number, number][] = [[-9.4, -8.5, 2.1, 4.4, 1.8, 0.1], [3.2, -11.5, 2.6, 4.5, 1.9, 0], [8.8, -10, 2.2, 3, 1.8, -0.2], [12.2, -3.6, 1.9, 4.4, 1.7, -1.35], [13, 3.4, 1.9, 3, 1.8, -1.45], [-10, 4.6, 1.8, 3, 1.5, 1.45], [-5, -17.5, 2.6, 4.5, 2, 0], [2, -20.5, 2.6, 3, 2, 0], [9.5, -19, 2.6, 4.5, 2, 0], [17, -13, 2.4, 4.5, 2, -0.6], [-21.5, -8, 2.4, 3, 2, 0.9], [-22, -17, 2.6, 4.5, 2, 0.5], [21, -4, 2.4, 3, 2, -1.2]];
    row.forEach(([x, z, w, h, d, a], i) => { add(P.house(w, h, d, paint[i % 4], roofs[i % 2]), x, z, a); const n = [Math.sin(a), Math.cos(a)]; for (const s of [-0.5, 0.5]) lamps.push({ at: [x + n[0] * (d + 0.5) + n[1] * w * s, 1.6, z + n[1] * (d + 0.5) - n[0] * w * s], color: '#ff9640', power: 7, range: 5, cold: i === 3 ? 1 : 0, flicker: 0.05 }); });
    for (const [x, z] of [[-3.3, 2.8], [5.6, 2.2], [6, -6.2], [-8, -3.6], [-1.6, -14]]) { add(P.lampPost, x, z); post(x, 2.65, z, '#ffab52', 15, 8, x < -3 && z > 0 ? 1 : 0); }
    const items: number[][] = [[], [], []], q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    for (let j = 0; j < 110; j++) for (let i = 0; i < 95; i++) { const x = (i - 47) * 0.5 + (j % 2) * 0.25 + 4, z = 8 - j * 0.38, k = (i * 7 + j * 13) % 11; if (!dry(x, z, 0.4)) continue; q.setFromAxisAngle(up, (k - 5) * 0.06); const v = 0.8 + ((i * 5 + j * 3) % 7) * 0.065; items[k % 3].push(x + (k - 5) * 0.008, ((i * 3 + j * 7) % 5) * 0.007, z, 1, q.x, q.y, q.z, q.w, v, v, v * (0.96 + (k % 3) * 0.05)); }
    items.forEach((l, i) => view.addScatter({ lods: [{ group: P.cobble(i * 1.7), until: 14 }, { group: P.cobbleFar(i * 1.7), until: 99 }], items: Float32Array.from(l), shadow: false, height: 0.4 }, 'solid'));
  }
  if (place === 'abyss') { const rocks = [P.cliff(1, [0.15, 0.09, 0.19]), P.cliff(4, [0.12, 0.09, 0.18])], c = P.crystal([0.8, 0.12, 0.35], 3); for (const [i, [x, z, s]] of [[-13, -6, 1.3], [12, 0, 1.1], [14, -12, 1.7], [-4, -19, 1.5], [6, -20, 1.8], [-18, -14, 1.9]].entries()) add(rocks[i % 2], x, z, i, s); for (const [i, [x, z, s]] of [[-6, 3, 0.9], [6.6, 1.6, 0.8], [5, -9, 1.2], [-9, -9, 1.3]].entries()) { add(c, x, z, i, s); lamps.push({ at: [x, 0.9, z], color: '#ff5a70', power: 7, range: 5, cold: 1, warm: 0.8 }); } }
  view.addStatic(statics);
  world.setLamps(lamps);

  // ---------- живые ----------
  const crowds = new Map<string, ReturnType<typeof view.addCrowd>>(), actors: Actor[] = [], lift = forest ? null : 0;
  for (const a of data.actors) {
    let c = crowds.get(a.model);
    if (!c) crowds.set(a.model, (c = view.addCrowd(get(a.model), a.kind, 64)));
    const o = c.add(), [x, y, z, s, ...q] = a.item;
    o.position.set(x, lift ?? y, z); o.turn.set(q[0], q[1], q[2], q[3]); o.scale = s;
    actors.push(o);
  }
  // толпа вокруг героя: копии врагов эталона по кольцам
  const foesOf = data.actors.filter((a) => a.kind !== 'hero');
  for (let i = 0; actors.length - 1 < crowd; i++) {
    const a = foesOf[i % foesOf.length], turn = i * 2.39996, r = 3 + Math.sqrt(i) * 1.45, o = crowds.get(a.model)!.add();
    o.position.set(Math.cos(turn) * r, lift ?? 0, Math.sin(turn) * r - 2);
    if (!forest) o.position.y = shores.stand(o.position.x, o.position.z);
    o.turn.setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(-o.position.x, -2 - o.position.z)); o.scale = a.item[3];
    actors.push(o);
  }
  const hero = actors[data.actors.findIndex((a) => a.kind === 'hero')], start = hero.position.clone(), lan = new THREE.Vector3(...(data.lamp as [number, number, number])), lanNow = new THREE.Vector3();
  const env: Env = { water: 0, waterTarget: 0, waterSpeed: 0, sight: place === 'mines' ? 9 : FOREVER, shootRange: FOREVER, dark: false, warm: 0, warmTarget: 0, weather: '', foeTempo: 1, bossTempo: 1, accel: 0.1 };
  const foes = actors.map((a, i) => ({ ...blankActor(), id: i + 1, x: a.position.x, z: a.position.z }));
  const state = { time: 10, env, zones: [] as ReturnType<typeof blankZone>[], props: place === 'swamp' ? [[-4.6, -4.4], [3.6, 3.4], [7, -6.5]].map(([x, z], i) => ({ id: i + 40, def: 'gas', x, z, face: 0, px: x, pz: z, vx: 0, vz: 0, r: 0.5, state: '', since: 0, until: 0, hp: 1, uses: 0, light: 0, solid: false, spot: '', dead: false, data: {} })) : [], actors: foes, hero: { id: actors.indexOf(hero) + 1 } };
  const focus = new THREE.Vector3(start.x, 0.9, start.z);
  // свет от фонаря на самом герое, как в эталоне: идёт за ним
  const own = [[-0.5, 2], [0.9, 2.7]];
  const scene: Scene = {
    world, state: state as unknown as Scene['state'], focus, hero,
    place(x, z) { const f = foes[state.hero.id - 1]; f.x = x; f.z = z; hero.position.set(x, lift ?? start.y, z); if (!forest) hero.position.y = shores.stand(x, z); focus.set(x, 0.9, z); },
    frame(camera, dt) {
      state.time += dt;
      own.forEach(([x, z], i) => { lamps[i].at[0] = hero.position.x + x; lamps[i].at[2] = hero.position.z + z; });
      view.setLantern(lanNow.copy(lan).add(hero.position).sub(start), '#ffa65c', (30 - 20 * env.warm) * PLACES[place].lantern, 16);
      world.frame(scene.state as unknown as WorldState, camera, focus, dt);
    },
  };
  return scene;
}
export const gustZone = (time: number): ReturnType<typeof blankZone> => Object.assign(blankZone(), { id: 900, def: 'wind', shape: { ...blankZone().shape, r: 60 }, from: time, until: time + 3, windX: 1.85, windZ: 0.75 });
