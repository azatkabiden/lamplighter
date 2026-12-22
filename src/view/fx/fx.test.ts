import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { StatusId } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { SHAPES } from './atlas.ts';
import { BOOKS } from './index.ts';
import { fillInks, INK, INK_NAMES } from './inks.ts';
import { Layer, Ring } from './layer.ts';
import type { Book, Effect } from './look.ts';
import { fillAt } from './zones.ts';

const book = Object.assign({}, ...BOOKS.map((b) => b.effects)) as Record<string, Effect>, part = <K extends keyof Book>(k: K): string[] => BOOKS.flatMap((b) => Object.keys(b[k] ?? {}));

test('слой: живущие по времени и кадровые не затирают друг друга', () => {
  const l = new Layer(8, 1);
  l.begin(0);
  l.data[l.put()] = 100;
  l.data[l.add(5)] = 1;
  l.data[l.put()] = 101;
  l.data[l.add(2)] = 2;
  assert.deepEqual([...l.data.slice(0, l.count)].sort((a, b) => a - b), [1, 2, 100, 101]);
  assert.deepEqual([...l.data.slice(0, l.timed)], [1, 2]);
  l.begin(3);
  assert.deepEqual([...l.data.slice(0, l.count)], [1]);
});

test('кольцо частиц: по кругу, отрезки покрывают всё записанное и копятся до отправки', () => {
  const r = new Ring(4, 1, 2), sent = (): number[] => { const n = r.finish(1), out: number[] = []; for (let i = 0; i < n; i++) for (let k = 0; k < r.dirty[i].count; k += 2) out.push((r.dirty[i].start + k) / 2); r.sent(); return out; };
  sent();
  r.begin(0); r.add(9); r.add(9); r.finish(1); r.begin(0); r.add(9);
  assert.deepEqual(sent(), [1, 2, 3], 'кадр без отправки не теряется');
  r.begin(0); r.add(9); r.add(9);
  assert.deepEqual(sent().sort(), [1, 4]);
  r.begin(0); for (let i = 0; i < 7; i++) r.add(9);
  assert.deepEqual(sent().sort(), [1, 2, 3, 4]);
  assert.equal(r.alive(1), 4);
  r.begin(10);
  assert.ok(r.idle(10));
  r.data[r.put()] = 7; r.finish(1); r.sent(); r.clear(); r.begin(11); r.finish(1);
  assert.deepEqual([r.data[0], r.dirty[0].start, r.dirty[0].count], [0, 0, 2], 'после очистки места на кадр тоже отправляются пустыми');
});

test('кольцо частиц: полное не вытесняет живые важные, догоревшие вытесняет', () => {
  const r = new Ring(4, 0, 1);
  r.begin(0); r.data[r.add(5, true)] = 7;
  for (let i = 0; i < 9; i++) r.data[r.add(9)] = 1;
  assert.equal(r.data[0], 7);
  r.begin(6);
  for (let i = 0; i < 4; i++) r.data[r.add(9)] = 1;
  assert.deepEqual([...r.data], [1, 1, 1, 1]);
});

test('схемы цветов: опасное и помощь различимы и при своём виде дальтонизма', () => {
  // Матрицы Мачадо для полной слепоты к красному, зелёному и синему, линейный цвет.
  const see = { protan: [[0.152, 1.053, -0.205], [0.115, 0.786, 0.099], [-0.004, -0.048, 1.052]], deutan: [[0.367, 0.861, -0.228], [0.28, 0.673, 0.047], [-0.012, 0.043, 0.969]], tritan: [[1.256, -0.077, -0.179], [-0.078, 0.931, 0.148], [0.005, 0.691, 0.304]] };
  const seen = (m: number[][], c: number[]): number[] => { const v = m.map((r) => Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2])), top = Math.max(...v); return v.map((x) => Math.cbrt(x / top)); };
  for (const [scheme, kinds] of [['red-green', ['protan', 'deutan']], ['blue-yellow', ['tritan']]] as const) for (const kind of kinds) {
    const hot = new Float32Array(INK_NAMES.length * 4), cool = hot.slice();
    fillInks(hot, cool, scheme);
    const at = (n: 'danger' | 'safe'): number[] => seen(see[kind], [...hot.slice(INK[n] * 4, INK[n] * 4 + 3)]), a = at('danger'), b = at('safe');
    assert.ok(Math.hypot(...a.map((v, i) => v - b[i])) > 0.35, `${scheme} ${kind}: ${a} и ${b}`);
  }
});

test('у каждого оружия, линзы, зелья, состояния и артефакта есть свой вид', () => {
  const missing: string[] = [], need = (ok: unknown, name: string): void => { if (!ok) missing.push(name); };
  for (const id of Object.keys(data.melee)) need(book[`swing.${id}`]?.slashes?.length, `swing.${id}`);
  for (const id of Object.keys(data.ranged)) need(part('shots').includes(id), `снаряд ${id}`);
  for (const id of Object.keys(data.lenses)) need(book[`flash.${id}`], `flash.${id}`);
  for (const id of Object.keys(data.potions)) need(book[`potion.${id}`], `potion.${id}`);
  for (const id of ['fire', 'cold', 'frozen', 'poison', 'stun', 'slow', 'light', 'smolder'] satisfies StatusId[]) need(part('auras').includes(id), `состояние ${id}`);
  const all = [...Object.keys(book), ...part('zones'), ...part('auras'), ...part('props')];
  for (const id of Object.keys(data.artifacts)) need(all.some((n) => n.includes(`artifact.${id === 'fireflies' ? 'firefl' : id}`)), `артефакт ${id}`);
  for (const id of ['elite.fire', 'elite.blink', 'elite.magnet', 'elite.icy', 'thread', 'prism-ray', 'sunrise', 'warn', 'wave']) need(part('zones').includes(id), `зона ${id}`);
  for (const id of ['elite.mirror', 'elite.twin', 'elite.last-breath', 'foe.scatter', 'foe.gather', 'schitnik.open', 'svechkoduv.cut', 'potion.broken', 'kit.chain', 'secret.hum', 'beacon', 'rest', 'secret', 'levelUp', 'drop.promised', 'phase']) need(book[id], id);
  for (const id of ['ricochet', 'ricochet-bomb', 'spit']) need(part('shots').includes(id), `снаряд ${id}`);
  assert.deepEqual(missing, []);
});

test('книги не спорят за имена, формы существуют', () => {
  for (const k of ['effects', 'zones', 'shots', 'auras', 'props'] as const) { const all = part(k); assert.equal(new Set(all).size, all.length, k); }
  for (const [name, e] of Object.entries(book)) for (const p of [...(e.puffs ?? []), ...(e.marks ?? [])]) assert.ok(SHAPES.includes(p.shape) && p.ink in INK, name);
});

test('заполнение зоны: ноль в начале, ровно единица в миг удара', () => {
  assert.deepEqual([fillAt(1, 1, 2), fillAt(1.5, 1, 2), fillAt(2, 1, 2), fillAt(3, 1, 2), fillAt(1, 1, 1)], [0, 0.5, 1, 1, 1]);
});
