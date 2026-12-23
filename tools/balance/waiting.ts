import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { data } from '../../src/data/index.ts';
import { quiet } from '../../src/sim/examples/fight.ts';
import { isDraft, legendsReady, legendsWaiting, nameOf } from './build.ts';
import { awake } from './fight.ts';

/** Чего в игре ещё нет. В замеры не идёт и нулём не считается; появится поведение, войдёт само. */
export function waiting(): string[] {
  const s = quiet({}, { power: 1, difficulty: 'dusk', seed: 1 }), names = (ids: string[]): string => ids.map(nameOf).join(', '), out: string[] = [];
  const legends = legendsWaiting(), asleep = Object.keys(data.foes).filter((id) => !awake(s, id)), bosses = Object.keys(data.bosses).filter((id) => !s.reg.bosses[id]), stub = (dir: string): boolean => { const f = resolve(import.meta.dirname, '../../src/sim', dir, 'index.ts'); return !existsSync(f) || readFileSync(f, 'utf8').length < 900; };
  if (legends.length) out.push(`легендарные без поведения, ${legends.length} из ${Object.keys(data.legends).length}: ${names(legends)}`);
  if (legendsReady().some(isDraft)) out.push(`легендарные набросками из \`src/sim/examples\`: ${names(legendsReady().filter(isDraft))}. Числа по ним предварительные`);
  if (asleep.length) out.push(`враги без повадок, ${asleep.length} из ${Object.keys(data.foes).length}: ${asleep.map((id) => data.foes[id].name).join(', ')}. На уровнях они стоят, поэтому боты проходят легче, чем будет`);
  if (bosses.length) out.push(`боссы: ${bosses.map((id) => data.bosses[id].name).join(', ')}. Их время боя (90–150 с) и число ударов не меряются`);
  if (stub('trials')) out.push('испытания дня: в sim заглушка');
  if (stub('decor')) out.push('украшения: купить нельзя, поэтому 5% расхода угольков в кошельках нет');
  return out;
}
