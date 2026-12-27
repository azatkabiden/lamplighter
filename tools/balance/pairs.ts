import { data } from '../../src/data/index.ts';
import { base, format, nameOf } from './build.ts';
import type { Meter } from './meter.ts';
import { OWN } from './norms.ts';
import type { Desk } from './probe.ts';
import { mean, together } from './stats.ts';
import type { Est } from './stats.ts';

/** Build of common items plus these charms, artifacts, lenses and potions. */
export function kit(...ids: string[]): string {
  const b = base();
  for (const id of ids) {
    const c = data.charms[id];
    if (c) b[c.slot].charms[id] = 3;
    else if (data.artifacts[id]) b.art.push(id);
    else if (data.lenses[id]) b.lens = id;
    else if (data.potions[id]) b.potion = id;
    else throw new Error(`“${id}” can't be paired: a charm, artifact, lens or potion is required`);
  }
  return format(b);
}
const kindOf = (id: string): string => data.charms[id]?.slot ?? (data.artifacts[id] ? 'art' : data.lenses[id] ? 'lens' : 'potion');
const fits = (a: string, b: string): boolean => a !== b && !(kindOf(a) === kindOf(b) && ['lens', 'potion'].includes(kindOf(a)));
/** What a pair is measured by. loss: health the hero loses, less is better. */
const LOOKS = [{ stand: 'duo', field: 'boss', what: 'a boss', hi: OWN.pair, n: 2, sure: 16 }, { stand: 'duo', field: 'pack', what: 'crowd', hi: OWN.pair, n: 2, sure: 24 }, { stand: 'siege', field: 'loss', what: 'siege', hi: OWN.pairLive, n: 4, sure: 32 }] as const;
type Look = (typeof LOOKS)[number];

/** How many times better together than both singly promise. 1: just multiplied. */
export async function bond(m: Meter, look: Look, a: string, b: string, n: number, from = 0): Promise<Est> {
  const [ab, x, y, none] = await Promise.all([kit(a, b), kit(a), kit(b), kit()].map(async (t) => (await m.runs(look.stand, t, n, 'low', from)).map((o) => (look.field === 'loss' ? 1 / o.loss : o[look.field]))));
  return together([ab, x, y, none], ([p, q, r, z]) => (mean(p) * mean(z)) / (mean(q) * mean(r)));
}

/** only: pairs with these only. quick: charms of one weapon, no siege. */
export async function pairs(m: Meter, d: Desk, only: readonly string[], quick: boolean): Promise<number> {
  const all = [...Object.keys(data.charms), ...Object.keys(data.artifacts), ...Object.keys(data.lenses).filter((id) => id !== 'plain'), ...Object.keys(data.potions).filter((id) => id !== 'resin')];
  const looks = quick ? LOOKS.slice(0, 2) : LOOKS, dumb = new Set<string>();
  // An item leaving no trace on the stand gives the same numbers as an empty slot. No point measuring two such together.
  if (!only.length) await Promise.all(looks.flatMap((l) => all.map(async (id) => {
    const [x, none] = await Promise.all([m.runs(l.stand, kit(id), l.n), m.runs(l.stand, kit(), l.n)]);
    if (x.every((o, i) => o[l.field] === none[i][l.field])) dumb.add(`${id} ${l.field}`);
  })));
  const list = all.flatMap((a, i) => all.slice(i + 1).map((b) => [a, b] as const)).filter(([a, b]) => fits(a, b) && (only.length ? only.includes(a) && (only.length < 2 || only.includes(b)) || (only.length === 1 && only.includes(b)) : !quick || (kindOf(a) === kindOf(b) && ['melee', 'ranged'].includes(kindOf(a)))));
  await Promise.all(list.flatMap(([a, b]) => looks.map(async (l) => {
    if (dumb.has(`${a} ${l.field}`) && dumb.has(`${b} ${l.field}`)) return;
    const id = `${a}+${b}`, first = await bond(m, l, a, b, only.length ? l.sure : l.n), p = { id, what: `“${nameOf(a)}” and “${nameOf(b)}” together, ${l.what}: how many times better than one at a time`, law: false, hi: l.hi, lo: undefined, repeat: `pair ${a} ${b}`, advice: () => 'weaken the link between them, leave the items themselves alone' };
    d.log(p, first);
    if (!only.length && first.v < 1 + (l.hi - 1) * 0.6) return;
    const again = await bond(m, l, a, b, l.sure, d.FRESH);
    if (again.v - again.err * 1.31 > l.hi) d.add(p, again, 1);
  })));
  return list.length;
}
