// Длительность движений героя для просмотра и проверок: всё, что есть в данных игры, берётся оттуда.
import { HERO } from '../../src/data/rules.ts';
import { melee } from '../../src/data/weapons.ts';

const TIMES: Record<string, [number, number]> = { dodge: [HERO.dodge.time / 2, HERO.dodge.time], flash: [0.18, 0.55], hurt: [0.08, 0.3], down: [HERO.downTime / 2, HERO.downTime], death: [0.7, 1.4] };
/** Время движений героя: удары берутся из данных игры. rate: во сколько раз оружие быстрее. */
export function heroTiming(act: string, rate = 1): { touch: number; total: number } {
  const [id, n] = act.split('.'), family = melee[id as keyof typeof melee], hit = family?.hits[Number(n)];
  if (hit) return { touch: (hit.time * family.touch) / rate, total: hit.time / rate };
  const [touch, total] = TIMES[n ?? act] ?? [0.5, 2];
  return { touch, total };
}
