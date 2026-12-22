import type { Sim } from '../../core/api.ts';
import { emptyInput, fightInput, longFight } from '../../sim/examples/fight.ts';

/** Полный мир для проверок записи: 100 врагов, полные сумка и сундук, повозка, предметы уровня. */
export function crowded(): Sim {
  const s = longFight(3), i = emptyInput();
  for (let n = 0; n < 1500; n++) s.step(fightInput(s, i));
  const at = (k: number, m: number): number => ((k * 7919) % 1009) / 1009 * m - m / 2;
  for (let k = 0; k < 100; k++) s.ai.spawn(k % 2 ? 'shoroh' : 'plevun', at(k, 36), at(k + 5, 26), { group: 2 });
  for (let n = 0; n < 60; n++) s.step(fightInput(s, i));
  const p = s.w.profile;
  while (p.bag.length < 60) p.bag.push(s.loot.rollItem(20, 'boss'));
  while (p.chest.length < 120) p.chest.push(s.loot.rollItem(20, 'boss'));
  while (p.wagon.length < 20) p.wagon.push(s.loot.rollItem(20, 'boss'));
  for (let k = 0; k < 60; k++) s.level.prop('chest', at(k, 90), at(k + 3, 70), { spot: `chest-${k + 2}` });
  return s;
}
