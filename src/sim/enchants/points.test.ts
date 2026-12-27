import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import { int, makeRng, pick } from '../../core/rng.ts';
import type { Item } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { charmCost, recutCost } from '../../data/formulas.ts';
import { arena, item, run, wear } from './probe.test.ts';

const at = (s: Sim, level: number): Sim => { s.w.profile.level = level; return s; };
/** Whether the command was refused. */
const denied = (s: Sim, c: Command): boolean => run(s, 1, { commands: [c] }).some((e) => e.type === 'denied');
const fresh = (it: Item): Item => { for (const c of it.charms) { c.pick = -1; c.level = 0; } return it; };
const has = (s: Sim, id: string): number => s.hero.actor().perks.find((p) => p.id === `charm.${id}`)?.level ?? 0;

test('points: one per level from the second, ranks cost 1, 2, 3, can be removed down to any', () => {
  const s = at(arena(), 1), it = item(s, 'melee', 'sword', { sharp: 0, tempo: 0 }, 'rare');
  assert.equal(s.enchants.points(), 0);
  const set = (place: number, level: 0 | 1 | 2 | 3): boolean => !denied(s, { type: 'charmLevel', uid: it.uid, place, level });
  assert.ok(!set(0, 1));
  at(s, 8);
  assert.equal(s.enchants.points(), 7);
  assert.ok(set(0, 3));
  assert.equal(s.enchants.points(), 1);
  assert.ok(!set(1, 2));
  assert.ok(set(1, 1));
  assert.equal(s.enchants.points(), 0);
  assert.ok(set(0, 1));
  assert.equal(s.enchants.points(), 5);
  assert.ok(set(1, 2));
  assert.ok(!denied(s, { type: 'charmsReset', uid: it.uid }));
  assert.equal(s.enchants.points(), 7);
  assert.deepEqual(it.charms.map((c) => [c.pick, c.level]), [[0, 0], [0, 0]]);
});

test('option: pick and reconsider before the first point, not after, no points without a pick', () => {
  const s = at(arena(), 10), it = fresh(wear(s, 'melee', 'sword', { sharp: 0 }));
  it.charms[0].options = ['sharp', 'coal'];
  assert.ok(denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 1 }));
  assert.ok(!denied(s, { type: 'charmPick', uid: it.uid, place: 0, option: 0 }));
  assert.ok(!denied(s, { type: 'charmPick', uid: it.uid, place: 0, option: 1 }));
  assert.ok(!denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 2 }));
  assert.equal(has(s, 'coal'), 2);
  assert.ok(denied(s, { type: 'charmPick', uid: it.uid, place: 0, option: 0 }));
  assert.ok(!denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 0 }));
  assert.equal(has(s, 'coal'), 0);
  assert.ok(!denied(s, { type: 'charmPick', uid: it.uid, place: 0, option: 0 }));
});

test('points are not moved in combat, can be in camp; wrong slot and wrong item: refusal', () => {
  const s = at(arena(), 10), it = item(s, 'melee', 'sword', { sharp: 1 });
  s.w.hero.combatUntil = s.w.time + 1;
  assert.ok(denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 2 }));
  s.w.hero.combatUntil = s.w.time + 1;
  assert.ok(denied(s, { type: 'charmsReset', uid: it.uid }));
  run(s, 70);
  assert.ok(!denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 2 }));
  assert.ok(denied(s, { type: 'charmLevel', uid: it.uid, place: 4, level: 1 }));
  assert.ok(denied(s, { type: 'charmLevel', uid: 'none', place: 0, level: 1 }));
  assert.ok(denied(s, { type: 'charmLevel', uid: it.uid, place: 0, level: 1.5 as 1 }));
});

test('item salvaged or gone: points freed, in the chest and wagon they stay invested', () => {
  const s = at(arena(), 20), p = s.w.profile, a = item(s, 'melee', 'sword', { sharp: 3 }), b = item(s, 'armor', 'cloak', { tough: 2 });
  assert.equal(s.enchants.points(), 19 - 6 - 3);
  p.bag = p.bag.filter((it) => it !== a);
  p.chest.push(a);
  assert.equal(s.enchants.points(), 10);
  p.chest = [];
  p.wagon.push(a);
  assert.equal(s.enchants.points(), 10);
  p.wagon = [];
  p.bag = p.bag.filter((it) => it !== b);
  assert.equal(s.enchants.points(), 19);
});

test('no more than 54 points fit into nine charms', () => {
  const s = at(arena(), 60);
  wear(s, 'melee', 'sword', { sharp: 3, tempo: 3, coal: 3 });
  wear(s, 'ranged', 'bow', { aim: 3, stock: 3, mark: 3 });
  wear(s, 'armor', 'cloak', { tough: 3, temper: 3, calm: 3 });
  assert.equal(s.enchants.points(), 59 - 54);
});

test('random commands: points never go below zero and match the ranks', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = at(arena(), 1 + seed), r = makeRng(seed, 'try'), list = [item(s, 'melee', 'sword', { sharp: 0, tempo: 0, coal: 0 }), item(s, 'armor', 'cloak', { tough: 0, calm: 0 }), wear(s, 'ranged', 'bow', { aim: 0 })];
    for (let i = 0; i < 300; i++) {
      const uid = pick(r, list).uid, place = int(r, 0, 3);
      s.command(pick(r, [
        { type: 'charmLevel', uid, place, level: int(r, 0, 3) as 0 }, { type: 'charmLevel', uid, place, level: int(r, 0, 3) as 0 },
        { type: 'charmPick', uid, place, option: int(r, 0, 1) as 0 }, { type: 'charmsReset', uid },
      ] as const));
      const used = list.flatMap((it) => it.charms).reduce((sum, c) => sum + charmCost(c.level), 0);
      assert.ok(s.enchants.points() >= 0);
      assert.equal(s.enchants.points(), seed - used);
    }
  }
});

// ───────────── Recut

const camp = (): Sim => { const s = at(arena({ kind: 'camp', level: 'camp' }), 30); s.w.profile.unlocked.push('service:recut'); s.w.profile.embers = 1e5; return s; };

test('recut: embers, two new options without repeats, rank stays, the old can be kept', () => {
  const s = camp(), it = item(s, 'melee', 'sword', { sharp: 3, tempo: 2, coal: 1 }, 'legendary', 10), p = s.w.profile, free = s.enchants.points();
  it.charms.forEach((c, i) => { c.options[1] = ['frost', 'venom', 'finale'][i]; });
  const before = p.embers;
  assert.ok(!denied(s, { type: 'recut', uid: it.uid, place: 0 }));
  assert.equal(before - p.embers, recutCost(10));
  const offer = p.parts.enchants!.recut!;
  const old = it.charms.flatMap((c) => c.options);
  assert.ok(offer.options[0] !== offer.options[1] && offer.options.every((id) => data.charms[id].slot === 'melee' && !old.includes(id)));
  assert.ok(denied(s, { type: 'recut', uid: it.uid, place: 1 }), 'pick first');
  assert.ok(!denied(s, { type: 'recutPick', option: 1 }));
  assert.deepEqual([it.charms[0].options, it.charms[0].pick, it.charms[0].level], [offer.options, 1, 3]);
  assert.equal(s.enchants.points(), free);
  assert.ok(!denied(s, { type: 'recut', uid: it.uid, place: 1 }));
  assert.ok(!denied(s, { type: 'recutPick', option: 2 }));
  assert.deepEqual([it.charms[1].options[0], it.charms[1].pick, it.charms[1].level], ['tempo', 0, 2]);
  assert.ok(denied(s, { type: 'recutPick', option: 0 }), 'pick once');
});

test('recut on a worn item applies at once', () => {
  const s = camp(), it = wear(s, 'melee', 'sword', { sharp: 3 });
  s.command({ type: 'recut', uid: it.uid, place: 0 });
  assert.equal(has(s, 'sharp'), 3);
  s.command({ type: 'recutPick', option: 0 });
  assert.equal(has(s, 'sharp'), 0);
  assert.equal(has(s, it.charms[0].options[0]), 3);
});

test('recut: refused without Spark, without embers, outside camp and on a temporary item; embers intact', () => {
  const cases: [string, (s: Sim, it: Item) => void][] = [
    ['without Spark', (s) => { s.w.profile.unlocked = []; }],
    ['without embers', (s) => { s.w.profile.embers = 10; }],
    ['outside camp', (s) => { s.w.run.kind = 'campaign'; }],
    ['temporary', (_s, it) => { it.temporary = true; }],
  ];
  for (const [name, spoil] of cases) {
    const s = camp(), it = item(s, 'melee', 'sword', { sharp: 1 });
    spoil(s, it);
    const { embers } = s.w.profile;
    assert.ok(denied(s, { type: 'recut', uid: it.uid, place: 0 }), name);
    assert.equal(s.w.profile.embers, embers, name);
    assert.ok(!s.w.profile.parts.enchants?.recut);
  }
});

test('an unfinished pick survives a save, a vanished item does not lock it', () => {
  const s = at(arena({ kind: 'camp', level: 'camp' }), 30), it = item(s, 'melee', 'sword', { sharp: 1 });
  s.w.profile.unlocked.push('service:recut');
  s.w.profile.embers = 1e5;
  s.command({ type: 'recut', uid: it.uid, place: 0 });
  // Trial arena walls were removed by hand, so only progress is taken.
  const kept = JSON.parse(s.save()).w.profile;
  assert.deepEqual(kept.parts.enchants, s.w.profile.parts.enchants);
  const other = item(s, 'melee', 'sword', { tempo: 1 });
  s.w.profile.bag = s.w.profile.bag.filter((o) => o !== it);
  assert.ok(denied(s, { type: 'recutPick', option: 0 }));
  assert.ok(!denied(s, { type: 'recut', uid: other.uid, place: 0 }));
});

test('recut: the two options always differ', () => {
  const s = camp(), it = item(s, 'ranged', 'bow', { aim: 1 });
  s.w.profile.embers = 1e9;
  for (let i = 0; i < 200; i++) {
    s.command({ type: 'recut', uid: it.uid, place: 0 });
    const { options } = s.w.profile.parts.enchants!.recut!;
    assert.notEqual(options[0], options[1]);
    s.command({ type: 'recutPick', option: 2 });
  }
});

test('item awaiting salvage: charms and recut refuse, points and embers intact, possible again after undo', () => {
  const s = camp(), it = item(s, 'melee', 'sword', { sharp: 3, tempo: 0 }, 'rare'), p = s.w.profile, free = s.enchants.points(), old = structuredClone(it.charms);
  p.unlocked.push('service:scrap');
  assert.ok(!denied(s, { type: 'scrap', uids: [it.uid] }));
  assert.ok(p.parts.loot!.scrap!.uids.includes(it.uid));
  const { embers } = p, list: Command[] = [
    { type: 'charmsReset', uid: it.uid }, { type: 'charmLevel', uid: it.uid, place: 0, level: 0 }, { type: 'charmPick', uid: it.uid, place: 1, option: 1 }, { type: 'recut', uid: it.uid, place: 0 },
  ];
  for (const c of list) assert.ok(denied(s, c), c.type);
  assert.deepEqual([it.charms, s.enchants.points(), p.embers], [old, free, embers]);
  s.command({ type: 'scrapUndo' });
  for (const c of list) assert.ok(!denied(s, c), `${c.type} after undo`);
});

// ───────────── Swap

test('Swap: an option cannot be picked in combat, out of combat it can; without Swap also in combat', () => {
  for (const conditions of [['swap'], []]) {
    const s = arena({ conditions }), it = wear(s, 'melee', 'sword', { sharp: 3, tempo: 0 });
    s.w.hero.combatUntil = s.w.time + 1;
    assert.equal(denied(s, { type: 'charmPick', uid: it.uid, place: 1, option: 1 }), conditions.length > 0);
    assert.equal(it.charms[1].pick, conditions.length ? 0 : 1);
    s.w.hero.combatUntil = 0;
    assert.ok(!denied(s, { type: 'charmPick', uid: it.uid, place: 1, option: 1 }));
  }
});

test('Swap: ranks shuffled, same sum, item unchanged, another floor another order', () => {
  const seen = new Set<string>();
  for (let floor = 6; floor < 26; floor++) {
    const s = arena({ kind: 'abyss', level: `floor-${floor}`, conditions: ['swap'], seed: 5 }), it = item(s, 'melee', 'sword', { sharp: 3, tempo: 1, coal: 0 });
    const got = Object.fromEntries(s.enchants.perksOf(it).filter((p) => p.id.startsWith('charm.')).map((p) => [p.id.slice(6), p.level]));
    const line = ['sharp', 'tempo', 'coal'].map((id) => got[id] ?? 0);
    assert.deepEqual([...line].sort(), [0, 1, 3]);
    assert.notDeepEqual(line, [3, 1, 0]);
    assert.deepEqual(it.charms.map((c) => c.level), [3, 1, 0]);
    seen.add(line.join());
  }
  assert.equal(seen.size, 2);
  const plain = arena(), it = item(plain, 'melee', 'sword', { sharp: 3, tempo: 1 });
  assert.deepEqual(plain.enchants.perksOf(it).slice(-2), [{ id: 'charm.sharp', level: 3 }, { id: 'charm.tempo', level: 1 }]);
});
