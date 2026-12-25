import assert from 'node:assert/strict';
import { test } from 'node:test';
import { UNIT, type Group, type Model } from '../../src/view/render/model.ts';
import { orderIndex } from './order.ts';
import { nameOf, readBaked, sources, targetOf } from './store.ts';
import { finish, thinIndex } from './thin.ts';

/** Форма до последнего шага запекания. */
const raw = async (n: string): Promise<Model> => ((await import(`../../models/${n}.model.ts`)) as { default: { bake(): { model: Model } } }).default.bake().model;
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

const tris = (g?: { index: ArrayLike<number> }): number => (g?.index.length ?? 0) / 3;

test('упрощённый враг: граней заметно меньше, поверхность на месте, вырожденных нет', async () => {
  for (const n of ['mobs/common/shoroh', 'mobs/forest/sporovik']) {
    const g = (await raw(n)).lods[0].solid!, i = thinIndex(g), far: number[] = [];
    assert.ok(i.length < g.index.length * 0.7, `${n}: ${i.length / 3} из ${tris(g)}`);
    for (let t = 0; t < i.length; t += 3) assert.ok(i[t] !== i[t + 1] && i[t + 1] !== i[t + 2] && i[t] !== i[t + 2]);
    const list = Array.from({ length: i.length / 3 }, (_, t) => [corner(g, i[t * 3]), corner(g, i[t * 3 + 1]), corner(g, i[t * 3 + 2])]), used = [...new Set(g.index)];
    for (let k = 0; k < used.length; k += 7) far.push(Math.min(...list.map(([a, b, c]) => away(corner(g, used[k]), a, b, c))));
    far.sort((a, b) => a - b);
    assert.ok(far[Math.floor(far.length * 0.95)] < 0.012, `${n}: почти вся поверхность сдвинулась меньше 12 мм: ${far[Math.floor(far.length * 0.95)]}`);
    assert.ok(far.at(-1)! < 0.05, `${n}: дальше всего ${far.at(-1)}`);
  }
});

test('порядок граней: те же грани той же стороной', async () => {
  for (const n of ['forest/cliff-0', 'mobs/common/shoroh']) { const g = (await raw(n)).lods[0].solid!; assert.deepEqual(faces(orderIndex(g)), faces(g.index), n); }
});

test('последний шаг: упрощены только живые, частые предметы и вторая ступень елей, у породы сняты лишь спрятанные грани', async () => {
  const spot = (g: Group): string[] => faces(g.index).map((f) => f.split(',').map((v) => [0, 1, 2].map((k) => g.position[Number(v) * 4 + k]).join()).sort().join(' ')).sort();
  const rock = await raw('forest/rock-0'), done = finish('forest/rock-0', rock);
  rock.lods.forEach((l, i) => assert.deepEqual(spot(done.lods[i].solid!), spot(l.solid!)));
  const wall = (await raw('mines/wall-0')), was = new Set(spot(wall.lods[0].solid!)), now = finish('mines/wall-0', wall).lods[0].solid!;
  assert.ok(spot(now).every((f) => was.has(f)) && tris(now) < was.size * 0.9 && tris(now) > was.size * 0.6, `${tris(now)} из ${was.size}`);
  const fir = await raw('forest/fir'), thin = finish('forest/fir', fir);
  assert.ok(tris(thin.lods[1].leaf) < tris(fir.lods[1].leaf)); assert.equal(tris(thin.lods[0].leaf), tris(fir.lods[0].leaf));
});

test('сетка тени лежит в файлах всех живых и вещей героя: в игре её не считают', () => {
  for (const f of sources()) {
    const n = nameOf(f), m = readBaked(targetOf(f))!, g = m.lods[Math.min(1, m.lods.length - 1)].solid;
    if (!g || !(m.bones || /^(hero|armor|melee|ranged|legend)\//.test(n))) continue;
    assert.ok(g.dark && g.dark.length > 0 && g.dark.length <= g.index.length, n);
    if (/^mobs\//.test(n) && tris(g) > 1000) assert.ok(g.dark.length < g.index.length * 0.8, `${n}: ${tris(g)} и ${g.dark.length / 3}`);
  }
});
