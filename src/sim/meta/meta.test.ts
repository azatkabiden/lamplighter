import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Sim } from '../../core/api.ts';
import type { Command, Input } from '../../core/commands.ts';
import type { GameEvent } from '../../core/events.ts';
import { blow } from '../../core/make.ts';
import type { Actor, Profile, RunSpec } from '../../core/types.ts';
import { achievementReward } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { TRIALS } from '../../data/rules.ts';
import { emptyInput } from '../examples/fight.ts';
import { makeItem, starter } from '../loot/index.ts';
import { floorSpec } from '../abyss/rules.ts';
import { createSim, fingerprint, loadSim, newProfile } from '../sim.ts';

/** Hero's game: world after world on the travel event, as in app. */
class Play {
  s!: Sim; seen: GameEvent[] = [];
  constructor(patch: Partial<Profile> = {}, spec: Partial<RunSpec> = { kind: 'trial', level: 'test' }) { this.go(spec, { ...starter(newProfile()), ...patch }); }
  go(spec: Partial<RunSpec>, p: Profile = this.p): this {
    this.s = createSim({ kind: 'campaign', level: 'test', difficulty: 'dusk', power: 1, seed: 7, conditions: [], ...spec }, JSON.parse(JSON.stringify(p)) as Profile, { listeners: [(e) => { this.seen.push(e); }] });
    return this;
  }
  get p(): Profile { return this.s.w.profile; }
  get me(): Actor { return this.s.hero.actor(); }
  /** Where the last event led. */
  get away(): RunSpec | null { const e = this.seen.filter((x) => x.type === 'travel').at(-1); return e?.type === 'travel' ? e.spec : null; }
  step(n = 1, o: Partial<Input> = {}): this { for (let i = 0; i < n; i++) this.s.step({ ...emptyInput(), ...o, pressed: i ? [] : (o.pressed ?? []) }); return this; }
  send(c: Command): this { this.s.command(c); const { away } = this; if (away) { this.seen.length = 0; this.go(away); } return this; }
  foe(def = 'rustle', x = 2, z = 0, o = {}): Actor { const a = this.s.ai.spawn(def, this.me.x + x, this.me.z + z, o); a.restUntil = 1e6; return a; }
  /** Hero hit of such strength. */
  hit(a: Actor, base = 1e6): this { this.s.combat.hit(a, blow({ tag: 'sword', base }), { source: this.me.id, team: 'hero', x: this.me.x, z: this.me.z }); return this.step(); }
  /** Pass a level: guardian or boss dies from a hit. */
  level(id: string, difficulty: RunSpec['difficulty'] = 'dusk'): this {
    this.go({ level: id, difficulty });
    return this.hit(this.foe('shieldbearer', 2, 0, { rank: data.levels[id].boss ? 'boss' : 'guard' }));
  }
  /** Guardian or boss fight. meanwhile: what happened before the win. */
  fight(id: string, meanwhile: () => void = () => {}): this {
    const a = this.s.boss.start(id, this.me.x + 4, this.me.z);
    this.step();
    meanwhile();
    a.wardUntil = 0;
    a.hpFloor = 0;
    this.s.combat.kill(a, this.me.id, 'sword');
    return this.step();
  }
  pick(kind: 'item' | 'artifact' | 'note' | 'lens', o: object): this { this.s.loot.drop(kind, this.me.x, this.me.z, o); return this.step(90); }
  legend(id: string): this { const l = data.legends[id]; return this.pick('item', { item: makeItem(this.p, l.slot, l.family, 5, 'legendary', id) }); }
  has(id: string): boolean { return this.p.achievements.includes(id); }
}
const counters = (o: Record<string, number>): Partial<Profile> => ({ counters: o });
const lit = (dusk: number, night = 0, dark = 0): Partial<Profile> => ({ beacons: { dusk, night, dark } });
const world = (n: number, id: string) => (): Play => new Play(lit(n)).level(id);
const CAMP: Partial<RunSpec> = { kind: 'camp', level: 'camp' };
const legendsOf = (slot: string): string[] => Object.keys(data[slot as 'melee']).map((f) => Object.values(data.legends).find((l) => l.slot === slot && l.family === f)!.id);
const LEVELS = Object.values(data.levels).sort((a, b) => a.number - b.number).map((l) => l.id);

/** How to get each. A long count starts a step short of the goal, the hero takes the last step. */
const WAYS: Record<string, () => Play> = {
  'first-beacon': world(0, LEVELS[0]),
  'world-forest': world(2, LEVELS[2]), 'world-swamp': world(5, LEVELS[5]), 'world-mines': world(8, LEVELS[8]), 'world-pass': world(11, LEVELS[11]), 'world-city': world(14, LEVELS[14]),
  'all-night': () => new Play(lit(15, 14)).level(LEVELS[14], 'night'),
  'all-dark': () => new Play(lit(15, 15, 14)).level(LEVELS[14], 'dark'),
  thousand: () => { const g = new Play(counters({ kills: 999 })); return g.hit(g.foe()); },
  'big-flash': () => { const g = new Play(); for (let i = 0; i < 10; i++) g.foe('rustle', 2 + (i % 3) * 0.7, (i - 5) * 0.4); g.s.w.hero.flash = 100; return g.step(60, { pressed: ['flash'], aimX: g.me.x + 3 }); },
  'clean-combo': () => { const g = new Play(), a = g.foe('shieldbearer', 1.4); a.hp = a.maxHp = 1e6; const { x, z } = a; for (let i = 0; i < 1500; i++) { g.s.place(a, x, z); g.step(1, { held: { ...emptyInput().held, melee: true }, aimX: x, aimZ: z }); } return g; },
  'clean-guard': () => new Play().fight('bruin'),
  'dry-boss': () => { const g = new Play(); return g.fight('stump', () => hurt(g)); },
  'clean-boss': () => { const g = new Play(); return g.fight('stump', () => { g.me.hp = 50; g.step(3, { pressed: ['potion'] }); }); },
  dodger: () => {
    const g = new Play(counters({ dodges: 49 })), a = g.foe('rustle', 1.2);
    a.restUntil = 0;
    g.me.hp = g.me.maxHp = 1e6;
    for (let i = 0; i < 3600 && !g.has('dodger'); i++) g.step(1, { pressed: a.action?.phase === 'windup' && a.action.windup - a.action.t < 0.05 ? ['dodge'] : [], moveX: Math.sign(a.x - g.me.x) * 0.1, aimX: a.x, aimZ: a.z });
    return g;
  },
  'others-hands': () => { const g = new Play(counters({ 'kills.hazard': 99 })); g.s.combat.kill(g.foe(), 0, 'gas'); return g.step(); },
  'quick-elite': () => { const g = new Play(), a = g.foe('rustle', 2, 0, { rank: 'elite' }); g.hit(a, 1); g.step(60); return g.hit(a); },
  'no-ranged': world(3, LEVELS[1]),
  'first-legend': () => new Play().legend(Object.keys(data.legends)[0]),
  'melee-legends': () => legendsOf('melee').reduce((g, id) => g.legend(id), new Play()),
  'ranged-legends': () => legendsOf('ranged').reduce((g, id) => g.legend(id), new Play()),
  'all-kits': () => Object.keys(data.armor).reduce((g, id) => g.pick('item', { item: makeItem(g.p, 'armor', id, 5) }), new Play()),
  'all-artifacts': () => Object.keys(data.artifacts).reduce((g, ref) => g.pick('artifact', { ref }), new Play()),
  'all-lenses': () => Object.keys(data.lenses).reduce((g, ref) => (g.p.lenses.includes(ref) ? g : g.pick('lens', { ref })), new Play()),
  'max-upgrade': () => { const g = new Play({ ...lit(3), embers: 1e7 }, CAMP), uid = g.p.worn.melee; for (let i = 0; i < 12; i++) g.send({ type: 'upgrade', uid }); return g; },
  'full-charms': () => {
    const p = starter(newProfile()), it = makeItem(p, 'melee', 'sword', 5, 'rare'), pool = Object.values(data.charms).filter((c) => c.slot === 'melee');
    it.charms = [0, 1].map((i) => ({ options: [pool[i * 2].id, pool[i * 2 + 1].id], pick: -1, level: 0 }));
    p.bag.push(it);
    const g = new Play({ ...p, level: 40, ...lit(3) }, CAMP);
    for (const place of [0, 1]) g.send({ type: 'charmPick', uid: it.uid, place, option: 0 }).send({ type: 'charmLevel', uid: it.uid, place, level: 3 });
    return g.step(31);
  },
  'secrets-10': () => secret(9), 'secrets-50': () => secret(49),
  'all-notes': () => new Play({ notes: Array.from({ length: 29 }, (_, i) => `n${i}`) }).pick('note', { ref: '1-1.1' }),
  'all-foes': () => Object.keys(data.foes).reduce((g, def) => g.hit(g.foe(def)), new Play()),
  'all-cats': () => { const g = new Play(lit(15), CAMP); for (const id of ['cinder', 'foam', 'foam', 'snowdrift', 'candle']) { g.s.emit('cue', { id: `camp.cat.${id}`, actor: 0, x: 0, z: 0, value: 0 }); g.step(); } return g; },
  'all-pieces': () => {
    // Only the forest is ready: copies of it stand in for other worlds' missing pieces.
    const some = Object.values(data.pieces)[0];
    for (let i = 0; Object.keys(data.pieces).length < 95; i++) data.pieces[`x${i}`] = some;
    const g = new Play({}, { level: LEVELS[0] }), here = g.s.map.pieces.map((q) => q.piece);
    g.p.seenPieces = Object.keys(data.pieces).filter((id) => !here.includes(id));
    for (const q of g.s.map.pieces) { g.s.place(g.me, q.x, q.z); g.step(1); }
    for (const id of Object.keys(data.pieces)) if (/^x\d+$/.test(id)) delete data.pieces[id];
    return g;
  },
  'floor-10': () => floor(10), 'floor-20': () => floor(20), 'floor-30': () => floor(30), 'floor-50': () => floor(50),
  'risk-4': () => {
    const g = new Play(lit(15), CAMP).send({ type: 'abyssStart', floor: 1 });
    for (let i = 0; i < 12; i++) {
      for (const a of g.s.w.actors) if (a.team === 'foe') { a.reward = 0; a.dead = true; }
      for (const r of g.s.w.mod.level.rooms) r.state = 'clear';
      const d = g.s.w.props.find((p) => p.def === 'descent')!;
      g.s.reg.props.descent.use!(g.s, d, g.me);
      g.step();
      if (g.s.w.mod.abyss.rest) g.send({ type: 'abyssChoice', risk: true });
      else { const { away } = g; assert.ok(away); g.seen.length = 0; g.go(away); }
    }
    return g;
  },
  'trials-7': () => trial(counters({ trials: 6 }), [0]), 'trials-30': () => trial(counters({ trials: 29 }), [2]), 'trials-day': () => trial({}, [0, 1, 2]),
};
function hurt(g: Play): void { g.s.combat.hit(g.me, blow({ tag: 'x', base: 5 }), { source: 0, team: 'foe', x: g.me.x, z: g.me.z }); g.step(); }
function secret(had: number): Play {
  for (let seed = 1; ; seed++) {
    const g = new Play(counters({ secrets: had }), { level: LEVELS[0], seed }), p = g.s.w.props.find((x) => x.def === 'stash' || x.def === 'mound');
    if (!p) continue;
    g.s.reg.props[p.def].use!(g.s, p, g.me);
    return g.step();
  }
}
/** Came from above: starting straight from depth gives no record. */
const floor = (n: number): Play => new Play({ ...lit(15), parts: { abyss: { records: {}, starts: [1], next: {
  seed: 3, from: 1, floor: n, bonus: 0, risks: 0, kills: 0, secrets: 0, xp: 0, embers: 0, found: [], seconds: 0, levelFrom: 1, news: [], hp: 1, ammo: 1, flash: 0, cooldowns: {},
} } } }, floorSpec(3, n));
function trial(patch: Partial<Profile>, list: (0 | 1 | 2)[]): Play {
  const g = new Play({ ...lit(12), ...patch }, CAMP);
  for (const index of list) {
    g.send({ type: 'clock', date: '2026-01-10', now: 1e12 }).send({ type: 'trialStart', index, date: '2026-01-10' });
    g.hit(g.foe('shieldbearer', 2, 0, { rank: 'guard' }));
    if (index !== list.at(-1)) g.go(CAMP);
  }
  return g;
}

for (const a of Object.values(data.achievements)) {
  test(`${a.name}: ${a.about}`, () => {
    const g = WAYS[a.id]();
    assert.ok(g.has(a.id), `${a.counter} = ${g.p.counters[a.counter]} of ${a.goal}`);
    // Reward arrives when the world is visible, exactly one.
    g.step(70);
    assert.equal(g.p.achievements.filter((id) => id === a.id).length, 1);
    if (!g.s.w.mod.loot.barren) assert.ok(!g.p.parts.meta!.due.includes(a.id));
  });
}

test('each of the 40 has its own path', () => assert.deepEqual([Object.keys(WAYS).sort(), Object.keys(WAYS).length], [Object.keys(data.achievements).sort(), 40]));

test('not granted without the last step', () => {
  assert.equal(new Play({ ...counters({ kills: 998 }) }).hit(new Play().foe()).has('thousand'), false);
  const hurtOnce = new Play();
  hurtOnce.fight('bruin', () => hurt(hurtOnce));
  assert.equal(hurtOnce.has('clean-guard'), false);
  const drank = new Play();
  drank.fight('stump', () => { drank.me.hp = 50; drank.step(3, { pressed: ['potion'] }); });
  assert.equal(drank.has('dry-boss'), false);
  const slow = new Play(), elite = slow.foe('rustle', 2, 0, { rank: 'elite' });
  slow.hit(elite, 1).step(60 * 6).hit(elite);
  assert.equal(slow.has('quick-elite'), false);
  const far = new Play({}, { level: LEVELS[0] });
  far.step(90, { held: { ...emptyInput().held, ranged: true }, aimX: far.me.x + 5 });
  assert.ok(far.seen.some((e) => e.type === 'shot'));
  far.hit(far.foe('shieldbearer', 2, 0, { rank: 'guard' }));
  assert.equal(far.has('no-ranged'), false);
  // One summoned by a foe gives no reward and doesn't count for other hands.
  const called = new Play(counters({ 'kills.hazard': 99 })), a = called.foe();
  a.reward = 0;
  called.s.combat.kill(a, 0, 'gas');
  assert.equal(called.step().has('others-hands'), false);
  // Nor for "Thousand", though it's in run results. A real summon, not a manual zero reward.
  const horde = new Play(counters({ kills: 999, 'elite.quick': 0 })), chief = horde.foe('shieldbearer', 6);
  for (let i = 0; i < 5; i++) horde.hit(horde.foe('rustle', 2, 0, { master: chief.id, rank: i ? 'plain' : 'elite' }));
  assert.deepEqual([horde.s.w.run.kills, horde.p.counters.kills, horde.p.counters['elite.quick'], horde.has('thousand')], [5, 999, 0, false]);
  assert.equal(horde.hit(horde.foe()).has('thousand'), true);
});

test('reward: 80 × 1.03^S embers, with a star also a decoration', () => {
  const g = new Play(counters({ kills: 999 })), had = g.p.embers;
  g.hit(g.foe()).step(70);
  assert.deepEqual(g.seen.filter((e) => e.type === 'embers' && e.why === 'achievement').map((e) => e.type === 'embers' && e.amount), [achievementReward(g.s.hero.power())]);
  assert.ok(g.p.embers >= had + achievementReward(g.s.hero.power()));
  const star = WAYS['clean-boss']().step(70);
  assert.equal(star.p.parts.meta!.free, 1);
  const rich = new Play({ decor: Object.keys(data.decor) });
  rich.fight('stump').step(70);
  assert.equal(rich.p.parts.meta!.free, 0);
  assert.ok(rich.seen.some((e) => e.type === 'embers' && e.why === 'achievement' && e.amount === achievementReward(rich.s.hero.power()) + TRIALS.decorInstead));
});

test('decorations: a gift comes before embers, no buying twice, not free', () => {
  const g = new Play({ ...lit(3), embers: 19000 }, CAMP), denied = (): number => g.seen.filter((e) => e.type === 'denied' && e.what === 'decor').length;
  g.p.parts.meta = { free: 1, cats: [], due: [] };
  g.send({ type: 'decor', id: 'statue' });
  assert.deepEqual([g.p.decor.includes('statue'), g.p.embers, g.p.parts.meta.free], [true, 19000, 0]);
  g.send({ type: 'decor', id: 'birdhouse' });
  assert.deepEqual([g.p.decor.includes('birdhouse'), g.p.embers], [true, 18200]);
  assert.equal(denied(), 0);
  for (const id of ['birdhouse', 'flags', 'none', 'fountain', 'fountain', 'pond']) g.send({ type: 'decor', id });
  assert.deepEqual([denied(), g.p.embers], [5, 200]);
  const run = new Play({ embers: 50000 });
  run.send({ type: 'decor', id: 'statue' });
  assert.ok(!run.p.decor.includes('statue'));
});

test('book: a foe is recorded on meeting, count grows with kills', () => {
  const g = new Play(), a = g.foe('spitter', 4);
  a.restUntil = 0;
  g.step(60);
  assert.equal(g.p.seenFoes.spitter, 0);
  g.hit(a);
  g.hit(g.foe('spitter'));
  assert.equal(g.p.seenFoes.spitter, 2);
  g.fight('stump');
  assert.equal(g.p.seenFoes.stump, 1);
  assert.equal(g.p.counters.foes ?? 0, 1, 'a boss among ordinary foes does not count');
});

test('save: a pending reward is neither lost nor doubled', () => {
  const g = new Play(counters({ kills: 999 }));
  g.hit(g.foe());
  assert.deepEqual(g.p.parts.meta!.due, ['thousand']);
  const b = loadSim(g.s.save());
  for (const s of [g.s, b]) for (let i = 0; i < 120; i++) s.step(emptyInput());
  assert.equal(fingerprint(b), fingerprint(g.s));
  assert.deepEqual(b.w.profile.parts.meta!.due, []);
});
