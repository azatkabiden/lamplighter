import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Difficulty, Rarity } from '../core/types.ts';
import {
  abyssConditions, abyssPower, abyssRules, artifactCost, charmFactor, coin, embersPerWeight, expectedLevel, foeDamage, foeHealth, FULL_WEIGHT, growth, INCOME, incomePerRun, MAX_UPGRADES,
  recutCost, refreshCost, scrapValue, shopCost, transferCost, trialRules, upgradeCost, WEIGHT, xpPerRun, xpPerWeight, xpToNext,
} from './formulas.ts';
import { guardDamage } from './foes.ts';
import { data } from './index.ts';
import { AMMO, ARTIFACT_GIFTS, HERO, LEVEL, LOOT, START } from './rules.ts';
import { COMMON_FOES } from './levels.ts';

const count = (t: object): number => Object.keys(t).length;
const near = (a: number, b: number, share: number, what: string): void => assert.ok(Math.abs(a / b - 1) <= share, `${what}: ${a}, need ${b}`);
const tables = ['melee', 'ranged', 'armor', 'legends', 'artifacts', 'charms', 'lenses', 'potions', 'foes', 'guards', 'bosses', 'attacks', 'statuses', 'elites', 'conditions', 'levels', 'worlds', 'achievements', 'decor'] as const;

test('row count', () => {
  const legends = Object.values(data.legends);
  assert.equal(count(data.melee) + count(data.ranged), 13);
  assert.deepEqual([legends.filter((l) => l.slot !== 'armor').length, legends.filter((l) => l.slot === 'armor').length], [26, 16]);
  assert.deepEqual((['dusk', 'night', 'dark'] as Difficulty[]).map((d) => legends.filter((l) => l.difficulty === d).length), [21, 11, 10]);
  assert.deepEqual((['melee', 'ranged', 'armor'] as const).map((s) => Object.values(data.charms).filter((c) => c.slot === s).length), [12, 9, 9]);
  const want = { armor: 8, artifacts: 14, lenses: 6, potions: 4, foes: 19, guards: 10, bosses: 5, statuses: 9, elites: 12, conditions: 12, levels: 15, worlds: 5, achievements: 40, decor: 12 };
  for (const [name, n] of Object.entries(want)) assert.equal(count(data[name as keyof typeof want]), n, name);
  assert.equal(Object.values(data.achievements).filter((a) => a.star).length, 10);
});

test('rows are whole: id matches key, numbers finite, texts present', () => {
  const walk = (v: unknown, at: string): void => {
    if (typeof v === 'number') assert.ok(Number.isFinite(v), at);
    else assert.notEqual(v, undefined, at);
    if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${at}.${k}`);
  };
  walk(data, 'data');
  for (const t of tables) {
    const names = Object.values(data[t]).map((row) => ('name' in row ? row.name : row.id));
    assert.equal(new Set(names).size, names.length, `duplicate name in ${t}`);
    for (const [id, row] of Object.entries(data[t])) {
      assert.equal(row.id, id);
      assert.match(id, /^[a-z0-9.-]+$/);
      if ('name' in row) assert.ok(row.name, id);
      if ('about' in row) assert.ok(row.about, id);
    }
  }
  for (const c of Object.values(data.charms)) {
    for (const [, key] of c.about.matchAll(/\{(\w+)\}/g)) assert.ok(c.levels[key], `${c.id}: {${key}}`);
    for (const [key, [a, b, d]] of Object.entries(c.levels)) assert.ok((a < b && b < d) || (a === b && b === d), `${c.id}.${key}`);
    assert.ok(Object.values(c.levels).some(([a, , d]) => a < d), c.id);
  }
});

test('links between tables', () => {
  const has = (t: object, id: string, from: string): void => assert.ok(id in t, `${from} → ${id}`);
  for (const family of [...Object.keys(data.melee), ...Object.keys(data.ranged), ...Object.keys(data.armor)]) {
    const own = Object.values(data.legends).filter((l) => l.family === family);
    assert.equal(own.length, 2, family);
    assert.ok(own[0].difficulty === 'dusk' && own[1].difficulty !== 'dusk', family);
  }
  for (const l of Object.values(data.legends)) has(data[l.slot], l.family, l.id);
  const used = new Set<string>();
  for (const f of [...Object.values(data.foes), ...Object.values(data.guards), ...Object.values(data.bosses)]) for (const a of f.attacks) { has(data.attacks, a, f.id); used.add(a); }
  assert.deepEqual(Object.keys(data.attacks).filter((a) => !used.has(a)), []);
  // Foe damage in the table is of the first wounding strike; the others have their own.
  for (const f of Object.values(data.foes)) assert.equal(f.attacks.map((a) => data.attacks[a].damage).find((d) => d > 0), f.damage, f.id);
  for (const g of Object.values(data.guards)) {
    has(data.foes, g.base, g.id);
    assert.equal(data.levels[g.level].guard, g.id);
    assert.equal(g.attacks.length, 3, g.id);
    assert.ok(g.attacks.some((a) => a.startsWith(`${g.id}.`)));
    for (const a of g.attacks) assert.ok((a === 'bellringer.bell' ? [10] : [0, 12, 22]).includes(guardDamage(data.attacks[a], g.id)));
  }
  for (const b of Object.values(data.bosses)) {
    assert.equal(data.levels[b.level].boss, b.id);
    assert.equal(data.levels[b.level].world, b.world);
    assert.equal(data.worlds[b.world].boss, b.id);
    assert.equal(data.lenses[b.lens].boss, b.id);
    for (const a of b.attacks) assert.ok([0, b.light, b.heavy].includes(data.attacks[a].damage), a);
  }
  for (const w of Object.values(data.worlds)) for (const f of w.foes) assert.equal(data.foes[f].world, w.id);
  assert.deepEqual([...COMMON_FOES, ...Object.values(data.worlds).flatMap((w) => w.foes)].sort(), Object.keys(data.foes).sort());
  for (const l of Object.values(data.levels)) assert.equal(Number(!!l.guard) + Number(!!l.boss), 1, l.id);
  for (const t of [data.elites, data.conditions]) for (const e of Object.values(t)) for (const f of e.forbids) { has(t, f, e.id); assert.ok(t[f].forbids.includes(e.id), `${f} does not know about ${e.id}`); }
  const gives = data.unlocks.flatMap((u) => { has(data.levels, u.level, 'unlocks'); return u.gives; });
  assert.equal(new Set(gives).size, gives.length);
  const of = (kind: string): string[] => gives.filter((g) => g.startsWith(`${kind}:`)).map((g) => g.slice(kind.length + 1));
  assert.deepEqual(of('lens').sort(), Object.keys(data.lenses).filter((l) => l !== 'plain').sort());
  assert.deepEqual(of('world').sort(), Object.keys(data.worlds).filter((w) => w !== 'forest').sort());
  for (const p of Object.values(data.levels).map((l) => l.rescue).filter(Boolean)) assert.ok(of('person').includes(p), p);
  assert.deepEqual(of('decor').sort(), Object.values(data.decor).filter((d) => !d.price).map((d) => d.id).sort());
  for (const [level, a] of Object.entries(ARTIFACT_GIFTS)) { has(data.levels, level, a); has(data.artifacts, a, level); }
  has(data.melee, START.firstChest.family, 'START');
  for (const slot of ['melee', 'ranged', 'armor'] as const) has(data[slot], START.gear[slot], 'START');
});

test('recommended Power and total level weight', () => {
  const list = (d: Difficulty): number[] => Object.values(data.levels).map((l) => l.power[d]);
  assert.deepEqual(list('dusk'), [1, 4, 7, 10, 14, 17, 20, 23, 26, 29, 32, 36, 39, 42, 45]);
  for (const [d, from] of [['night', 45], ['dark', 80]] as const) list(d).forEach((p, i) => assert.equal(p, from + 2.5 * i));
  const { small, normal, heavy } = LEVEL.foes;
  near(small * WEIGHT.small + normal * WEIGHT.normal + heavy * WEIGHT.heavy + 3.5 * WEIGHT.elite + WEIGHT.guard, FULL_WEIGHT, 0.03, 'level weight');
  near(embersPerWeight(20) * FULL_WEIGHT, incomePerRun(20) * 0.45, 1e-9, 'coals');
  near(xpPerWeight(20) * FULL_WEIGHT, xpPerRun(20), 1e-9, 'xp');
  assert.equal(xpPerWeight(20, 30), xpPerWeight(20) / 4);
  near(INCOME.foes + INCOME.chests + INCOME.scrap + INCOME.beacon, 1, 1e-9, 'shares');
  for (const c of Object.values(LOOT.chance)) near(c.common + c.rare + c.legendary, 1, 1e-9, 'rarity');
});

// ───────────── Damage per second

const perSecond = (id: string): number => {
  const hits = data.melee[id].hits;
  return hits.reduce((n, h) => n + h.damage, 0) / hits.reduce((n, h) => n + h.time, 0);
};
const SWORD = 40;

test('melee: damage per second per BALANCE within 3%', () => {
  const want = { sword: 1, daggers: 1.2, hammer: 0.95, spear: 1.1, scythe: 0.85, axe: 1.05, censer: 0.8, gloves: 1.15 };
  assert.deepEqual(Object.keys(want).sort(), Object.keys(data.melee).sort());
  for (const [id, share] of Object.entries(want)) near(perSecond(id) / SWORD, share, 0.03, id);
});

/** Has a charge: shoots, none: swings a sword. Share of shot damage over 120 s from sword damage. */
function rangedShare(id: string): number {
  const f = data.ranged[id], hits = data.melee.sword.hits;
  const cost = f.mode === 'beam' ? f.time : f.mode === 'disc' ? 0 : 1;
  const time = f.mode === 'draw' ? f.drawTime : f.time;
  const damage = f.mode === 'draw' ? f.drawnDamage : f.damage * f.burst * (f.mode === 'disc' ? 2 : 1);
  let t = 0, ammo = f.ammo, refill = AMMO.refill, combo = 0, dealt = 0;
  const pass = (dt: number): void => {
    t += dt;
    if (ammo >= f.ammo) { refill = AMMO.refill; return; }
    refill -= dt;
    if (refill <= 0) { ammo = Math.min(f.ammo, ammo + 1); refill += AMMO.refill; }
  };
  while (t < 120) {
    if (ammo >= cost - 1e-9) {
      ammo -= cost;
      dealt += damage;
      pass(time);
      if (time > HERO.comboReset) combo = 0;
    } else {
      pass(hits[combo++ % hits.length].time);
      ammo = Math.min(f.ammo, ammo + f.ammoPerSwing);
    }
  }
  return dealt / t / SWORD;
}

test('ranged: 0.60–0.75 of a sword counting ammo, within 3%', () => {
  for (const id of Object.keys(data.ranged)) {
    const share = rangedShare(id);
    assert.ok(share >= 0.6 * 0.97 && share <= 0.75 * 1.03, `${id}: ${share.toFixed(3)}`);
  }
});

// ───────────── Embers

const RARITIES: Rarity[] = ['common', 'rare', 'legendary'];
const MAX_POWER = LOOT.cap[2] + MAX_UPGRADES;

test('buy, upgrade and salvage is always a loss', () => {
  for (const rarity of RARITIES) for (let start = 1; start <= LOOT.cap[2]; start++) {
    let power = start, invested = 0;
    const plain = scrapValue({ power, rarity, invested });
    assert.ok(plain < shopCost(power));
    for (let done = 0; done < MAX_UPGRADES; done++) {
      const cost = upgradeCost(power, done), before = scrapValue({ power, rarity, invested });
      invested += cost;
      power++;
      const now = scrapValue({ power, rarity, invested });
      assert.ok(now - before < cost, `${rarity} ${start}+${done + 1}`);
      assert.ok(now < shopCost(start) + invested && now - plain < invested);
    }
  }
});

test('salvage: full price up to Power 45, above it does not rise until it is half', () => {
  const part = (power: number): number => scrapValue({ power, rarity: 'legendary', invested: 0 }) / (130 * coin(power));
  for (let power = 1; power <= 45; power++) near(part(power), 1, 0.03, `${power}`);
  for (const power of [46, 55, 68]) near(scrapValue({ power, rarity: 'legendary', invested: 0 }), 130 * coin(45), 1, `${power}`);
  for (const power of [70, 100, 130]) near(part(power), 0.5, 0.01, `${power}`);
});

test('transfer gives no free embers at any Power, rarity or investment', () => {
  const spent = (power: number, done: number): number => { let sum = 0; for (let i = 0; i < done; i++) sum += upgradeCost(power - done + i, i); return sum; };
  for (let from = 1; from <= MAX_POWER; from++) for (let power = 1; power <= MAX_POWER; power++) for (const rarity of RARITIES) for (const done of [0, 1, MAX_UPGRADES]) {
    if (power <= done) continue;
    const invested = spent(power, done);
    const before = scrapValue({ power: from, rarity: 'legendary', invested: 0 }) + scrapValue({ power, rarity, invested });
    const after = scrapValue({ power, rarity: 'legendary', invested });
    assert.ok(after - before < transferCost(from, power), `${from} → ${power} ${rarity}`);
    // Bought for the sake of transfer.
    assert.ok(after < shopCost(power - done) + invested + transferCost(from, power));
  }
});

test('formulas grow with Power', () => {
  const grows = (name: string, f: (v: number) => number, from: number, to: number, strict = true): void => {
    for (let v = from; v < to; v++) assert.ok(strict ? f(v + 1) > f(v) : f(v + 1) >= f(v), `${name}(${v})`);
  };
  for (const [name, f] of Object.entries({ growth, foeHealth, foeDamage, coin, incomePerRun, embersPerWeight, shopCost, artifactCost, refreshCost, recutCost, transfer: (v: number) => transferCost(1, v), upgrade: (v: number) => upgradeCost(v, 0) })) grows(name, f, 1, 200);
  for (const [name, f] of Object.entries({ expectedLevel, charmFactor, xpPerRun, xpPerWeight: (v: number) => xpPerWeight(v) })) grows(name, f, 1, 200, false);
  for (const rarity of RARITIES) grows(rarity, (power) => scrapValue({ power, rarity, invested: 0 }), 1, 200, false);
  grows('xpToNext', xpToNext, 1, 60);
  grows('upgrade ranks', (n) => upgradeCost(1, n), 0, MAX_UPGRADES);
  grows('floor', abyssPower, 1, 100);
  near(growth(20), 2, 1e-9, 'growth');
  assert.equal(expectedLevel(45), 25);
  assert.equal(Math.round(expectedLevel(80)), 44);
  assert.equal(expectedLevel(115), 60);
  assert.equal(charmFactor(1), 1);
  near(charmFactor(115), 1.45, 1e-9, 'charms');
});

test('The Abyss and trials', () => {
  assert.deepEqual([1, 8, 19, 20, 50].map((f) => Math.round(abyssPower(f) * 10) / 10), [50, 78, 122, 122.4, 134.4]);
  assert.deepEqual([1, 8, 9].map(abyssRules), ['night', 'night', 'dark']);
  assert.deepEqual([5, 6, 10, 11, 16, 90].map(abyssConditions), [0, 1, 1, 2, 3, 3]);
  assert.equal(trialRules(100, 'night'), 'night');
  assert.equal(trialRules(45, 'dark'), 'dusk');
  assert.equal(trialRules(81, 'dark'), 'dark');
});
