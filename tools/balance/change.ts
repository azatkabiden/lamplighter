import { data } from '../../src/data/index.ts';
import * as formulas from '../../src/data/formulas.ts';
import * as rules from '../../src/data/rules.ts';

const roots: Record<string, unknown> = { ...(data as unknown as Record<string, unknown>), ...rules, ...Object.fromEntries(Object.entries(formulas).filter(([, v]) => typeof v === 'object')) };

/**
 * A game number for the measurement, without touching files: 'melee.scythe.hits.*.damage=*1.3', 'charms.sharp.levels.damage.2=0.3', 'SCRAP.common=900'. A dot inside a name is written as a colon: 'attacks.rustle:bite.damage=8'.
 * An asterisk in a path means "all", before a number "multiply". Apply before loading sim: it builds hits from tables once.
 */
export function change(text: string): void {
  const at = text.indexOf('='), path = text.slice(0, at).split('.').map((k) => k.replace(':', '.')), value = text.slice(at + 1), times = value.startsWith('*'), n = Number(times ? value.slice(1) : value);
  if (at < 1 || !value || !Number.isFinite(n)) throw new Error(`Can't parse replacement “${text}”, expected path=number`);
  let done = 0;
  const go = (o: unknown, i: number): void => {
    if (typeof o !== 'object' || o === null) return;
    const all = o as Record<string, unknown>;
    for (const key of path[i] === '*' ? Object.keys(all) : [path[i]]) {
      if (i < path.length - 1) go(all[key], i + 1);
      else if (typeof all[key] === 'number') { all[key] = times ? (all[key] as number) * n : n; done++; }
    }
  };
  go(roots, 0);
  if (!done) throw new Error(`No such number: ${path.join('.')}. Start of the path: ${Object.keys(roots).join(', ')}`);
}
