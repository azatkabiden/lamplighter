import { data } from '../../src/data/index.ts';
import { legendsReady, nameOf } from './build.ts';
import { TYPICAL } from './duels.ts';
import { SPENDERS } from './economy.ts';
import type { Meter } from './meter.ts';
import { CHARM, FAMILIES, HEAL, KILL, OFF, OWN, PURSE, RANGED, UTILITY } from './norms.ts';
import { num, pct } from './probe.ts';
import type { Desk, Probe, Side } from './probe.ts';
import { ratio } from './stats.ts';
import type { Est } from './stats.ts';

/** Each item singly. ids: only these, empty: all. deep: twice as many runs. */
const BASES = { melee: 'sword', ranged: 'bow', armor: 'cloak' } as const;
const raise = (v: number, bound: number): string => `damage ×${num((bound / v) * (v < bound ? 1.01 : 0.99))}`;

export async function solo(m: Meter, d: Desk, ids: readonly string[], deep: boolean): Promise<void> {
  const want = (id: string): boolean => !ids.length || ids.includes(id), k = deep ? 2 : 1, jobs: Promise<unknown>[] = [];
  const go = (p: Omit<Probe, 'repeat' | 'max'> & { max?: number }): void => { jobs.push(d.judge({ repeat: `item ${p.id}`, ...p, n: p.n * k, max: (p.max ?? p.n * 4) * k })); };

  // ── Melee: family table
  for (const id of Object.keys(data.melee)) {
    if (!want(id) || id === 'sword') continue;
    const row = FAMILIES[id], on = (stand: string): { a: Side; b: Side } => ({ a: { stand, build: id, field: 'all' }, b: { stand, build: 'sword', field: 'all' } });
    if (!row) { d.findings.push({ id, level: 'law', title: 'no row in the families table', got: null, text: 'New family: add it to BALANCE and tools/balance/norms.ts', lo: 0, hi: 0, off: 0, repeat: `item ${id}`, advice: '' }); continue; }
    go({ id, what: 'one target, share of the sword', law: true, lo: row.one * (1 - OFF.one), hi: row.one * (1 + OFF.one), ...on('one'), n: 6, advice: raise });
    go({ id, what: 'crowd of 5, share of the sword', law: true, lo: row.five * (1 - OFF.five), hi: row.five * (1 + OFF.five), ...on('group'), n: 80, max: 640, advice: raise });
  }
  // ── Ranged
  for (const id of Object.keys(data.ranged)) {
    if (!want(id)) continue;
    const vs = (stand: string, ref: string): { a: Side; b: Side } => ({ a: { stand, build: id, field: 'far' }, b: { stand: ref, build: 'sword', field: 'all' } });
    go({ id, what: 'one target with reserve, share of the sword', law: true, lo: RANGED.one[0], hi: RANGED.one[1], ...vs('duel', 'one'), n: 4, max: 32, advice: raise });
    go({ id, what: 'crowd of 5 with reserve, share of the sword in the same crowd', law: true, lo: RANGED.five[0], hi: RANGED.five[1], ...vs('party', 'group'), n: 48, max: 192, advice: raise });
    go({ id, what: 'walking target with reserve, share of the sword', law: false, lo: OWN.chase, ...vs('chase', 'one'), n: 6, advice: () => 'faster projectile or wider hit, leave damage alone' });
  }
  // ── Charms: the best stand of all must land in 10–20%
  for (const c of Object.values(data.charms)) if (want(c.id)) jobs.push(charm(m, d, c.id, k));
  // ── Armor
  for (const id of Object.keys(data.armor)) if (want(id) && id !== 'cloak') go({ id, what: 'siege: survivability against the cloak', law: false, lo: OWN.armor[0], hi: OWN.armor[1], a: { stand: 'siege', build: id, field: 'taken' }, b: { stand: 'siege', build: 'cloak', field: 'taken' }, flip: true, n: 12, max: 48, advice: (v, b) => `health ×${num(b / v)}` });
  // ── Artifacts, lenses, potions, legendaries: by themselves no more than the build corridor
  const alone = [...Object.keys(data.artifacts), ...Object.keys(data.lenses).filter((id) => id !== 'plain'), ...Object.keys(data.potions).filter((id) => id !== 'resin'), ...legendsReady()];
  for (const id of alone) {
    if (!want(id)) continue;
    const ref = data.legends[id]?.family ?? '', far = data.legends[id]?.slot === 'ranged', who = data.legends[id] ? 'against its own family' : 'against an empty slot';
    const vs = (stand: string, field: string): { a: Side; b: Side } => ({ a: { stand, build: id, field }, b: { stand, build: ref, field } });
    const cool = data.artifacts[id] ? (v: number, b: number): string => `cooldown ×${num(v / b)} or damage ×${num((b - 1) / (v - 1))}` : undefined;
    go({ id, what: `boss ${who}`, law: false, hi: OWN.single, ...vs(far ? 'duel' : 'boss', far ? 'all' : 'share'), n: 6, advice: cool });
    go({ id, what: `crowd ${who}`, law: false, hi: OWN.single, ...vs(far ? 'party' : 'group', 'all'), n: 32, max: 128, advice: cool });
    go({ id, what: `siege ${who}`, law: false, hi: OWN.single, ...vs('siege', data.potions[id] ? 'net' : 'loss'), flip: true, n: 12, max: 48 });
  }
  await Promise.all(jobs);
}

async function charm(m: Meter, d: Desk, id: string, k: number): Promise<void> {
  const { slot } = data.charms[id], ref = BASES[slot], build = `${ref}+${id}3`, utility = UTILITY.includes(id);
  const at = (stand: string, field: string, n: number, flip = false) => ({ stand, field, n: n * k, flip });
  const list = { melee: [at('one', 'all', 6), at('group', 'all', 48), at('crowd', 'all', 48), at('boss', 'share', 12), at('wave', 'share', 16), at('siege', 'loss', 16, true)], ranged: [at('duel', 'far', 4), at('volley', 'far', 8), at('flock', 'far', 48), at('party', 'far', 16)], armor: [at('siege', 'loss', 16, true), at('siege', 'kills', 16)] }[slot];
  const probe = (s: (typeof list)[number]): Probe => ({ id, what: '', law: true, lo: utility ? undefined : CHARM[0], hi: CHARM[1], a: { stand: s.stand, build, field: s.field }, b: { stand: s.stand, build: ref, field: s.field }, flip: s.flip, n: s.n, max: s.n, repeat: `item ${id}` });
  const got = await Promise.all(list.map(async (s) => ({ s, e: await d.measure(probe(s), s.n) })));
  got.forEach(({ s, e }) => d.log({ id, what: `charm, ${s.stand}`, lo: undefined, hi: CHARM[1] }, e));
  // Stand is chosen on the first seeds, and the value from fresh ones: the best of six is always overstated otherwise.
  const { s } = got.reduce((a, b) => (b.e.v - b.e.err > a.e.v - a.e.err ? b : a));
  const what = `charm III, best stand: ${WHERE[s.stand]}`, p = { ...probe(s), what, max: s.n * 4, advice: (v: number, b: number) => `third-rank number ×${num((b - 1) / Math.max(0.005, v - 1))}` };
  if (utility && s.stand && got.every((g) => g.e.v - g.e.err < CHARM[1])) return;
  await d.judge(p);
}
const WHERE: Record<string, string> = { one: 'one target', group: 'crowd', crowd: 'surrounded', boss: 'a boss', wave: 'wave', siege: 'siege', duel: 'one target with reserve', volley: 'from afar', flock: 'crowd from afar', party: 'crowd with reserve' };

/** An item worse than its neighbor everywhere: no reason to take it. */
export async function shadowed(m: Meter, d: Desk, ids: readonly string[], deep: boolean): Promise<void> {
  const k = deep ? 2 : 1;
  for (const [slot, stands] of [['melee', [['one', 'all', 6], ['group', 'all', 80], ['crowd', 'all', 48], ['walk', 'all', 8], ['wave', 'share', 16], ['siege', 'taken', 12]]], ['ranged', [['duel', 'far', 4], ['party', 'far', 24], ['chase', 'far', 6], ['flock', 'far', 48], ['volley', 'far', 8]]]] as const) {
    const names = Object.keys(data[slot]);
    if (ids.length && !names.some((n) => ids.includes(n))) continue;
    const runs = await Promise.all(names.map((b) => Promise.all(stands.map(async ([stand, field, n]) => (await m.runs(stand, b, n * k)).map((o) => (field === 'taken' ? 1 / o[field] : o[field]))))));
    names.forEach((a, i) => {
      if (ids.length && !ids.includes(a)) return;
      const over = names.map((b, j) => ({ b, all: stands.map((_, s): Est => ratio(runs[i][s], runs[j][s])) })).filter(({ b, all }) => b !== a && all.every((e, s) => e.v + (stands[s][0] === 'siege' ? -e.err : e.err) < (stands[s][0] === 'siege' ? 1.1 : 1)));
      if (!over.length) return;
      const best = over.reduce((x, y) => (y.all.reduce((v, e) => v + e.v, 0) < x.all.reduce((v, e) => v + e.v, 0) ? y : x));
      d.findings.push({ id: a, level: 'note', title: `weaker than “${nameOf(best.b)}” on every stand`, got: null, text: stands.map(([st], s) => `${st} ${pct(best.all[s].v - 1)}`).join(', '), lo: 0, hi: 0, off: Math.max(...best.all.map((e) => e.v)) - 1, repeat: `item ${a}`, advice: 'give a stand where it comes first, or even out one of these' });
    });
  }
}

/** Rules not measured by one item: caps, foes, embers. */
export async function rules(m: Meter, d: Desk, deep: boolean): Promise<void> {
  const k = deep ? 2 : 1, go = (p: Omit<Probe, 'max'> & { max?: number }): Promise<Est> => d.judge({ max: p.n * 4 * k, ...p, n: p.n * k });
  const HEALER = 'sword+life-spark3+tempo3+sweep3', LAMP = 'sword+finale3+opener3+lantern-steel3';
  await Promise.all([
    go({ id: 'conditional', what: 'sum of “conditional” bonuses in one hit, more than one without a cap', law: false, hi: OWN.cond, a: { stand: 'peak', build: LAMP, field: 'cond' }, n: 2, repeat: `build "${LAMP}"`, advice: () => 'cap on the “conditional” sum in rules, as for damage: +100%' }),
    go({ id: 'life-spark', what: 'healing without potion in the best second, share of health', law: true, hi: HEAL.all * 1.02, a: { stand: 'siege', build: HEALER, field: 'top' }, n: 6, repeat: `build "${HEALER}"`, advice: () => 'restore the healing caps' }),
    go({ id: 'life-spark', what: 'healing from hits in the best second, share of health', law: true, hi: HEAL.hits * 1.02, a: { stand: 'siege', build: HEALER, field: 'topHit' }, n: 6, repeat: `build "${HEALER}"`, advice: () => 'restore the cap on healing from hits' }),
    ...(['small', 'normal', 'heavy'] as const).map((w) => go({ id: w, what: `seconds per foe of weight ${w}, sword without charms`, law: true, lo: KILL[w][0], hi: KILL[w][1], a: { stand: w, build: 'sword', field: 'each' }, n: 6, repeat: 'item sword', advice: (v, b) => `health ×${num(b / v)}` })),
    ...(['low', 'high'] as const).flatMap((place) => [
      go({ id: 'shieldbearer+candlesnuff', what: `elite Shieldbearer head-on with Candlesnuff, ${WHEN[place]}, s (90 means “can't kill”)`, law: false, hi: KILL.elite[1] * 2, place, a: { stand: 'shield', build: SWORDS[place], field: 'time' }, n: 3, repeat: 'rules', advice: () => 'elite shield ≤60% or Candlesnuff healing on elites half as often' }),
      go({ id: 'shieldbearer', what: `same from behind, ${WHEN[place]}, s`, law: false, hi: KILL.elite[1] * 2, place, a: { stand: 'shield', build: SWORDS[place], field: 'back' }, n: 3, repeat: 'rules' }),
    ]),
    ...Object.keys(data.ranged).map((id) => go({ id: 'mirror', what: `“Mirror” on Darkness, the most painful return, ${nameOf(id)}: share of health`, law: false, hi: OWN.mirror, place: 'high', a: { stand: 'mirror', build: `${id}+aim3`, field: 'hit' }, n: 3, repeat: 'rules', advice: () => 'damage of “Mirror”' })),
    ...SPENDERS.flatMap((who) => [
      go({ id: 'embers', what: `embers: reserve “${who}”, run incomes`, law: true, hi: PURSE.top, a: { stand: 'purse', build: who, field: 'top' }, n: 8, max: 32, repeat: 'economy', advice: (v) => `${num(v - PURSE.top, 1)} incomes extra: give something to spend them on, or put fewer on foes` }),
      go({ id: 'embers', what: `embers: runs in a row without money, “${who}”`, law: true, hi: PURSE.dry, a: { stand: 'purse', build: who, field: 'dry' }, n: 8, max: 32, repeat: 'economy' }),
    ]),
    go({ id: 'shop', what: 'buy from Galka and salvage: embers from one', law: true, hi: 1, a: { stand: 'trade', build: '', field: 'shop' }, n: 1, max: 1, repeat: 'economy', advice: (v) => `salvage prices ×${num(0.5 / v)}` }),
    go({ id: 'upgrade', what: 'upgrade and salvage: embers from one', law: true, hi: 1, a: { stand: 'trade', build: '', field: 'upgrade' }, n: 1, max: 1, repeat: 'economy', advice: () => 'smaller refund for upgrades' }),
  ]);
}
/** On Darkness foes already have the correction for hero charms, so the sword there has charms too. */
const SWORDS = { low: 'sword', high: TYPICAL };
const WHEN = { low: 'first hours', high: 'Darkness' };
