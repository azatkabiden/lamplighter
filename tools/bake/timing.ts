// Длительность движений героя для просмотра и проверок.
import { melee } from '../../src/data/weapons.ts';

const TIMES: Record<string, [number, number]> = { dodge: [0.19, 0.38], flash: [0.18, 0.55], hurt: [0.08, 0.3], down: [0.3, 1], death: [0.7, 1.4] };
/** Время движений героя: удары берутся из данных игры. */
export function heroTiming(act: string): { touch: number; total: number } {
  const [id, n] = act.split('.'), family = melee[id as keyof typeof melee], hit = family?.hits[Number(n)];
  if (hit) return { touch: hit.time * family.touch, total: hit.time };
  const [touch, total] = TIMES[n ?? act] ?? [0.5, 2];
  return { touch, total };
}

