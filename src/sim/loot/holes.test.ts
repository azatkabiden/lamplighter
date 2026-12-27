// Hole search: random commands against a separate tally. Longer: LOOT_FUZZ=10000000 node --test src/sim/loot/holes.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { chance, int, makeRng, next, pick } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Difficulty, Item, Profile, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost, embersPerWeight, incomeOf, incomePerRun, scrapValue, WEIGHT } from '../../data/formulas.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { makeItem, starter } from './index.ts';
import { all, idle, open, slay } from './lab.ts';

const COMMANDS = Number(process.env.LOOT_FUZZ ?? 1_000_000), THREADS = 6;
const LEVELS = Object.values(data.levels), SLOTS = ['melee', 'ranged', 'armor'] as const;
const worth = (it: Item): number => (it.starter ? 0 : scrapValue(it));
const spent = (items: Item[]): number => items.reduce((v, it) => v + it.charms.reduce((n, c) => n + charmCost(c.level), 0), 0);

export interface Tally { commands: number; accepted: Record<string, number>; runs: number; drops: number; saves: number; /** Checks with a non-empty wagon. */ wagon: number }
const blank = (): Tally => ({ commands: 0, accepted: {}, runs: 0, drops: 0, saves: 0, wagon: 0 });

/** Game: world, progress and a ledger independent of loot. */
class Game {
  s!: Sim;
  readonly r: RngState;
  readonly tally = blank();
  /** All items the player must have, and those on the ground. */
  owned = new Set<string>();
  ground = new Set<string>();
  /** All ids in the game: none issued twice. */
  born = new Set<string>();
  seen: GameEvent[] = [];
  travel: RunSpec | null = null;
  /** How many embers the world was allowed to give per run. */
  due = 0; got = 0;
  /** Achievements already granted this game. */
  won = new Set<string>();
  /** Item id by drop: by tick end picked-up ones are already removed from the world. */
  fell = new Map<number, string>();
  readonly hear = (e: GameEvent): void => {
    this.seen.push(e);
    if (e.type === 'drop' && e.kind === 'item') this.fell.set(e.drop, this.s.w.drops.find((d) => d.id === e.drop)!.item!.uid);
    if (e.type === 'travel') this.travel = e.spec;
  };

  constructor(seed: number) {
    this.r = makeRng(seed, 'holes');
    const p = starter(newProfile()), lucky = int(this.r, 0, 3);
    // Early, mid and late game: each with its Power and services.
    p.beacons = [{ dusk: 0, night: 0, dark: 0 }, { dusk: 5, night: 0, dark: 0 }, { dusk: 15, night: 3, dark: 0 }, { dusk: 15, night: 15, dark: 4 }][lucky];
    p.level = [1, 12, 40, 60][lucky];
    // Every second game starts cramped: locked items skip salvage, finds go to the wagon.
    if (seed % 2) for (const [to, max] of [['bag', 59], ['chest', 118]] as const) while (p[to].length < max) p[to].push({ ...makeItem(p, pick(this.r, SLOTS), 'x', 1), locked: true });
    for (const it of all(p)) if (it.family === 'x') it.family = Object.keys(data[it.slot])[0];
    for (const it of all(p)) { this.owned.add(it.uid); this.born.add(it.uid); }
    this.enter({ kind: lucky ? 'camp' : 'campaign', level: lucky ? 'camp' : '1-1', difficulty: 'dusk', power: 1, seed, conditions: [] }, p);
  }
  get p(): Profile { return this.s.w.profile; }

  enter(spec: RunSpec, p: Profile): void {
    this.travel = null;
    this.s = createSim(spec, JSON.parse(JSON.stringify(p)) as Profile, { listeners: [this.hear] });
    this.due = this.got = 0;
    this.tally.runs++;
  }

  // ───────────── Commands

  uid(): string {
    const list = all(this.p), n = next(this.r);
    if (n < 0.04 || !list.length) return pick(this.r, ['', 'i0', 'none', '__proto__']);
    if (n < 0.12) return this.p.worn[pick(this.r, SLOTS)];
    return pick(this.r, list).uid;
  }
  command(): Command {
    const { r } = this, p = this.p, n = int(r, 0, 24), of = (rarity: string): string => pick(r, all(p).filter((it) => it.rarity === rarity))?.uid ?? this.uid();
    if (n < 4) return { type: 'take', uid: this.uid(), from: pick(r, ['wagon', 'chest', 'bag'] as const), to: pick(r, ['bag', 'chest'] as const) };
    if (n < 6) return { type: 'scrap', uids: Array.from({ length: int(r, 0, 4) }, () => this.uid()) };
    if (n === 6) return { type: 'scrap', uids: this.s.loot.junk().map((it) => it.uid) };
    if (n < 9) return { type: 'scrapUndo' };
    if (n === 9) return { type: 'scrapCommit' };
    if (n < 13) return { type: 'upgrade', uid: this.uid() };
    if (n === 13) return { type: 'transfer', legend: of('legendary'), from: this.uid() };
    if (n < 16) return { type: 'buy', index: int(r, -1, 4) };
    if (n === 16) return { type: 'refreshShop' };
    if (n === 17) return { type: 'lock', uid: this.uid(), on: chance(r, 0.3) };
    if (n === 18) return { type: 'seen', uid: this.uid() };
    if (n < 21) return { type: 'equip', uid: this.uid() };
    if (n === 21) return { type: 'charmPick', uid: this.uid(), place: int(r, 0, 2), option: int(r, 0, 1) as 0 | 1 };
    if (n === 22) return { type: 'charmLevel', uid: this.uid(), place: int(r, 0, 2), level: int(r, 0, 3) as 0 | 1 | 2 | 3 };
    if (n === 23) return { type: 'recut', uid: this.uid(), place: int(r, 0, 2) };
    return { type: 'recutPick', option: int(r, 0, 2) as 0 | 1 | 2 };
  }

  /** No command makes the player richer; only what should vanishes or appears. */
  play(): void {
    const c = this.command(), p = this.p, wasList = all(p), was = new Map(wasList.map((it) => [it.uid, worth(it)]));
    const { embers, xp, level } = p, pending = p.parts.loot!.scrap?.uids ?? [], free = p.parts.loot!.freeUpgrade, points = spent(wasList);
    const before = new Map(wasList.map((it) => [it.uid, it])), locked = new Set(wasList.filter((it) => it.locked).map((it) => it.uid)), worn = Object.values(p.worn), arts = p.artifacts.length;
    this.seen.length = 0;
    this.s.command(c);
    const list = all(p), say = JSON.stringify(c), denied = this.seen.some((e) => e.type === 'denied');
    this.tally.commands++;
    if (!denied) this.tally.accepted[c.type] = (this.tally.accepted[c.type] ?? 0) + 1;
    assert.deepEqual([p.xp, p.level], [xp, level], say);
    const now = new Map(list.map((it) => [it.uid, it]));
    assert.equal(now.size, list.length, `repeated id: ${say}`);
    const gone = wasList.filter((it) => !now.has(it.uid)), came = list.filter((it) => !before.has(it.uid));
    if (denied) assert.ok(!gone.length && !came.length && p.embers === embers && spent(list) === points, `a refusal changed the world: ${say}`);
    // Only what the player named can be lost.
    for (const it of gone) {
      const asked = c.type === 'transfer' ? it.uid === c.from : (c.type === 'scrapCommit' || c.type === 'scrap') && pending.includes(it.uid);
      assert.ok(asked && !locked.has(it.uid) && !worn.includes(it.uid) && !it.temporary, `lost ${it.uid}: ${say}`);
      this.owned.delete(it.uid);
    }
    for (const it of came) {
      assert.ok(c.type === 'buy' && came.length === 1 && !this.born.has(it.uid), `from nothing ${it.uid}: ${say}`);
      this.born.add(it.uid);
      this.owned.add(it.uid);
    }
    if (p.artifacts.length !== arts) assert.ok(c.type === 'buy' && p.artifacts.length === arts + 1 && p.embers < embers, say);
    // Wealth: embers and the value of all items.
    let rich = p.embers - embers;
    for (const it of list) rich += worth(it);
    for (const v of was.values()) rich -= v;
    const gift = c.type === 'upgrade' && free && !p.parts.loot!.freeUpgrade;
    // Salvage rounds each item down, so adding them one by one is honest to the ember.
    if (gift) assert.ok(rich >= 0 && rich <= 200, say); else assert.ok(rich <= 0, `+${rich} embers from nothing: ${say}`);
    if (c.type === 'scrapCommit' || c.type === 'scrap') assert.equal(rich, 0, say);
    this.check(say);
  }

  check(say: string): void {
    const p = this.p, list = all(p), uids = new Set(list.map((it) => it.uid));
    assert.equal(uids.size, list.length, `repeated id: ${say}`);
    if (p.wagon.length) this.tally.wagon++;
    assert.ok(Number.isInteger(p.embers) && p.embers >= 0, `embers ${p.embers}: ${say}`);
    assert.ok(p.bag.length <= 60 && p.chest.length <= 120, `places ${p.bag.length} and ${p.chest.length}: ${say}`);
    assert.ok(this.s.enchants.points() >= 0, `points ${this.s.enchants.points()}: ${say}`);
    for (const slot of SLOTS) assert.ok(p.bag.some((it) => it.uid === p.worn[slot] && it.slot === slot), `worn item missing: ${say}`);
    assert.equal(uids.size, this.owned.size, `items ${uids.size}, by count ${this.owned.size}: ${say}`);
    for (const uid of this.owned) assert.ok(uids.has(uid), `missing ${uid}: ${say}`);
    assert.equal(new Set(p.artifacts).size, p.artifacts.length);
  }

  // ───────────── World

  /** Live through ticks and check finds, embers and XP against what events show. */
  live(act: () => void, steps: number): void {
    const p = this.p, run = this.s.w.run, embers = p.embers, xp = run.xp, scrap = new Set(p.parts.loot!.scrap?.uids);
    this.seen.length = 0;
    this.fell.clear();
    act();
    for (let n = 0; n < steps; n++) this.s.step(idle());
    let sum = 0, points = 0, prize = 0, owed = 0;
    for (const e of this.seen) {
      if (e.type === 'kill' && e.reward > 0) { const w = e.rank === 'plain' ? WEIGHT[e.weight] : WEIGHT[e.rank]; points += w; this.due += w * embersPerWeight(run.power); }
      if (e.type === 'beacon') this.due += incomePerRun(run.power) * incomeOf(run).beacon;
      if (e.type === 'prop' && e.def === 'chest' && e.state === 'open') this.due += incomePerRun(run.power) * incomeOf(run).chests;
      if (e.type === 'achievement') { assert.ok(!this.won.has(e.id), `achievement ${e.id} twice`); this.won.add(e.id); owed++; }
      if (e.type === 'embers') { sum += e.amount; if (e.why === 'drop') this.got += e.amount; else if (e.why === 'achievement') assert.ok(owed-- > 0, 'embers without an achievement'); else assert.equal(e.why, 'scrap'); }
      if (e.type === 'beacon' && e.first && LEVELS.find((l) => l.id === e.level)!.boss) prize++;
      if (e.type === 'pickup' && e.item) {
        // Only the first boss-win reward bypasses the ground, one.
        if (!this.ground.delete(e.item.uid)) { assert.ok(prize-- > 0 && !this.born.has(e.item.uid), 'picked up what never dropped'); this.born.add(e.item.uid); }
        this.owned.add(e.item.uid);
      }
      if (e.type === 'drop' && e.kind === 'item') {
        this.tally.drops++;
        const uid = this.fell.get(e.drop);
        assert.ok(uid && !this.born.has(uid), 'id already used');
        this.born.add(uid);
        this.ground.add(uid);
      }
    }
    assert.equal(prize, 0, 'boss reward did not arrive');
    assert.equal(p.embers - embers, sum);
    // Salvaged on schedule.
    const left = new Set(all(p).map((it) => it.uid));
    for (const uid of scrap) if (!left.has(uid)) this.owned.delete(uid);
    assert.ok(this.got <= this.due * 1.12 + 1, `per run ${this.got}, due ${this.due}`);
    assert.ok(run.xp >= xp && (points > 0 || run.xp === xp), 'xp without wins');
    this.check('peace');
  }

  /** No combat, otherwise half the commands just refuse. */
  calm(): void { const { w } = this.s; for (const a of w.actors) if (a.team === 'foe') { a.reward = 0; a.dead = true; } w.hero.combatUntil = 0; }

  world(): void {
    const { r } = this, { run } = this.s.w, n = next(r);
    if (run.kind === 'camp') {
      if (n < 0.5) return this.live(() => {}, int(r, 1, 700));
      const p = this.p, difficulty: Difficulty = p.beacons.dusk < 15 ? 'dusk' : p.beacons.night < 15 ? 'night' : 'dark';
      const at = chance(r, 0.6) ? p.beacons[difficulty] : int(r, 0, p.beacons[difficulty]), level = LEVELS[Math.min(14, at)];
      this.s.command({ type: 'travel', level: level.id, difficulty });
    } else if (run.over) this.s.command({ type: 'goHome' });
    else if (n < 0.35) this.live(() => { for (let k = int(r, 1, 12); k > 0; k--) slay(this.s, chance(r, 0.15) ? 'elite' : 'plain', 'rustle', range(r), range(r)); }, int(r, 1, 40));
    else if (n < 0.55) this.live(() => open(this.s), int(r, 1, 40));
    else if (n < 0.65) this.live(() => slay(this.s, LEVELS.find((l) => l.id === run.level)?.boss ? 'boss' : 'guard', 'rustle', 3, 0), int(r, 1, 60));
    else if (n < 0.8) this.live(() => this.s.command({ type: 'goHome' }), 0);
    else if (n < 0.83) this.live(() => { run.tries = 1; this.s.hero.actor().hp = 0; }, 130);
    else this.live(() => {}, int(r, 1, 30));
    if (this.s.w.run.kind !== 'camp') this.calm();
    if (this.travel) this.leave(this.travel);
  }
  /** Like app: salvage finished, progress carried over, nothing left on the ground. */
  leave(spec: RunSpec): void {
    const p = this.p, scrap = p.parts.loot!.scrap?.uids ?? [];
    if (chance(this.r, 0.5)) this.s.command({ type: 'scrapCommit' });
    assert.equal(this.ground.size, 0, 'a find left on the ground');
    this.enter(spec, p);
    const left = new Set(all(this.p).map((it) => it.uid));
    for (const uid of scrap) if (!left.has(uid)) this.owned.delete(uid);
    assert.equal(this.p.parts.loot!.scrap, null);
    this.check('move');
  }

  /** Quit at any moment: same world, goes on the same. */
  reload(): void {
    const text = this.s.save(), b = loadSim(text, { listeners: [this.hear] });
    assert.equal(b.save(), text);
    const list = Array.from({ length: 5 }, () => this.command()), run = (s: Sim): number => { const it = loadSim(s.save()); for (const c of list) { it.command(c); it.step(idle()); } return fingerprint(it); };
    assert.equal(run(b), run(this.s));
    this.s = b;
    this.tally.saves++;
  }
}
const range = (r: RngState): number => int(r, -8, 8);

function hunt(from: number, to: number, each: number): Tally {
  const sum = blank();
  for (let seed = from; seed < to; seed++) {
    const g = new Game(seed);
    let n = 0;
    try {
      for (; n < each; n++) {
        g.play();
        if (n % 25 === 0) g.world();
        if (n % 1000 === 500) g.reload();
        // Otherwise without salvage the wagon locks the camp and the purse empties.
        if (n % 400 === 0) g.p.embers += int(g.r, 0, 60_000);
      }
    } catch (e) { throw new Error(`seed ${seed}, command ${n}: ${(e as Error).message}`, { cause: e }); }
    for (const k of ['commands', 'runs', 'drops', 'saves', 'wagon'] as const) sum[k] += g.tally[k];
    for (const [k, v] of Object.entries(g.tally.accepted)) sum.accepted[k] = (sum.accepted[k] ?? 0) + v;
  }
  return sum;
}

if (!isMainThread && (workerData as { holes?: boolean } | null)?.holes) {
  const { from, to, each } = workerData as { from: number; to: number; each: number };
  parentPort!.postMessage(hunt(from, to, each));
} else {
  test(`${COMMANDS} random commands: nothing from nothing, nothing lost, ids do not repeat`, { timeout: 3_600_000 }, async (t) => {
    const each = 5000, games = Math.ceil(COMMANDS / each / THREADS);
    const list = await Promise.all(Array.from({ length: THREADS }, (_, k) => new Promise<Tally>((done, fail) => {
      new Worker(new URL(import.meta.url), { workerData: { holes: true, from: k * games + 1, to: (k + 1) * games + 1, each } }).on('message', done).on('error', fail);
    })));
    const sum = blank();
    for (const it of list) { for (const k of ['commands', 'runs', 'drops', 'saves', 'wagon'] as const) sum[k] += it[k]; for (const [k, v] of Object.entries(it.accepted)) sum.accepted[k] = (sum.accepted[k] ?? 0) + v; }
    t.diagnostic(JSON.stringify(sum));
    assert.ok(sum.commands >= COMMANDS && sum.runs > 100 && sum.drops > 1000 && sum.saves > 100 && sum.wagon > 1000);
    // The run is worth something only if each command succeeded more than once.
    for (const c of ['take', 'scrap', 'scrapUndo', 'scrapCommit', 'upgrade', 'transfer', 'buy', 'refreshShop', 'lock', 'seen', 'equip', 'charmLevel', 'recut']) assert.ok(sum.accepted[c] > 50, `${c}: ${sum.accepted[c]}`);
  });
}
