/** Кровля под ногами: листы 8×4 м от угла до угла, цвет 0 слива, 1 патина, 2 море. Рисунок, а не стена: ходят по ней свободно. */
export function roof(color: 0 | 1 | 2, x0: number, z0: number, x1: number, z1: number): string {
  const at: string[] = [];
  for (let z = z0 + 2; z < z1; z += 4) for (let x = x0 + 4; x < x1; x += 8) at.push(`${x},${z}@90`);
  return `decor ${at.join(' ')} city.roof.${color}`;
}
/** Чужой двор внизу: крыши и огни окон на дне провала, по одному на 7×7 м. */
export const under = (...at: string[]): string[] => at.map((p, i) => `decor ${p} city.below.${i % 3}`);
