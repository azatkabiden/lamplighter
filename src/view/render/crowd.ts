// Герой и враги: каждая модель рисуется одним вызовом на все копии, кости всех копий лежат в общей текстуре.
import * as THREE from 'three';
import { append, fold, FOLD, lookOf, type Look } from './world.ts';
import { UNIT } from './model.ts';

export const MAX_BONES = 48;
export const MAX_ACTORS = 128;
const ROW = MAX_BONES * 3 * 4;

export class BoneTexture {
  readonly data = new Float32Array(ROW * MAX_ACTORS);
  readonly #dirty = new Uint8Array(MAX_ACTORS);
  readonly texture = new THREE.DataTexture(this.data, MAX_BONES * 3, MAX_ACTORS, THREE.RGBAFormat, THREE.FloatType);
  #free = Array.from({ length: MAX_ACTORS }, (_, i) => MAX_ACTORS - 1 - i);

  take(): number {
    const row = this.#free.pop();
    if (row === undefined) throw new Error('живых больше ' + MAX_ACTORS);
    for (let b = 0; b < MAX_BONES; b++) this.set(row, b, IDENTITY);
    return row;
  }
  constructor() { this.texture.needsUpdate = true; }

  /** Заливает только изменённые строки. Свой вызов, потому что частичная заливка Three каждый раз спрашивает состояние у видеокарты и ждёт её. */
  upload(renderer: THREE.WebGLRenderer): void {
    const gl = renderer.getContext() as WebGL2RenderingContext, known = renderer.properties.get(this.texture) as { __webglTexture?: WebGLTexture }, dirty = this.#dirty;
    if (!known.__webglTexture) { renderer.initTexture(this.texture); dirty.fill(0); return; }
    let bound = false;
    for (let y = 0; y < MAX_ACTORS; y++) {
      if (!dirty[y]) continue;
      const from = y;
      while (y < MAX_ACTORS && dirty[y]) dirty[y++] = 0;
      if (!bound) {
        bound = true;
        renderer.state.activeTexture(gl.TEXTURE0);
        renderer.state.bindTexture(gl.TEXTURE_2D, known.__webglTexture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, from, MAX_BONES * 3, y - from, gl.RGBA, gl.FLOAT, this.data, from * ROW);
    }
  }
  give(row: number): void { this.#free.push(row); }

  /** m: матрица кости из позы покоя в текущую, по столбцам, как в Three. */
  set(row: number, bone: number, m: ArrayLike<number>): void {
    const d = this.data, o = row * ROW + bone * 12;
    this.#dirty[row] = 1;
    d[o] = m[0]; d[o + 1] = m[4]; d[o + 2] = m[8]; d[o + 3] = m[12];
    d[o + 4] = m[1]; d[o + 5] = m[5]; d[o + 6] = m[9]; d[o + 7] = m[13];
    d[o + 8] = m[2]; d[o + 9] = m[6]; d[o + 10] = m[10]; d[o + 11] = m[14];
  }
}
const IDENTITY = new THREE.Matrix4().elements;

/** Один живой. Поля меняют напрямую, картинка подхватывает их на следующем кадре. */
export type Actor = { readonly row: number; readonly position: THREE.Vector3; readonly turn: THREE.Quaternion; scale: number; readonly tint: THREE.Color; flash: number; visible: boolean; /** Меньше 1: сквозь копию видно. Только у толп 'prop'. */ opacity: number; /** Высота земли под ним: у летящих и прыгающих. Нет: стоит на position.y. */ floor?: number };

const byte = (v: number): number => Math.min(255, Math.max(0, v));

/** Копии, которые рисуются одной сеткой: свой список на каждую ступень и отдельный на тени. */
class Ranks {
  readonly pos: THREE.InstancedBufferAttribute;
  readonly rot: THREE.InstancedBufferAttribute;
  readonly col: THREE.InstancedBufferAttribute;
  readonly row: THREE.InstancedBufferAttribute;
  readonly geometries: THREE.InstancedBufferGeometry[];
  count = 0;
  readonly tris: number;
  readonly look: Look;

  constructor(bases: THREE.BufferGeometry[], capacity: number) {
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.rot = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.col = new THREE.InstancedBufferAttribute(new Uint8Array(capacity * 4), 4, true);
    this.row = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    for (const a of [this.pos, this.rot, this.col, this.row]) a.setUsage(THREE.DynamicDrawUsage);
    this.tris = bases.reduce((n, b) => n + (b.index?.count ?? 0) / 3, 0);
    this.look = bases.reduce<Look>((n, b) => { const l = lookOf(b); return { area: n.area + l.area, glow: n.glow + l.glow }; }, { area: 0, glow: 0 });
    this.geometries = bases.map((b) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const [k, a] of Object.entries(b.attributes)) g.setAttribute(k, a);
      g.setIndex(b.index);
      g.instanceCount = 0;
      return g.setAttribute('iPos', this.pos).setAttribute('iRot', this.rot).setAttribute('iCol', this.col).setAttribute('iBone', this.row) as THREE.InstancedBufferGeometry;
    });
  }

  put(a: Actor, row = a.row): void {
    const n = this.count++, o = n * 4, P = this.pos.array, R = this.rot.array, C = this.col.array;
    P[o] = a.position.x; P[o + 1] = a.position.y; P[o + 2] = a.position.z; P[o + 3] = a.scale;
    R[o] = a.turn.x; R[o + 1] = a.turn.y; R[o + 2] = a.turn.z; R[o + 3] = a.turn.w;
    // 2 и 1 это пределы: больше байт переполнится и цвет пойдёт с нуля
    C[o] = byte(a.tint.r * 127.5); C[o + 1] = byte(a.tint.g * 127.5); C[o + 2] = byte(a.tint.b * 127.5); C[o + 3] = byte(a.flash * 255);
    this.row.array[n] = row;
  }

  join(from: Ranks): void {
    const at = this.count, n = from.count;
    append(this.pos, at, from.pos, n); append(this.rot, at, from.rot, n); append(this.col, at, from.col, n); append(this.row, at, from.row, n);
    this.count = at + n;
  }

  flush(): void {
    for (const g of this.geometries) g.instanceCount = this.count;
    if (this.count) this.pos.needsUpdate = this.rot.needsUpdate = this.col.needsUpdate = this.row.needsUpdate = true;
  }
}

/** Дальше этого от камеры враг рисуется второй ступенью, метры. Герой при обычной камере в 21,5 м: все, кто дерётся рядом с ним, и сзади до 3,7 м, в ближней ступени. */
export const FAR_ACTOR = 24.5;
/** В кадре больше from живых: ближние ступени врагов и растений кончаются раньше, обратно при меньше till. В такой толпе разницы не видно, а кадр держится в миллионе треугольников. near: доля дальности для врагов, plants: для растений. */
export const THRONG = { from: 24, till: 18, near: 0.8, plants: 0.75 };

/** Ширина пятна под ногами по модели: четыре пятых вершин внутри, торчащее оружие не считается. */
export function footOf(position: ArrayLike<number>, unit: number): number {
  const all: number[] = [];
  for (let i = 0; i < position.length; i += 4) all.push(Math.hypot(position[i], position[i + 2]));
  all.sort((a, b) => a - b);
  return all.length ? Math.max(0.3, all[Math.floor(all.length * 0.8)] * unit * 1.7) : 0.3;
}

/** Треугольники для контура: без листов вроде плаща. У листа нет изнанки, и со спины он залился бы краской целиком. */
export function solidIndex(position: ArrayLike<number>, index: ArrayLike<number>): Uint32Array {
  // одинаковые точки швов считаем одной
  const same = new Map<string, number>(), at: number[] = [], up: number[] = [];
  for (let i = 0; i < position.length / 4; i++) { const k = `${position[i * 4]},${position[i * 4 + 1]},${position[i * 4 + 2]}`; if (!same.has(k)) same.set(k, i); at.push(same.get(k)!); up.push(i); }
  const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = root(at[index[i]]); up[root(at[index[i + 1]])] = a; up[root(at[index[i + 2]])] = a; }
  // у закрытого тела площади граней гасят друг друга, у листа складываются
  const parts = new Map<number, [x: number, y: number, z: number, all: number]>();
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 4, index[i + 1] * 4, index[i + 2] * 4], side = (p: number, k: number): number => position[p + k] - position[a + k];
    const x = side(b, 1) * side(c, 2) - side(b, 2) * side(c, 1), y = side(b, 2) * side(c, 0) - side(b, 0) * side(c, 2), z = side(b, 0) * side(c, 1) - side(b, 1) * side(c, 0), r = root(at[index[i]]), s = parts.get(r) ?? [0, 0, 0, 0];
    s[0] += x; s[1] += y; s[2] += z; s[3] += Math.hypot(x, y, z);
    parts.set(r, s);
  }
  const out: number[] = [];
  for (let i = 0; i < index.length; i += 3) { const [x, y, z, all] = parts.get(root(at[index[i]]))!; if (Math.hypot(x, y, z) < 0.5 * all) out.push(index[i], index[i + 1], index[i + 2]); }
  return Uint32Array.from(out);
}

/** Клетка, в которой точки теневой сетки сливаются в одну, м. Герою такая груба: фонарь у него в руке, и тень рядом растянута. */
const SHADE_CELL = 0.12;
/** Сетка для теней и маски силуэта: точки одной кости из одной клетки сливаются, схлопнувшиеся грани пропадают. Точки, что смотрят в разные стороны, остаются врозь: иначе тонкие ноги и клинки остались бы без тени. */
export function coarse(position: ArrayLike<number>, normal: ArrayLike<number>, skin: ArrayLike<number> | undefined, index: ArrayLike<number>, cell: number): Uint32Array {
  const first = new Map<number, number>(), at = new Uint32Array(position.length / 4), step = (v: number): number => (Math.floor(v / cell) + 256) & 511;
  for (let i = 0, o = 0; i < at.length; i++, o += 4) {
    // вершина держится двух костей, третье число: доля первой
    const bone = skin ? (skin[o + 2] < 128 ? skin[o + 1] : skin[o]) : 0, side = (normal[o] < 0 ? 1 : 0) + (normal[o + 1] < 0 ? 2 : 0) + (normal[o + 2] < 0 ? 4 : 0);
    const key = (((bone * 8 + side) * 512 + step(position[o])) * 512 + step(position[o + 1])) * 512 + step(position[o + 2]), known = first.get(key);
    if (known === undefined) first.set(key, i);
    at[i] = known ?? i;
  }
  const out: number[] = [], seen = new Set<number>(), n = at.length;
  for (let i = 0; i < index.length; i += 3) {
    let a = at[index[i]], b = at[index[i + 1]], c = at[index[i + 2]];
    if (a === b || b === c || a === c) continue;
    while (a > b || a > c) [a, b, c] = [b, c, a];
    const key = (a * n + b) * n + c;
    if (!seen.has(key)) { seen.add(key); out.push(a, b, c); }
  }
  return Uint32Array.from(out);
}
/** Та же сетка на тех же точках, упрощённая для теней. */
export function shadeOf(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const { position, normal, aSkin } = g.attributes, out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
  return out.setIndex(new THREE.BufferAttribute(coarse(position.array, normal.array, aSkin?.array, g.index!.array, SHADE_CELL / UNIT), 1));
}

/** Пятна под ногами всех живых одним вызовом. Тень фонаря и солнца ложится вбок, а это показывает, где тело стоит. */
export class Spots {
  readonly geometry = new THREE.InstancedBufferGeometry();
  readonly #at = new THREE.InstancedBufferAttribute(new Float32Array(MAX_ACTORS * 4), 4);
  #count = 0;

  constructor() {
    this.#at.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)).setAttribute('iPos', this.#at).setIndex([0, 2, 1, 0, 3, 2]);
    this.geometry.instanceCount = 0;
  }
  clear(): void { this.#count = 0; }
  put(a: Actor, r: number): void {
    const d = this.#at.array, o = this.#count * 4;
    // голова и тело героя это две толпы на одном месте: пятно одно
    if (this.#count && d[o - 4] === Math.fround(a.position.x) && d[o - 2] === Math.fround(a.position.z)) return;
    const floor = a.floor ?? a.position.y;
    d[o] = a.position.x; d[o + 1] = floor; d[o + 2] = a.position.z;
    // чем выше взлетел, тем пятно меньше
    d[o + 3] = (r * a.scale) / (1 + 0.35 * Math.max(0, a.position.y - floor));
    this.#count++;
  }
  get count(): number { return this.#count; }
  flush(): void { this.geometry.instanceCount = this.#count; this.#at.clearUpdateRanges(); this.#at.addUpdateRange(0, this.#count * 4); if (this.#count) this.#at.needsUpdate = true; }
}

/** Все копии одной модели. */
export class Crowd {
  readonly actors: Actor[] = [];
  /** ступени от ближней к дальней, последней идёт теневая */
  readonly ranks: Ranks[];
  readonly geometries: THREE.InstancedBufferGeometry[];
  /** Копии, которые сейчас закрывают героя: рисуются отдельно, полупрозрачными. */
  readonly ghosts: Ranks | null;
  readonly bones: BoneTexture;
  readonly radius: number;
  readonly capacity: number;
  /** Радиус пятна под ногами, 0: без пятна (вещь в руках). */
  readonly foot: number;
  readonly #until: number[];
  /** Со своей строкой костей. */
  readonly boned: boolean;

  /** lods: сетки каждой ступени; shade: что рисовать в тень; until: до какого расстояния от камеры ступень годится. */
  constructor(lods: THREE.BufferGeometry[][], bones: BoneTexture, radius: number, capacity: number, o: { shade?: THREE.BufferGeometry[]; ghosts?: THREE.BufferGeometry[]; until?: number[]; boned?: boolean; foot?: number } = {}) {
    this.foot = o.foot ?? 0;
    this.capacity = capacity;
    this.bones = bones;
    this.radius = radius;
    this.#until = o.until ?? [];
    this.boned = o.boned ?? true;
    this.ranks = [...lods, o.shade ?? []].map((b) => new Ranks(b, capacity));
    this.ghosts = o.ghosts ? new Ranks(o.ghosts, capacity) : null;
    this.geometries = this.ranks.flatMap((r) => r.geometries);
  }

  add(): Actor {
    if (this.actors.length >= this.capacity) throw new Error('толпа полна');
    const a: Actor = { row: this.boned ? this.bones.take() : 0, position: new THREE.Vector3(), turn: new THREE.Quaternion(), scale: 1, tint: new THREE.Color(1, 1, 1), flash: 0, visible: true, opacity: 1 };
    this.actors.push(a);
    return a;
  }
  remove(a: Actor): void {
    const i = this.actors.indexOf(a);
    if (i < 0) return;
    this.actors.splice(i, 1);
    if (this.boned) this.bones.give(a.row);
  }

  /** Сколько живых попадает в кадр. */
  count(seen: (center: THREE.Vector3, radius: number) => boolean): number {
    let n = 0;
    for (const a of this.actors) if (a.visible && seen(a.position, this.radius * a.scale)) n++;
    return n;
  }

  /** Есть ли кто-то ближе far к точке: дальше тень рисовать незачем. */
  within(at: THREE.Vector3, far: number): boolean {
    for (const a of this.actors) if (a.visible && a.position.distanceTo(at) < far + this.radius * a.scale) return true;
    return false;
  }

  update(seen: (center: THREE.Vector3, radius: number) => boolean, eye: THREE.Vector3, scale = 1, spots?: Spots): void {
    const last = this.ranks.length - 1;
    for (const r of this.ranks) r.count = 0;
    if (this.ghosts) this.ghosts.count = 0;
    for (const a of this.actors) {
      if (!a.visible || !seen(a.position, this.radius * a.scale + 3)) continue;
      if (spots && this.foot) spots.put(a, this.foot);
      const d = a.position.distanceTo(eye);
      let k = 0;
      while (k < last - 1 && d >= (this.#until[k] ?? FAR_ACTOR) * scale) k++;
      if (a.opacity < 1 && this.ghosts) this.ghosts.put(a, a.opacity); else this.ranks[k].put(a);
      this.ranks[last].put(a);
    }
    fold(this.ranks, FOLD / 2, last);
    for (const r of this.ranks) r.flush();
    this.ghosts?.flush();
  }
}
