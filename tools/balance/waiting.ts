import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { data } from '../../src/data/index.ts';
import { quiet } from '../../src/sim/examples/fight.ts';
import { legendsWaiting, nameOf } from './build.ts';
import { awake } from './fight.ts';

/** What the game doesn't have yet. Not measured and not counted as zero; once behavior appears, it joins. */
export function waiting(): string[] {
  const s = quiet({}, { power: 1, difficulty: 'dusk', seed: 1 }), names = (ids: string[]): string => ids.map(nameOf).join(', '), out: string[] = [];
  const legends = legendsWaiting(), asleep = Object.keys(data.foes).filter((id) => !awake(s, id)), bosses = Object.keys(data.bosses).filter((id) => !s.reg.bosses[id]), stub = (dir: string): boolean => { const f = resolve(import.meta.dirname, '../../src/sim', dir, 'index.ts'); return !existsSync(f) || readFileSync(f, 'utf8').length < 900; };
  if (legends.length) out.push(`legendaries without behavior, ${legends.length} of ${Object.keys(data.legends).length}: ${names(legends)}`);
  if (asleep.length) out.push(`foes without habits, ${asleep.length} of ${Object.keys(data.foes).length}: ${asleep.map((id) => data.foes[id].name).join(', ')}. They stand still on levels, so bots clear more easily than they will`);
  if (bosses.length) out.push(`bosses: ${bosses.map((id) => data.bosses[id].name).join(', ')}. Their fights are not measured`);
  if (stub('trials')) out.push('daily trials: stub in sim');
  if (stub('decor')) out.push("decorations: can't be bought, so the 5% ember spending in wallets is missing");
  return out;
}
