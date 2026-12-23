// Формы кисти: повороты пальцев вокруг рукояти. Рукоять общей толщины не требует ничего, тонкую пальцы дожимают.
import { GRIP_R } from './rig.ts';

/** Углы, рад: пальцы, кончики, большой палец (сгиб и отвод). thin: насколько вещь ближе к ладони, м. */
export type Shape = { fingers: number; tips: number; thumb: number; spread: number; thin: number };
/** Радиус ручки фонаря. */
export const BAIL_R = 0.0285;
export const SHAPES = {
  /** Кулак вокруг рукояти радиуса GRIP_R. */
  grip: { fingers: 0, tips: 0, thumb: 0.1, spread: 0, thin: 0 },
  /** Дужка фонаря в согнутых пальцах. */
  bail: { fingers: 0.14, tips: 0.23, thumb: 0.32, spread: 0, thin: GRIP_R - BAIL_R },
  /** Пустая рука чуть раскрыта. */
  open: { fingers: -0.55, tips: -0.7, thumb: -0.35, spread: 0.2, thin: 0 },
  /** Свободная рука: ни кулак, ни растопыренная ладонь. */
  loose: { fingers: -0.32, tips: -0.4, thumb: -0.25, spread: 0.1, thin: 0 },
  /** Три пальца на тетиве. */
  string: { fingers: 0.5, tips: 0.62, thumb: 0.7, spread: 0.1, thin: 0.03 },
  /** Диск за край, зелье, монета. */
  pinch: { fingers: 0.14, tips: 0.2, thumb: 0.32, spread: 0, thin: 0.012 },
} as const satisfies Record<string, Shape>;
export type ShapeName = keyof typeof SHAPES;
