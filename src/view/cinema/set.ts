// Площадка картинок: вид, погода, земля, предметы и куклы. Всё из готовых моделей игры.
import * as THREE from 'three';
import { loadModel } from '../anim/load.ts';
import { play, type Clip } from '../anim/clips.ts';
import { pose, skeleton, solve, STEP, world, write, type Pose, type Skeleton, type World } from '../anim/skeleton.ts';
import { point, vec } from '../anim/vec.ts';
import { bake, type Act } from '../camp/puppet.ts';
import { createView, type Lamp, type Placed, type Placement, type View } from '../render/index.ts';
import type { Actor, Crowd } from '../render/crowd.ts';
import { UNIT, type Group, type Model } from '../render/model.ts';
import type { Mood } from '../render/mood.ts';
import type { Level } from '../render/quality.ts';
import { attachWorld, PLACES, type Place, type WorldLamp, type WorldState } from '../world/index.ts';

export type P3 = readonly [number, number, number];
/** Предмет: модель, место, поворот, размер, подъём над землёй. */
export type Put = readonly [model: string, x: number, z: number, turn?: number, scale?: number, up?: number];
export interface SetOptions { quality: Level; calm?: boolean; lessFlashes?: boolean; root?: string }

const FAR = 1e6, UP = new THREE.Vector3(0, 1, 0), Q = new THREE.Quaternion();
/** Повторяемая случайность: картинка одинакова при каждом показе. */
export const dice = (seed: number): (() => number) => { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

/** Кусок земли size × size, высота и тропа по своим функциям. path: метров до середины тропы. */
function soil(size: number, n: number, height: (x: number, z: number) => number, path: (x: number, z: number) => number): Group {
  const row = n + 1, all = row * row * 4, g: Group = { position: new Int16Array(all), normal: new Int8Array(all), color: new Uint8Array(all).fill(255), bake: new Uint8Array(all), paint: new Int16Array(all), index: new Uint16Array(n * n * 6) }, e = size / n;
  let v = 0, i = 0;
  for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++, v += 4) {
    const x = (a / n - 0.5) * size, z = (b / n - 0.5) * size, dx = (height(x - e, z) - height(x + e, z)) / (2 * e), dz = (height(x, z - e) - height(x, z + e)) / (2 * e), l = Math.hypot(dx, 1, dz);
    g.position.set([x / SCALE / UNIT, height(x, z) / SCALE / UNIT, z / SCALE / UNIT, 0], v); g.normal.set([(dx / l) * 127, 127 / l, (dz / l) * 127, 0], v);
    g.bake.set([255, 0, 0, 0], v); g.paint.set([Math.min(7.9, path(x, z)) / UNIT, 7.9 / UNIT, 7.9 / UNIT, 0], v);
  }
  for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const o = b * row + a, u = o + row; g.index.set([o, u, o + 1, o + 1, u, u + 1], i); i += 6; }
  return g;
}
/** Сетка модели держит координаты до 8 м: большая земля хранится уменьшенной. */
const SCALE = 12;

/** Кукла: модели на одном скелете и свои движения, поза в долях круга. */
export class Doll {
  readonly s: Skeleton; readonly pose: Pose; readonly world: World;
  readonly #clips: Record<string, Clip>; readonly #parts: { crowd: Crowd; actor: Actor }[]; readonly #out = vec(); readonly #size: number;
  x = 0; y = 0; z = 0; turn = 0;
  constructor(view: View, models: readonly Model[], acts: Readonly<Record<string, Act | Clip>>, size = 1) {
    this.s = skeleton(models[0].bones!); this.pose = pose(this.s); this.world = world(this.s); this.#size = size;
    this.#clips = Object.fromEntries(Object.entries(acts).map(([k, a]) => [k, 'keys' in a ? bake(this.s, a) : a]));
    this.#parts = models.map((m) => { const crowd = view.addCrowd(m, 'hero', 1); return { crowd, actor: crowd.add() }; });
    for (const p of this.#parts) { p.actor.scale = size; p.actor.visible = false; } // до первой позы куклы нет
  }
  /** Встать и принять позу. drop: кость, вещь на которой прячется под землю. */
  set(act: string, u: number, x: number, y: number, z: number, turn: number, drop = ''): void {
    this.x = x; this.y = y; this.z = z; this.turn = turn;
    play(this.pose, this.#clips[act], u); this.#down = 0;
    this.show(drop);
  }
  #down = 0;
  /** Записать позу, если её поправили после set. */
  show(drop = ''): void {
    const b = drop ? this.s.index[drop] : -1;
    solve(this.s, this.pose, this.world);
    if (b >= 0) { this.#down = 40; this.world[b * 12 + 7] -= this.#down; }
    for (const { crowd, actor } of this.#parts) { write(this.s, this.world, crowd.bones, actor.row); actor.position.set(this.x, this.y, this.z); actor.turn.setFromAxisAngle(UP, this.turn); actor.visible = true; }
    if (b >= 0) this.world[b * 12 + 7] += this.#down;
  }
  /** Точка кости в мире картинки; at от места кости в покое. */
  at(bone: string, at: ArrayLike<number> = ZERO): P3 {
    const o = point(this.#out, this.world, this.s.index[bone], at), c = Math.cos(this.turn), n = Math.sin(this.turn), k = this.#size;
    return [this.x + (o[0] * c + o[2] * n) * k, this.y + o[1] * k, this.z + (o[2] * c - o[0] * n) * k];
  }
  /** Повернуть кость сверх движения: голова вслед за кем-то. */
  bend(bone: string, x: number, y: number, z: number): void {
    const o = this.s.index[bone] * STEP, p = this.pose;
    E.set(x, y, z, 'YXZ'); Q.fromArray(p, o); Q.multiply(R.setFromEuler(E)); Q.toArray(p, o);
  }
  visible(v: boolean): void { for (const p of this.#parts) p.actor.visible = v; }
}
const ZERO = [0, 0, 0] as const, E = new THREE.Euler(), R = new THREE.Quaternion();

/** Искры, огоньки и звёзды: число задано сразу, каждый кадр их ставит картинка. */
export interface Dots { put(i: number, x: number, y: number, z: number, size: number, color: P3): void; flush(): void }

export type CinemaSet = Awaited<ReturnType<typeof openSet>>;
export async function openSet(canvas: HTMLCanvasElement, place: Place, moods: { cold: Mood; warm: Mood }, names: readonly string[], o: SetOptions) {
  const models = new Map<string, Model>();
  await Promise.all([...new Set(names)].map(async (n) => void models.set(n, await loadModel(n, o.root))));
  const view = createView(canvas, { quality: o.quality, ...moods }), air = attachWorld(view, { map: { world: 'camp', grounds: [], spots: [] }, place, quality: o.quality, calm: o.calm, lessFlashes: o.lessFlashes });
  const model = (n: string): Model => { const m = models.get(n); if (!m) throw new Error(`картинке нужна модель ${n}, а в списке её нет`); return m; };
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 0.15, 170), focus = new THREE.Vector3(), lantern = new THREE.Vector3(), lamps: Lamp[] = [];
  const env = { water: 0, sight: FAR, dark: false, warm: 0, weather: '' }, state = { time: 20, env, zones: [], props: [], actors: [], hero: { id: 1 } };
  let own: readonly Lamp[] = [], fire: { at: P3; power: number; range: number } | null = null;

  /** Предметы одним слиянием: твёрдое в куски, листва в поля. ground: высота земли под ними. */
  function put(list: readonly Put[], ground: (x: number, z: number) => number, dx = 0): Placed {
    const solid: Placement[] = [], leaves = new Map<string, number[]>(), placed: Placed[] = [];
    for (const [name, x, z, turn = 0, scale = 1, up = 0] of list) {
      const m = model(name), y = ground(x, z) + up, l = m.lods[0];
      if (l.solid || l.glass) solid.push({ model: m, at: new THREE.Matrix4().compose(new THREE.Vector3(x + dx, y, z), Q.setFromAxisAngle(UP, turn), new THREE.Vector3(scale, scale, scale)) });
      if (l.leaf) { let a = leaves.get(name); if (!a) leaves.set(name, (a = [])); const k = 0.92 + 0.16 * Math.abs(Math.sin(x * 12.9 + z * 78.2)); a.push(x + dx, y, z, scale, 0, Math.sin(turn / 2), 0, Math.cos(turn / 2), k, k, k); }
    }
    if (solid.length) placed.push(view.addStatic(solid));
    for (const [name, items] of leaves) {
      const lods = model(name).lods.filter((l) => l.leaf), last = lods.length - 1;
      placed.push(view.addScatter({ lods: lods.map((l, i) => ({ group: l.leaf!, until: i === last ? 160 : [26, 45, 80][i] })), items: Float32Array.from(items), shadow: !name.includes('grass'), height: name.includes('grass') || name.includes('flower') || name.includes('clover') ? 0.8 : 9 }));
    }
    return { remove: () => { for (const p of placed) p.remove(); } };
  }
  return {
    view, air, camera, model, env, put,
    ground(size: number, n: number, height: (x: number, z: number) => number, path: (x: number, z: number) => number, dx = 0): Placed { return view.addGround([{ group: soil(size, n, height, path), until: 500 }], { at: [dx, 0, 0], scale: SCALE, water: false }); },
    /** Подвижная вещь без своих движений: фонарь. */
    thing(name: string): Actor { const a = view.addCrowd(model(name), 'hero', 1).add(); a.visible = false; return a; },
    prop(name: string): Actor { return view.addCrowd(model(name), 'prop', 1).add(); },
    dots(count: number): Dots {
      const at = new Float32Array(count * 4), color = new Float32Array(count * 3), s = view.addSparks(at, color);
      return { put(i, x, y, z, size, c) { at.set([x, y, z, size], i * 4); color.set(c, i * 3); }, flush() { s.refresh(); } };
    },
    /** Лампы, которые гаснут и горят вместе с миром. */
    lamps(list: readonly WorldLamp[]): void { air.setLamps(list); },
    /** Свои лампы кадра. */
    glow(list: readonly Lamp[]): void { own = list; },
    /** Фонарь: свет с тенью. */
    lantern(at: P3, power: number, range: number): void { fire = power > 0.01 ? { at, power, range } : null; },
    /** Камера: откуда, куда, угол по высоте, запас резкости в метрах. На узком экране угол растёт, чтобы края не потерялись. */
    shoot(from: P3, to: P3, fov: number, sharp = 6): void {
      const wide = 1.6 / camera.aspect;
      camera.fov = wide > 1 ? (Math.atan(Math.tan((fov * Math.PI) / 360) * wide) * 360) / Math.PI : fov;
      camera.position.set(...from); camera.lookAt(...to); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
      focus.set(...to); view.look.focus[0] = camera.position.distanceTo(focus); view.look.focus[1] = sharp;
    },
    size(w: number, h: number): void { view.resize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h))); camera.aspect = w / h; },
    draw(dt: number): void {
      state.time += dt;
      air.update(state as unknown as WorldState, focus, dt);
      lamps.length = 0; lamps.push(...air.shine, ...own); view.setLamps(lamps);
      if (fire) lantern.set(...fire.at);
      view.setLantern(lantern, '#ffa65c', fire ? fire.power * PLACES[place].lantern : 0, fire?.range ?? 1);
      view.render(camera, focus, dt);
    },
    dispose(): void { air.dispose(); view.dispose(); view.renderer.forceContextLoss(); },
  };
}
