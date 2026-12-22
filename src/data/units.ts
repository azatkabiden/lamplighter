import { PI } from '../core/math.ts';

export const deg = (v: number): number => (v * PI) / 180;
export const byId = <T extends { id: string }>(rows: T[]): Record<string, T> => {
  const out: Record<string, T> = {};
  for (const row of rows) {
    if (out[row.id]) throw new Error(`Повтор ${row.id}`);
    out[row.id] = row;
  }
  return out;
};

/** Опасные зоны. */
export const sectorWarn = (r: number, degrees: number) => ({ kind: 'sector' as const, r, arc: deg(degrees) });
export const lineWarn = (len: number, w: number) => ({ kind: 'line' as const, len, w });
export const circleWarn = (r: number) => ({ kind: 'circle' as const, r });
