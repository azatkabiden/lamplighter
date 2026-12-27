// Hero and foes: each model is drawn in one call for all copies, bones of all copies in a shared texture.
import * as THREE from 'three';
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
    if (row === undefined) throw new Error('more alive than ' + MAX_ACTORS);
    for (let b = 0; b < MAX_BONES; b++) this.set(row, b, IDENTITY);
    return row;
  }
  constructor() { this.texture.needsUpdate = true; }

  /** Uploads only changed rows. Own call because Three's partial upload queries GPU state every time and waits. */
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

  /** m: bone matrix from rest pose to current, column-major, as in Three. */
  set(row: number, bone: number, m: ArrayLike<number>): void {
    const d = this.data, o = row * ROW + bone * 12;
    this.#dirty[row] = 1;
    d[o] = m[0]; d[o + 1] = m[4]; d[o + 2] = m[8]; d[o + 3] = m[12];
    d[o + 4] = m[1]; d[o + 5] = m[5]; d[o + 6] = m[9]; d[o + 7] = m[13];
    d[o + 8] = m[2]; d[o + 9] = m[6]; d[o + 10] = m[10]; d[o + 11] = m[14];
  }
}
const IDENTITY = new THREE.Matrix4().elements;

/** One live one. Fields are changed directly, the picture picks them up next frame. */
export type Actor = { readonly row: number; readonly position: THREE.Vector3; readonly turn: THREE.Quaternion; scale: number; readonly tint: THREE.Color; flash: number; visible: boolean; /** Below 1: see-through copy. Only for 'prop' crowds. */ opacity: number; /** Ground height under it: for flying and leaping. None: stands at position.y. */ floor?: number };

const byte = (v: number): number => Math.min(255, Math.max(0, v));

/** Copies drawn with one mesh: a level or shadows. */
class Ranks {
  readonly pos: THREE.InstancedBufferAttribute;
  readonly rot: THREE.InstancedBufferAttribute;
  readonly col: THREE.InstancedBufferAttribute;
  readonly row: THREE.InstancedBufferAttribute;
  readonly geometries: THREE.InstancedBufferGeometry[];
  count = 0;

  constructor(bases: THREE.BufferGeometry[], capacity: number) {
    this.pos = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.rot = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
    this.col = new THREE.InstancedBufferAttribute(new Uint8Array(capacity * 4), 4, true);
    this.row = new THREE.InstancedBufferAttribute(new Float32Array(capacity), 1);
    for (const a of [this.pos, this.rot, this.col, this.row]) a.setUsage(THREE.DynamicDrawUsage);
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
    // 2 and 1 are limits: larger overflows the byte and color wraps to zero
    C[o] = byte(a.tint.r * 127.5); C[o + 1] = byte(a.tint.g * 127.5); C[o + 2] = byte(a.tint.b * 127.5); C[o + 3] = byte(a.flash * 255);
    this.row.array[n] = row;
  }

  flush(): void {
    for (const g of this.geometries) g.instanceCount = this.count;
    if (this.count) this.pos.needsUpdate = this.rot.needsUpdate = this.col.needsUpdate = this.row.needsUpdate = true;
  }
}

/** Width of the spot underfoot by model: four fifths of vertices inside, sticking-out weapons don't count. */
export function footOf(position: ArrayLike<number>, unit: number): number {
  const all: number[] = [];
  for (let i = 0; i < position.length; i += 4) all.push(Math.hypot(position[i], position[i + 2]));
  all.sort((a, b) => a - b);
  return all.length ? Math.max(0.3, all[Math.floor(all.length * 0.8)] * unit * 1.7) : 0.3;
}

/** Triangles for the outline: without sheets like a cloak. A sheet has no back side and from behind would fill entirely with paint. */
export function solidIndex(position: ArrayLike<number>, index: ArrayLike<number>): Uint32Array {
  // identical seam points count as one
  const same = new Map<number, number>(), at: number[] = [], up: number[] = [];
  for (let i = 0; i < position.length / 4; i++) { const k = ((position[i * 4] + 32768) * 65536 + position[i * 4 + 1] + 32768) * 65536 + position[i * 4 + 2] + 32768; if (!same.has(k)) same.set(k, i); at.push(same.get(k)!); up.push(i); }
  const root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let i = 0; i < index.length; i += 3) { const a = root(at[index[i]]); up[root(at[index[i + 1]])] = a; up[root(at[index[i + 2]])] = a; }
  // on a closed body face areas cancel, on a sheet they add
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

/** Cell in which points of a prop's shadow mesh merge into one, m. */
const SHADE_CELL = 0.12;
/** Prop mesh for shadows: points of one bone from one cell merge, collapsed faces vanish. Points facing different ways stay apart: otherwise thin legs and blades would lose shadows. */
export function coarse(position: ArrayLike<number>, normal: ArrayLike<number>, skin: ArrayLike<number> | undefined, index: ArrayLike<number>, cell: number): Uint32Array {
  const first = new Map<number, number>(), at = new Uint32Array(position.length / 4), step = (v: number): number => (Math.floor(v / cell) + 256) & 511;
  for (let i = 0, o = 0; i < at.length; i++, o += 4) {
    // vertex held by two bones, third number: share of the first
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
/** Same mesh on the same points, simplified for shadows. index: ready one, for live ones it's in the model file. */
export function shadeOf(g: THREE.BufferGeometry, index?: Uint16Array | Uint32Array): THREE.BufferGeometry {
  const { position, normal, aSkin } = g.attributes, out = new THREE.BufferGeometry();
  for (const [k, a] of Object.entries(g.attributes)) out.setAttribute(k, a);
  return out.setIndex(new THREE.BufferAttribute(index ?? coarse(position.array, normal.array, aSkin?.array, g.index!.array, SHADE_CELL / UNIT), 1));
}

/** Spots underfoot of all living in one call. Lantern and sun shadows fall sideways, and this shows where the body stands. */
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
    // hero head and body are two crowds at one spot: one blob
    if (this.#count && d[o - 4] === Math.fround(a.position.x) && d[o - 2] === Math.fround(a.position.z)) return;
    const floor = a.floor ?? a.position.y;
    d[o] = a.position.x; d[o + 1] = floor; d[o + 2] = a.position.z;
    // the higher it flies, the smaller the spot
    d[o + 3] = (r * a.scale) / (1 + 0.35 * Math.max(0, a.position.y - floor));
    this.#count++;
  }
  get count(): number { return this.#count; }
  flush(): void { this.geometry.instanceCount = this.#count; this.#at.clearUpdateRanges(); this.#at.addUpdateRange(0, this.#count * 4); if (this.#count) this.#at.needsUpdate = true; }
}

/** All copies of one model. */
export class Crowd {
  readonly actors: Actor[] = [];
  /** levels near to far, shadow one last */
  readonly ranks: Ranks[];
  readonly geometries: THREE.InstancedBufferGeometry[];
  /** Copies currently covering the hero: drawn separately, translucent. */
  readonly ghosts: Ranks | null;
  readonly bones: BoneTexture;
  readonly radius: number;
  readonly capacity: number;
  /** Radius of spot underfoot, 0: no spot (item in hand). */
  readonly foot: number;
  /** With its own bone row. */
  readonly boned: boolean;

  /** lods: meshes of each level; shade: what to draw into shadow. */
  constructor(lods: THREE.BufferGeometry[][], bones: BoneTexture, radius: number, capacity: number, o: { shade?: THREE.BufferGeometry[]; ghosts?: THREE.BufferGeometry[]; boned?: boolean; foot?: number } = {}) {
    this.foot = o.foot ?? 0;
    this.capacity = capacity;
    this.bones = bones;
    this.radius = radius;
    this.boned = o.boned ?? true;
    this.ranks = [...lods, o.shade ?? []].map((b) => new Ranks(b, capacity));
    this.ghosts = o.ghosts ? new Ranks(o.ghosts, capacity) : null;
    this.geometries = this.ranks.flatMap((r) => r.geometries);
  }

  add(): Actor {
    if (this.actors.length >= this.capacity) throw new Error('the crowd is full');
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

  /** Whether anyone is closer than far to the point: beyond it no need to draw shadow. */
  within(at: THREE.Vector3, far: number): boolean {
    for (const a of this.actors) if (a.visible && a.position.distanceTo(at) < far + this.radius * a.scale) return true;
    return false;
  }

  /** step: which level to draw all at. Not chosen by distance: switching in view shows. */
  update(seen: (center: THREE.Vector3, radius: number) => boolean, step = 0, spots?: Spots): void {
    const last = this.ranks.length - 1, k = Math.min(step, last - 1);
    for (const r of this.ranks) r.count = 0;
    if (this.ghosts) this.ghosts.count = 0;
    for (const a of this.actors) {
      if (!a.visible || !seen(a.position, this.radius * a.scale + 3)) continue;
      if (spots && this.foot) spots.put(a, this.foot);
      if (a.opacity < 1 && this.ghosts) this.ghosts.put(a, a.opacity); else this.ranks[k].put(a);
      this.ranks[last].put(a);
    }
    for (const r of this.ranks) r.flush();
    this.ghosts?.flush();
  }
}
