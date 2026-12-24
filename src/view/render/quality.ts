// Качества, выключатели и выбор «Авто». Чистые данные, без Three.

export type Quality = {
  /** доля разрешения экрана, в котором рисуется мир */
  scale: number;
  /** поверх FXAA: без него тонкие края и трава дрожат при движении камеры */
  msaa: 0 | 2;
  fxaa: boolean;
  /** выборок крупного затенения в половине разрешения, 0: только в вершинах */
  ao: 0 | 6 | 8;
  dof: boolean;
  bloom: boolean;
  sunSize: number;
  sunTaps: 1 | 4;
  lanternSize: 0 | 256 | 512;
  lamps: 0 | 4 | 8;
  /** до какого расстояния от камеры рисуется густая трава */
  grass: number;
  /** с какого расстояния она редеет: реже трава, меньше дрожит */
  thin: number;
  /** до какого расстояния видны рельеф росписи и блики */
  detail: number;
  /** множитель расстояний упрощения */
  lod: number;
};
export type Level = 'low' | 'medium' | 'high';

export const QUALITY: Record<Level, Quality> = {
  high: { scale: 1, msaa: 2, fxaa: true, ao: 8, dof: true, bloom: true, sunSize: 3072, sunTaps: 4, lanternSize: 512, lamps: 8, grass: 34, thin: 21, detail: 26, lod: 1 },
  medium: { scale: 0.85, msaa: 0, fxaa: true, ao: 6, dof: true, bloom: true, sunSize: 2048, sunTaps: 4, lanternSize: 256, lamps: 8, grass: 28, thin: 14, detail: 20, lod: 0.85 },
  low: { scale: 0.7, msaa: 0, fxaa: true, ao: 0, dof: false, bloom: true, sunSize: 1536, sunTaps: 1, lanternSize: 256, lamps: 4, grass: 24, thin: 14, detail: 0, lod: 0.7 },
};

/** Упрощения в порядке ARCHITECTURE: берутся по одному, пока кадр не уложится. */
export const SIMPLIFY: { name: string; set: (q: Quality) => Partial<Quality> }[] = [
  { name: 'затенение только в вершинах', set: () => ({ ao: 0 }) },
  { name: 'без размытия вдали', set: () => ({ dof: false }) },
  { name: 'тень фонаря вполовину', set: () => ({ lanternSize: 256 }) },
  { name: 'точечных ламп 4', set: () => ({ lamps: 4 }) },
  { name: 'трава вдали реже', set: (q) => ({ grass: q.grass * 0.65 }) },
  { name: 'тень солнца вполовину', set: (q) => ({ sunSize: q.sunSize / 2 }) },
  { name: 'разрешение кадра 85%', set: (q) => ({ scale: q.scale * 0.85 }) },
];

/** Время кадра видеокарты в мс, при котором остаётся запас до 120 к/с и до 60 к/с. */
export const TARGET = { smooth: 6.5, playable: 13 };

/** Замер «Авто» идёт в меню, а бой с толпой там же в 1,45 раза дороже. С этой поправкой предел smooth значит 8,3 мс на весь кадр боя, playable 16,6. */
export const FIGHT = (1.45 * TARGET.smooth) / 8.3;

/** «Авто»: замеры от лучшего качества к худшему, берём первое гладкое, иначе лучшее терпимое. */
export async function chooseLevel(measure: (l: Level) => Promise<number>): Promise<{ level: Level; ms: Partial<Record<Level, number>> }> {
  const order: Level[] = ['high', 'medium', 'low'];
  const ms: Partial<Record<Level, number>> = {};
  for (const level of order) {
    const t = await measure(level);
    ms[level] = t;
    if (t <= TARGET.smooth) return { level, ms };
  }
  return { level: order.find((l) => ms[l]! <= TARGET.playable) ?? 'low', ms };
}
