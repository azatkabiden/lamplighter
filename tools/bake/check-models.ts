// Проверка готовой модели: пределы, размер, кости, нормали, края. Стыки, дыры и симметрию проверяет сама сборка (models/kit/build.ts).
import { LIMITS, type Spec } from '../../models/kit/define.ts';
import { triangles, UNIT, type Model } from '../../src/view/render/model.ts';

/** Костей в скелете по видам, см. ARCHITECTURE. */
export const BONE_LIMIT: Partial<Record<Spec['kind'], number>> = { hero: 40, small: 16 };

/** Лестница ступеней, какой её задал автор: последний шаг запекания потом упрощает первую. */
export function checkSteps(m: Model): string[] {
  const tris = m.lods.map(triangles);
  return tris.flatMap((n, i) => (i && n > tris[i - 1] * 0.75 ? [`ступень ${i} почти не проще прошлой: ${n} и ${tris[i - 1]}`] : []));
}
/** Список нарушений; пустой значит модель годна. */
export function checkModel(m: Model, spec: Pick<Spec, 'kind' | 'size' | 'slack' | 'tris'>): string[] {
  const out: string[] = [], bones = m.bones ?? [], lo = [9, 9, 9], hi = [-9, -9, -9], used = new Set<number>();
  const limit = Math.min(LIMITS[spec.kind], spec.tris ?? Infinity), tris = m.lods.map(triangles);
  if (!m.lods.length || !tris[0]) return ['модель пустая'];
  if (tris[0] > limit) out.push(`треугольников ${tris[0]}, предел ${limit}`);
  for (const [name, g] of Object.entries(m.lods[0])) {
    const n = g.position.length / 4;
    let badNormal = 0, badBone = 0;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { const v = g.position[i * 4 + k] * UNIT; lo[k] = Math.min(lo[k], v); hi[k] = Math.max(hi[k], v); }
      const l = Math.hypot(g.normal[i * 4], g.normal[i * 4 + 1], g.normal[i * 4 + 2]) / 127;
      if (l < 0.9 || l > 1.1) badNormal++;
      if (g.skin) { const [a, b, w] = [g.skin[i * 4], g.skin[i * 4 + 1], g.skin[i * 4 + 2]]; if (a >= bones.length || b >= bones.length) badBone++; if (w > 0) used.add(a); if (w < 255) used.add(b); }
    }
    for (const i of g.index) if (i >= n) { out.push(`${name}: номер вершины за пределом`); break; }
    if (badNormal) out.push(`${name}: нормалей не единичной длины ${badNormal}`);
    if (badBone) out.push(`${name}: вершин с несуществующей костью ${badBone}`);
    if (bones.length && !g.skin) out.push(`${name}: кости есть, а веса не записаны`);
  }
  const names = ['ширина', 'высота', 'глубина'];
  spec.size.forEach((want, k) => { const is = hi[k] - lo[k], slack = spec.slack ?? Math.max(0.04, want * 0.06); if (Math.abs(is - want) > slack) out.push(`${names[k]} ${is.toFixed(2)} м, а в паспорте ${want} ± ${slack.toFixed(2)}`); });
  const max = BONE_LIMIT[spec.kind] ?? 48;
  if (bones.length > max) out.push(`костей ${bones.length}, предел ${max}`);
  bones.forEach((b, i) => {
    if (b.parent >= i) out.push(`кость ${b.name} стоит раньше родителя`);
    const twin = b.name.endsWith('.L') ? bones.find((o) => o.name === b.name.slice(0, -1) + 'R') : null;
    if (twin === undefined || (twin && Math.hypot(twin.at[0] + b.at[0], twin.at[1] - b.at[1], twin.at[2] - b.at[2]) > 1e-6)) out.push(`у кости ${b.name} нет отражения`);
    // герой собран из нескольких моделей на одном скелете: пустые кости у части это норма
    const live = (j: number): boolean => used.has(j) || bones.some((o, q) => o.parent === j && live(q));
    if (spec.kind !== 'hero' && bones.length > 1 && !live(i)) out.push(`кость ${b.name} ничего не двигает`);
  });
  return out;
}
