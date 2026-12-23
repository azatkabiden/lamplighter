// Паспорт модели: по нему сборка знает, что печь и какие пределы проверять.
import { build, model, type Built, type BuildOptions, type Part } from './build.ts';
import type { V3 } from './math.ts';
import type { Bone } from '../../src/view/render/model.ts';

/** Предел треугольников подробной ступени по ARCHITECTURE и разумные для остального. */
export const LIMITS = { hero: 25000, small: 8000, normal: 10000, heavy: 20000, boss: 40000, weapon: 6000, tree: 9500, prop: 8000, house: 40000 } as const;
export type Kind = keyof typeof LIMITS;

export type Spec = {
  kind: Kind;
  /** Размеры в метрах: [ширина x, высота y, глубина z] и допуск. Проверка ловит модель не того роста. */
  size: V3; slack?: number;
  /** Свой предел треугольников, если он строже вида. */
  tris?: number;
  bones?: readonly Bone[];
  /** Места в позе покоя: хват, огонь фонаря, пасть. */
  points?: Record<string, V3>;
  /** На сколько движения выносят модель за её размер, м. */
  reach?: number;
  options?: Omit<BuildOptions, 'bones'>;
  /** Детали ступени 0. Для деревьев и мелочи вернутся и другие ступени: lod 1 средняя, 2 дальняя. */
  parts: (lod: number) => (Part | Part[])[];
  lods?: number;
};
export type Defined = Spec & { bake: () => { model: ReturnType<typeof model>['model']; issues: string[]; parts: Built['parts'] } };

/** Описать модель. Файл models/<папка>/<имя>.model.ts отдаёт её через export default. */
export function define(s: Spec): Defined {
  return {
    ...s,
    bake() {
      const builds = Array.from({ length: s.lods ?? 1 }, (_, i) => build(s.parts(i), { ...s.options, bones: s.bones }));
      return model(builds, { bones: s.bones, points: s.points, reach: s.reach });
    },
  };
}

/** Простая ступень из тех же деталей: на каждую доля share треугольников, мелочь из списка skip убрана. Дальняя толпа и тени берут её. */
export const simpler = (parts: readonly Part[], share: number, skip: readonly string[] = []): Part[] => parts.filter((p) => !p.name || !skip.includes(p.name)).map((p) => ({ ...p, h: p.h && p.h * 1.15, tris: p.tris && Math.max(16, Math.round(p.tris * share)), facets: p.facets && Math.max(12, Math.round(p.facets * share)) }));
