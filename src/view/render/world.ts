// Окружение: неподвижные предметы склеены по кускам карты, трава и деревья расставлены копиями с упрощением вдали.
import * as THREE from 'three';
import { MAT, UNIT, type Group, type Model } from './model.ts';

export const CHUNK = 8;
/** Склеенный кусок хранит точки вдвое грубее (0,5 мм), зато вмещает ±16 м. */
export const CHUNK_SCALE = 2;

export function geometryOf(g: Group): THREE.BufferGeometry {
  const b = new THREE.BufferGeometry();
  b.setAttribute('position', new THREE.BufferAttribute(g.position, 4));
  b.setAttribute('normal', new THREE.BufferAttribute(g.normal, 4, true));
  b.setAttribute('aCol', new THREE.BufferAttribute(g.color, 4, true));
  b.setAttribute('aBake', new THREE.BufferAttribute(g.bake, 4, true));
  b.setAttribute('aUvw', new THREE.BufferAttribute(g.paint, 4));
  if (g.skin) b.setAttribute('aSkin', new THREE.BufferAttribute(g.skin, 4, true));
  b.setIndex(new THREE.BufferAttribute(g.index, 1));
  return b;
}

/** Трава: в свободных числах росписи лежит, куда и насколько вершина отстоит от середины травинки. По ним шейдер не даёт ей стать уже точки экрана. */
export function slim(g: Group): Group {
  const n = g.position.length / 4, up = Int32Array.from({ length: n }, (_, i) => i), paint = g.paint.slice(), P = g.position;
  const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < g.index.length; i += 3) for (const k of [1, 2]) up[root(g.index[i + k])] = root(g.index[i]);
  // поперёк травинки роспись стоит на одной высоте
  const rows = new Map<string, number[]>();
  for (let i = 0; i < n; i++) { const key = root(i) + ',' + g.paint[i * 4 + 1], l = rows.get(key); if (l) l.push(i); else rows.set(key, [i]); }
  for (const l of rows.values()) for (const [to, from] of [[2, 0], [3, 2]]) {
    const middle = l.reduce((s, i) => s + P[i * 4 + from], 0) / l.length;
    for (const i of l) paint[i * 4 + to] = Math.round(P[i * 4 + from] - middle);
  }
  return { ...g, paint };
}

/** Границы в целых координатах вершин: масштаб UNIT применяет шейдер, поэтому сферу считаем сами. */
export function bound(g: THREE.BufferGeometry): void {
  g.boundingBox = null;
  const p = g.getAttribute('position'), box = new THREE.Box3().setFromArray([Infinity, Infinity, Infinity]);
  const v = new THREE.Vector3();
  box.makeEmpty();
  for (let i = 0; i < p.count; i++) box.expandByPoint(v.set(p.getX(i), p.getY(i), p.getZ(i)));
  box.min.multiplyScalar(UNIT);
  box.max.multiplyScalar(UNIT);
  g.boundingBox = box;
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
}

/** far: дальше этого расстояния предмет не рисуется, мелочь собирается отдельно от крупного. */
export type Placement = { model: Model; at: THREE.Matrix4; far?: number; /** номер преграды: по нему setFade делает предмет прозрачным */ id?: number };
/** Преграда внутри куска: номер и точка основания, по которой её узнаёт шейдер. */
export type Mark = { id: number; x: number; z: number };
export type StaticChunk = { geometry: THREE.BufferGeometry; origin: THREE.Vector3; kind: 'solid' | 'glass'; far: number; marks: Mark[] };

export function mergeStatic(list: Placement[]): StaticChunk[] {
  const cells = new Map<string, { x: number; z: number; kind: 'solid' | 'glass'; far: number; parts: { g: Group; at: THREE.Matrix4; id?: number }[] }>();
  for (const p of list) {
    const e = p.at.elements, x = Math.floor(e[12] / CHUNK), z = Math.floor(e[14] / CHUNK), far = p.far ?? Infinity;
    for (const kind of ['solid', 'glass'] as const) {
      const g = p.model.lods[0][kind];
      if (!g) continue;
      const key = `${kind},${x},${z},${far}`;
      let c = cells.get(key);
      if (!c) cells.set(key, (c = { x, z, kind, far, parts: [] }));
      c.parts.push({ g, at: p.at, id: p.id });
    }
  }
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  return [...cells.values()].map((c) => {
    const origin = new THREE.Vector3((c.x + 0.5) * CHUNK, 0, (c.z + 0.5) * CHUNK);
    const nv = c.parts.reduce((n, p) => n + p.g.position.length / 4, 0), ni = c.parts.reduce((n, p) => n + p.g.index.length, 0);
    const out: Group = { position: new Int16Array(nv * 4), normal: new Int8Array(nv * 4), color: new Uint8Array(nv * 4), bake: new Uint8Array(nv * 4), paint: new Int16Array(nv * 4), index: nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni) };
    let ov = 0, oi = 0;
    const marks: Mark[] = [];
    for (const { g, at, id } of c.parts) {
      const n = g.position.length / 4, step = UNIT * CHUNK_SCALE;
      const anchor = [Math.round((at.elements[12] - origin.x) / step), Math.round((at.elements[14] - origin.z) / step)]; // для тени фонаря и прозрачности
      if (id !== undefined) marks.push({ id, x: origin.x + anchor[0] * step, z: origin.z + anchor[1] * step });
      nm.getNormalMatrix(at);
      for (let i = 0; i < n; i++) {
        const a = i * 4, b = (ov + i) * 4;
        v.set(g.position[a], g.position[a + 1], g.position[a + 2]).multiplyScalar(UNIT).applyMatrix4(at).sub(origin).divideScalar(UNIT * CHUNK_SCALE);
        out.position[b] = Math.round(v.x); out.position[b + 1] = Math.round(v.y); out.position[b + 2] = Math.round(v.z); out.position[b + 3] = anchor[0];
        v.set(g.normal[a], g.normal[a + 1], g.normal[a + 2]).applyMatrix3(nm).normalize().multiplyScalar(127);
        out.normal[b] = Math.round(v.x); out.normal[b + 1] = Math.round(v.y); out.normal[b + 2] = Math.round(v.z); out.normal[b + 3] = g.normal[a + 3];
      }
      out.color.set(g.color, ov * 4);
      out.bake.set(g.bake, ov * 4);
      out.paint.set(g.paint, ov * 4);
      for (let i = 0; i < n; i++) out.paint[(ov + i) * 4 + 3] = anchor[1];
      for (let i = 0; i < g.index.length; i++) out.index[oi + i] = g.index[i] + ov;
      ov += n;
      oi += g.index.length;
    }
    const geometry = geometryOf(out);
    bound(geometry);
    return { geometry, origin, kind: c.kind, far: c.far, marks };
  });
}

/** Одна строка расстановки: x, y, z, размер, поворот (кватернион), цвет. */
export const ITEM = 11;
export type Scatter = {
  /** от ближнего к дальнему; граница в метрах от камеры */
  lods: { group: Group; until: number }[];
  items: Float32Array;
  /** номера преград по строкам, −1: не преграда */
  ids?: ArrayLike<number>;
  shadow: boolean;
  /** высота с запасом: по ней отсекается кусок */
  height: number;
  /** трава подчиняется дальности травы из качества */
  grass?: boolean;
};

const CELL = 4;
/** Доля пучков, которая остаётся через d метров после начала прореживания. */
export const density = (d: number): number => Math.max(0.4, 1 - Math.max(0, d) / 25);
/** Копии одной модели. Видимые строки собираются заново, только когда камера заметно сдвинулась. */
export class ScatterField {
  readonly #cells: { box: THREE.Box3; from: number; to: number }[] = [];
  readonly #pos: Float32Array;
  readonly #rot: Int16Array;
  readonly #col: Uint8Array;
  readonly #near: number[] = [];
  readonly count: number;
  readonly source: Scatter;

  constructor(source: Scatter) {
    this.source = source;
    const it = source.items, n = (this.count = it.length / ITEM);
    const key = (i: number): number => Math.floor(it[i * ITEM] / CELL) * 4096 + Math.floor(it[i * ITEM + 2] / CELL);
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => key(a) - key(b));
    this.#pos = new Float32Array(n * 4);
    this.#rot = new Int16Array(n * 4);
    this.#col = new Uint8Array(n * 4);
    let last = NaN;
    order.forEach((o, i) => {
      const a = o * ITEM;
      for (let k = 0; k < 4; k++) { this.#pos[i * 4 + k] = it[a + k]; this.#rot[i * 4 + k] = Math.round(it[a + 4 + k] * 32767); }
      for (let k = 0; k < 3; k++) this.#col[i * 4 + k] = Math.min(255, Math.round(it[a + 8 + k] * 127.5));
      if (key(o) !== last) { last = key(o); this.#cells.push({ box: new THREE.Box3(), from: i, to: i }); }
      const c = this.#cells.at(-1)!, r = source.height * it[a + 3];
      c.to = i + 1;
      c.box.expandByPoint(new THREE.Vector3(it[a] - r, it[a + 1] - 0.3, it[a + 2] - r)).expandByPoint(new THREE.Vector3(it[a] + r, it[a + 1] + r, it[a + 2] + r));
    });
  }

  /** Раскладывает видимое по пачкам: пачка i берёт строки с расстоянием до until[i]. Трава вдали редеет, а оставшиеся пучки крупнее. */
  fill(batches: Batch[], until: number[], seen: (b: THREE.Box3) => boolean, eye: THREE.Vector3, from = Infinity): void {
    for (const b of batches) b.count = 0;
    const P = this.#pos, near = this.#near, far = until[until.length - 1] ** 2, thin = !!this.source.grass;
    for (let k = 0; k < until.length; k++) near[k] = until[k] * until[k];
    for (const c of this.#cells) {
      if (!seen(c.box)) continue;
      for (let i = c.from; i < c.to; i++) {
        const j = i * 4, d = (P[j] - eye.x) ** 2 + (P[j + 1] - eye.y) ** 2 + (P[j + 2] - eye.z) ** 2;
        if (d >= far) continue;
        let k = 0, size = P[j + 3];
        if (thin && d > from * from) {
          const keep = density(Math.sqrt(d) - from), left = keep - ((i * 0.618034) % 1);
          if (left <= 0) continue;
          size *= Math.min(1, left / 0.12) * (1.35 - 0.35 * keep); // пучок у порога усыхает, а не пропадает разом
        }
        while (d >= near[k]) k++;
        const b = batches[k], o = b.take() * 4;
        for (let q = 0; q < 4; q++) { b.pos.array[o + q] = P[j + q]; b.rot.array[o + q] = this.#rot[j + q]; b.col.array[o + q] = this.#col[j + q]; }
        b.pos.array[o + 3] = size;
      }
    }
    fold(batches, FOLD);
    for (const b of batches) b.flush();
  }
}

/** Лишние треугольники, которые дешевле отдельного вызова: видеокарте это доли процента кадра. */
export const FOLD = 12_000;
/** Ступень модели, как её видит fold: сколько копий и треугольников в одной. */
interface Step<T> { count: number; readonly tris: number; readonly look: Look; join(from: T): void }
/** Сколько поверхности у ступени и сколько из неё светится, м². */
export type Look = { area: number; glow: number };
/** Похожие ступени: такая доля поверхности и света осталась. Иначе переход порога виден: вся дальняя группа разом меняет вид, и заметнее всего огни. */
const ALIKE = { area: 0.45, glow: 0.7 };
const looks = new WeakMap<THREE.BufferGeometry, Look>();
export function lookOf(g: THREE.BufferGeometry): Look {
  const known = looks.get(g);
  if (known) return known;
  const p = g.getAttribute('position').array, bake = g.getAttribute('aBake').array, at = g.index!.array, out = { area: 0, glow: 0 };
  for (let i = 0; i < at.length; i += 3) {
    const a = at[i] * 4, b = at[i + 1] * 4, c = at[i + 2] * 4, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const s = (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2) * UNIT * UNIT;
    out.area += s;
    if (bake[a + 3] === MAT.glow) out.glow += s;
  }
  looks.set(g, out);
  return out;
}
const alike = (near: Look, far: Look): boolean => far.area >= near.area * ALIKE.area && far.glow >= near.glow * ALIKE.glow;
/** Дальнюю ступень с горсткой копий рисуем вместе с соседней ближней: вид тот же, а вызовом меньше. */
export function fold<T extends Step<T>>(steps: readonly T[], extra: number, last = steps.length): void {
  let head: T | null = null;
  for (let i = 0; i < last; i++) {
    const s = steps[i];
    if (!s.count) continue;
    if (head && s.count * (head.tris - s.tris) < extra && alike(head.look, s.look)) { head.join(s); s.count = 0; } else head = s;
  }
}

/** Первые n строк from вслед за at строками to. */
export function append(to: THREE.InstancedBufferAttribute, at: number, from: THREE.InstancedBufferAttribute, n: number): void {
  const a = to.array, b = from.array, size = to.itemSize;
  for (let i = 0; i < n * size; i++) a[at * size + i] = b[i];
}

/** Геометрия с копиями: атрибуты расстановки поверх общей модели. */
export class Batch {
  readonly geometry = new THREE.InstancedBufferGeometry();
  pos!: THREE.InstancedBufferAttribute;
  rot!: THREE.InstancedBufferAttribute;
  col!: THREE.InstancedBufferAttribute;
  count = 0;
  readonly tris: number;
  readonly look: Look;
  #room = 0;

  /** Видна малая часть карты, поэтому место под копии растёт по надобности: на всю траву оно весило бы 100 МБ. */
  constructor(base: THREE.BufferGeometry, capacity: number) {
    for (const [k, a] of Object.entries(base.attributes)) this.geometry.setAttribute(k, a);
    this.geometry.setIndex(base.index);
    this.tris = base.index!.count / 3;
    this.look = lookOf(base);
    this.#grow(Math.min(capacity, 512));
    this.geometry.instanceCount = 0;
  }
  #grow(room: number): void {
    const old = this.#room ? [this.pos.array, this.rot.array, this.col.array] : [];
    this.#room = room;
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(room * 4), 4);
    this.rot = new THREE.InstancedBufferAttribute(new Int16Array(room * 4), 4, true);
    this.col = new THREE.InstancedBufferAttribute(new Uint8Array(room * 4), 4, true);
    [this.pos, this.rot, this.col].forEach((a, i) => { a.setUsage(THREE.DynamicDrawUsage); if (old[i]) a.array.set(old[i]); });
    // прежние буферы видеокарты Three освобождает только вместе с геометрией, предел числа копий он тоже запомнил
    if (old.length) this.geometry.dispose();
    this.geometry.setAttribute('iPos', this.pos).setAttribute('iRot', this.rot).setAttribute('iCol', this.col);
    delete (this.geometry as { _maxInstanceCount?: number })._maxInstanceCount;
  }
  /** Место под ещё одну строку, ответ её номер. */
  take(): number { if (this.count === this.#room) this.#grow(this.#room * 2); return this.count++; }

  /** Забрать строки соседней ступени. */
  join(from: Batch): void {
    const at = this.count, n = from.count;
    while (this.#room < at + n) this.#grow(this.#room * 2);
    append(this.pos, at, from.pos, n); append(this.rot, at, from.rot, n); append(this.col, at, from.col, n);
    this.count = at + n;
  }

  /** Одна строка прямо из расстановки, для прозрачных преград. */
  put(items: Float32Array, row: number): void {
    const a = row * ITEM, o = this.take() * 4;
    for (let k = 0; k < 4; k++) { this.pos.array[o + k] = items[a + k]; this.rot.array[o + k] = Math.round(items[a + 4 + k] * 32767); }
    for (let k = 0; k < 3; k++) this.col.array[o + k] = Math.min(255, Math.round(items[a + 8 + k] * 127.5));
  }

  flush(): void {
    this.geometry.instanceCount = this.count;
    for (const a of [this.pos, this.rot, this.col]) {
      a.clearUpdateRanges();
      if (this.count) { a.addUpdateRange(0, this.count * 4); a.needsUpdate = true; }
    }
  }
}
