// Формат моделей: описание в docs/RENDER.md. Без Three, чтобы им пользовались и сборка в Node, и игра.

/** Материал росписи. Номер лежит в четвёртом байте bake. */
export const MAT = {
  stone: 0, wood: 1, cloth: 2, leather: 3, metal: 4, skin: 5, leaf: 6, fur: 7, horn: 8, moss: 9, hair: 10, eye: 11,
  plain: 12, gem: 13, mush: 14, hood: 15, tunic: 16, knit: 17, steel: 18, strap: 19, boot: 22, glove: 23, glow: 24,
} as const;

/** Вид свечения для материала glow, номер лежит в третьем байте bake. */
export const GLOW = { eye: 0, spot: 1, window: 2, lens: 3, lamp: 4, lantern: 5, fire: 6, magic: 7 } as const;

/** Единица целых координат: 1/4096 м, предел ±8 м. */
export const UNIT = 1 / 4096;
/** Роспись повторяется через 4 м, поэтому сдвиги координат росписи сворачиваются по этому шагу. */
export const PAINT_PERIOD = 4;

export type Group = {
  /** x, y, z в UNIT, четвёртое число: качание на ветру 0..4096 */
  position: Int16Array;
  /** нормаль, четвёртое число: сколько мха разрешено на камне и дереве 0..127 */
  normal: Int8Array;
  /** корень из линейного цвета, четвёртое: самосвечение своим цветом, 255 = ×4 */
  color: Uint8Array;
  /** затенение, ребро, щель (для glow вид свечения), материал */
  bake: Uint8Array;
  /** координаты росписи в UNIT, четвёртое свободно */
  paint: Int16Array;
  /** кость, кость, вес первой 0..255, свободно; только у моделей со скелетом */
  skin?: Uint8Array;
  index: Uint16Array | Uint32Array;
  /** Те же точки, грани упрощены для теней: у живых и вещей героя, готовит запекание. */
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
  if (view.getUint32(0, true) !== MAGIC) throw new Error('это не модель');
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

/** Отдать память сразу, не дожидаясь уборки мусора: за место набирается десятки мегабайт. Массивом после этого пользоваться нельзя. */
export function release(a: ArrayBufferView): void { (a.buffer as ArrayBuffer & { transfer?: (size: number) => ArrayBuffer }).transfer?.(0); }
/** То же с моделью: все её массивы лежат в одном файле. */
export function releaseModel(m: Model): void { for (const lod of m.lods) for (const g of Object.values(lod)) if (g.position.buffer.byteLength) release(g.position); }
