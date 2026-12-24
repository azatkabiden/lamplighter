import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile, RunSpec } from '../../core/types.ts';
import { blow } from '../../core/make.ts';
import { data } from '../../data/index.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { emptyInput, quiet } from '../examples/fight.ts';
import { scrapValue } from '../../data/formulas.ts';
import { scrapEnded, starter } from '../loot/index.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';
import { glow } from './conditions.ts';
import { bossAt, conditionsAt, floorSpec, lossOf, lostItems, restAfter, startsFor } from './rules.ts';

// Пока у мира нет своих кусков, этажи собираются из пробных.
for (const w of Object.values(data.worlds)) if (!Object.values(data.pieces).some((p) => p.world === w.id)) for (const p of sampleOf(w.id)) data.pieces[p.id] = p;

const CAMP: RunSpec = { kind: 'camp', level: 'camp', difficulty: 'dusk', power: 1, seed: 5, conditions: [] };
interface Game { s: Sim; seen: GameEvent[]; hear(e: GameEvent): void }
const veteran = (): Profile => ({ ...starter(newProfile()), beacons: { dusk: 15, night: 0, dark: 0 } });
function game(spec: RunSpec, p: Profile): Game {
  const g: Game = { s: null as never, seen: [], hear: (e) => { g.seen.push(e); } };
  g.s = createSim(spec, JSON.parse(JSON.stringify(p)) as Profile, { listeners: [g.hear] });
  return g;
}
const of = <K extends GameEvent['type']>(g: Game, type: K) => g.seen.filter((e): e is Extract<GameEvent, { type: K }> => e.type === type);
const cues = (g: Game): number => of(g, 'cue').filter((e) => e.id === 'abyss.rest').length;
const denied = (g: Game, what: string): boolean => of(g, 'denied').some((e) => e.what === what);
function steps(g: Game, n: number, o: Partial<Input> = {}): void { for (let i = 0; i < n; i++) g.s.step({ ...emptyInput(), ...o, pressed: i ? [] : (o.pressed ?? []) }); }
/** Место app: мир по событию travel. */
function go(g: Game): Game { const e = of(g, 'travel').at(-1); assert.ok(e, 'никуда не ведёт'); return game(e.spec, g.s.w.profile); }
function dive(floor = 1, p = veteran()): Game {
  const g = game(CAMP, p);
  g.s.command({ type: 'abyssStart', floor });
  return go(g);
}
/** Этаж пройден: карта цела, а врагов уже нет. */
function clear({ s }: Game): void {
  for (const a of s.w.actors) if (a.team === 'foe') { a.reward = 0; a.dead = true; }
  for (const r of s.w.mod.level.rooms) if (r.state !== 'clear') r.state = 'clear';
  s.w.hero.combatUntil = 0;
}
/** Подойти к спуску и нажать E. */
function descend(g: Game): void {
  const { s } = g, d = s.w.props.find((p) => p.def === 'descent')!;
  assert.ok(d, 'на этаже нет спуска');
  clear(g);
  s.reg.props.descent.use!(s, d, s.hero.actor());
  // События мира раздаются в конце шага.
  steps(g, 1);
}
/** До привала первого же лагеря. */
function toRest(g = dive()): Game {
  while (!cues(g)) { descend(g); if (!cues(g)) g = go(g); }
  return g;
}

// ───────────── Правила спуска

test('условия: по одному на 6-м, 11-м, 16-м и дальше через 5, действуют последние три', () => {
  for (let seed = 1; seed < 200; seed++) {
    let was: string[] = [];
    for (let f = 1; f <= 60; f++) {
      const now = conditionsAt(seed, f);
      assert.deepEqual([now.length, new Set(now).size], [f < 6 ? 0 : f < 11 ? 1 : f < 16 ? 2 : 3, now.length]);
      assert.equal(now.join() !== was.join(), f > 1 && f % 5 === 1, `${f}`);
      for (const a of now) for (const b of now) assert.ok(!data.conditions[a].forbids.includes(b), `${a} и ${b}`);
      // Новое встаёт в конец, остальные прежние.
      if (now.join() !== was.join()) assert.deepEqual(now.slice(0, -1), now.length > was.length ? was : was.slice(1));
      was = now;
    }
  }
  const seen = new Set(Array.from({ length: 30 }, (_, i) => conditionsAt(i, 60)).flat());
  assert.equal(seen.size, 12, 'каждое условие когда-нибудь выпадает');
});

test('этаж: Сила, сложность, босс, привал, начала, потери', () => {
  assert.deepEqual([1, 8, 9, 50].map((f) => floorSpec(1, f).difficulty), ['night', 'night', 'dark', 'dark']);
  assert.deepEqual([1, 2, 19, 24].map((f) => floorSpec(1, f).power), [50, 54, 122, 124]);
  assert.deepEqual([1, 9, 10, 20, 30, 40, 50, 60].map(bossAt), ['', '', 'toad', 'crane', 'golem', 'choir', 'snuffer', 'toad'].map((id, i) => (i < 2 ? id : Object.values(data.worlds)[(i - 2) % 5].boss)));
  assert.equal(bossAt(50), 'snuffer');
  assert.deepEqual([1, 2, 3, 4, 5, 6].filter((f) => restAfter(1, f)), [3, 6]);
  assert.deepEqual([11, 12, 13].filter((f) => restAfter(11, f)), [13]);
  assert.deepEqual([startsFor(0), startsFor(10), startsFor(11), startsFor(37)], [[1], [1], [1, 11], [1, 11, 21, 31]]);
  assert.deepEqual([lossOf({ embers: 101, items: 5 }), lossOf({ embers: 0, items: 1 })], [{ embers: 75, items: 3 }, { embers: 0, items: 0 }]);
  const lost = lostItems(3, ['a', 'b', 'c', 'd']);
  assert.deepEqual([lost.length, new Set(lost).size, lostItems(3, ['a', 'b', 'c', 'd'])], [3, 3, lost]);
});

test('этажи собираются из открытых миров, босс каждые 10', () => {
  for (const f of [1, 4, 9, 10, 20, 30, 40, 50]) {
    const { s } = game(floorSpec(9, f), veteran()), boss = bossAt(f);
    const d = s.w.props.find((p) => p.def === 'descent');
    s.step(emptyInput());
    assert.ok(d && s.nav.distance(s.hero.actor(), d) < 1e6, `${f}: до спуска не дойти`);
    assert.equal(s.map.spots.some((p) => p.kind === 'boss' && p.tags.includes(boss)), !!boss, `${f}: ${boss}`);
  }
});

// ───────────── Спуск

test('спуск: закрыт до двух миров и не с любого этажа', () => {
  const early = game(CAMP, { ...veteran(), beacons: { dusk: 5, night: 0, dark: 0 } });
  early.s.command({ type: 'abyssStart', floor: 1 });
  assert.ok(denied(early, 'abyssStart') && !of(early, 'travel').length);
  const g = game(CAMP, veteran());
  g.s.command({ type: 'abyssStart', floor: 11 });
  assert.ok(denied(g, 'abyssStart'));
  g.s.command({ type: 'abyssStart', floor: 1 });
  g.s.command({ type: 'abyssStart', floor: 1 });
  assert.equal(of(g, 'travel').length, 1);
  assert.equal(g.s.w.mod.campaign.away, true);
  assert.equal(dive().s.w.run.tries, 1);
});

test('этаж за этажом: счёт, здоровье, запас, перезарядки и условия едут дальше', () => {
  let g = dive();
  const { s } = g, me = s.hero.actor(), item = s.loot.rollItem(20, 'elite', 'rare');
  steps(g, 60);
  s.loot.give(item);
  s.loot.embers(500, 'drop');
  me.hp = me.maxHp / 2;
  s.w.hero.flash = 40;
  s.cooldown('potion', 12);
  descend(g);
  const kills = s.w.run.kills, embers = s.w.run.embers;
  g = go(g);
  const w = g.s.w, now = g.s.hero.actor();
  assert.deepEqual([w.run.level, w.run.embers, w.run.kills, w.run.found], ['floor-2', embers, kills, [item.uid]]);
  assert.deepEqual([now.hp / now.maxHp, w.hero.flash, w.cooldowns.potion.ready], [0.5, 40, 12]);
  assert.deepEqual(w.run.conditions, conditionsAt(w.mod.abyss.seed, 2));
  assert.ok(w.time - w.run.startedAt >= s.w.time - 0.02, 'время спуска идёт дальше');
  assert.equal(w.profile.parts.abyss!.next, null);
});

test('спуск заперт, пока идёт бой', () => {
  const g = dive(), { s } = g, d = s.w.props.find((p) => p.def === 'descent')!;
  clear(g);
  s.w.hero.combatUntil = 5;
  s.reg.props.descent.use!(s, d, s.hero.actor());
  steps(g, 1);
  assert.ok(denied(g, 'descent') && !of(g, 'travel').length);
  s.w.hero.combatUntil = 0;
  s.w.mod.level.rooms[1].state = 'fight';
  s.reg.props.descent.use!(s, d, s.hero.actor());
  steps(g, 1);
  assert.ok(!of(g, 'travel').length);
});

test('привал после третьего: полное здоровье, зелье, кон и три этажа впереди', () => {
  const g = dive();
  descend(g);
  const second = go(g);
  descend(second);
  const third = go(second), { s } = third, me = s.hero.actor();
  me.hp = 1;
  s.cooldown('potion', 30);
  s.loot.embers(400, 'drop');
  descend(third);
  const m = s.w.mod.abyss;
  assert.deepEqual([cues(third), of(third, 'travel').length, m.rest, me.hp === me.maxHp, s.ready('potion')], [1, 0, true, true, true]);
  assert.deepEqual([m.stake.embers, m.lose.embers], [s.w.run.embers, Math.floor(s.w.run.embers * 0.75)]);
  assert.deepEqual(m.ahead.map((a) => a.floor), [4, 5, 6]);
  for (const a of m.ahead) assert.deepEqual(a.conditions, conditionsAt(m.seed, a.floor));
  // Закрыл экран: та же E покажет его снова, а лечит привал один раз.
  me.hp = 5;
  descend(third);
  assert.deepEqual([cues(third), me.hp], [2, 5]);
});

test('забрать: всё своё, вылазка засчитана', () => {
  const g = toRest(), { s } = g;
  s.loot.embers(300, 'drop');
  const embers = s.w.profile.embers;
  s.command({ type: 'abyssChoice', risk: false });
  steps(g, 2);
  assert.deepEqual([s.w.run.over, s.w.profile.embers, s.w.profile.counters.runs], ['win', embers, 1]);
  s.command({ type: 'abyssChoice', risk: true });
  assert.ok(denied(g, 'abyssChoice'));
});

test('глубже: добыча +25% за риск, не больше +100%, риски подряд считаются', () => {
  let g = toRest();
  const bonus: number[] = [];
  for (let i = 0; i < 5; i++) {
    g.s.command({ type: 'abyssChoice', risk: true });
    g = go(g);
    bonus.push(g.s.w.mod.loot.bonus);
    if (i < 4) g = toRest(g);
  }
  assert.deepEqual(bonus, [0.25, 0.5, 0.75, 1, 1]);
  assert.equal(g.s.w.profile.counters['abyss.risk'], 5);
  assert.equal(g.s.w.run.level, 'floor-16');
  assert.equal(dive(1, g.s.w.profile).s.w.mod.loot.bonus, 0, 'новый спуск начинает с нуля');
});

function loaded(): { g: Game; uids: string[] } {
  const g = dive(), { s } = g, uids: string[] = [];
  s.loot.embers(1000, 'drop');
  for (let i = 0; i < 4; i++) { const it = s.loot.rollItem(10, 'elite', 'rare'); s.loot.give(it); uids.push(it.uid); }
  return { g, uids };
}
test('гибель и уход: пропадает 75% добытого в спуске, опыт и прежние вещи целы', () => {
  for (const how of ['lost', 'left'] as const) {
    const { g, uids } = loaded(), { s } = g, before = s.w.profile.bag.length, had = s.w.profile.embers;
    s.w.run.xp = 50;
    s.campaign.over(how);
    steps(g, 1);
    const p = s.w.profile;
    assert.equal(uids.filter((u) => s.loot.find(u)).length, 1, how);
    assert.deepEqual([p.bag.length, p.embers, s.w.run.embers, s.w.mod.campaign.summary!.embers, s.w.run.xp], [before - 3, had - 750, 250, 250, 50], how);
    assert.deepEqual(s.w.mod.abyss.lost, { embers: 750, items: 3 }, how);
  }
});
test('потерю не уменьшить: разбор до спуска, после него, перед гибелью, уходом и через загрузку', () => {
  // Восемь находок: разобранное ложится на кон целиком, и при любом порядке пропадает 75%.
  const orders = ['сразу', 'с ожиданием', 'и спуск', 'и загрузка', 'и спуск с загрузкой', 'без разбора'];
  for (const how of ['lost', 'left'] as const) for (const order of orders) {
    let g = dive();
    const { s } = g, had = s.w.profile.embers, uids: string[] = [];
    for (let i = 0; i < 8; i++) { const it = s.loot.rollItem(50, 'elite', 'legendary'); s.loot.give(it); uids.push(it.uid); }
    const price = uids.reduce((v, u) => v + scrapValue(s.loot.find(u)!), 0), said = (): boolean => denied(g, 'scrap');
    s.w.hero.combatUntil = 0;
    if (order !== 'без разбора') { s.command({ type: 'scrap', uids }); steps(g, 1); assert.ok(!said() && s.w.profile.parts.loot!.scrap); }
    if (order === 'с ожиданием') { clear(g); steps(g, 660); }
    if (order.includes('спуск')) { descend(g); g = go(g); }
    if (order.includes('загрузк')) { g.s = loadSim(g.s.save(), { listeners: [g.hear], resume: true }); }
    const waits = g.s.w.profile.parts.loot!.scrap ? price : 0, before = g.s.w.profile.embers + waits, stake = g.s.w.run.embers + waits;
    g.s.campaign.over(how);
    steps(g, 1);
    const p = g.s.w.profile, items = uids.filter((u) => g.s.loot.find(u));
    if (order === 'без разбора') { assert.equal(items.length, 2); continue; }
    assert.deepEqual([items.length, before - p.embers, g.s.w.run.embers, g.s.w.mod.campaign.summary!.embers], [0, Math.floor(stake * 0.75), Math.ceil(stake * 0.25), Math.ceil(stake * 0.25)], `${how}: ${order}`);
    assert.ok(stake >= price && before - had >= stake);
  }
});
test('вылазку не продолжить, а разбор ещё ждал: его угольки остаются на кону', () => {
  const { g, uids } = loaded(), { s } = g;
  s.w.hero.combatUntil = 0;
  const worth = uids.reduce((v, u) => v + scrapValue(s.loot.find(u)!), 0), had = s.w.profile.embers;
  s.command({ type: 'scrap', uids });
  const p = JSON.parse(JSON.stringify(s.w.profile)) as Profile, run = JSON.parse(JSON.stringify(s.w.run));
  scrapEnded(p, run);
  const home = game(CAMP, p);
  home.s.abyss.ended!(run, 'lost');
  assert.equal(home.s.w.profile.embers, had + worth - Math.floor((1000 + worth) * 0.75));
});
test('потолок находок: 60 после Сумерек, 95 после Ночи, после Тьмы общий; угольки и редкость прежние', () => {
  const best = (night: number, dark: number): number => {
    const p = { ...veteran(), beacons: { dusk: 15, night, dark } };
    let top = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const { s } = game(floorSpec(seed, 30), p);
      s.step(emptyInput());
      const { chests, elites, final } = s.w.mod.loot.plan!;
      for (const it of [...chests, ...elites.flat(), ...final, ...Array.from({ length: 10 }, () => s.loot.rollItem(s.w.run.power, 'elite', 'rare'))]) top = Math.max(top, it.power);
      assert.ok(s.w.run.power > 120);
      s.campaign.over('win');
      s.step(emptyInput());
      for (const it of s.w.profile.parts.loot!.shop!.items) top = Math.max(top, it!.item.power);
    }
    return top;
  };
  assert.deepEqual([best(0, 0), best(15, 0)], [60, 95]);
  assert.ok(best(15, 15) > 120);
});
test('у костра терять нечего: гибель и уход как «забрать»', () => {
  const g = toRest(), { s } = g;
  s.loot.embers(1000, 'drop');
  const had = s.w.profile.embers;
  s.command({ type: 'goHome' });
  steps(g, 2);
  assert.deepEqual([s.w.run.over, s.w.profile.embers], ['win', had]);
});
test('ended: спуск, который нельзя продолжить', () => {
  const { g, uids } = loaded(), { s } = g, run = JSON.parse(JSON.stringify(s.w.run)), home = game(CAMP, s.w.profile);
  home.s.abyss.ended!(run, 'win');
  assert.equal(uids.filter((u) => home.s.loot.find(u)).length, 4);
  home.s.abyss.ended!(run, 'left');
  assert.deepEqual([uids.filter((u) => home.s.loot.find(u)).length, home.s.w.profile.embers], [1, s.w.profile.embers - 750]);
});

test('рекорд по семейству и начала каждые 10 этажей', () => {
  const p = { ...veteran(), counters: { 'abyss.best': 11 } }, g = dive(11, { ...p, parts: { ...p.parts, abyss: { records: { sword: 4 }, starts: [1, 11], next: null } } });
  const family = g.s.hero.weapon('melee')!.family, a = g.s.w.profile.parts.abyss!;
  assert.deepEqual([g.s.w.run.level, a.records[family], a.starts], ['floor-11', 11, [1, 11]]);
  assert.equal(dive(1, g.s.w.profile).s.w.profile.parts.abyss!.records[family], 11, 'рекорд вниз не идёт');
});

test('Ночь открывает старт с 11-го этажа, Тьма с 21-го, рекорд за сам старт не идёт', () => {
  const after = (night: number, dark: number): Profile => { const p = veteran(); return { ...p, beacons: { dusk: 15, night, dark }, counters: { ...p.counters, 'abyss.best': 4 } }; };
  for (const [night, dark, floor] of [[14, 0, 11], [15, 14, 21], [15, 15, 31]]) {
    const g = game(CAMP, after(night, dark));
    g.s.command({ type: 'abyssStart', floor });
    assert.ok(denied(g, 'abyssStart') && !of(g, 'travel').length, `${night}/${dark}: ${floor}`);
  }
  for (const [dark, floor] of [[0, 11], [15, 21]]) {
    let g = dive(floor, after(15, dark));
    const { counters, parts } = g.s.w.profile, family = g.s.hero.weapon('melee')!.family;
    assert.deepEqual([g.s.w.run.level, counters['abyss.best'], parts.abyss!.records[family], parts.abyss!.starts], [`floor-${floor}`, 4, undefined, [1]]);
    descend(g);
    g = go(g);
    const p = g.s.w.profile;
    assert.deepEqual([p.counters['abyss.best'], p.parts.abyss!.records[family], p.parts.abyss!.starts.at(-1)], [floor + 1, floor + 1, floor]);
  }
});

test('Тень Игната: бой без просьбы взять фонарь', () => {
  const g = game(floorSpec(2, 50), veteran());
  assert.ok(g.s.abyss.memory());
  // Своё имя только у Гасильщика 50-го этажа.
  assert.deepEqual([g.s.abyss.shadow('snuffer'), g.s.abyss.shadow('stump'), game(floorSpec(2, 100), veteran()).s.abyss.shadow('snuffer'), quiet({}, { kind: 'campaign' }).abyss.shadow('snuffer')], [true, false, false, false]);
  assert.equal(game(CAMP, veteran()).s.abyss.memory(), false);
  assert.equal(quiet({}, { kind: 'campaign' }).abyss.memory(), false);
});

// ───────────── Сохранение

const same = (a: Sim, n = 90): void => {
  const b = loadSim(a.save());
  assert.equal(b.save(), a.save());
  for (let i = 0; i < n; i++) { const input = { ...emptyInput(), moveX: i % 40 < 20 ? 1 : -1, pressed: i === 10 ? ['dodge' as const] : [] }; a.step(input); b.step({ ...input, pressed: [...input.pressed] }); }
  assert.equal(fingerprint(b), fingerprint(a));
};
test('сохранение: посреди этажа, с условиями и у костра тот же отпечаток', () => {
  for (const f of [1, 7, 12, 22, 50]) { const { s } = game(floorSpec(f + 3, f), veteran()); for (let i = 0; i < 60; i++) s.step(emptyInput()); same(s); }
  same(toRest().s);
});
test('открыл игру у костра: экран выбора показан снова и выбор работает', () => {
  const g = toRest(), seen: GameEvent[] = [], s = loadSim(g.s.save(), { resume: true, listeners: [(e) => { seen.push(e); }] });
  s.step(emptyInput());
  s.step(emptyInput());
  assert.equal(seen.filter((e) => e.type === 'cue' && e.id === 'abyss.rest').length, 1);
  s.command({ type: 'abyssChoice', risk: true });
  assert.equal(seen.filter((e) => e.type === 'travel').length, 1);
});

// ───────────── Условия

const arena = (id: string, o: Partial<RunSpec> = {}): Game => {
  const g: Game = { s: null as never, seen: [], hear: (e) => { g.seen.push(e); } };
  g.s = quiet({ listeners: [g.hear] }, { conditions: id ? [id] : [], ...o });
  return g;
};
const rat = (g: Game, x = 6, z = 0, o = {}) => g.s.ai.spawn('shoroh', x, z, o);

test('Сквозняк: вспышка копится вдвое медленнее, прибавки чар в счёт', () => {
  const gain = (id: string, add: number): number => {
    const g = arena(id);
    g.s.reg.perks.add = { mods: (_s, _me, _p, m) => { m.flashGain += add; } };
    g.s.addPerk(g.s.hero.actor(), 'add');
    steps(g, 1);
    delete g.s.reg.perks.add;
    return 1 + g.s.hero.actor().mods.flashGain;
  };
  for (const add of [0, 0.4]) assert.ok(Math.abs(gain('draught', add) - gain('', add) / 2) < 1e-9);
});
test('Толпа: мелкие на 30% слабее, крупные и элитные прежние', () => {
  const hp = (id: string, def: string, o = {}): number => { const g = arena(id), a = g.s.ai.spawn(def, 6, 0, o); steps(g, 1); return a.maxHp; };
  assert.ok(Math.abs(hp('crowd', 'shoroh') / hp('', 'shoroh') - 0.7) < 1e-9);
  assert.equal(hp('crowd', 'schitnik'), hp('', 'schitnik'));
  assert.equal(hp('crowd', 'shoroh', { rank: 'elite' }), hp('', 'shoroh', { rank: 'elite' }));
});
test('Туман: видно на 9 м, стрелки не дальше 8 м, теснее бывает', () => {
  const g = arena('fog');
  steps(g, 2);
  assert.deepEqual([g.s.w.env.sight, g.s.w.env.shootRange], [9, 8]);
  g.s.w.env.sight = 5;
  steps(g, 2);
  assert.equal(g.s.w.env.sight, 5, 'метель теснее тумана');
  g.s.w.env.sight = 20;
  steps(g, 2);
  assert.equal(g.s.w.env.sight, 9);
});
test('Гололёд: разгон и торможение 0,5 с', () => {
  const path = (id: string): number => { const g = arena(id), x = g.s.hero.actor().x; steps(g, 12, { moveX: 1 }); return g.s.hero.actor().x - x; };
  assert.ok(path('black-ice') < path('') * 0.6);
});
test('Вспыльчивые: круг виден 1 с, потом взрыв по герою, но не по своим', () => {
  const g = arena('hotheads'), { s } = g, me = s.hero.actor(), foe = rat(g, me.x + 1), other = rat(g, me.x + 1.5);
  // Стоит рядом и не бьёт: иначе взрыв придётся на неуязвимость после его удара.
  other.restUntil = 9;
  steps(g, 1);
  s.combat.kill(foe, me.id, 'x');
  steps(g, 1);
  const zone = s.w.zones.find((z) => z.blow?.tag === 'condition.hotheads')!;
  assert.ok(zone && zone.def === 'warn');
  assert.ok(Math.abs(zone.hitAt - s.w.time - 1) < 0.05);
  steps(g, 50);
  assert.equal(of(g, 'hit').filter((e) => e.tag === 'condition.hotheads').length, 0);
  steps(g, 15);
  assert.deepEqual(of(g, 'hit').filter((e) => e.tag === 'condition.hotheads').map((e) => e.target), [me.id]);
});
test('Голод: одно зелье между привалами', () => {
  const g = arena('hunger'), { s } = g, me = s.hero.actor();
  for (let i = 0; i < 2; i++) { me.hp = 10; steps(g, 60 * 60, { pressed: ['potion'] }); }
  assert.equal(of(g, 'potion').length, 1);
  const deep = dive();
  deep.s.w.run.conditions = ['hunger'];
  deep.s.hero.actor().hp = 5;
  steps(deep, 2, { pressed: ['potion'] });
  assert.equal(deep.s.ready('potion'), false);
  descend(deep);
  const second = go(deep);
  assert.equal(second.s.ready('potion'), false, 'лестница зелья не возвращает');
  descend(second);
  const third = go(second);
  descend(third);
  assert.ok(third.s.ready('potion'), 'привал возвращает');
});
test('Эхо: повторяется каждая третья атака, само эхо не в счёт', () => {
  const g = arena('echo'), { s } = g, me = s.hero.actor(), foe = rat(g, me.x + 1.5);
  me.hp = me.maxHp = 1e6;
  let ends = 0;
  const echoes: number[] = [];
  let was = 0;
  for (let i = 0; i < 60 * 40; i++) {
    const n = g.seen.length;
    steps(g, 1);
    for (const e of g.seen.slice(n)) if (e.type === 'windup' && e.actor === foe.id) ends++;
    const now = s.w.mod.ai.echoes.length;
    if (now > was) echoes.push(ends);
    was = now;
  }
  assert.ok(echoes.length >= 3, `эхо было ${echoes.length} раз`);
  assert.deepEqual(echoes, echoes.map((_, i) => 3 + i * 4), 'три своих атаки и одно эхо');
});
test('Долгая ночь: свет сходится с 10 до 5 м за 8 с, попадание возвращает', () => {
  const g = arena('long-night'), { s } = g, me = s.hero.actor();
  steps(g, 1);
  assert.ok(Math.abs(glow(s) - 10) < 0.1);
  steps(g, 60 * 9);
  assert.deepEqual([glow(s), s.w.env.sight], [5, 5]);
  const foe = rat(g, me.x + 3);
  s.combat.hit(foe, blow({ tag: 'x', base: 1 }), { source: me.id, x: me.x, z: me.z } as never);
  steps(g, 1);
  assert.ok(s.w.env.sight > 9.9);
});
// Мену проверяет sim/enchants, числа врагов Толпы, Железа и Кочевников — sim/level, искры Голода — sim/loot.
test('Тишина: предупреждения не видно, удар прежний, замах на 25% длиннее', () => {
  const windup = (id: string): number => { const g = arena(id), foe = rat(g, g.s.hero.actor().x + 1.2); for (let i = 0; i < 600; i++) { steps(g, 1); if (foe.action?.phase === 'windup') { let n = 1; while (foe.action?.phase === 'windup') { steps(g, 1); n++; } return n; } } return 0; };
  const a = windup(''), b = windup('silence');
  assert.ok(a > 0 && Math.abs(b / a - 1.25) < 0.08, `${a} и ${b}`);
  const g = arena('silence'), foe = rat(g);
  steps(g, 1);
  const z = g.s.addZone({ def: 'warn', owner: foe.id, team: 'foe', x: 0, z: 0, shape: { r: 2 }, hitAt: g.s.w.time + 1, until: g.s.w.time + 1.3 });
  assert.notEqual(z.def, 'warn');
});
test('все разрешённые пары условий: этаж собирается и живёт', () => {
  const ids = Object.keys(data.conditions);
  let n = 0;
  for (const a of ids) for (const b of ids) {
    if (a >= b || data.conditions[a].forbids.includes(b)) continue;
    const { s } = game({ ...floorSpec(++n, 4 + (n % 9)), conditions: [a, b] }, veteran()), me = s.hero.actor();
    me.hp = me.maxHp = 1e6;
    // Враги рядом: условия срабатывают, а не лежат списком.
    for (let i = 0; i < 4; i++) s.ai.spawn(['shoroh', 'schitnik', 'shoroh', 'golovastik'][i], me.x + 2, me.z + i * 0.5 - 1);
    for (let i = 0; i < 240; i++) s.step({ ...emptyInput(), aimX: me.x + 2, aimZ: me.z, held: { ...emptyInput().held, melee: true }, pressed: i % 60 ? [] : ['flash'] });
    for (const id of [a, b]) assert.ok(s.reg.conditions[id], id);
    for (const it of s.w.actors) assert.ok(Number.isFinite(it.x + it.z + it.hp), `${a} и ${b}`);
  }
  assert.equal(n, 63);
});
