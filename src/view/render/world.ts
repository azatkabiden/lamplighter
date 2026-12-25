// Окружение: неподвижные предметы склеены по кускам карты, трава и деревья расставлены копиями.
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

export type Placement = { model: Model; at: THREE.Matrix4; /** номер преграды: по нему setFade делает предмет прозрачным */ id?: number };
/** Преграда внутри куска: номер и точка основания, по которой её узнаёт шейдер. */
export type Mark = { id: number; x: number; z: number };
export type StaticChunk = { geometry: THREE.BufferGeometry; origin: THREE.Vector3; kind: 'solid' | 'glass'; marks: Mark[] };

export function mergeStatic(list: Placement[]): StaticChunk[] {
  const cells = new Map<string, { x: number; z: number; kind: 'solid' | 'glass'; parts: { g: Group; at: THREE.Matrix4; id?: number }[] }>();
  for (const p of list) {
    const e = p.at.elements, x = Math.floor(e[12] / CHUNK), z = Math.floor(e[14] / CHUNK);
    for (const kind of ['solid', 'glass'] as const) {
      const g = p.model.lods[0][kind];
      if (!g) continue;
      const key = `${kind},${x},${z}`;
      let c = cells.get(key);
      if (!c) cells.set(key, (c = { x, z, kind, parts: [] }));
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
    return { geometry, origin, kind: c.kind, marks };
  });
}

/** Одна строка расстановки: x, y, z, размер, поворот (кватернион), цвет. */
export const ITEM = 11;
export type Scatter = {
  /** ступени модели от подробной к грубой */
  lods: Group[];
  /** Какой ступенью рисовать. Одна на всё поле: пока копия в кадре, она не должна меняться. На Низком берётся следующая. */
  step?: number;
  items: Float32Array;
  /** номера преград по строкам, −1: не преграда */
  ids?: ArrayLike<number>;
  shadow: boolean;
  /** низкую листву (меньше 2 м) шейдер расширяет до точки экрана сам */
  height: number;
  /** трава: на Низком рисуется не вся */
  grass?: boolean;
};
/** Что взять из поля: копии внутри плоскостей, копии ближе near.radius, долю share. */
export type Pick = { planes?: readonly THREE.Plane[]; near?: THREE.Sphere; share?: number };

const CELL = 4;
/** Копии одной модели. Видимые строки собираются заново, только когда камера заметно сдвинулась. */
export class ScatterField {
  readonly #cells: { box: THREE.Box3; from: number; to: number }[] = [];
  readonly #pos: Float32Array;
  readonly #rot: Int16Array;
  readonly #col: Uint8Array;
  /** Столбик вокруг копии размером 1: середина, половина высоты, радиус. */
  readonly #post: { mid: number; half: number; wide: number };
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
    const { mid, half, wide } = (this.#post = postOf(source.lods[0]));
    let last = NaN;
    order.forEach((o, i) => {
      const a = o * ITEM;
      for (let k = 0; k < 4; k++) { this.#pos[i * 4 + k] = it[a + k]; this.#rot[i * 4 + k] = Math.round(it[a + 4 + k] * 32767); }
      for (let k = 0; k < 3; k++) this.#col[i * 4 + k] = Math.min(255, Math.round(it[a + 8 + k] * 127.5));
      if (key(o) !== last) { last = key(o); this.#cells.push({ box: new THREE.Box3(), from: i, to: i }); }
      const c = this.#cells.at(-1)!, r = (Math.abs(mid) + Math.hypot(half, wide)) * it[a + 3];
      c.to = i + 1;
      c.box.expandByPoint(new THREE.Vector3(it[a] - r, it[a + 1] - r, it[a + 2] - r)).expandByPoint(new THREE.Vector3(it[a] + r, it[a + 1] + r, it[a + 2] + r));
    });
  }

  /** Собирает в пачку видимые копии: сперва по клеткам, потом каждую отдельно. */
  fill(b: Batch, seen: (b: THREE.Box3) => boolean, { planes = NONE, near, share = 1 }: Pick = {}): void {
    b.count = 0;
    const P = this.#pos, R = this.#rot, C = this.#col, { mid, half, wide } = this.#post;
    for (const c of this.#cells) {
      if (!seen(c.box)) continue;
      next: for (let i = c.from; i < c.to; i++) {
        if (share < 1 && (i * 0.618034) % 1 > share) continue;
        const j = i * 4, x = P[j], y = P[j + 1], z = P[j + 2], size = P[j + 3];
        if (near && (x - near.center.x) ** 2 + (y - near.center.y) ** 2 + (z - near.center.z) ** 2 >= near.radius ** 2) continue;
        if (planes.length) {
          // ось столбика наклонена вместе с копией
          const qx = R[j] / 32767, qy = R[j + 1] / 32767, qz = R[j + 2] / 32767, qw = R[j + 3] / 32767, ax = 2 * (qx * qy - qw * qz), ay = 1 - 2 * (qx * qx + qz * qz), az = 2 * (qy * qz + qw * qx), h = mid * size;
          for (const { normal: n, constant } of planes) {
            const along = n.x * ax + n.y * ay + n.z * az;
            if (n.x * x + n.y * y + n.z * z + along * h + constant < -(half * Math.abs(along) + wide * Math.sqrt(Math.max(0, 1 - along * along))) * size) continue next;
          }
        }
        const o = b.take() * 4;
        for (let q = 0; q < 4; q++) { b.pos.array[o + q] = P[j + q]; b.rot.array[o + q] = R[j + q]; b.col.array[o + q] = C[j + q]; }
      }
    }
    b.flush();
  }
}
/** Поле копий на экране. steps: обычная ступень и та, что грубее, для Низкого. */
export type Shown = { field: ScatterField; steps: Batch[] };
/** Что видно из поля. Ступень и доля травы зависят только от качества: ни шаг героя, ни толпа облик копии не меняют. */
export function show({ field, steps }: Shown, quality: { step: number; grass: number }, seen: (b: THREE.Box3) => boolean, planes: readonly THREE.Plane[]): void {
  const now = steps[Math.min(quality.step, steps.length - 1)];
  for (const b of steps) if (b !== now && b.count) { b.count = 0; b.flush(); }
  field.fill(now, seen, { planes, share: field.source.grass ? quality.grass : 1 });
}
const NONE: readonly THREE.Plane[] = [];
function postOf(g: Group): { mid: number; half: number; wide: number } {
  const p = g.position;
  let low = Infinity, high = -Infinity, wide = 0;
  for (let i = 0; i < p.length; i += 4) { low = Math.min(low, p[i + 1]); high = Math.max(high, p[i + 1]); wide = Math.max(wide, Math.hypot(p[i], p[i + 2])); }
  return { mid: ((low + high) / 2) * UNIT, half: ((high - low) / 2) * UNIT, wide: wide * UNIT };
}

/** Геометрия с копиями: атрибуты расстановки поверх общей модели. */
export class Batch {
  readonly geometry = new THREE.InstancedBufferGeometry();
  pos!: THREE.InstancedBufferAttribute;
  rot!: THREE.InstancedBufferAttribute;
  col!: THREE.InstancedBufferAttribute;
  count = 0;
  #room = 0;

  /** Видна малая часть карты, поэтому место под копии растёт по надобности: на всю траву оно весило бы 100 МБ. */
  constructor(base: THREE.BufferGeometry, capacity: number) {
    for (const [k, a] of Object.entries(base.attributes)) this.geometry.setAttribute(k, a);
    this.geometry.setIndex(base.index);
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
