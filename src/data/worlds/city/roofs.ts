/** Roofing underfoot: 8×4 m sheets corner to corner, color 0 plum, 1 patina, 2 sea. A picture, not a wall: walk on it freely. */
export function roof(color: 0 | 1 | 2, x0: number, z0: number, x1: number, z1: number): string {
  const at: string[] = [];
  for (let z = z0 + 2; z < z1; z += 4) for (let x = x0 + 4; x < x1; x += 8) at.push(`${x},${z}@90`);
  return `decor ${at.join(' ')} city.roof.${color}`;
}
/** Someone's yard below: roofs and window lights at the bottom of the drop, one per 7×7 m. */
export const under = (...at: string[]): string[] => at.map((p, i) => `decor ${p} city.below.${i % 3}`);
