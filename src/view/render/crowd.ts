// Герой и враги: каждая модель рисуется одним вызовом на все копии, кости всех копий лежат в общей текстуре.
import * as THREE from 'three';

export const MAX_BONES = 48;
export const MAX_ACTORS = 128;
const ROW = MAX_BONES * 3 * 4;

export class BoneTexture {
  readonly data = new Float32Array(ROW * MAX_ACTORS);
  readonly texture = new THREE.DataTexture(this.data, MAX_BONES * 3, MAX_ACTORS, THREE.RGBAFormat, THREE.FloatType);
  #free = Array.from({ length: MAX_ACTORS }, (_, i) => MAX_ACTORS - 1 - i);

  take(): number {
    const row = this.#free.pop();
    if (row === undefined) throw new Error('живых больше ' + MAX_ACTORS);
    for (let b = 0; b < MAX_BONES; b++) this.set(row, b, IDENTITY);
    return row;
  }
  give(row: number): void { this.#free.push(row); }

  /** m: матрица кости из позы покоя в текущую, по столбцам, как в Three. */
  set(row: number, bone: number, m: ArrayLike<number>): void {
    const d = this.data, o = row * ROW + bone * 12;
    d[o] = m[0]; d[o + 1] = m[4]; d[o + 2] = m[8]; d[o + 3] = m[12];
    d[o + 4] = m[1]; d[o + 5] = m[5]; d[o + 6] = m[9]; d[o + 7] = m[13];
    d[o + 8] = m[2]; d[o + 9] = m[6]; d[o + 10] = m[10]; d[o + 11] = m[14];
  }
}
const IDENTITY = new THREE.Matrix4().elements;

/** Один живой. Поля меняют напрямую, картинка подхватывает их на следующем кадре. */
export type Actor = { readonly row: number; readonly position: THREE.Vector3; readonly turn: THREE.Quaternion; scale: number; readonly tint: THREE.Color; flash: number; visible: boolean };

/** Все копии одной модели: общие атрибуты расстановки для каждой её группы. */
export class Crowd {
  readonly actors: Actor[] = [];
  readonly geometries: THREE.InstancedBufferGeometry[];
  readonly #pos: THREE.InstancedBufferAttribute;
  readonly #rot: THREE.InstancedBufferAttribute;
  readonly #col: THREE.InstancedBufferAttribute;
  readonly #row: THREE.InstancedBufferAttribute;
  readonly bones: BoneTexture;
  readonly radius: number;
  readonly capacity: number;

  constructor(bases: THREE.BufferGeometry[], bones: BoneTexture, radius: number, capacity: number) {
    this.capacity = capacity;
    this.bones = bones;
    this.radius = radius;
    this.#pos = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.#rot = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.#col = new THREE.InstancedBufferAttribute(new Uint8Array(capacity * 4), 4, true);
    this.#row = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    for (const a of [this.#pos, this.#rot, this.#col, this.#row]) a.setUsage(THREE.DynamicDrawUsage);
    this.geometries = bases.map((b) => {
      const g = new THREE.InstancedBufferGeometry();
      for (const [k, a] of Object.entries(b.attributes)) g.setAttribute(k, a);
      g.setIndex(b.index);
      return g.setAttribute('iPos', this.#pos).setAttribute('iRot', this.#rot).setAttribute('iCol', this.#col).setAttribute('iBone', this.#row) as THREE.InstancedBufferGeometry;
    });
  }

  add(): Actor {
    if (this.actors.length >= this.capacity) throw new Error('толпа полна');
    const a: Actor = { row: this.bones.take(), position: new THREE.Vector3(), turn: new THREE.Quaternion(), scale: 1, tint: new THREE.Color(1, 1, 1), flash: 0, visible: true };
    this.actors.push(a);
    return a;
  }
  remove(a: Actor): void {
    const i = this.actors.indexOf(a);
    if (i < 0) return;
    this.actors.splice(i, 1);
    this.bones.give(a.row);
  }

  update(seen: (center: THREE.Vector3, radius: number) => boolean): void {
    let n = 0;
    const P = this.#pos.array, R = this.#rot.array, C = this.#col.array;
    for (const a of this.actors) {
      if (!a.visible || !seen(a.position, this.radius * a.scale + 3)) continue;
      const o = n * 4;
      P[o] = a.position.x; P[o + 1] = a.position.y; P[o + 2] = a.position.z; P[o + 3] = a.scale;
      R[o] = a.turn.x; R[o + 1] = a.turn.y; R[o + 2] = a.turn.z; R[o + 3] = a.turn.w;
      C[o] = a.tint.r * 127.5; C[o + 1] = a.tint.g * 127.5; C[o + 2] = a.tint.b * 127.5; C[o + 3] = a.flash * 255;
      this.#row.array[n++] = a.row;
    }
    for (const g of this.geometries) g.instanceCount = n;
    for (const a of [this.#pos, this.#rot, this.#col, this.#row]) a.needsUpdate = n > 0;
  }
}
