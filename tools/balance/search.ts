import { chance, int, makeRng, pick } from '../../src/core/rng.ts';
import type { RngState } from '../../src/core/rng.ts';
import { data } from '../../src/data/index.ts';
import { base, format, legendsReady, nameBuild, parse, SLOTS } from './build.ts';
import type { Build } from './build.ts';
import type { Meter } from './meter.ts';
import { BUILDS, UTILITY } from './norms.ts';
import type { Desk } from './probe.ts';
import { agree, costOf, costRatio, mean, median, ratio } from './stats.ts';
import type { Est, Fought } from './stats.ts';

/** Builds are measured at the endgame: everything is unlocked there. */
const PLACE = 'high';
const copy = (b: Build): Build => structuredClone(b);
export interface Size { starts: number; passes: number; seeds: number; crowd: number; fights: number; final: number }
export const QUICK: Size = { starts: 1, passes: 1, seeds: 2, crowd: 12, fights: 0, final: 0 };
export const FULL: Size = { starts: 3, passes: 3, seeds: 3, crowd: 40, fights: 40, final: 160 };

export interface Rated { build: string; how: string; quick: number; boss: number; cost?: Est; time?: number; alive?: number }
export interface Found { rows: Rated[]; medianBoss: number; medianQuick: number; agree: number | null; tried: number }

/** Random sensible build: any families, of two offered charms the one about damage and survival is taken. */
export function sensible(rng: RngState): Build {
  const b = base(), draw = (from: string[]): string => from.splice(int(rng, 0, from.length - 1), 1)[0];
  for (const slot of SLOTS) {
    b[slot].family = pick(rng, Object.keys(data[slot]));
    const pool = Object.values(data.charms).filter((c) => c.slot === slot).map((c) => c.id);
    for (let i = 0; i < 3; i++) { const two = [draw(pool), draw(pool)]; b[slot].charms[two.find((id) => !UTILITY.includes(id)) ?? two[chance(rng, 0.5) ? 0 : 1]] = 3; }
  }
  const arts = Object.keys(data.artifacts);
  b.art = [draw(arts), draw(arts), draw(arts)];
  b.lens = pick(rng, Object.keys(data.lenses));
  b.potion = pick(rng, Object.keys(data.potions));
  return b;
}

type Put = (change: (c: Build) => void) => void;
/** Build slots in order, except potion: stands don't count it, its price shows in `item`. Each lists what can go in. fights: the slot affects damage too, not only survival. */
const PLACES: { fights: boolean; fill: (b: Build, put: Put) => void }[] = [
  ...SLOTS.map((slot) => ({ fights: true, fill: (_b: Build, put: Put): void => {
    for (const family of Object.keys(data[slot])) put((c) => { Object.assign(c[slot], { family, legend: '' }); });
    for (const id of legendsReady()) { const l = data.legends[id]; if (l.slot === slot) put((c) => { Object.assign(c[slot], { family: l.family, legend: id }); }); }
  } })),
  ...[0, 1, 2].flatMap((i) => SLOTS.map((slot) => ({ fights: slot !== 'armor', fill: (b: Build, put: Put): void => {
    const mine = Object.keys(b[slot].charms);
    for (const { id } of Object.values(data.charms).filter((c) => c.slot === slot && !mine.includes(c.id))) put((c) => { delete c[slot].charms[mine[i]]; c[slot].charms[id] = 3; });
  } }))),
  ...[0, 1, 2].map((i) => ({ fights: true, fill: (b: Build, put: Put): void => { for (const id of Object.keys(data.artifacts)) if (!b.art.includes(id)) put((c) => { c.art[Math.min(i, c.art.length)] = id; }); } })),
  { fights: true, fill: (_b, put) => { for (const id of Object.keys(data.lenses)) put((c) => { c.lens = id; }); } },
];

export async function search(m: Meter, d: Desk, size: Size, seed: number, say: (t: string) => void): Promise<Found> {
  const seen = new Map<string, number>(), key = (b: Build): string => format(b);
  // What health loss costs, the bot says: what share of fights with a charmless sword end without death.
  const [plain, trial] = await Promise.all([m.runs('bench', key(base()), 8, PLACE), m.runs('fight', key(base()), 24, PLACE)]), alive = Math.min(0.95, Math.max(0.1, trial.filter((o) => !o.deaths).length / trial.length));
  const k = -Math.log(alive) / (mean(plain.map((o) => o.loss)) / mean(plain.map((o) => o.pack)));
  const crowd = async (text: string, n = size.seeds): Promise<number> => { const l = await m.runs('bench', text, n, PLACE), hit = mean(l.map((o) => o.pack)); return hit * Math.exp(-k * (mean(l.map((o) => o.loss)) / hit)); };
  const boss = async (text: string, n = size.seeds): Promise<number> => mean((await m.runs('hunt', text, n, PLACE)).map((o) => o.boss));

  const rng = makeRng(seed, 'builds'), some = Array.from({ length: size.crowd }, () => key(sensible(rng))), found: { build: string; how: string }[] = [];
  /** Greedy: slot by slot, the best possible in each. The next pass revisits choices with neighbors ready. */
  async function climb(from: string, score: (t: string) => Promise<number>, how: string, alive: boolean): Promise<void> {
    let now = from, best = await score(now);
    for (let pass = 0; pass < size.passes; pass++) {
      const before = now;
      for (const place of PLACES) {
        if (!alive && !place.fights) continue;
        const b = parse(now), list: string[] = [];
        place.fill(b, (change) => { const c = copy(b); change(c); list.push(key(c)); });
        const got = await Promise.all(list.map((t) => score(t))), top = got.indexOf(Math.max(...got));
        got.forEach((v, i) => seen.set(list[i], v));
        if (got[top] > best * 1.004) { best = got[top]; now = list[top]; }
      }
      if (now === before) break;
    }
    found.push({ build: now, how });
    say(`search, ${how}: ${now}`);
  }
  const starts = Array.from({ length: size.starts }, (_, i) => (i ? some[i] : key(base())));
  await Promise.all(starts.flatMap((from, i) => [climb(from, crowd, `crowd, start ${i + 1}`, true), climb(from, boss, `boss, start ${i + 1}`, false)]));

  const all = [...some.map((build) => ({ build, how: 'random' })), ...found.filter((f, i) => found.findIndex((x) => x.build === f.build) === i)];
  // Fresh seeds: the search winner was chosen partly by luck.
  const rows: Rated[] = await Promise.all(all.map(async ({ build, how }) => ({ build, how, quick: mean([await crowdFresh(build)]), boss: mean((await m.runs('hunt', build, 6, PLACE, d.FRESH)).map((o) => o.boss)) })));
  async function crowdFresh(text: string): Promise<number> { const l = await m.runs('bench', text, 4, PLACE, d.FRESH), hit = mean(l.map((o) => o.pack)); return hit * Math.exp(-k * (mean(l.map((o) => o.loss)) / hit)); }
  const random = rows.filter((r) => r.how === 'random'), medianQuick = median(random.map((r) => r.quick)), medianBoss = median(random.map((r) => r.boss));

  // One target: same bound. Common to all builds here is that everyone hits one boss.
  const mid = random.reduce((a, b) => (Math.abs(b.boss - medianBoss) < Math.abs(a.boss - medianBoss) ? b : a));
  const topBoss = rows.reduce((a, b) => (b.boss > a.boss ? b : a)), lowBoss = random.reduce((a, b) => (b.boss < a.boss ? b : a));
  for (const [r, lo, hi] of [[topBoss, undefined, BUILDS.best], [lowBoss, BUILDS.worst, undefined]] as const) {
    const tip = hi ? 'see the “Ladder”: the first items in it are the ones to weaken' : 'look at which of its items give a single target nothing';
    const p = { id: 'build', what: `${hi ? 'best' : 'worst sensible'} build on the boss against the median: ${nameBuild(r.build)}`, law: true, lo, hi, repeat: `build "${r.build}"`, advice: () => tip };
    const [x, y] = await Promise.all([r, mid].map(async (z) => (await m.runs('hunt', z.build, 12, PLACE, d.FRESH + 1000)).map((o) => o.boss))), e = ratio(x, y);
    d.log(p, e);
    if (hi ? e.v - e.err > hi : e.v + e.err < lo!) d.add(p, e, hi ? 1 : -1);
  }
  let same: number | null = null;
  if (size.fights) {
    const fought = async (text: string, n: number, from: number): Promise<Fought[]> => (await m.runs('fight', text, n, PLACE, from)).map((o) => ({ time: o.time, deaths: o.deaths }));
    const list = [...random.slice(0, 24), ...rows.filter((r) => r.how !== 'random')], fights = await Promise.all(list.map((r) => fought(r.build, size.fights, 0))), costs = fights.map(costOf);
    const centre = median(costs.slice(0, 24)), half = costs.indexOf(costs.slice(0, 24).reduce((a, b) => (Math.abs(b - centre) < Math.abs(a - centre) ? b : a)));
    list.forEach((r, i) => { r.cost = costRatio(fights[half], fights[i]); r.time = mean(fights[i].map((f) => f.time)); r.alive = fights[i].filter((f) => !f.deaths).length / fights[i].length; });
    same = agree(list.map((r) => r.quick), costs.map((c) => 1 / c));
    say(`bot fights: ${list.length} builds of ${size.fights}`);
    const order = [...list].sort((a, b) => b.cost!.v - a.cost!.v), worst = [...list.slice(0, 24)].sort((a, b) => a.cost!.v - b.cost!.v)[0], ref = await fought(list[half].build, size.final, d.FRESH);
    for (const r of new Set([...order.slice(0, 3), worst])) {
      const low = r === worst && r !== order[0], e = costRatio(ref, await fought(r.build, size.final, d.FRESH));
      const tip = low ? 'look at which of its items give nothing' : 'see the “Ladder”: the first items in it are the ones to weaken';
      const p = { id: 'build', what: `${low ? 'worst sensible' : 'strong'} build in bot combat against the median: ${nameBuild(r.build)}`, law: true, lo: low ? BUILDS.worst : undefined, hi: low ? undefined : BUILDS.best, repeat: `build "${r.build}"`, advice: () => tip };
      r.cost = e;
      d.log(p, e);
      if (low ? e.v + e.err < BUILDS.worst : e.v - e.err > BUILDS.best) d.add(p, e, low ? -1 : 1);
    }
  }
  return { rows, medianBoss, medianQuick, agree: same, tried: seen.size + some.length };
}

/** live: how many times faster health drains without this item. */
export interface Rung { id: string; boss: Est; pack: Est; live: Est }
/** What each build item is worth: how many times weaker without it. */
export async function ladder(m: Meter, text: string, n: number): Promise<Rung[]> {
  const b = parse(text), list: [string, Build][] = [], put = (id: string, change: (c: Build) => void): void => { const c = copy(b); change(c); list.push([id, c]); };
  for (const slot of SLOTS) {
    if (b[slot].legend) put(b[slot].legend, (c) => { c[slot].legend = ''; });
    for (const id of Object.keys(b[slot].charms)) put(id, (c) => { delete c[slot].charms[id]; });
  }
  put(b.melee.family, (c) => { Object.assign(c.melee, { family: 'sword', legend: '' }); });
  for (const id of b.art) put(id, (c) => { c.art = c.art.filter((x) => x !== id); });
  if (b.lens !== 'plain') put(b.lens, (c) => { c.lens = 'plain'; });
  const run = (c: Build) => Promise.all([m.runs('duo', format(c), n, PLACE), m.runs('siege', format(c), n, PLACE)]), [full, siege] = await run(b), of = (l: typeof full, f: string): number[] => l.map((o) => o[f]);
  const rows = await Promise.all(list.map(async ([id, c]) => { const [l, x] = await run(c); return { id, boss: ratio(of(full, 'boss'), of(l, 'boss')), pack: ratio(of(full, 'pack'), of(l, 'pack')), live: ratio(of(x, 'loss'), of(siege, 'loss')) }; }));
  return rows.sort((x, y) => y.boss.v * y.pack.v * y.live.v - x.boss.v * x.pack.v * x.live.v);
}
