// Model format: description in docs/RENDER.md. No Three, so both the Node build and the game use it.

/** Paint material. Number is in the fourth byte of bake. */
export const MAT = {
  stone: 0, wood: 1, cloth: 2, leather: 3, metal: 4, skin: 5, leaf: 6, fur: 7, horn: 8, moss: 9, hair: 10, eye: 11,
  plain: 12, gem: 13, mush: 14, hood: 15, tunic: 16, knit: 17, steel: 18, strap: 19, boot: 22, glove: 23, glow: 24,
} as const;

/** Glow kind for glow material, number in third byte of bake. */
export const GLOW = { eye: 0, spot: 1, window: 2, lens: 3, lamp: 4, lantern: 5, fire: 6, magic: 7 } as const;

/** Integer coordinate unit: 1/4096 m, limit ±8 m. */
export const UNIT = 1 / 4096;
/** Paint repeats every 4 m, so paint coordinate offsets wrap at this step. */
export const PAINT_PERIOD = 4;

export type Group = {
  /** x, y, z in UNIT, fourth: wind sway 0..4096 */
  position: Int16Array;
  /** normal, fourth: how much moss allowed on stone and wood 0..127 */
  normal: Int8Array;
  /** square root of linear color, fourth: emission in own color, 255 = ×4 */
  color: Uint8Array;
  /** occlusion, edge, crack (glow kind for glow), material */
  bake: Uint8Array;
  /** paint coordinates in UNIT, fourth free */
  paint: Int16Array;
  /** bone, bone, first weight 0..255, free; only skeletal models */
  skin?: Uint8Array;
  index: Uint16Array | Uint32Array;
  /** Same points, faces simplified for shadows: for living ones and hero items, prepared by the bake. */
  dark?: Uint16Array | Uint32Array;
};
export type GroupName = 'solid' | 'leaf' | 'glass';
export type Lod = Partial<Record<GroupName, Group>>;
export type Bone = { name: string; parent: number; at: [number, number, number] };
export type Model = { lods: Lod[]; bones?: Bone[]; points?: Record<string, [number, number, number]>; radius: number };

const FIELDS = { position: Int16Array, normal: Int8Array, color: Uint8Array, bake: Uint8Array, paint: Int16Array, skin: Uint8Array } as const;
const MAGIC = 0x314d4e46;

type Slot = { at: number; count: number };
type Packed = Omit<Model, 'lods'> & { lods: Partial<Record<GroupName, Record<string, Slot> & { wide?: boolean }>>[] };

export function packModel(m: Model): Uint8Array {
  const parts: Uint8Array[] = [];
  let size = 0;
  const put = (a: ArrayBufferView): Slot => {
    const at = size;
    const pad = (4 - (a.byteLength & 3)) & 3;
    parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), new Uint8Array(pad));
    size += a.byteLength + pad;
    return { at, count: a.byteLength };
  };
  const lods = m.lods.map((lod) => Object.fromEntries(Object.entries(lod).map(([name, g]) => {
    const slots: Record<string, Slot | boolean> = { index: put(g.index), wide: g.index instanceof Uint32Array, ...(g.dark && { dark: put(g.dark) }) };
    for (const k of Object.keys(FIELDS) as (keyof typeof FIELDS)[]) if (g[k]) slots[k] = put(g[k]);
    return [name, slots];
  })));
  const head = new TextEncoder().encode(JSON.stringify({ ...m, lods }));
  const start = 8 + Math.ceil(head.length / 4) * 4;
  const out = new Uint8Array(start + size).fill(32, 0, start);
  new DataView(out.buffer).setUint32(0, MAGIC, true);
  new DataView(out.buffer).setUint32(4, start, true);
  out.set(head, 8);
  let at = start;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export function unpackModel(buffer: ArrayBuffer, offset = 0): Model {
  const view = new DataView(buffer, offset);
  if (view.getUint32(0, true) !== MAGIC) throw new Error('this is not a model');
  const start = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, offset + 8, start - 8))) as Packed;
  const lods = head.lods.map((lod) => {
    const out: Lod = {};
    for (const [name, slots] of Object.entries(lod)) {
      const read = <T>(Type: new (b: ArrayBuffer, at: number, n: number) => T, s: Slot, bytes: number): T => new Type(buffer, offset + start + s.at, s.count / bytes);
      const list = (s: Slot): unknown => (slots.wide ? read(Uint32Array, s, 4) : read(Uint16Array, s, 2)), g: Record<string, unknown> = { index: list(slots.index) };
      if (slots.dark) g.dark = list(slots.dark);
      for (const [k, Type] of Object.entries(FIELDS)) if (slots[k]) g[k] = read(Type as never, slots[k], (Type as typeof Int16Array).BYTES_PER_ELEMENT);
      out[name as GroupName] = g as Group;
    }
    return out;
  });
  return { ...head, lods };
}

export const triangles = (l: Lod): number => Object.values(l).reduce((n, g) => n + g.index.length / 3, 0);

/** Release memory at once without waiting for GC: a place accumulates tens of megabytes. The array can't be used after. */
export function release(a: ArrayBufferView): void { (a.buffer as ArrayBuffer & { transfer?: (size: number) => ArrayBuffer }).transfer?.(0); }
/** Same with a model: all its arrays lie in one file. */
export function releaseModel(m: Model): void { for (const lod of m.lods) for (const g of Object.values(lod)) if (g.position.buffer.byteLength) release(g.position); }
