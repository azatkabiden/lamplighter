import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile, RunSpec } from '../../core/types.ts';
import { INCOME, incomePerRun } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { makeItem, starter } from '../loot/index.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';

const HOUR = 3_600_000, NOON = Date.UTC(2026, 0, 10, 12), CAMP: RunSpec = { kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 5, conditions: [] };
interface Game { s: Sim; seen: GameEvent[] }
function world(spec: RunSpec, p: Profile): Game {
  const seen: GameEvent[] = [];
  return { seen, s: createSim(spec, JSON.parse(JSON.stringify(p)) as Profile, { listeners: [(e) => { seen.push(e); }] }) };
}
const of = <K extends GameEvent['type']>(g: Game, type: K) => g.seen.filter((e): e is Extract<GameEvent, { type: K }> => e.type === type);
const steps = (g: Game, n: number): void => { for (let i = 0; i < n; i++) g.s.step(emptyInput()); };
const hero = (): Profile => ({ ...starter(newProfile()), beacons: { dusk: 12, night: 0, dark: 0 } });
const home = (p = hero()): Game => world(CAMP, p);
/** app clock: at hours from noon of the 10th. */
function clock(g: Game, at: number): void { const now = NOON + at * HOUR; g.s.command({ type: 'clock', date: new Date(now).toISOString().slice(0, 10), now }); }
const board = (g: Game) => { const m = g.s.w.mod.trials; assert.ok(m.list && m.day, 'no board'); return m as Required<typeof m>; };
const paidList = (g: Game): boolean[] => board(g).list.map((t) => t.done);
function begin(g: Game, index: number): Game {
  g.s.command({ type: 'trialStart', index: index as 0, date: board(g).day });
  const e = of(g, 'travel').at(-1);
  assert.ok(e, 'trial did not start');
  assert.equal(g.s.w.mod.campaign.away, true);
  return world(e.spec, g.s.w.profile);
}
/** Beat a level guardian or boss and return home. */
function win(g: Game): Game {
  const { s } = g;
  s.combat.kill(s.ai.spawn('shieldbearer', s.hero.actor().x + 3, s.hero.actor().z, { rank: 'guard' }), s.w.hero.id, 'x');
  steps(g, 60 * 5);
  assert.equal(s.w.run.over, 'win');
  return home(s.w.profile);
}
const play = (g: Game, index: number): Game => win(begin(g, index));

test('board: opens with Tikhon, three runs, one seed per date', () => {
  const early = home({ ...hero(), beacons: { dusk: 3, night: 0, dark: 0 } });
  clock(early, 0);
  assert.equal(early.s.w.mod.trials.list, undefined);
  const a = home(), b = home();
  clock(a, 0);
  clock(b, 5);
  const { list } = board(a), shape = (g: Game): string => JSON.stringify(board(g).list);
  assert.equal(shape(a), shape(b), 'everyone gets the same on a given day');
  assert.deepEqual(list.map((t) => t.conditions.length), [1, 2, 3]);
  const power = a.s.hero.power();
  assert.deepEqual(list.map((t) => t.power), [Math.max(1, power - 5), power, power + 5].map((v) => Math.floor(v + 0.5)));
  assert.equal(new Set(list.map((t) => t.level)).size, 3);
  for (const t of list) {
    assert.ok(data.levels[t.level].number < 12 && data[t.slot][t.family]);
    assert.equal(t.embers, Math.floor(incomePerRun(t.power) * INCOME.scrap));
    for (const x of t.conditions) for (const y of t.conditions) assert.ok(!data.conditions[x].forbids.includes(y));
  }
  const days = new Set(Array.from({ length: 10 }, (_, i) => { const g = home(); clock(g, i * 24); return shape(g); }));
  assert.equal(days.size, 10);
});

test('Power from the strongest items: no removing or stashing them for an easier one', () => {
  const p = hero();
  for (const slot of ['melee', 'ranged', 'armor'] as const) p.chest.push(makeItem(p, slot, Object.keys(data[slot])[0], 60));
  const g = home(p);
  clock(g, 0);
  assert.deepEqual(board(g).list.map((t) => [t.power, t.difficulty]), [[55, 'dusk'], [60, 'dusk'], [65, 'dusk']], 'Night still locked');
});

test('rules: up to P 45 Dusk, up to 80 Night, above Darkness', () => {
  const rules = (power: number): string[] => {
    const p = { ...hero(), beacons: { dusk: 15, night: 15, dark: 0 } };
    for (const slot of ['melee', 'ranged', 'armor'] as const) p.bag.push(makeItem(p, slot, Object.keys(data[slot])[0], power));
    const g = home(p);
    clock(g, 0);
    return board(g).list.map((t) => t.difficulty);
  };
  assert.deepEqual([rules(30), rules(60), rules(100)], [['dusk', 'dusk', 'dusk'], ['night', 'night', 'night'], ['dark', 'dark', 'dark']]);
});

test('loaner item: held for the trial, gone at home, the old one worn again', () => {
  let g = home();
  clock(g, 0);
  const t = board(g).list[1], worn = g.s.w.profile.worn[t.slot];
  g = begin(g, 1);
  const now = g.s.hero.weapon(t.slot)!;
  assert.deepEqual([now.family, now.temporary, g.s.w.run.tries], [t.family, true, 3]);
  assert.deepEqual(g.s.w.run.conditions, t.conditions);
  g = win(g);
  assert.equal(g.s.w.profile.worn[t.slot], worn);
  assert.ok([...g.s.w.profile.bag, ...g.s.w.profile.chest].every((it) => !it.temporary));
});

test('the issued weapon slot is locked: no own, no found, not after loading; the rest can be swapped', () => {
  for (const index of [0, 1, 2]) {
    let g = home();
    clock(g, 0);
    const { slot } = board(g).list[index], other = slot === 'melee' ? 'ranged' : 'melee', mine = g.s.w.profile.worn[slot];
    g = begin(g, index);
    const lent = g.s.w.profile.worn[slot], add = (s: Sim, k: typeof slot | 'armor'): string => { const it = makeItem(s.w.profile, k, Object.keys(data[k])[1], 60); s.loot.give(it); return it.uid; };
    const tries = (s: Sim): void => {
      for (const uid of [mine, add(s, slot)]) { s.command({ type: 'equip', uid }); assert.equal(s.w.profile.worn[slot], lent); }
      for (const k of [other, 'armor'] as const) { const uid = add(s, k); s.command({ type: 'equip', uid }); assert.equal(s.w.profile.worn[k], uid); }
      const deeds: Command[] = [{ type: 'scrap', uids: [lent] }, { type: 'scrap', uids: [mine] }, { type: 'take', uid: lent, from: 'bag', to: 'chest' }, { type: 'transfer', legend: mine, from: lent }];
      for (const c of deeds) s.command(c);
      assert.ok(s.loot.find(lent) && s.loot.find(mine) && s.w.profile.worn[slot] === lent);
    };
    g.s.w.profile.unlocked.push('service:scrap', 'service:transfer');
    tries(g.s);
    assert.ok(of(g, 'denied').filter((e) => e.what === 'equip').length >= 2);
    const again = loadSim(g.s.save(), { resume: true });
    tries(again);
    // Record made before the rule: own already worn, resume brings back the issued.
    again.w.profile.worn[slot] = mine;
    const old = loadSim(again.save(), { resume: true });
    assert.equal(old.w.profile.worn[slot], lent);
    old.campaign.over('left');
    old.step(emptyInput());
    const found = old.w.profile.bag.find((it) => it.slot === slot && it.uid !== mine)!.uid;
    assert.deepEqual([old.w.profile.worn[slot], old.loot.find(lent)], [mine, null]);
    old.command({ type: 'equip', uid: found });
    assert.equal(old.w.profile.worn[slot], found, 'the found one can be worn after');
  }
});

test('finished run: a win on any attempt once a day, death and replay do not refresh the shop', () => {
  const read = (g: Game) => { const { dry, shop } = g.s.w.profile.parts.loot!; return { dry, shop: JSON.stringify(shop) }; };
  let g = home();
  clock(g, 0);
  for (const how of ['left', 'lost', 'lost'] as const) {
    g = begin(g, 0);
    steps(g, 2);
    g.s.campaign.over(how);
    steps(g, 1);
    g = home(g.s.w.profile);
    clock(g, 1);
    assert.deepEqual(read(g), { dry: 0, shop: 'null' }, how);
  }
  g = play(g, 0);
  const won = read(g);
  assert.ok(won.dry === 1 && won.shop !== 'null', 'win on the fourth attempt');
  for (let i = 0; i < 2; i++) { clock(g, 1); g = play(g, 0); assert.deepEqual(read(g), won, 'what was passed today no longer counts'); }
  // Closed the game right after winning: camp counts it, and also once.
  clock(g, 1);
  g = begin(g, 1);
  g.s.campaign.over('left');
  steps(g, 1);
  g = home(g.s.w.profile);
  clock(g, 1);
  g = begin(g, 1);
  steps(g, 2);
  const { s } = g;
  s.combat.kill(s.ai.spawn('shieldbearer', s.hero.actor().x + 3, s.hero.actor().z, { rank: 'guard' }), s.w.hero.id, 'x');
  steps(g, 2);
  const back = home(s.w.profile);
  for (let i = 0; i < 2; i++) { back.s.trials.ended!(s.w.run, 'win'); back.s.loot.complete(s.w.run); }
  assert.equal(read(back).dry, 2);
});

test('reward: embers and a rare item once, a repeat the same day is empty', () => {
  let g = home();
  clock(g, 0);
  const t = board(g).list[0];
  g = begin(g, 0);
  assert.equal(g.s.w.mod.loot.barren, false);
  g.seen.length = 0;
  const back = win(g);
  assert.deepEqual(of(g, 'embers').filter((e) => e.why === 'trial').map((e) => e.amount), [t.embers]);
  assert.ok(of(g, 'pickup').some((e) => e.item?.rarity === 'rare'));
  assert.equal(back.s.w.profile.counters.trials, 1);
  clock(back, 1);
  assert.deepEqual(paidList(back), [true, false, false]);
  const again = begin(back, 0), was = JSON.stringify([again.s.w.profile.embers, again.s.w.profile.xp, again.s.w.profile.counters.trials]);
  assert.equal(again.s.w.mod.loot.barren, true);
  const p = win(again).s.w.profile;
  assert.equal(JSON.stringify([p.embers, p.xp, p.counters.trials]), was);
});

test('death and leaving: nothing counted, the trial can be started again', () => {
  let g = home();
  clock(g, 0);
  g = begin(g, 0);
  g.s.campaign.over('lost');
  steps(g, 1);
  const back = home(g.s.w.profile);
  clock(back, 1);
  assert.deepEqual(paidList(back), [false, false, false]);
  assert.equal(back.s.w.profile.parts.trials!.run, null);
  begin(back, 0);
});

test('replay after leaving or death: same Power, no finds, one daily reward', () => {
  for (const how of ['left', 'lost'] as const) {
    let g = home();
    clock(g, 0);
    const { power, difficulty, embers } = board(g).list[2];
    g = begin(g, 2);
    assert.equal(g.s.w.mod.loot.barren, false, 'first attempt is rich as usual');
    g.s.campaign.over(how);
    steps(g, 1);
    const p = g.s.w.profile;
    for (const slot of ['melee', 'ranged', 'armor'] as const) p.chest.push(makeItem(p, slot, Object.keys(data[slot])[0], 49));
    g = home(p);
    clock(g, 1);
    assert.ok(g.s.hero.power() < 49 && board(g).list[1].power === 49, 'an unstarted one grows with items');
    assert.deepEqual([board(g).list[2].power, board(g).list[2].difficulty, board(g).list.map((t) => !!t.tried)], [power, difficulty, [false, false, true]]);
    g = begin(g, 2);
    const { s } = g, was = JSON.stringify([s.w.profile.embers, s.w.profile.xp, s.w.profile.bag.length]);
    assert.deepEqual([s.w.run.power, s.w.mod.loot.barren], [power, true]);
    for (let i = 0; i < 5; i++) s.combat.kill(s.ai.spawn('shieldbearer', s.hero.actor().x + 3, s.hero.actor().z, { rank: 'elite' }), s.w.hero.id, 'x');
    for (const c of s.w.props.filter((q) => q.def === 'chest')) s.reg.props.chest.use!(s, c, s.hero.actor());
    steps(g, 60);
    assert.equal(JSON.stringify([s.w.profile.embers, s.w.profile.xp, s.w.profile.bag.length]), was, how);
    g.seen.length = 0;
    win(g);
    assert.deepEqual([of(g, 'embers').filter((e) => e.why === 'trial').map((e) => e.amount), s.w.profile.counters.trials], [[embers], 1]);
  }
});

test('closed the game mid trial and continued: same attempt, finds remain', () => {
  let g = home();
  clock(g, 0);
  g = begin(g, 0);
  const s = loadSim(g.s.save(), { resume: true });
  s.step(emptyInput());
  assert.deepEqual([s.w.mod.loot.barren, !!s.w.mod.loot.plan], [false, true]);
});

test('date moved back by changing the clock: the started one remembers Power and replay', () => {
  let g = home();
  clock(g, 0);
  const { power } = board(g).list[0];
  g = begin(g, 0);
  g.s.campaign.over('left');
  steps(g, 1);
  g = home(g.s.w.profile);
  for (const at of [30, 0]) { g.s.w.profile.playSeconds += 25 * 3600; clock(g, at); }
  assert.deepEqual([board(g).day, board(g).list[0].power, board(g).list[0].tried], ['2026-01-10', power, true]);
  assert.equal(begin(g, 0).s.w.mod.loot.barren, true);
});

test('old save: board and started trial open, a new attempt counts as a replay', () => {
  let g = home();
  clock(g, 0);
  const forget = (p: Profile): void => { const t = p.parts.trials!; delete t.begun; for (const it of t.list) delete it.tried; };
  forget(g.s.w.profile);
  clock(g, 1);
  assert.equal(board(g).list.length, 3);
  g = begin(g, 0);
  const body = JSON.parse(g.s.save()), w = body.w ?? body;
  forget(w.profile);
  const s = loadSim(JSON.stringify(body), { resume: true });
  assert.equal(s.w.mod.loot.barren, false, 'the ongoing attempt stays');
  s.campaign.over('left');
  s.step(emptyInput());
  const back = home(s.w.profile);
  clock(back, 2);
  assert.equal(begin(back, 0).s.w.mod.loot.barren, true);
});

test('clock forward: a new day only after 20 h, and a future date gets spent', () => {
  let g = home();
  clock(g, 0);
  const day = board(g).day;
  g = play(g, 0);
  clock(g, 13);
  assert.deepEqual([board(g).day, board(g).clock, Math.round(board(g).nextIn / 3600)], [day, 'early', 7]);
  assert.deepEqual(paidList(g), [true, false, false]);
  clock(g, 21);
  assert.deepEqual([board(g).day, board(g).clock, paidList(g)], ['2026-01-11', 'ok', [false, false, false]]);
  g = play(g, 0);
  // Real morning of the 11th: same date, no reward now.
  clock(g, 21);
  assert.deepEqual(paidList(g), [true, false, false]);
});

test('clock back: wait 20 h of play, an old date remembers its rewards', () => {
  let g = home();
  clock(g, 48);
  g = play(g, 1);
  clock(g, 0);
  assert.deepEqual([board(g).day, board(g).clock, paidList(g)], ['2026-01-12', 'back', [false, true, false]]);
  assert.ok(board(g).nextIn > 19 * 3600);
  g.s.w.profile.playSeconds += 21 * 3600;
  clock(g, 0);
  assert.equal(board(g).day, '2026-01-10');
  g = play(g, 1);
  // And again on the 12th: already paid for it.
  g.s.w.profile.playSeconds += 21 * 3600;
  clock(g, 48);
  assert.deepEqual([board(g).day, paidList(g)], ['2026-01-12', [false, true, false]]);
  const embers = g.s.w.profile.embers;
  assert.equal(play(g, 1).s.w.profile.embers, embers);
});

test('clock moved there and back: exactly one reward per date and number', () => {
  let g = home(), wins = 0;
  const dates = new Set<string>();
  for (const at of [0, 30, 0, 60, 30, 0, 200, 61, 0]) {
    g.s.w.profile.playSeconds += 25 * 3600;
    clock(g, at);
    dates.add(board(g).day);
    g = play(g, 2);
    wins++;
    clock(g, at);
  }
  const p = g.s.w.profile;
  assert.ok(wins > dates.size);
  assert.deepEqual([p.counters.trials, p.parts.trials!.paid.length, new Set(p.parts.trials!.paid).size], [dates.size, dates.size, dates.size]);
});

test('victory announces the daily reward: once per number, after the third about the key', () => {
  let g = home();
  clock(g, 0);
  for (const i of [0, 1, 1, 2]) {
    const again = board(g).list[i].done, t = begin(g, i), had = t.s.w.profile.parts.trials!.run!.trial.embers;
    t.s.campaign.over('win'); steps(t, 1);
    const said = t.s.w.mod.campaign.news.filter((k) => /^(reward|key):/.test(k));
    assert.deepEqual(said, again ? [] : [`reward:${had}`, ...(i === 2 ? ['key:trials'] : [])], String(i));
    g = home(t.s.w.profile);
    clock(g, 1);
  }
});

test("Tikhon's chest: three keys, a choice of one of three, waits even after the day changes", () => {
  let g = home();
  clock(g, 0);
  for (const i of [0, 1, 2]) { assert.equal(board(g).chest, 'closed'); g = play(g, i); clock(g, 1); }
  const { choice, day } = board(g);
  assert.deepEqual([board(g).chest, choice.length, new Set(choice.map((it) => it.slot)).size, g.s.w.profile.counters['trials.day']], ['open', 3, 3, 3]);
  clock(g, 30);
  assert.deepEqual([board(g).chest, board(g).chestDay, board(g).choice.map((it) => it.uid)], ['open', day, choice.map((it) => it.uid)]);
  assert.notEqual(board(g).day, day);
  g.s.command({ type: 'trialPick', index: 1 });
  const p = g.s.w.profile;
  assert.ok([...p.bag, ...p.chest, ...p.wagon].some((it) => it.uid === choice[1].uid));
  assert.equal(board(g).chest, 'closed');
  g.s.command({ type: 'trialPick', index: 0 });
  assert.ok(of(g, 'denied').some((e) => e.what === 'trialPick'));
  assert.equal(p.parts.trials!.keys.length, 1);
});

test('refusal: wrong date, mid run, full wagon', () => {
  const g = home();
  clock(g, 0);
  g.s.command({ type: 'trialStart', index: 0, date: '2030-01-01' });
  assert.ok(of(g, 'denied').some((e) => e.what === 'trialStart') && !of(g, 'travel').length);
  const p = g.s.w.profile;
  while (p.wagon.length < 60) p.wagon.push(makeItem(p, 'melee', 'sword', 1));
  g.s.command({ type: 'trialStart', index: 0, date: board(g).day });
  assert.ok(of(g, 'denied').some((e) => e.what === 'wagon') && !of(g, 'travel').length);
  p.wagon.length = 0;
  const run = begin(g, 0);
  run.s.command({ type: 'trialStart', index: 1, date: board(run).day });
  assert.ok(of(run, 'denied').some((e) => e.what === 'trialStart'));
});

test('day change mid trial: reward for its own day', () => {
  let g = home();
  clock(g, 0);
  g = begin(g, 0);
  clock(g, 25);
  assert.equal(board(g).day, '2026-01-11');
  g = win(g);
  clock(g, 25);
  assert.deepEqual([g.s.w.profile.parts.trials!.paid, paidList(g)], [['2026-01-10:0'], [false, false, false]]);
});

test('ended: a win before quitting counts, the rest does not', () => {
  const g = home();
  clock(g, 0);
  const run = begin(g, 0).s.w;
  const a = home(run.profile);
  a.s.trials.ended!(run.run, 'win');
  a.s.trials.ended!(run.run, 'win');
  assert.deepEqual(a.s.w.profile.parts.trials!.paid, ['2026-01-10:0']);
  const b = home(run.profile);
  b.s.trials.ended!(run.run, 'left');
  assert.deepEqual([b.s.w.profile.parts.trials!.paid, b.s.w.profile.parts.trials!.run], [[], null]);
});

test('save: same fingerprint on the board and mid trial', () => {
  const g = home();
  clock(g, 0);
  for (const s of [g.s, begin(g, 2).s]) {
    for (let i = 0; i < 40; i++) s.step(emptyInput());
    const b = loadSim(s.save());
    assert.equal(b.save(), s.save());
    for (const it of [s, b]) { it.command({ type: 'clock', date: '2026-01-10', now: NOON + HOUR }); for (let i = 0; i < 90; i++) it.step(emptyInput()); }
    assert.equal(fingerprint(b), fingerprint(s));
  }
});
