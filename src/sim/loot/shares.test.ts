import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeRng, next } from '../../core/rng.ts';
import type { Item, Profile, Rank, Slot } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { embersPerWeight, FULL_WEIGHT, incomePerRun, INCOME, scrapFade, scrapValue, shopCost, upgradeCost } from '../../data/formulas.ts';
import { ARTIFACT_GIFTS, LOOT } from '../../data/rules.ts';
import { createSim, newProfile } from '../sim.ts';
import { starter } from './index.ts';
import { CAMP, spec } from './lab.ts';
import { makePlan } from './plan.ts';
import type { Sources } from './plan.ts';
import { memoryOf, remember, roll } from './roll.ts';
import { parts } from './state.ts';

const RUNS = 100_000, FAR = 1e15;
const from = (o: Partial<Sources> = {}): Sources => ({ power: 30, from: 'dusk', count: [6, 9], bonus: 0, items: 3, chests: 6, elites: 4, final: 'guard', level: '', ...o });
const near = (got: number, want: number, off: number, what: string): void => assert.ok(Math.abs(got - want) <= off, `${what}: ${got.toFixed(4)}, need ${want}`);
const tally = (): Record<string, number> => ({});
const add = (t: Record<string, number>, k: string, n = 1): void => { t[k] = (t[k] ?? 0) + n; };
/** All artifacts behind 2-1: promised ones can be met already. */
function hero(): Profile { const p = newProfile(); p.beacons.dusk = 5; return p; }

test(`${RUNS} runs: item count, slot, rarity, Power, artifacts, charms`, (t) => {
  const p = hero(), slots = tally(), count = tally(), rare: Record<string, Record<string, number>> = { plain: {}, elite: {}, guard: {}, boss: {} }, total = tally(), power: Record<string, Record<string, number>> = { plain: {}, elite: {} };
  let boxes = 0, fromBox = 0, guards = 0, fromGuard = 0;
  for (let n = 0; n < RUNS; n++) {
    const final = n % 2 ? 'guard' : 'boss', elites = 3 + (n % 6), items = n % 6 > 2 ? 1 : 3, plan = makePlan(makeRng(n, 'loot'), p, from({ final, elites, items }));
    const see = (it: Item, rank: Rank): void => {
      add(slots, it.slot); add(rare[rank], it.rarity); add(total, rank);
      if (power[rank]) add(power[rank], String(it.power - 30));
      const ids = it.charms.flatMap((c) => c.options);
      assert.equal(it.charms.length, LOOT.charms[it.rarity]);
      assert.equal(new Set(ids).size, ids.length);
      assert.ok(ids.every((id) => data.charms[id].slot === it.slot) && it.uid === '');
      if (it.legend) assert.ok(data.legends[it.legend].difficulty === 'dusk' && data.legends[it.legend].family === it.family);
    };
    plan.chests.forEach((it) => see(it, 'plain'));
    plan.elites.flat().forEach((it) => see(it, 'elite'));
    plan.final.forEach((it) => see(it, final));
    add(count, String(plan.chests.length + plan.elites.flat().length + plan.final.length));
    boxes += plan.boxes.length;
    fromBox += plan.boxes.filter(Boolean).length;
    if (final === 'guard') { guards++; if (plan.artifact) fromGuard++; } else assert.equal(plan.artifact, '');
    const art = [...plan.boxes, plan.artifact].filter(Boolean);
    assert.equal(new Set(art).size, art.length);
  }
  assert.deepEqual(Object.keys(count).sort(), ['6', '7', '8', '9']);
  for (const k of Object.keys(count)) near(count[k] / RUNS, 0.25, 0.01, `items ${k}`);
  const items = slots.melee + slots.ranged + slots.armor;
  for (const slot of ['melee', 'ranged', 'armor']) near(slots[slot] / items, 1 / 3, 0.005, slot);
  for (const [rank, table] of Object.entries(LOOT.chance)) for (const [rarity, want] of Object.entries(table)) near((rare[rank][rarity] ?? 0) / total[rank], want, 0.005, `${rank} ${rarity}`);
  assert.deepEqual(Object.keys(power.plain).map(Number).sort((a, b) => a - b), [-3, -2, -1, 0, 1, 2, 3, 4]);
  assert.deepEqual(Object.keys(power.elite).map(Number).sort((a, b) => a - b), [1, 2, 3, 4, 5]);
  near(fromBox / boxes, 0.03, 0.001, 'artifact from a chest');
  near(fromGuard / guards, 0.25, 0.005, 'artifact from a guard');
  t.diagnostic(JSON.stringify({ count, slots, rare, fromBox: fromBox / boxes, fromGuard: fromGuard / guards }));
});

test('Power cap: 50, after the Snuffer 85, after Night 130; never below 1', () => {
  for (const [dusk, night, cap] of [[14, 0, 50], [15, 14, 85], [15, 15, 130]]) for (const rank of ['plain', 'boss'] as const) {
    const p = newProfile(), rng = makeRng(cap, 't');
    Object.assign(p.beacons, { dusk, night });
    let top = 0;
    for (let n = 0; n < 500; n++) top = Math.max(top, roll(rng, p, memoryOf(p), { power: cap, rank, from: 'dusk' }).power);
    assert.equal(top, cap);
  }
  const p = newProfile(), rng = makeRng(1, 't');
  for (let n = 0; n < 500; n++) assert.ok(roll(rng, p, memoryOf(p), { power: 1, rank: 'plain', from: 'dusk' }).power >= 1);
});

test('last three families half as often, a new legendary three times more often, Darkness only on Darkness', () => {
  const p = newProfile(), rng = makeRng(3, 't'), N = 60_000, seen = tally();
  for (let n = 0; n < N; n++) add(seen, roll(rng, p, { recent: ['sword', 'axe', 'bow'], seen: [] }, { power: 9, rank: 'plain', from: 'dusk', rarity: 'common', slot: 'melee' }).family);
  // Eight families, two with weight 0.5: sum 7.
  near(seen.sword / N, 0.5 / 7, 0.005, 'sword');
  near(seen.scythe / N, 1 / 7, 0.007, 'scythe');
  const known = Object.values(data.legends).filter((l) => l.slot === 'melee' && l.difficulty === 'dusk').map((l) => l.id), fresh = known.pop()!, got = tally();
  for (let n = 0; n < N; n++) add(got, roll(rng, p, { recent: [], seen: known }, { power: 9, rank: 'plain', from: 'dusk', rarity: 'legendary', slot: 'melee' }).legend);
  near(got[fresh] / N, 3 / (known.length + 3), 0.01, 'new');
  for (const [from_, want] of [['dusk', ['dusk']], ['night', ['dusk', 'night']], ['dark', ['dark', 'dusk', 'night']]] as const) {
    const kinds = new Set<string>();
    for (let n = 0; n < 2000; n++) kinds.add(data.legends[roll(rng, p, { recent: [], seen: [] }, { power: 9, rank: 'plain', from: from_, rarity: 'legendary' }).legend].difficulty);
    assert.deepEqual([...kinds].sort(), want);
  }
});

test('promised artifacts do not drop before their level, found ones do not repeat', () => {
  const p = newProfile(), gifts = Object.values(ARTIFACT_GIFTS), seen = new Set<string>();
  p.artifacts = ['hook'];
  for (let n = 0; n < 20_000; n++) { const plan = makePlan(makeRng(n, 't'), p, from({ level: '1-2' })); for (const id of [...plan.boxes, plan.artifact]) if (id) seen.add(id); }
  assert.equal(seen.size, 14 - gifts.length - 1);
  assert.ok(!seen.has('hook') && gifts.every((id) => !seen.has(id)));
});

test('Abyss floor: 2–3 items, +100% risk twice as many', () => {
  const p = newProfile(), mean = (bonus: number): number => {
    let sum = 0;
    for (let n = 0; n < 20_000; n++) { const plan = makePlan(makeRng(n, 't'), p, from({ count: [2, 3], items: 1, chests: 2, elites: 2, final: '', from: 'night', bonus })); const k = plan.chests.length + plan.elites.flat().length; assert.ok(bonus || k === 2 || k === 3); sum += k; }
    return sum / 20_000;
  };
  near(mean(0), 2.5, 0.02, 'floor');
  near(mean(0.25), 3.125, 0.03, 'risk 25%');
  near(mean(1), 5, 0.04, 'risk 100%');
});

test('embers: income shares match BALANCE', () => {
  for (const power of [1, 20, 45, 80, 115]) {
    const income = incomePerRun(power);
    near((embersPerWeight(power) * FULL_WEIGHT) / income, INCOME.foes, 1e-9, 'foes');
    // Salvaging all run finds but worn ones: about a quarter of income.
    const p = hero();
    p.beacons.dusk = p.beacons.night = 15;
    let sum = 0;
    for (let n = 0; n < 5000; n++) { const plan = makePlan(makeRng(n, 't'), p, from({ power, from: 'dark' })); for (const it of [...plan.chests, ...plan.elites.flat(), ...plan.final]) sum += scrapValue(it); }
    const share = sum / 5000 / income, full = share / scrapFade(power);
    assert.ok(full > 0.15 && full < 0.4, `salvage at full price ${full.toFixed(3)} at P ${power}`);
    // On Night and Darkness, upgrade refunds add to finds: they're at most a fifth.
    assert.ok(power < 80 || share < 0.2, `salvage ${share.toFixed(3)} at P ${power}`);
  }
  assert.ok(Math.abs(INCOME.foes + INCOME.chests + INCOME.scrap + INCOME.beacon - 1) < 1e-9);
});

test('campaign flow: how many finds beat the worn', (t) => {
  // Greedy player: wears the strongest, 60% of income into upgrades, salvages the rest.
  const rng = makeRng(5, 'game');
  let better = 0, runs = 0;
  for (let game = 0; game < 200; game++) {
    const p = starter(newProfile());
    const worn = Object.fromEntries((['melee', 'ranged', 'armor'] as const).map((s) => [s, { power: 1, upgrades: 0 }])) as Record<Slot, { power: number; upgrades: number }>;
    let purse = 0;
    for (const difficulty of ['dusk', 'night', 'dark'] as const) for (const level of Object.values(data.levels)) {
      p.beacons.dusk = difficulty === 'dusk' ? level.number : 15;
      p.beacons.night = difficulty === 'dark' ? 15 : 0;
      const power = level.power[difficulty], plan = makePlan(makeRng(Math.floor(next(rng) * 1e9), 'l'), p, from({ power, from: difficulty, elites: difficulty === 'dusk' ? 4 : difficulty === 'night' ? 6 : 8, items: difficulty === 'dusk' ? 3 : 1, final: level.boss ? 'boss' : 'guard' }));
      purse += incomePerRun(power) * 0.75;
      for (const it of [...plan.chests, ...plan.elites.flat(), ...plan.final]) {
        remember({ recent: parts(p).recent, seen: p.seenItems }, it);
        if (it.power > worn[it.slot].power) { better++; worn[it.slot] = { power: it.power, upgrades: 0 }; } else purse += scrapValue(it);
      }
      runs++;
      let budget = purse * 0.6;
      for (;;) {
        const w = Object.values(worn).filter((it) => it.upgrades < 12).sort((a, b) => a.power - b.power)[0], cost = w ? upgradeCost(w.power, w.upgrades) : FAR;
        if (cost > budget) break;
        budget -= cost; purse -= cost; w.power++; w.upgrades++;
      }
      if (purse > shopCost(power)) purse -= shopCost(power);
    }
  }
  t.diagnostic(`stronger than worn ${(better / runs).toFixed(2)} per run`);
  near(better / runs, 2.5, 0.75, 'stronger than worn');
});

test('real map plan: 6–9 items on each level and difficulty', () => {
  for (const level of Object.values(data.levels)) for (const difficulty of ['dusk', 'night', 'dark'] as const) for (let seed = 1; seed <= 4; seed++) {
    const p = starter(newProfile());
    Object.assign(p.beacons, { dusk: difficulty === 'dusk' ? level.number : 15, night: difficulty === 'dark' ? 15 : 0 });
    const s = createSim(spec({ level: level.id, difficulty, power: level.power[difficulty], seed }), p);
    s.loot.rollItem(level.power[difficulty], 'plain');
    const plan = s.w.mod.loot.plan!, n = 1 + plan.chests.length + plan.elites.flat().length + plan.final.length;
    assert.ok(n >= 6 && n <= 9, `${level.id} ${difficulty} ${seed}: ${n}`);
  }
  assert.equal(createSim(spec(CAMP), starter(newProfile())).w.mod.loot.plan, null);
});
