import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { UNIT, unpackModel, type Group, type Model } from './model.ts';
import { orderIndex } from './order.ts';
import { darkIndex, thinIndex, thinModel } from './thin.ts';

const read = (n: string): Model => { const f = readFileSync(join(import.meta.dirname, '../../../public/models', `${n}.bin`)); return unpackModel(new Uint8Array(f[0] === 0x1f ? gunzipSync(f) : f).buffer); };
type V = [number, number, number];
const corner = (g: Group, v: number): V => [g.position[v * 4] * UNIT, g.position[v * 4 + 1] * UNIT, g.position[v * 4 + 2] * UNIT];
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
/** Расстояние от точки до треугольника (Ericson, 5.1.5). */
function away(p: V, a: V, b: V, c: V): number {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap), to = (u: number, v: number): number => { const e: V = [ap[0] - ab[0] * u - ac[0] * v, ap[1] - ab[1] * u - ac[1] * v, ap[2] - ab[2] * u - ac[2] * v]; return Math.sqrt(dot(e, e)); };
  if (d1 <= 0 && d2 <= 0) return to(0, 0);
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return to(1, 0);
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return to(d1 / (d1 - d3), 0);
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return to(0, 1);
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return to(0, d2 / (d2 - d6));
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 >= d3 && d5 >= d6) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return to(1 - w, w); }
  return to(vb / (va + vb + vc), vc / (va + vb + vc));
}
const faces = (i: ArrayLike<number>): string[] => Array.from({ length: i.length / 3 }, (_, t) => { const a = [i[t * 3], i[t * 3 + 1], i[t * 3 + 2]], k = a.indexOf(Math.min(...a)); return `${a[k]},${a[(k + 1) % 3]},${a[(k + 2) % 3]}`; }).sort();

test('упрощённый враг: граней заметно меньше, поверхность на месте, вырожденных нет', () => {
  for (const n of ['mobs/common/shoroh', 'mobs/city/ten', 'mobs/forest/sporovik']) {
    const g = read(n).lods[0].solid!, i = thinIndex(g), far: number[] = [];
    assert.ok(i.length < g.index.length * 0.7, `${n}: ${i.length / 3} из ${g.index.length / 3}`);
    for (let t = 0; t < i.length; t += 3) assert.ok(i[t] !== i[t + 1] && i[t + 1] !== i[t + 2] && i[t] !== i[t + 2]);
    const list = Array.from({ length: i.length / 3 }, (_, t) => [corner(g, i[t * 3]), corner(g, i[t * 3 + 1]), corner(g, i[t * 3 + 2])]), used = [...new Set(g.index)];
    for (let k = 0; k < used.length; k += 7) far.push(Math.min(...list.map(([a, b, c]) => away(corner(g, used[k]), a, b, c))));
    far.sort((a, b) => a - b);
    assert.ok(far[Math.floor(far.length * 0.95)] < 0.012, `${n}: почти вся поверхность сдвинулась меньше 12 мм: ${far[Math.floor(far.length * 0.95)]}`);
    assert.ok(far.at(-1)! < 0.05, `${n}: дальше всего ${far.at(-1)}`);
  }
});

test('порядок граней: те же грани той же стороной', () => {
  for (const n of ['forest/cliff-0', 'city/bridge', 'mobs/common/shoroh']) { const g = read(n).lods[0].solid!; assert.deepEqual(faces(orderIndex(g)), faces(g.index), n); }
});

test('упрощаются только живые, частые предметы и вторая ступень елей; тень считается один раз', () => {
  const size = (m: Model): number[] => m.lods.flatMap((l) => [l.solid?.index.length ?? 0, l.leaf?.index.length ?? 0]);
  for (const n of ['forest/cliff-0', 'forest/oak', 'hero/body']) assert.deepEqual(size(thinModel(n, read(n))), size(read(n)), n);
  const was = size(read('forest/fir')), now = size(thinModel('forest/fir', read('forest/fir')));
  assert.ok(now[3] < was[3]); assert.deepEqual(now.filter((_, i) => i !== 3), was.filter((_, i) => i !== 3));
  const g = read('mobs/common/shoroh').lods[0].solid!;
  assert.equal(darkIndex(g, false), darkIndex(g, false)); assert.ok(darkIndex(g, false).length < g.index.length / 2);
});
