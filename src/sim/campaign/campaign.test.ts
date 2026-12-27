import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Module, Sim } from '../../core/api.ts';
import type { Command } from '../../core/commands.ts';
import type { EventType, GameEvent } from '../../core/events.ts';
import { chance, int, makeRng, pick } from '../../core/rng.ts';
import type { RngState } from '../../core/rng.ts';
import type { Difficulty, Profile, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { emptyInput } from '../examples/fight.ts';
import { makeItem, starter } from '../loot/index.ts';
import { modules } from '../modules.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { campaign, conclude, firstRun, homeRun } from './index.ts';

const ORDER = Object.values(data.levels).sort((a, b) => a.number - b.number).map((l) => l.id);
const ALL: Difficulty[] = ['dusk', 'night', 'dark'];

/** app's role: creates a world on the travel event and carries progress over. Decides nothing else. */
interface Game { s: Sim; seen: GameEvent[]; next: RunSpec | null }
function open(g: Game, spec: RunSpec, profile: Profile): Game {
  g.next = null;
  g.s = createSim(spec, JSON.parse(JSON.stringify(profile)) as Profile, { listeners: [hear(g)] });
  return g;
}
const hear = (g: Game) => (e: GameEvent): void => { g.seen.push(e); if (e.type === 'travel') g.next ??= e.spec; };
const start = (spec: RunSpec, profile = starter(newProfile())): Game => open({ s: null as unknown as Sim, seen: [], next: null }, spec, profile);
function settle(g: Game): void { if (g.next) open(g, g.next, g.s.w.profile); }
function send(g: Game, c: Command): void { g.s.command(c); settle(g); }
function steps(g: Game, n: number, commands: Command[] = []): void { for (let i = 0; i < n; i++) g.s.step({ ...emptyInput(), commands: i ? [] : commands }); }
const of = <K extends EventType>(g: Game, type: K) => g.seen.filter((e): e is Extract<GameEvent, { type: K }> => e.type === type);
const place = (g: Game): [string, string, string] => { const { run } = g.s.w; return [run.kind, run.level, run.difficulty]; };

/** Hero finished off a level guardian or boss: for the campaign this is a kill event. */
function victory(g: Game): void {
  const { run, hero } = g.s.w;
  g.s.emit('kill', { source: hero.id, target: -1, def: 'x', rank: data.levels[run.level].boss ? 'boss' : 'guard', weight: 'heavy', kind: 'melee', tag: 'x', reward: 1, charge: 1, power: run.power, x: 0, z: 0, elite: [] });
  steps(g, 1);
}
const die = (g: Game): void => { g.s.hero.actor().hp = 0; };
/** Progress: completed dusk, night, dark. */
function at(dusk: number, night = 0, dark = 0): Profile {
  const g = start({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 1, conditions: [] }, { ...starter(newProfile()), beacons: { dusk, night, dark } });
  return g.s.w.profile;
}
const camp = (p: Profile): Game => start({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 5, conditions: [] }, p);
const level = (id: string, p: Profile, difficulty: Difficulty = 'dusk'): Game => { const g = camp(p); send(g, { type: 'travel', level: id, difficulty }); assert.deepEqual(place(g), ['campaign', id, difficulty]); g.seen.length = 0; return g; };

/** GAME, "Campaign flow", rewritten by hand: the data table is checked, not repeated. */
const TABLE: [Difficulty, string, string[]][] = [
  ['dusk', '1-1', ['camp:map', 'person:zahar', 'service:upgrade', 'service:scrap', 'decor:flags', 'decor:bench']],
  ['dusk', '1-2', ['person:galka', 'service:shop']],
  ['dusk', '1-3', ['lens:heat', 'world:swamp', 'camp:dummy', 'service:transfer']],
  ['dusk', '2-1', ['person:mint', 'service:potions', 'shop:artifacts']],
  ['dusk', '2-3', ['lens:tide', 'world:mines']],
  ['dusk', '3-1', ['person:spark', 'service:recut']],
  ['dusk', '3-3', ['lens:prism', 'world:pass']],
  ['dusk', '4-1', ['person:tikhon', 'service:trials']],
  ['dusk', '4-3', ['lens:rime', 'world:city']],
  ['dusk', '5-3', ['lens:sunrise', 'difficulty:night', 'service:abyss', 'person:ignat']],
  ['night', '5-3', ['difficulty:dark']],
];
const rowsUpTo = (p: Profile): string[] => TABLE.filter(([d, id]) => ORDER.indexOf(id) < p.beacons[d]).flatMap(([, , gives]) => gives);
const slots = (p: Profile): string[] => [...(p.level >= 5 ? ['slot:2'] : []), ...(p.level >= 12 ? ['slot:3'] : [])];

/** Progress doesn't contradict itself and doesn't outrun the table. */
function sound(g: Game): void {
  const p = g.s.w.profile, { dusk, night, dark } = p.beacons;
  assert.deepEqual([...p.unlocked].sort(), [...rowsUpTo(p), ...slots(p)].sort());
  assert.ok(dusk <= 15 && night <= 15 && dark <= 15 && (!night || dusk === 15) && (!dark || night === 15));
  assert.deepEqual([...p.lenses].sort(), ['plain', ...p.unlocked.filter((u) => u.startsWith('lens:')).map((u) => u.slice(5))].sort());
  assert.equal(p.potions.length, dusk > 3 ? 4 : 1);
  assert.deepEqual([...p.decor].sort(), dusk ? ['bench', 'flags'] : []);
  const m = g.s.w.mod.campaign;
  assert.deepEqual([m.light, m.stage], [dusk, Math.floor(dusk / 3)]);
}

test('command bot: from a new game to the end of Darkness, the whole “Campaign flow” table and rewards on the way', () => {
  const g = start(firstRun(1));
  sound(g);
  for (const difficulty of ALL) for (const id of ORDER) {
    if (g.s.w.run.kind === 'camp') send(g, { type: 'travel', level: id, difficulty });
    assert.deepEqual(place(g), ['campaign', id, difficulty]);
    assert.equal(g.s.w.run.power, data.levels[id].power[difficulty]);
    const before = g.s.w.profile.bag.concat(g.s.w.profile.wagon).map((i) => i.uid);
    steps(g, 1);
    const usual = g.s.w.mod.loot.plan!.final.length;
    g.seen.length = 0;
    victory(g);
    // First-win reward goes to the hero at once, ordinary boss finds are still on the ground.
    const items = () => of(g, 'pickup').filter((e) => e.kind === 'item').map((e) => e.item!), prize = data.levels[id].boss ? [difficulty === 'dusk' ? 'rare' : 'legendary'] : [];
    assert.deepEqual(items().map((i) => i.rarity), prize, `${difficulty} ${id}`);
    const want = TABLE.find(([d, l]) => d === difficulty && l === id)?.[2] ?? [];
    assert.deepEqual(of(g, 'unlock').map((e) => e.id).filter((u) => !u.startsWith('slot')).sort(), [...want].sort(), `${difficulty} ${id}`);
    assert.deepEqual(of(g, 'beacon').map(({ level: l, difficulty: d, first }) => [l, d, first]), [[id, difficulty, true]]);
    send(g, { type: 'goHome' });
    const given = items();
    assert.equal(given.length, usual + prize.length, `${difficulty} ${id}`);
    for (const i of given) assert.ok(g.s.loot.find(i.uid) && !before.includes(i.uid) && g.s.w.run.found.includes(i.uid));
    assert.equal(g.s.w.mod.campaign.summary?.result, 'win');
    send(g, { type: 'goHome' });
    assert.deepEqual(place(g), ['camp', 'camp', difficulty]);
    sound(g);
    // Zahar salvages everything not worn: otherwise the wagon won't let you go on.
    const { bag, wagon, worn } = g.s.w.profile, uids = [...bag, ...wagon].map((i) => i.uid).filter((u) => !Object.values(worn).includes(u));
    if (uids.length) send(g, { type: 'scrap', uids });
    send(g, { type: 'scrapCommit' });
  }
  const p = g.s.w.profile;
  assert.deepEqual(p.beacons, { dusk: 15, night: 15, dark: 15 });
  assert.equal(p.counters.runs, 45);
  assert.equal(p.lenses.length, 6);
  assert.deepEqual(TABLE.flatMap(([, , gives]) => gives).filter((u) => !p.unlocked.includes(u)), []);
});

test('guaranteed artifacts: 1-1, 1-3, 2-1, even if the chest is not opened; one found earlier is not repeated', () => {
  for (const [n, id, artifact] of [[0, '1-1', 'top'], [2, '1-3', 'bell'], [3, '2-1', 'thunder-jar']] as const) {
    const g = n ? level(id, at(n)) : start(firstRun(1)), count = (): number => of(g, 'pickup').filter((e) => e.ref === artifact).length;
    assert.ok(!g.s.w.profile.artifacts.includes(artifact));
    victory(g);
    send(g, { type: 'goHome' });
    assert.ok(g.s.w.profile.artifacts.includes(artifact), artifact);
    assert.equal(count(), 1);
    assert.equal(g.s.w.mod.campaign.news.filter((u) => u === `artifact:${artifact}`).length, 1);
    send(g, { type: 'goHome' });
    assert.equal(count(), 1);
  }
  const p = at(2);
  p.artifacts.push('bell');
  const g = level('1-3', p);
  victory(g);
  send(g, { type: 'goHome' });
  assert.equal(of(g, 'pickup').filter((e) => e.ref === 'bell').length, 0);
  // A lost level promises nothing.
  const lost = level('1-3', at(2));
  send(lost, { type: 'goHome' });
  assert.ok(!lost.s.w.profile.artifacts.includes('bell'));
});

test('artifact slots: at hero levels 5 and 12, once each', () => {
  const g = start(firstRun(1)), got: [number, string][] = [];
  while (g.s.w.profile.level < 14) {
    g.seen.length = 0;
    g.s.loot.xp(50);
    steps(g, 1);
    for (const e of of(g, 'unlock')) got.push([g.s.w.profile.level, e.id]);
  }
  assert.deepEqual(got, [[5, 'slot:2'], [12, 'slot:3']]);
  assert.ok(g.s.campaign.unlocked('slot:3'));
});

test('order: locked, another difficulty and leaving mid-run are refused, cleared ones repeat', () => {
  const g = camp(at(4));
  for (const [id, difficulty] of [['2-3', 'dusk'], ['5-3', 'dusk'], ['1-1', 'night'], ['1-1', 'dark'], ['9-9', 'dusk'], ['camp', 'dusk']] as const) {
    g.seen.length = 0;
    send(g, { type: 'travel', level: id, difficulty });
    assert.deepEqual([g.s.w.run.kind, of(g, 'denied').map((e) => e.what)], ['camp', ['travel']], id);
  }
  send(g, { type: 'goHome' });
  assert.equal(g.s.w.run.kind, 'camp');
  send(g, { type: 'travel', level: '1-2', difficulty: 'dusk' });
  assert.equal(g.s.w.run.level, '1-2');
  send(g, { type: 'travel', level: '1-1', difficulty: 'dusk' });
  assert.equal(g.s.w.run.level, '1-2');

  // Night goes in its own order.
  const night = camp(at(15, 1));
  send(night, { type: 'travel', level: '1-3', difficulty: 'night' });
  assert.equal(night.s.w.run.kind, 'camp');
  send(night, { type: 'travel', level: '1-2', difficulty: 'night' });
  assert.deepEqual([night.s.w.run.level, night.s.w.run.power], ['1-2', 47.5]);
});

test('repeat: beacon lights, run counted, but no Light or first-win rewards', () => {
  const g = level('1-3', at(5)), p = g.s.w.profile, arts = [...p.artifacts];
  victory(g);
  assert.deepEqual(of(g, 'beacon').map((e) => e.first), [false]);
  steps(g, 330);
  assert.equal(g.s.w.env.warmTarget, 1);
  assert.equal(of(g, 'pickup').filter((e) => e.kind === 'item').length, 0);
  assert.deepEqual([p.beacons.dusk, p.artifacts, p.counters.runs, of(g, 'unlock').length], [5, arts, 1, 0]);
});

test('beacon: the real guard, a summoned one does not count, not lit twice', () => {
  const g = start(firstRun(1)), { s } = g, me = s.hero.actor();
  const add = s.ai.spawn('rustle', 5, 5, { rank: 'guard', master: 999 }), guard = s.ai.spawn('rustle', 6, 5, { rank: 'guard' });
  s.combat.kill(add, me.id, 'x');
  steps(g, 1);
  assert.equal(s.w.run.done, false);
  s.combat.kill(guard, me.id, 'x');
  steps(g, 1);
  assert.equal(s.w.run.done, true);
  s.campaign.beacon();
  steps(g, 1);
  assert.deepEqual([of(g, 'beacon').length, s.w.profile.beacons.dusk], [1, 1]);
});

test('rescue: counted with the beacon, until then the villager waits again; then a chest', () => {
  // The resident is right at the start with no cart on top: this checks crediting, not the way there.
  const base = modules.find((m) => m.name === 'level') as Module<'level'>;
  const patched: Module<'level'> = { ...base, api: (s) => { const api = base.api(s); return { ...api, build: (spec) => { const map = api.build(spec), from = map.spots.find((p) => p.kind === 'start')!; return { ...map, spots: [...map.spots.filter((p) => p.kind !== 'rescue'), { id: 'rescue-1', kind: 'rescue', x: from.x + 1, z: from.z, face: 0, tags: ['room=0', 'item'] }] }; } }; } };
  const o = { modules: modules.map((m) => (m.name === 'level' ? patched : m)) as Module[] };
  const on = (spec: RunSpec, p: Profile): Sim => createSim(spec, p, o), who = (s: Sim): string => s.w.props.find((p) => p.spot === 'rescue-1')!.def;
  const p = starter(newProfile()), spec = firstRun(3);
  let s = on(spec, p);
  assert.equal(who(s), 'rescue');
  const heard: GameEvent[] = [];
  s = createSim(spec, p, { ...o, listeners: [(e) => heard.push(e)] });
  for (let n = 0; n < 5; n++) s.step({ ...emptyInput(), held: { ...emptyInput().held, use: true }, pressed: n ? [] : ['use'] });
  assert.deepEqual(heard.filter((e) => e.type === 'say'), [{ type: 'say', who: 'zahar', id: 'rescue' }]);
  s.command({ type: 'goHome' });
  assert.equal(s.campaign.unlocked('person:zahar'), false);
  s = on(spec, p);
  assert.equal(who(s), 'rescue');
  s.campaign.beacon();
  assert.equal(s.campaign.unlocked('person:zahar'), true);
  assert.equal(who(on(spec, p)), 'chest');
  assert.equal(who(on({ ...spec, difficulty: 'night', power: 45 }, at(15))), 'chest');
});

test('beacon waits for the boss to die: win counted at once, light and warmth later', () => {
  for (const [id, wait] of [['1-1', 2.5], ['1-3', 5.2]] as const) {
    const g = id === '1-1' ? start(firstRun(1)) : level(id, at(2)), { s } = g; steps(g, 2);
    const from = s.w.time, lamp = (): string => s.w.props.find((p) => p.def === 'beacon')!.state;
    const was = lamp(), done = s.w.profile.beacons.dusk;
    victory(g);
    assert.deepEqual([s.w.run.done, s.w.profile.beacons.dusk - done, of(g, 'beacon')[0].wait], [true, 1, wait], id);
    while (!of(g, 'lit').length && s.w.time < from + 9) {
      assert.deepEqual([lamp(), s.w.env.warmTarget], [was, 0], `${id}: lit too early`);
      // the hero stays unharmed all this time, even if the boss falls on them
      assert.ok(s.hero.actor().wardUntil > s.w.time, id);
      steps(g, 1);
    }
    assert.ok(Math.abs(s.w.time - from - wait) < 0.06, `${id}: ${s.w.time - from}`);
    assert.deepEqual([lamp(), s.w.env.warmTarget, of(g, 'lit').length], ['lit', 1, 1], id);
    steps(g, 200);
    assert.equal(of(g, 'lit').length, 1, 'does not light twice');
  }
});

test('beacon waits: going home and saving mid boss death lose nothing', () => {
  const g = level('1-3', at(2));
  victory(g); steps(g, 60);
  const text = g.s.save();
  send(g, { type: 'goHome' });
  assert.deepEqual([g.s.w.run.over, of(g, 'lit').length, g.s.w.profile.beacons.dusk], ['win', 1, 3]);
  const seen: GameEvent[] = [], back = loadSim(text, { resume: true, listeners: [(e) => seen.push(e)] });
  for (let i = 0; i < 300; i++) back.step(emptyInput());
  assert.deepEqual([seen.filter((e) => e.type === 'lit').length, back.w.env.warmTarget, back.w.profile.beacons.dusk], [1, 1, 3]);
});

test('stroll: exactly 60 s without foes, then results by themselves', () => {
  const g = start(firstRun(1)), { s } = g;
  s.ai.spawn('rustle', 6, 0);
  const embers = s.w.profile.embers;
  victory(g);
  assert.equal(s.ai.alive(), 0);
  // for 2.5 s the guardian dies, then the beacon lights and a minute of strolling starts
  for (let n = 0; n < 3598 + 150; n++) { steps(g, 1); assert.equal(s.ai.alive(), 0); }
  assert.deepEqual([s.w.run.over, s.w.env.warm], ['', 1]);
  steps(g, 3);
  assert.equal(s.w.run.over, 'win');
  assert.equal(of(g, 'runOver').length, 1);
  assert.ok(s.w.mod.campaign.summary!.seconds >= 60);
  assert.ok(s.w.profile.embers >= embers);
  assert.equal(s.w.profile.counters.kills ?? 0, 1);
});

test('beacon at once removes foes and their projectiles, without embers or charge', () => {
  const { s } = start(firstRun(1));
  s.ai.spawn('rustle', 6, 0);
  const shot = s.addShot({ team: 'foe' }), mine = s.addShot({ team: 'hero' }), { embers } = s.w.profile;
  s.campaign.beacon();
  assert.deepEqual([s.ai.alive(), shot.dead, mine.dead], [0, true, false]);
  s.save();
  assert.deepEqual([s.w.hero.flash, s.w.profile.embers, s.w.run.kills], [0, embers, 0]);
});

test('death on a stroll and leaving it: a win', () => {
  const g = start(firstRun(1));
  g.s.w.run.tries = 1;
  victory(g);
  die(g);
  steps(g, 200);
  assert.deepEqual([g.s.w.run.over, g.s.w.run.tries], ['', 1]);
  assert.ok(g.s.hero.actor().hp > 0);
  g.s.campaign.over('lost');
  assert.equal(g.s.w.run.over, 'win');
});

test('hero and boss died together, boss burned out after the last death: a win; after a loss the beacon cannot be lit', () => {
  for (const wait of [0, 60]) {
    const g = level('1-3', at(2));
    g.s.w.run.tries = 1;
    die(g);
    steps(g, wait);
    victory(g);
    steps(g, 200);
    assert.deepEqual([g.s.w.run.done, g.s.w.run.over, g.s.w.profile.beacons.dusk], [true, '', 3], String(wait));
    assert.deepEqual([g.s.w.run.tries, of(g, 'heroDown').length], wait ? [0, 1] : [1, 0]);
    g.s.w.mod.campaign.walkUntil = g.s.w.time;
    steps(g, 1);
    assert.deepEqual([g.s.w.run.over, g.s.w.mod.campaign.summary!.result], ['win', 'win']);
  }
  const g = level('1-3', at(2));
  g.s.w.run.tries = 1;
  die(g);
  steps(g, 200);
  assert.equal(g.s.w.run.over, 'lost');
  victory(g);
  assert.deepEqual([g.s.w.run.done, g.s.w.run.over, g.s.w.profile.beacons.dusk], [false, 'lost', 2]);
});

test('return and last death leave the same: xp, embers, items, no Light and no run count', () => {
  const left: Profile[] = [];
  for (const how of ['left', 'lost'] as const) {
    const g = level('1-2', at(1)), { s } = g;
    // The first tick opens the entrance piece: it must be in both paths.
    steps(g, 1);
    s.loot.xp(150);
    s.loot.embers(70, 'drop');
    s.loot.give(makeItem(s.w.profile, 'melee', 'axe', 5));
    if (how === 'left') send(g, { type: 'goHome' });
    else { s.w.run.tries = 1; die(g); steps(g, 200); }
    const { summary } = s.w.mod.campaign, uid = s.w.run.found[0];
    assert.deepEqual([summary!.result, summary!.xp, summary!.embers, summary!.found, summary!.levelFrom, summary!.levelTo], [how, 150, 70, [uid], 1, 2]);
    assert.equal(of(g, 'runOver').length, 1);
    send(g, { type: 'goHome' });
    const p = g.s.w.profile;
    assert.equal(g.s.w.run.kind, 'camp');
    assert.ok(g.s.loot.find(uid));
    assert.deepEqual([p.beacons.dusk, p.embers, p.level, p.counters.runs ?? 0], [1, 70, 2, 0]);
    left.push(p);
  }
  // Item ids depend on whether loot got to lay out the level loot.
  assert.deepEqual({ ...left[0], nextUid: 0, parts: {} }, { ...left[1], nextUid: 0, parts: {} });
});

test('summary: foe count and xp of the last tick included, what is new nearby', () => {
  const g = start(firstRun(1));
  steps(g, 120);
  victory(g);
  g.s.emit('achievement', { id: 'first-beacon' });
  send(g, { type: 'goHome' });
  const m = g.s.w.mod.campaign, sum = m.summary!;
  assert.deepEqual([sum.result, sum.level, sum.kills, sum.levelTo], ['win', '1-1', 1, g.s.w.profile.level]);
  assert.ok(sum.xp > 0 && Math.abs(sum.seconds - 121 / 60) < 1e-9);
  for (const id of ['person:zahar', 'artifact:top', 'achievement:first-beacon']) assert.ok(m.news.includes(id), id);
  // Last tick: the Abyss takes over the instant the foe falls.
  const a = start({ kind: 'abyss', level: 'floor-3', difficulty: 'night', power: 56, seed: 1, conditions: [] }, at(15));
  a.s.emit('kill', { source: a.s.w.hero.id, target: 0, def: 'x', rank: 'plain', weight: 'small', kind: 'melee', tag: 'x', reward: 1, charge: 1, power: 56, x: 0, z: 0, elite: [] });
  a.s.campaign.over('win');
  steps(a, 1);
  assert.equal(a.s.w.mod.campaign.summary!.kills, 1);
});

test('finished run: beacon and “take”; a trial counts itself; an Abyss guard does not light a beacon', () => {
  for (const [kind, id, runs] of [['abyss', 'floor-3', 1], ['trial', '1-1', 0]] as const) {
    const g = start({ kind, level: id, difficulty: 'dusk', power: 50, seed: 1, conditions: [] }, at(15));
    g.s.emit('kill', { source: g.s.w.hero.id, target: 0, def: 'x', rank: 'boss', weight: 'heavy', kind: 'melee', tag: 'x', reward: 1, charge: 1, power: 50, x: 0, z: 0, elite: [] });
    steps(g, 1);
    assert.deepEqual([g.s.w.run.done, of(g, 'beacon').length], [false, 0]);
    g.s.campaign.over('win');
    g.s.campaign.over('left');
    assert.deepEqual([g.s.w.run.done, g.s.w.run.over, g.s.w.profile.counters.runs ?? 0], [true, 'win', runs]);
    send(g, { type: 'goHome' });
    assert.equal(g.s.w.run.kind, 'camp');
  }
});

test('first launch: no camp before the 1-1 beacon, neither after return nor death, finds intact', () => {
  const g = start(firstRun(1));
  assert.deepEqual(place(g), ['campaign', '1-1', 'dusk']);
  for (const how of ['left', 'lost']) {
    const { seed } = g.s.w.run;
    g.s.loot.embers(10, 'drop');
    g.s.loot.give(makeItem(g.s.w.profile, 'melee', 'axe', 2));
    if (how === 'left') send(g, { type: 'goHome' }); else { g.s.w.run.tries = 1; die(g); steps(g, 200); }
    assert.equal(g.s.w.run.over, how);
    send(g, { type: 'travel', level: '1-1', difficulty: 'dusk' });
    assert.equal(g.s.w.run.over, how);
    send(g, { type: 'goHome' });
    assert.deepEqual([...place(g), g.s.w.run.over, g.s.w.run.tries], ['campaign', '1-1', 'dusk', '', 3]);
    assert.notEqual(g.s.w.run.seed, seed);
  }
  assert.deepEqual([g.s.w.profile.embers, g.s.w.profile.bag.length], [20, 5]);
  // A full wagon before the first camp doesn't lock: nowhere to salvage yet.
  for (let n = 0; n < 40; n++) g.s.w.profile.wagon.push(makeItem(g.s.w.profile, 'melee', 'axe', 2));
  send(g, { type: 'goHome' });
  send(g, { type: 'goHome' });
  assert.equal(g.s.w.run.kind, 'campaign');
  victory(g);
  send(g, { type: 'goHome' });
  send(g, { type: 'goHome' });
  assert.equal(g.s.w.run.kind, 'camp');
});

test('wagon: over 20 items means no new run, 20 is fine', () => {
  const p = at(1);
  for (let n = 0; n < 21; n++) p.wagon.push(makeItem(p, 'melee', 'axe', 2));
  const g = camp(p), go: Command = { type: 'travel', level: '1-2', difficulty: 'dusk' };
  send(g, go);
  assert.deepEqual([g.s.w.run.kind, of(g, 'denied').map((e) => e.what)], ['camp', ['wagon']]);
  g.s.w.profile.wagon.pop();
  send(g, go);
  assert.equal(g.s.w.run.kind, 'campaign');

  // Items sent to salvage don't count, though it can still be undone.
  const q = at(1);
  for (let n = 0; n < 25; n++) q.wagon.push(makeItem(q, 'melee', 'axe', 2));
  const h = camp(q), uids = h.s.w.profile.wagon.map((i) => i.uid);
  send(h, { type: 'scrap', uids: uids.slice(0, 4) });
  send(h, go);
  assert.equal(h.s.w.run.kind, 'camp');
  send(h, { type: 'scrapUndo' });
  send(h, { type: 'scrap', uids: uids.slice(0, 10) });
  send(h, go);
  assert.equal(h.s.w.run.kind, 'campaign');
});

test('camp: warm, stage by Light, remembers difficulty and run Power, cannot be ended', () => {
  for (const [dusk, want] of [[1, 0], [2, 0], [3, 1], [8, 2], [9, 3], [14, 4], [15, 5]]) {
    const { mod, env } = camp(at(dusk)).s.w;
    assert.deepEqual([mod.campaign.light, mod.campaign.stage, env.warm], [dusk, want, 1]);
  }
  const g = camp(at(15));
  send(g, { type: 'travel', level: '1-1', difficulty: 'night' });
  send(g, { type: 'goHome' });
  send(g, { type: 'goHome' });
  assert.deepEqual([...place(g), g.s.w.run.power], ['camp', 'camp', 'night', 45]);
  g.s.campaign.over('left');
  assert.deepEqual([g.s.w.run.over, of(g, 'runOver').length], ['', 1]);
  assert.equal(homeRun(newProfile(), g.s.w.run, 7).level, '1-1');
});

test('seed: the same game gives the same runs, each new one its own', () => {
  const tour = (): number[] => {
    const g = start(firstRun(9)), out: number[] = [];
    for (let n = 0; n < 12; n++) { out.push(g.s.w.run.seed); if (g.s.w.run.kind === 'camp') send(g, { type: 'travel', level: '1-1', difficulty: 'dusk' }); else { victory(g); send(g, { type: 'goHome' }); send(g, { type: 'goHome' }); } }
    return out;
  };
  const a = tour();
  assert.deepEqual(a, tour());
  assert.equal(new Set(a).size, a.length);
});

// ───────────── Any order and any moment

const anyCommand = (r: RngState, p: Profile): Command => {
  const n = int(r, 0, 9), difficulty = pick(r, ALL);
  if (n < 2) return { type: 'travel', level: ORDER[p.beacons[difficulty]] ?? '1-1', difficulty };
  if (n < 5) return { type: 'travel', level: pick(r, [...ORDER, 'camp', '6-1']), difficulty: pick(r, ALL) };
  return n < 8 ? { type: 'goHome' } : n === 8 ? { type: 'lens', id: 'sunrise' } : { type: 'refreshShop' };
};

/** Jumbled commands, deaths and wins, quitting with resume: progress is checked against the table after every step. */
function chaos(seed: number, turns: number, from: Profile): Game {
  const r = makeRng(seed, 'test'), g = start(from.beacons.dusk ? { ...firstRun(seed), kind: 'camp', level: 'camp' } : firstRun(seed), from);
  for (let n = 0; n < turns; n++) {
    const { run, profile } = g.s.w, was = { ...profile.beacons }, spec = { ...run }, { kind, over, done } = run;
    if (chance(r, 0.7)) {
      const c = anyCommand(r, profile);
      if (chance(r, 0.5)) { g.s.step({ ...emptyInput(), commands: [c] }); settle(g); } else send(g, c);
      assert.deepEqual(g.s.w.profile.beacons, was, 'a command lit a beacon');
    } else if (kind === 'campaign' && chance(r, 0.6)) victory(g);
    else if (kind === 'campaign' && chance(r, 0.3)) { run.tries = 1; die(g); steps(g, 125); } else steps(g, 3);
    const now = g.s.w.profile.beacons, grew = ALL.filter((d) => now[d] !== was[d]);
    if (grew.length) {
      assert.deepEqual(grew, [spec.difficulty]);
      assert.equal(now[spec.difficulty], was[spec.difficulty] + 1);
      assert.equal(ORDER[was[spec.difficulty]], spec.level);
      assert.ok(!over && !done);
    }
    if (g.s.w.run.kind === 'campaign') assert.ok(ORDER.indexOf(g.s.w.run.level) <= now[g.s.w.run.difficulty], 'locked level');
    else assert.ok(now.dusk > 0, 'camp before the first beacon');
    sound(g);
    if (chance(r, 0.15)) {
      const text = g.s.save();
      assert.equal(loadSim(text).save(), text);
      g.s = loadSim(text, { listeners: [hear(g)], resume: true });
      assert.deepEqual([g.s.w.run.over, g.s.w.run.done, g.s.w.run.tries], [(JSON.parse(text) as { w: Sim['w'] }).w.run.over, g.s.w.run.done, g.s.w.run.tries]);
      sound(g);
    }
  }
  return g;
}
test('random command order opens nothing early and reaches no dead end', () => {
  let far = 0;
  for (let seed = 1; seed <= 6; seed++) far = Math.max(far, chaos(seed, 400, starter(newProfile())).s.w.profile.beacons.dusk);
  assert.ok(far >= 5, `farthest ${far}`);
  for (const p of [at(14), at(15, 14), at(15, 15, 14)]) chaos(p.beacons.dark + 20, 250, p);
});

/** The whole scenario, then again from a record of every step: same ending. */
function everyMoment(g: Game, script: Record<number, (s: Sim) => void>, n: number, every = 1): void {
  const go = (s: Sim, i: number): void => { script[i]?.(s); s.step(emptyInput()); };
  const saves: [number, string][] = [];
  for (let i = 0; i < n; i++) { if (i % every === 0) saves.push([i, g.s.save()]); go(g.s, i); }
  const end = fingerprint(g.s);
  for (const [from, text] of saves) {
    const b = loadSim(text);
    assert.equal(b.save(), text);
    for (let i = from; i < n; i++) go(b, i);
    assert.equal(fingerprint(b), end, `save at tick ${from}`);
  }
}
const fell = (s: Sim): void => { s.emit('kill', { source: s.w.hero.id, target: 0, def: 'x', rank: 'boss', weight: 'heavy', kind: 'melee', tag: 'x', reward: 1, charge: 1, power: 7, x: 0, z: 0, elite: [] }); };
test('save at any moment: beacon, stroll, its end, death, return', () => {
  const walk = level('1-3', at(2));
  everyMoment(walk, { 5: fell, 8: (s) => { s.w.mod.campaign.walkUntil = s.w.time + 0.2; } }, 40);
  assert.equal(walk.s.w.run.over, 'win');
  const lost = level('1-3', at(2));
  everyMoment(lost, { 3: (s) => { s.w.run.tries = 1; s.hero.actor().hp = 0; }, 140: (s) => s.command({ type: 'goHome' }) }, 145, 6);
  assert.deepEqual([lost.s.w.run.over, lost.next?.kind], ['lost', 'camp']);
  const left = level('1-3', at(2));
  everyMoment(left, { 4: (s) => s.command({ type: 'goHome' }) }, 10);
  assert.equal(left.s.w.run.over, 'left');
});

test('game closed: on a stroll, a win and the rest of the stroll; on results, the same results', () => {
  const g = level('1-3', at(2));
  victory(g);
  steps(g, 600);
  const until = g.s.w.mod.campaign.walkUntil;
  let s = loadSim(g.s.save(), { resume: true });
  assert.deepEqual([s.w.run.done, s.w.run.over, s.w.profile.beacons.dusk, s.w.mod.campaign.walkUntil], [true, '', 3, until]);
  s.command({ type: 'goHome' });
  const { summary } = s.w.mod.campaign;
  s = loadSim(s.save(), { resume: true });
  s.step(emptyInput());
  assert.deepEqual([s.w.run.over, s.w.mod.campaign.summary], ['win', summary]);
});

/** Like app: a run can't resume from a record, app/save gave progress and a run with a result. */
function broken(s: Sim, o: { modules?: Module[] } = {}): Sim {
  const w = (JSON.parse(s.save()) as { w: Sim['w'] }).w, { run } = w, win = run.kind === 'abyss' || run.done || run.over === 'win', over = win ? 'win' : 'left';
  const next = createSim(homeRun(w.profile, run, 77), w.profile, o);
  const ended = { over, run: { ...run, over, done: win }, drops: w.drops, seconds: w.time } as const;
  conclude(next, ended);
  // A second call adds nothing.
  const once = JSON.stringify([next.w.profile, next.w.mod.campaign]);
  conclude(next, ended);
  assert.equal(JSON.stringify([next.w.profile, next.w.mod.campaign]), once);
  next.step(emptyInput());
  return next;
}
test('run cannot continue (new version): back to camp, all finds intact, the beacon stays a win', () => {
  const g = level('1-2', at(1));
  g.s.loot.xp(150);
  g.s.loot.embers(70, 'drop');
  g.s.loot.give(makeItem(g.s.w.profile, 'melee', 'axe', 5));
  steps(g, 1);
  const uid = g.s.w.run.found[0], s = broken(g.s), p = s.w.profile, sum = s.w.mod.campaign.summary!;
  assert.deepEqual([s.w.run.kind, s.w.run.over, sum.result, sum.xp, sum.embers, sum.found], ['camp', '', 'left', 150, 70, [uid]]);
  assert.deepEqual([p.level, p.embers, p.beacons.dusk, p.counters.runs ?? 0], [2, 70, 1, 0]);
  assert.ok(s.loot.find(uid));
  s.command({ type: 'travel', level: '1-2', difficulty: 'dusk' });
  assert.ok(s.events.every((e) => e.type !== 'denied'));

  const won = level('1-3', at(2));
  victory(won);
  const after = broken(won.s), q = after.w.profile;
  assert.deepEqual([after.w.mod.campaign.summary!.result, q.beacons.dusk, q.counters.runs], ['win', 3, 1]);
  assert.ok(q.artifacts.includes('bell') && q.lenses.includes('heat'));
  assert.ok(q.bag.some((i) => i.rarity === 'rare'));

  const first = broken(start(firstRun(1)).s);
  assert.deepEqual([first.w.run.kind, first.w.run.level, first.w.mod.campaign.summary], ['campaign', '1-1', null]);
});

test('run cannot continue: what lay on the ground goes to the hero, as at a normal end, without a second bonus', () => {
  for (const lying of [false, true]) {
    const g = level('1-3', at(2)), { s } = g;
    steps(g, 1);
    if (lying) die(g);
    victory(g);
    s.loot.drop('note', 5, 5, { ref: '1-3.1' });
    s.loot.drop('artifact', 5, 5, { ref: 'hook' });
    const drops = s.w.drops.filter((d) => !d.dead), items = drops.flatMap((d) => d.item?.uid ?? []);
    const embers = drops.reduce((n, d) => n + (d.kind === 'embers' ? d.amount : 0), 0), had = s.w.profile.embers;
    assert.ok(items.length > 0 && embers > 100);
    const text = s.save(), after = broken(s), p = after.w.profile, m = after.w.mod.campaign;
    for (const uid of items) assert.ok(after.loot.find(uid), uid);
    assert.equal(p.embers, had + embers);
    assert.ok(p.notes.includes('1-3.1') && p.artifacts.includes('hook') && m.news.includes('artifact:hook'));
    assert.deepEqual([m.summary!.embers, m.summary!.seconds], [s.w.run.embers + embers, s.w.time]);
    assert.deepEqual([...m.summary!.found].sort(), [...s.w.run.found, ...items].sort());
    // Same moment, but the game wasn't closed.
    const same = loadSim(text);
    same.command({ type: 'goHome' });
    assert.deepEqual([same.w.profile.embers, same.w.profile.bag.length + same.w.profile.wagon.length], [p.embers, p.bag.length + p.wagon.length]);
  }
  // Before the first beacon the new place is 1-1 again: the previous attempt's loot doesn't count toward it.
  const g = start(firstRun(1));
  g.s.loot.drop('embers', 5, 5, { amount: 40 });
  g.s.loot.drop('item', 5, 5, { item: makeItem(g.s.w.profile, 'melee', 'axe', 2) });
  const again = broken(g.s);
  assert.deepEqual([again.w.run.level, again.w.profile.embers, again.w.run.embers, again.w.run.found], ['1-1', 40, 0, []]);
  // Closed on the results: everything already handed out.
  const done = level('1-3', at(2));
  victory(done);
  done.s.command({ type: 'goHome' });
  assert.equal(broken(done.s).w.profile.embers, done.s.w.profile.embers);
});

test('after a win and camp a new run is open again: an Abyss dropped due to version is counted', () => {
  const g = level('5-3', at(14));
  victory(g);
  send(g, { type: 'goHome' });
  send(g, { type: 'goHome' });
  const runs = g.s.w.profile.counters.runs;
  const abyss = start({ kind: 'abyss', level: 'floor-1', difficulty: 'night', power: 50, seed: 3, conditions: [] }, g.s.w.profile);
  assert.equal(broken(abyss.s).w.profile.counters.runs, runs + 1);
});

test('a second goHome on results and a second travel are silent; closed before departure, can do it again', () => {
  const g = level('1-2', at(1)), { s } = g;
  for (let n = 0; n < 4; n++) s.command({ type: 'goHome' });
  assert.equal(of(g, 'travel').length, 1);
  const again: GameEvent[] = [], b = loadSim(s.save(), { resume: true, listeners: [(e) => again.push(e)] });
  b.command({ type: 'goHome' });
  assert.equal(again.filter((e) => e.type === 'travel').length, 1);
  const home = camp(at(1));
  for (let n = 0; n < 2; n++) home.s.command({ type: 'travel', level: '1-1', difficulty: 'dusk' });
  assert.equal(of(home, 'travel').length, 1);
});

test('resume unlocks what was due but not yet in the save', () => {
  const g = level('1-2', at(1)), w = JSON.parse(g.s.save()) as { w: Sim['w'] };
  w.w.profile.unlocked = w.w.profile.unlocked.filter((u) => u !== 'service:scrap');
  w.w.profile.decor = [];
  assert.equal(loadSim(JSON.stringify(w)).campaign.unlocked('service:scrap'), false);
  assert.equal(loadSim(JSON.stringify(w), { resume: true }).campaign.unlocked('service:scrap'), true);
});

test('run cannot continue: Abyss is “take”, a trial loses the issued item; points T88 and T89 are called once', () => {
  const calls: string[] = [];
  const o = { modules: modules.map((m) => (m.name === 'abyss' || m.name === 'trials'
    ? { ...m, api: (s: Sim) => ({ ...m.api(s), ended: (run: { level: string }, over: string) => { assert.ok(s.w.mod.loot && s.hero.actor()); calls.push(`${m.name} ${run.level} ${over}`); } }) } : m)) as Module[] };
  const spec: RunSpec = { kind: 'abyss', level: 'floor-7', difficulty: 'night', power: 68, seed: 4, conditions: [] };
  // Achievements pay on their own: here they're already earned, to count only the run.
  const a = start(spec, { ...at(15), achievements: Object.keys(data.achievements) });
  a.s.loot.embers(500, 'drop');
  const s = broken(a.s, o);
  assert.deepEqual([s.w.run.kind, s.w.profile.embers, s.w.profile.counters.runs, s.w.mod.campaign.summary!.result], ['camp', 500, 1, 'win']);
  // "Take" ends the run: new stock and count to the promised legendary.
  // Goods with up to +3 spread stay under the Abyss cap after Dusk, 60.
  assert.deepEqual([s.w.profile.parts.loot!.shop?.power, s.w.profile.parts.loot!.dry], [57, 1]);

  const rich = start(spec, at(15));
  rich.s.w.profile.parts.loot!.dry = 6;
  rich.s.loot.drop('item', 5, 5, { item: rich.s.loot.rollItem(68, 'boss', 'legendary') });
  assert.equal(broken(rich.s).w.profile.parts.loot!.dry, 0);

  // Closed on the death results: no second count, no win.
  const b = start(spec, at(15));
  b.s.campaign.over('lost');
  const lost = broken(b.s, o);
  assert.deepEqual([lost.w.profile.counters.runs ?? 0, lost.w.mod.campaign.summary!.result], [0, 'lost']);

  const t = start({ ...spec, kind: 'trial', level: '1-1' }, at(15)), worn = t.s.w.profile.worn.melee;
  const lent = t.s.loot.lend('melee', 'hammer', 60);
  assert.equal(t.s.w.profile.worn.melee, lent.uid);
  const back = broken(t.s, o);
  assert.deepEqual([back.loot.find(lent.uid), back.w.profile.worn.melee, back.w.profile.counters.runs ?? 0], [null, worn, 0]);
  assert.deepEqual(calls, ['abyss floor-7 win', 'trials 1-1 left']);
});

test('module is in the list', () => assert.ok((modules as unknown[]).includes(campaign)));
