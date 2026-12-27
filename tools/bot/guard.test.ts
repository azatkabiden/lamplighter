// Watchdog: deliberate faults, time limit, long fight, hung tick, sabotage.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { makeRng } from '../../src/core/rng.ts';
import { knows } from './blows.ts';
import { data } from '../../src/data/index.ts';
import { HERO } from '../../src/data/rules.ts';
import { foeDamage, growth, RARITY } from '../../src/data/formulas.ts';
import { hold } from '../../src/sim/legend/melee/probe.test.ts';
import { makeEyes } from './eyes.ts';
import { faults } from './faults.ts';
import { follow } from './follow.ts';
import type { Found } from './guard.ts';
import { ownerOf, repeat } from './owner.ts';
import { makePlay, playAll } from './play.ts';
import { longFights, runAll } from './run.ts';
import { begin, options, readPlan } from './scene.ts';
import { skills } from './skill.ts';
import { SPOILS } from './spoils.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { FOREVER } from '../../src/core/types.ts';
import type { Actor } from '../../src/core/types.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import { makeGuard } from './guard.ts';
import { makeHeals } from './heals.ts';
import { makeMotion } from './motion.ts';
import { makeRooms } from './rooms.ts';
import { makeRoad } from './road.ts';
import { makeRules } from './rules.ts';
import { statusRules } from './states.ts';
import { DIRS, STAY } from './words.ts';
import { emptyInput, quiet } from '../../src/sim/examples/fight.ts';
import { makeBlows } from './blows.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

/** Empty arena with one foe at (dx, dz) from the hero. */
function meet(dx: number, dz: number, seed = 1): { s: Sim; foe: Actor; eyes: Eyes } {
  const s = begin(plan(`scene=test seed=${seed}`), options()), me = s.hero.actor();
  const foe = s.ai.spawn('rotling', me.x + dx, me.z + dz);
  return { s, foe, eyes: makeEyes(s, skills.medium, makeRng(1, 'bot'), null) };
}

test('did not finish within the time limit: a finding, allowed for the hooligan', () => {
  const r = playAll(plan('scene=1-1 bot=medium seed=3 min=0.5'));
  assert.equal(r.found?.kind, 'late');
  assert.match(r.found!.what, /did not reach in 0.5 min/);
  assert.equal(playAll(plan('scene=1-1 bot=hooligan seed=3 min=0.5')).found, null);
});

test('the watchdog catches every deliberate error, and replay leads to the same', () => {
  for (const fault of Object.keys(faults)) {
    // The copy check would notice any sabotage earlier, so enabled only where it's tested.
    if (fault === 'hang') continue;
    // Only a spare item can vanish, and on 1-1 it appears in the bag after eight thousand ticks.
    const from = fault === 'items.lost' ? 8400 : 700;
    const [kind] = fault.split('.'), p = plan(`scene=1-1 seed=1 min=12 fault=${fault}:${from} twin=${kind === 'save' ? 20 : 0}`), r = playAll(p);
    assert.equal(r.found?.kind, kind, `${fault}: ${JSON.stringify(r.found)}`);
    // Standing is allowed a minute after the last hit, fighting uselessly five.
    assert.ok(r.found!.step >= from && r.found!.step < from + 60 * (kind === 'stuck' ? 120 : kind === 'endless' ? 330 : 120), `${fault}: step ${r.found!.step}`);
    const again = follow(repeat(p, r.found!).split('replay.ts ')[1].split(' --stop')[0], r.found!.step);
    assert.deepEqual([again.steps, again.found?.kind], [r.found!.step, kind]);
    assert.equal(follow(r.record, r.found!.step).last, again.last);
  }
});

test('a wall grown during a windup holds the hit, and the watchdog is silent', () => {
  const p = makePlay(plan('scene=1-1 bot=medium seed=501 min=4 fault=wall:1 twin=0'));
  let walls = 0;
  while (p.step()) walls += p.game.events.filter((e) => e.type === 'wall' && e.on && e.def === 'case.wall').length;
  assert.ok(walls > 10 && (!p.result.found || p.result.found.kind === 'late'), `${walls} walls, ${JSON.stringify(p.result.found)}`);
});

test('a fight where the foe loses health is not endless but long: listed separately', () => {
  const fight = (loss: number): { found: string; long: number } => {
    const p = plan('scene=test seed=1'), guard = makeGuard(p), { s, foe } = meet(3, 0), hit = { type: 'hit', source: s.w.hero.id, target: foe.id, amount: 1 } as GameEvent;
    for (let i = 0; i < 330 * 60; i++) {
      s.w.time += 1 / 60;
      s.w.hero.combatUntil = s.w.time + 3;
      foe.ai.state = 'chase';
      if (i % 600 === 0) foe.hp -= loss * foe.maxHp;
      const f = guard.after(s, i % 60 ? [] : [hit], i);
      if (f) return { found: f.kind, long: 0 };
    }
    return { found: '', long: guard.long[0]?.seconds ?? 0 };
  };
  assert.deepEqual(fight(0), { found: 'endless', long: 0 });
  const slow = fight(0.02);
  assert.ok(slow.found === '' && slow.long > 320, JSON.stringify(slow));
  const r = playAll(plan('scene=boss.toad diff=night gear=-30 bot=strong seed=1'));
  assert.equal(r.found, null, JSON.stringify(r.found));
  assert.match(longFights([r]), /^long fights: toad night strong ×1, up to \d+ s \(scene=boss\.toad seed=1\)/);
});

test('sabotages: each still finds its place in sim, and spoil.ts asks to catch them all', () => {
  for (const [name, file, from, to] of SPOILS) {
    assert.equal(readFileSync(new URL(`../../src/sim/${file}`, import.meta.url), 'utf8').split(from).length - 1, 1, `${name}: place in ${file}`);
    assert.notEqual(from, to);
  }
  assert.ok(new Set(SPOILS.map(([name]) => name)).size > 100);
});

test('one standing at its point is not walking slowly, one treading far from it is', () => {
  for (const [far, found] of [[1, false], [8, true]] as const) {
    const { s, foe } = meet(6, 0), motion = makeMotion();
    foe.ai.state = 'chase';
    Object.assign(foe.move, { mode: 'to', x: foe.x + far, z: foe.z, stop: 1.2, speed: 1 });
    let said = '';
    for (let n = 0; n < 1200; n++) said ||= motion.speed(s, []);
    assert.equal(!!said, found, said);
  }
});

test('frozen foe: a free one is caught, one with nowhere to go or that never walks is not', () => {
  for (const [kind, found] of [['free', true], ['rooted', false], ['ringed', false]] as const) {
    const { s, foe } = meet(3, 0), motion = makeMotion();
    if (kind === 'rooted') foe.speed = 0;
    if (kind === 'ringed') for (let k = 0; k < 8; k++) s.ai.spawn('rotling', foe.x + Math.cos((k * Math.PI) / 4) * 0.8, foe.z + Math.sin((k * Math.PI) / 4) * 0.8).data.peace = 1;
    foe.ai.state = 'chase';
    foe.face = Math.atan2(-1, 0);
    motion.enter(s);
    let said = '';
    for (let n = 0; n < 600; n++) { s.w.tick++; s.w.time += 1 / 60; said ||= motion.frozen(s); }
    assert.equal(!!said, found, `${kind}: ${said}`);
  }
});

test('in the tail of a slow one walking slow is fair, with the slow one behind it is not', () => {
  for (const [side, found] of [[1, false], [-1, true]] as const) {
    const { s, foe } = meet(6, 0), motion = makeMotion(), slow = s.ai.spawn('rotling', foe.x + side * 3, foe.z);
    slow.speed = foe.speed / 2;
    foe.ai.state = 'chase';
    foe.vx = foe.speed * 0.3;
    Object.assign(foe.move, { mode: 'to', x: foe.x + 9, z: foe.z, stop: 1.2, speed: 1 });
    let said = '';
    for (let n = 0; n < 1200; n++) said ||= motion.speed(s, []);
    assert.equal(!!said, found, said);
  }
});

test('clouds of ten dead at once lie by right, as many on their own are a leak', () => {
  for (const [dead, found] of [[12, false], [0, true]] as const) {
    const { s, foe } = meet(6, 0), rules = makeRules();
    rules.enter(s, false);
    for (let n = 0; n < 40; n++) s.addZone({ def: 'rotling.pool', team: 'foe', x: foe.x + 20, z: foe.z, shape: { kind: 'circle', r: 1 }, until: s.w.time + 5 });
    s.step(emptyInput());
    const kill = { type: 'kill', target: -1 } as Extract<GameEvent, { type: 'kill' }>, said = rules.after(s, Array(dead).fill(kill))?.what ?? '';
    assert.equal(/usually no more than/.test(said), found, said);
  }
});

test('the watchdog knows damage of Rotling puddles and carts', () => {
  for (const tag of ['rotling.glob', 'rotling.pool', 'rotling.fire', 'cart']) assert.ok(knows(tag), tag);
});

test('finding ticket: by stack, without it by kind', () => {
  const found = (kind: Found['kind'], stack = ''): Found => ({ kind, step: 1, what: '', stack });
  assert.equal(ownerOf(found('crash', 'Error: x\n at f (file:///a/src/core/math.ts:1:1)\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T01');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/loot/shop.ts:5:2)')), 'T18');
  assert.equal(ownerOf(found('crash', 'Error: x\n at g (file:///a/src/sim/boss/toad/index.ts:5:2)')), 'T64');
  assert.equal(ownerOf(found('embers')), 'T18');
});

test('a hung step becomes a finding, other runs go on', async () => {
  const [a, b] = await runAll([plan('scene=test seed=1 min=1 fault=hang:100 bot=hooligan'), plan('scene=test seed=1 min=0.2 bot=hooligan')], 1, () => {}, 15);
  assert.deepEqual([a.found?.kind, a.found?.step, b.found], ['hang', 100, null]);
});

/** Sporeling bursts among eight: what the watchdog says about cloud hits. spoil edits events before the check. */
function cloud(spoil: (hits: Extract<GameEvent, { type: 'hit' }>[]) => void): { said: string; amounts: number[] } {
  let events: GameEvent[] = [];
  const s = quiet({ listeners: [(e) => events.push({ ...e })] }), me = s.hero.actor(), blows = makeBlows(), amounts: number[] = [];
  const foe = s.ai.spawn('sporeling', me.x + 6, me.z);
  for (let i = 0; i < 8; i++) s.ai.spawn('rotling', foe.x + 0.9 * Math.cos(i), foe.z + 0.9 * Math.sin(i));
  blows.enter(s);
  s.combat.kill(foe, me.id, 'test');
  for (let i = 0; i < 90; i++) {
    events = [];
    s.step(emptyInput());
    const hits = events.filter((e) => e.type === 'hit').filter((e) => e.tag === 'sporeling.cloud');
    if (hits.length) spoil(hits);
    amounts.push(...hits.map((e) => e.amount));
    const said = blows.check(s, events);
    if (said) return { said, amounts };
  }
  return { said: '', amounts };
}

test('sixth and later targets of one hit get less: the watchdog knows it and catches a weak first one', () => {
  const clean = cloud(() => {});
  assert.equal(clean.said, '');
  assert.ok(clean.amounts.length >= 7 && clean.amounts[5] < clean.amounts[0], clean.amounts.join());
  assert.match(cloud((hits) => { hits[0].amount *= 0.85; }).said, /weaker than possible/);
});

test('wave ended but foes did not come out: a finding, but not after the beacon', () => {
  const s = begin(plan('scene=1-1'), options()), room = s.map.spots.find((p) => p.kind === 'foe')!.tags.find((t) => t.startsWith('room='))!.slice(5);
  const clear: GameEvent[] = [{ type: 'wave', room, wave: 9, state: 'clear' }];
  assert.match(makeRooms().after(s, clear)!.what, /but of \d+ foes 0 came out/);
  s.w.run.done = true;
  assert.equal(makeRooms().after(s, clear), null);
});

test('an old threat still alive is not forgotten by the bot', () => {
  const { s, eyes } = meet(30, 0), me = s.hero.actor();
  const zone = (life: number): unknown => s.addZone({ def: 'warn', owner: 0, team: 'foe', x: me.x, z: me.z, shape: { r: 1 }, hitAt: s.w.time + life, until: s.w.time + life });
  for (let i = 0; i < 9; i++) zone(1000);
  eyes.look();
  s.w.time += 21;
  for (let i = 0; i < 450; i++) zone(1000);
  eyes.look();
  assert.ok(eyes.pain({ x: 0, z: 0, roll: false, speed: 0 }) >= 0);
});

test('“Beacon Door” and “Moon Sickle”: the watchdog knows them, and catches foreign tempo and health', () => {
  const door = hold('beacon-door'), heals = makeHeals(), me = door.hero.actor();
  heals.enter(door, false);
  const blow = (cue: boolean): GameEvent[] => [{ type: 'hit', target: me.id, amount: me.maxHp } as GameEvent, ...(cue ? [{ type: 'cue', id: 'legend.beacon-door', actor: me.id, x: 0, z: 0, value: 0 } as GameEvent] : [])];
  me.hp = 1;
  assert.equal(heals.check(door, blow(true)), '');
  heals.enter(door, false);
  assert.match(heals.check(door, blow(false)), /became 1/);

  const sickle = hold('moon-sickle'), hero = sickle.hero.actor(), { speed, max } = data.legends['moon-sickle'].numbers, total = data.melee.scythe.hits[0].time / (1 + speed);
  const swing = (cue: boolean): GameEvent[] => [{ type: 'swing', actor: hero.id, id: 'scythe', step: 0, windup: 0.1, total, face: 0 }, ...(cue ? [{ type: 'cue', id: 'legend.moon-sickle', actor: hero.id, x: 0, z: 0, value: speed / max } as GameEvent] : [])];
  assert.equal(makeMotion().beats(sickle, swing(true)), '');
  assert.match(makeMotion().beats(sickle, swing(false)), /by the data/);
});

test('foe nearby but behind a wall: the bot does not wait for it at the wall', () => {
  const { s, foe, eyes } = meet(3, 0), me = s.hero.actor();
  s.level.prop('trunk', me.x + 1.5, me.z, { r: 0.5 });
  eyes.look();
  const fight = makeFight(s, eyes, skills.medium, makeRng(1, 'bot')), at = eyes.road.cell;
  assert.ok(eyes.live.includes(foe));
  // The road leads only to its side of the wall.
  eyes.road.clear = () => false; eyes.road.open = () => false; eyes.road.cell = (x, z, near) => (eyes.road.flood(me), at(x, z, near));
  fight.act([foe]);
  assert.ok(!fight.foes().includes(foe));
  // Wall gone, and it's close: fight again.
  eyes.road.clear = () => true;
  s.place(foe, me.x + 1.2, me.z);
  assert.ok(fight.foes().includes(foe));
});

test('a tick finishing a foe right after a stronger hit is legal, three times bigger is not', () => {
  for (const [id, power, stacks, rate] of [['fire', 4, 1, data.charms.coal.levels.fire[0] / data.statuses.fire.time], ['poison', 3, 2, data.statuses.poison.power]] as const) {
    const { s, foe } = meet(3, 0), rules = statusRules(), hit = 100;
    foe.statuses.push({ id, stacks: 1, until: s.w.time + 3, power, source: 1, nextTick: s.w.time, scripted: false });
    rules.look(s);
    s.combat.kill(foe, 0, 'test');
    s.step(emptyInput());
    const target = foe.id, blow = { type: 'hit', target, tag: 'scythe', kind: 'melee', amount: hit, absorbed: 0 } as GameEvent, grown = { type: 'status', target, status: id, stacks, on: true } as GameEvent;
    const tick = { target, targetDef: foe.def, tag: `status.${id}`, amount: 0, absorbed: 0 } as Extract<GameEvent, { type: 'hit' }>, full = hit * rate * stacks * 0.5;
    assert.equal(rules.tick(s, tick, full, 1, 1, [blow, grown]), '', id);
    rules.look(s);
    foe.statuses.length = 0;
  }
  const { s, foe } = meet(3, 0), rules = statusRules();
  foe.statuses.push({ id: 'fire', stacks: 1, until: s.w.time + 3, power: 4, source: 1, nextTick: s.w.time, scripted: false });
  rules.look(s);
  s.combat.kill(foe, 0, 'test');
  s.step(emptyInput());
  const tick = { target: foe.id, targetDef: foe.def, tag: 'status.fire', amount: 0, absorbed: 0 } as Extract<GameEvent, { type: 'hit' }>;
  assert.match(rules.tick(s, tick, 4 * 0.5 * 3, 1, 1, []), /per tick, by status strength no more than/);
});

test('4-3 beam lies segment per mirror: that many allowed, an extra segment is a leak', () => {
  const s = begin(plan('scene=4-3 seed=5'), options()), rules = makeRules(), optics = s.w.props.filter((p) => p.def === 'pass.mirror' || p.def === 'pass.telescope').length;
  assert.ok(optics > 1);
  const beams = (): number => s.w.zones.filter((z) => z.def === 'pass.beam').length, lay = (): void => { s.addZone({ def: 'pass.beam', team: 'none', x: 0, z: 0, shape: { kind: 'line', len: 1, w: 0.5 }, until: s.w.time + 1e6 }); };
  const look = (): string => { rules.enter(s, false); s.step(emptyInput()); return rules.after(s, [])?.what ?? ''; };
  // Telescope places the first beam itself on the first tick.
  s.step(emptyInput());
  while (beams() < optics) lay();
  assert.doesNotMatch(look(), /beams/);
  lay();
  assert.match(look(), /beams/);
});

test('“Hunger” and “Fox Stars” change cooldown by the rule, without them the watchdog catches it', () => {
  const cue: GameEvent = { type: 'cue', id: 'legend.fox-stars', actor: 1, x: 0, z: 0, value: 0 };
  const look = (key: string, ready: number, events: GameEvent[], conditions: string[] = []): string => {
    const s = begin(plan('scene=test'), options()), rules = makeRules();
    s.w.run.conditions = conditions;
    rules.enter(s, false);
    s.step(emptyInput());
    s.w.cooldowns[key] = { from: s.w.time, ready: ready || s.w.time };
    return rules.after(s, events)?.what ?? '';
  };
  const drank = { type: 'potion', id: Object.keys(data.potions)[0] } as GameEvent, top = { type: 'artifact', id: 'top', slot: 0, x: 0, z: 0 } as GameEvent;
  assert.equal(look('potion', FOREVER, [drank], ['hunger']), '');
  assert.match(look('potion', FOREVER, [drank]), /potion recharges/);
  assert.equal(look('artifact:top', 0, [top, cue]), '');
  assert.match(look('artifact:top', 0, [top]), /top recharges/);
});

test('“Molehill” moves the hero at once, without it the watchdog catches such a jump', () => {
  const jump = (events: GameEvent[]): string => {
    const { s } = meet(30, 0), motion = makeMotion(), me = s.hero.actor();
    motion.enter(s);
    let said = '';
    for (let n = 0; n < 40; n++) { me.px = me.x - (n === 5 ? 7 : 0); me.pz = me.z; said ||= motion.speed(s, n === 5 ? events : []); }
    return said;
  };
  assert.equal(jump([{ type: 'cue', id: 'artifact.burrow.out', actor: 1, x: 0, z: 0, value: 0 }]), '');
  assert.match(jump([]), /the hero covered/);
});

test('robe cuts a hit even without “Last Lamp”: the watchdog knows each part separately', () => {
  const run = (share: number): string => {
    const { s, foe } = meet(3, 0), me = s.hero.actor(), blows = makeBlows();
    me.perks.push({ id: 'kit.miner', level: 1, from: 'x', data: {} } as never, { id: 'legend.last-lamp', level: 1, from: 'x', data: {} } as never);
    blows.enter(s);
    const full = data.elites['fire-trail'].numbers.damage * 0.5 * foeDamage(foe.power) * (1 - me.mods.taken);
    const hit = { type: 'hit', source: foe.id, target: me.id, targetDef: 'hero', tag: 'elite.fire-trail', kind: 'zone', amount: full * share, absorbed: 0, crit: false, secondary: false, last: false } as GameEvent;
    let said = '';
    for (let n = 0; n < 40; n++) { s.w.time += 0.5; said ||= blows.check(s, [hit]); }
    return said;
  };
  for (const share of [1, 0.8, 0.64]) assert.equal(run(share), '', `${share}`);
  assert.match(run(0.7), /in a row don't add up/);
});

test('a wall grown on the hero pushes them out by right, the watchdog does not let through a standing one', () => {
  const pass = (early: boolean): string => {
    const { s } = meet(30, 0), motion = makeMotion(), me = s.hero.actor(), grow = (): void => { s.level.wall({ x: me.x - 1, z: me.z + 0.5, x2: me.x + 1, z2: me.z + 0.5, r: 0.4, low: false, def: 'test', until: s.w.time + 9 }); };
    if (early) grow();
    motion.enter(s);
    motion.walls(s, []);
    if (!early) grow();
    me.px = me.x; me.pz = me.z; me.z += 1.4;
    return motion.walls(s, []);
  };
  assert.equal(pass(false), '');
  assert.match(pass(true), /through a wall/);
});

test('beam at full ammo: a hit returned more than spent, watchdog silent, but catches free ones and says once', () => {
  const said = (swings: number, left: number): string[] => {
    const s = begin(plan('scene=test'), options()), h = s.w.hero, bow = s.hero.weapon('ranged')!, out: string[] = [];
    bow.family = 'wand';
    s.hero.refresh();
    h.ammo = left;
    const rules = makeRules();
    for (let n = 0; n < 40; n++) {
      s.step(emptyInput());
      h.ammo = left; h.ammoRefillAt = left < h.ammoMax ? s.w.time + 1 : 0;
      if (!n) { rules.enter(s, false); continue; }
      // Shot every tick: stock stays put.
      const shot = { type: 'shot', shot: 1e6 + n, owner: h.id, def: 'wand', x: 0, z: 0 } as unknown as GameEvent, touch = { type: 'touch', actor: h.id, targets: 1 } as unknown as GameEvent;
      const it = rules.after(s, [shot, ...Array.from({ length: swings }, () => touch)]);
      if (it?.what.includes('for free')) out.push(it.what);
    }
    return out;
  };
  const max = data.ranged.wand.ammo;
  assert.equal(data.ranged.wand.mode, 'beam');
  assert.deepEqual(said(2, max), []);
  const free = said(0, max);
  assert.ok(free.length > 0 && free.length < 15, `${free.length}`);
});

test('a foe does not walk to an unreachable hero: not slow walking', () => {
  for (const [cut, found] of [[true, false], [false, true]] as const) {
    const { s, foe } = meet(6, 0), motion = makeMotion(), far = s.nav.distance;
    foe.ai.state = 'chase';
    Object.assign(foe.move, { mode: 'to', x: foe.x + 8, z: foe.z, stop: 1.2, speed: 1 });
    s.nav.distance = (a, b) => (cut ? 1e9 : far(a, b));
    let said = '';
    for (let n = 0; n < 1200; n++) said ||= motion.speed(s, []);
    assert.equal(!!said, found, said);
  }
});

test('“Good Hunt” returns charges for kills, the clock flips again: watchdog silent, catches free ones', () => {
  const cue: GameEvent = { type: 'cue', id: 'legend.good-hunt', actor: 1, x: 0, z: 0, value: 0 }, turned = { type: 'artifact', id: 'hourglass', slot: 1, x: 0, z: 0 } as GameEvent;
  const refill = (events: GameEvent[]): string => {
    const s = begin(plan('scene=test'), options()), rules = makeRules();
    s.w.hero.ammo = 1;
    rules.enter(s, false);
    s.step(emptyInput());
    s.w.hero.ammo += data.legends['good-hunt'].numbers.ammo;
    return rules.after(s, events)?.what ?? '';
  };
  assert.equal(refill([cue]), '');
  assert.match(refill([]), /reserve was/);
  const sand = (again: boolean): string => {
    const s = begin(plan('scene=test'), options()), rules = makeRules(), time = data.artifacts.hourglass.numbers.time;
    rules.enter(s, false);
    let said = '';
    for (let n = 0; n < time * 90; n++) {
      s.step(emptyInput());
      s.w.env.foeTempo = 0.5;
      if (again && n === time * 45) s.cooldown('artifact:hourglass', data.artifacts.hourglass.cooldown);
      said ||= rules.after(s, again && n === time * 45 ? [turned] : [])?.what ?? '';
    }
    return said;
  };
  assert.doesNotMatch(sand(true), /hourglass/);
  assert.match(sand(false), /hourglass runs/);
});

test("a dead one's cloud near a Leader and a mirror bolt in Lampthief darkness are stronger by rule, more is caught", () => {
  const { damage } = data.elites.leader.numbers, gloom = data.foes.lampthief.numbers.damage;
  const cloud = (perk: string, mul: number): string => {
    const { s, foe } = meet(3, 0), me = s.hero.actor(), other = s.ai.spawn('antlerback', me.x + 6, me.z), blows = makeBlows();
    if (perk) other.perks.push({ id: perk, level: 1, from: '', data: {} } as never);
    blows.enter(s);
    s.combat.kill(foe, 0, 'test');
    s.step(emptyInput());
    const full = data.attacks['sporeling.cloud'].damage * foeDamage(foe.power);
    return blows.check(s, [{ type: 'hit', source: foe.id, target: me.id, targetDef: 'hero', tag: 'sporeling.cloud', kind: 'melee', amount: full * mul * (1 - me.mods.taken), absorbed: 0, crit: false, secondary: false, last: false } as GameEvent]);
  };
  assert.equal(cloud('elite.leader', 1 + damage), '');
  assert.match(cloud('', 1 + damage), /by the formula/);
  assert.match(cloud('elite.leader', 1 + 2 * damage), /by the formula/);
  const bolt = (dark: boolean, own = 0, times = 1): string => {
    const { s, foe } = meet(3, 0), me = s.hero.actor(), blows = makeBlows();
    if (dark) foe.perks.push({ id: 'lampthief.gloom', level: 1, from: '', data: {} } as never);
    // Foe grows faster than an old weapon.
    if (own) foe.power = 40;
    blows.enter(s);
    const gun = s.hero.weapon('ranged')!, k = growth(gun.power) * RARITY[gun.rarity], most = data.elites.mirror.numbers.damage * Math.max(foeDamage(foe.power), foeDamage(s.w.run.power), k * (1 + me.mods.damage + me.mods.rangedDamage)), base = own ? data.elites.mirror.numbers.damage * k * own : most;
    const hit = (): string => blows.check(s, [{ type: 'hit', source: foe.id, target: me.id, targetDef: 'hero', tag: 'crossbow', kind: 'ranged', amount: base * (own ? 1 : 1 + gloom) * (1 - me.mods.taken), absorbed: 0, crit: false, secondary: false, last: false } as GameEvent]);
    let bad = '';
    for (let n = 0; n < times && !bad; n++) { s.w.time += 1; bad = hit(); }
    return bad;
  };
  assert.equal(bolt(true), '');
  assert.match(bolt(false), /by the formula/);
  // The arrow remembers its weapon's growth, which may be less than the foe's. The watchdog catches a foreign number from the twenty-sixth time.
  assert.equal(bolt(false, 1, 30), '');
  assert.match(bolt(false, 0.9, 30), /in a row don't add up/);
});

test('a roll stopped by a wall returns the charge by right, a spare charge is not', () => {
  const roll = (walled: boolean): string => {
    const { s } = meet(30, 0), rules = makeRules(), me = s.hero.actor(), i = emptyInput();
    if (walled) s.level.wall({ x: me.x + 0.7, z: me.z - 3, x2: me.x + 0.7, z2: me.z + 3, r: 0.3, low: false, def: 'test', until: 1e9 });
    s.step(i);
    rules.enter(s);
    let bad = '';
    for (let k = 0; k < 12 && !bad; k++) {
      s.step({ ...i, moveX: 1, pressed: k ? [] : ['dodge'] });
      if (!walled && k === 5) s.w.hero.dodge.charges++;
      bad = rules.after(s, s.events)?.what ?? '';
    }
    return bad;
  };
  assert.equal(roll(true), '');
  assert.match(roll(false), /rolls were/);
});

test('fell in the step of donning tougher armor or raising its charm: a tenth of the new health is right, else not', () => {
  const fall = (change: (p: Sim['w']['profile']) => void): string => {
    const { s } = meet(30, 0), me = s.hero.actor(), blows = makeBlows();
    blows.enter(s);
    change(s.w.profile);
    me.maxHp *= 1.24;
    me.hp = me.maxHp * 0.9;
    const hit = { type: 'hit', source: 0, target: me.id, targetDef: 'hero', tag: 'fall', kind: 'hazard', amount: me.maxHp * 0.1, absorbed: 0, crit: false, secondary: true, last: false, x: me.x, z: me.z, dirX: 0, dirZ: 0 } as never;
    return blows.check(s, [hit]);
  };
  assert.equal(fall((p) => { p.worn.armor = 'other'; }), '');
  assert.equal(fall((p) => { p.bag.find((it) => it.uid === p.worn.armor)!.charms.push({ options: ['tough'], pick: 0, level: 2 } as never); }), '');
  assert.match(fall(() => {}), /fall on hero .* no more than/);
});

test('a roll dying at a wall gives no protection: the watchdog knows it and catches a hurt one mid roll', () => {
  const said = (blocked: boolean): string => {
    let events: GameEvent[] = [];
    const s = quiet({ listeners: [(e) => events.push({ ...e })] }), me = s.hero.actor(), blows = makeBlows(), foe = s.ai.spawn('rustle', me.x - 6, me.z);
    if (blocked) { s.map.walls.push({ x: me.x + 0.75, z: me.z - 9, x2: me.x + 0.75, z2: me.z + 9, r: 0.3, low: false }); s.w.navVersion++; }
    blows.enter(s);
    for (let i = 0; i < 8; i++) {
      events = [];
      s.step({ ...emptyInput(), moveX: 1, pressed: i ? [] : ['dodge'] });
      if (i === 5) events.push({ type: 'hit', source: foe.id, target: me.id, targetDef: 'hero', tag: 'rustle.bite', kind: 'melee', element: 'none', amount: 1, absorbed: 0, crit: false, heavy: false, secondary: true, last: false, x: me.x, z: me.z } as unknown as GameEvent);
      const what = blows.check(s, events);
      if (what) return what;
    }
    return '';
  };
  assert.match(said(false), /mid-roll/);
  assert.doesNotMatch(said(true), /mid-roll/);
});

test('poison removed and reapplied ticks on a new count, the old one not before its time', () => {
  const said = (again: boolean): string => {
    const { s, foe } = meet(3, 0), rules = statusRules(), tick = { target: foe.id, targetDef: foe.def, tag: 'status.poison', amount: 0, absorbed: 0 } as Extract<GameEvent, { type: 'hit' }>;
    foe.statuses.push({ id: 'poison', stacks: 1, until: s.w.time + 4, power: 4, source: 1, nextTick: FOREVER, scripted: false });
    rules.look(s);
    assert.equal(rules.tick(s, tick, 1, 1, 1, []), '');
    for (let i = 0; i < 24; i++) {
      s.step(emptyInput());
      rules.check(s, again && i === 5 ? [{ type: 'cue', id: 'legend.mint-wind', actor: 1, x: 0, z: 0, value: 0 }, { type: 'status', target: foe.id, status: 'poison', stacks: 0, on: false }] as unknown as GameEvent[] : []);
      rules.look(s);
    }
    return rules.tick(s, tick, 1, 1, 1, []);
  };
  assert.equal(said(true), '');
  assert.match(said(false), /ticked after 0.40 s/);
});

test('buff removed on the move: the foe gets to brake, one that does not brake or speeds up is caught', () => {
  const said = (pace: (v: number, i: number) => number): string => {
    const { s, foe } = meet(3, 0), motion = makeMotion();
    let v = data.foes.rotling.speed * 1.3 * 1.25;
    foe.ai.state = 'chase';
    motion.enter(s);
    for (let i = 0; i < 40; i++) {
      v = pace(v, i);
      foe.mods.move = i < 3 ? 0.25 : 0.1;
      foe.vx = v; foe.vz = 0;
      const what = motion.speed(s, []);
      if (what) return `${i} ${what}`;
      s.w.time += 1 / 60;
    }
    return '';
  };
  assert.equal(said((v, i) => (i < 8 ? v : v * 0.95)), '');
  assert.match(said((v) => v), /^1\d .* moves at/);
  assert.match(said((v, i) => (i === 5 ? v * 1.02 : v)), /^5 .* moves at/);
});

test('a roll off a moving raft is longer by its step, on its own it cannot be longer', () => {
  const said = (raft: number, extra: number): string => {
    const { s } = meet(6, 0), me = s.hero.actor(), motion = makeMotion();
    if (raft) { const p = s.level.platform({ def: 'raft', path: [{ x: me.x, z: me.z }, { x: me.x + 20, z: me.z }], hw: 2, hd: 2, moving: true }); p.px = p.x - raft; }
    motion.enter(s);
    s.nav.dash(me, me.x + 4 + extra, me.z, HERO.dodge.time, true);
    return motion.beats(s, [{ type: 'dodge', actor: me.id } as unknown as GameEvent]);
  };
  assert.equal(said(0.07, 0.07), '');
  assert.match(said(0, 0.07), /roll of 4.1 m/);
  assert.match(said(0.07, 0.5), /roll of 4.5 m/);
});

test('cold grew on the run: the foe still goes by the old limit even rocked in a crowd, above it is not allowed', () => {
  const said = (push: number): string => {
    const { s, foe } = meet(3, 0), motion = makeMotion(), top = data.foes.rotling.speed * 1.3;
    foe.ai.state = 'chase';
    motion.enter(s);
    foe.mods.move = 0.15; foe.vx = top * 1.11; foe.vz = 0;
    const first = motion.speed(s, []);
    s.w.time += 1 / 60;
    foe.mods.move = 0.05; foe.vx = top * push;
    return first || motion.speed(s, []);
  };
  assert.equal(said(1.12), '');
  assert.match(said(1.2), /moves at/);
});

test('hero stands or pushes into a wall: not slow walking, but crawling on clean floor is caught', () => {
  const said = (move: number, wall: boolean): string => {
    const { s } = meet(30, 0), me = s.hero.actor(), motion = makeMotion();
    if (wall) { s.level.wall({ x: me.x + 0.9, z: me.z - 3, x2: me.x + 0.9, z2: me.z + 3, r: 0.4, low: false, def: 'test', until: s.w.time + 99 }); s.step(emptyInput()); }
    motion.enter(s);
    let out = '';
    for (let n = 0; n < 1200; n++) { Object.assign(me.move, { mode: 'dir', x: move, z: 0 }); me.vx = me.vz = 0; out ||= motion.speed(s, []); }
    return out;
  };
  assert.equal(said(0, false), '');
  assert.equal(said(1, true), '');
  assert.match(said(1, false), /hero in 10 s of walking/);
});

test('“Molehill” in the step where the roll failed: charge returned by right, without it not', () => {
  const said = (id: string): string => {
    const { s } = meet(30, 0), me = s.hero.actor(), rules = makeRules(), h = s.w.hero;
    s.nav.dash(me, me.x + 4, me.z, HERO.dodge.time, true);
    h.dodge.charges = 1; h.dodge.refillAt = s.w.time + HERO.dodge.refill;
    rules.enter(s);
    s.step(emptyInput());
    h.dodge.charges = 2; me.drive = null;
    return rules.after(s, [{ type: 'cue', id, actor: me.id, x: me.x, z: me.z, value: 0 }])?.what ?? '';
  };
  assert.equal(said('artifact.burrow.out'), '');
  assert.match(said('artifact.burrow.in'), /rolls were 1, became 2/);
});

test('exit with return: a projectile in flight hits with the old weapon, in a new world such a hit is caught', () => {
  const said = (same: boolean): string => {
    const { s, foe } = meet(6, 0), blows = makeBlows(), gun = s.hero.weapon('ranged')!;
    foe.hp = foe.maxHp = 1e6;
    blows.enter(s);
    const { damage, drawnDamage } = data.ranged[gun.family], amount = Math.max(damage, drawnDamage) * growth(gun.power + 6) * RARITY[gun.rarity];
    const hit = { type: 'hit', source: s.w.hero.id, target: foe.id, targetDef: foe.def, tag: gun.family, kind: 'ranged', amount, absorbed: 0, crit: false, secondary: false, last: false } as GameEvent;
    const power = gun.power;
    gun.power += 6; blows.check(s, []); gun.power = power;
    blows.enter(s, same);
    return blows.check(s, [hit]);
  };
  assert.equal(said(true), '');
  assert.match(said(false), /by the formula/);
});

test('bot squeezed between chest and wall gets out, and on clear ground before a wall does not walk into it', () => {
  const { s } = meet(30, 0), me = s.hero.actor(), side = (z: number): void => { s.level.wall({ x: me.x - 1, z, x2: me.x + 0.3, z2: z, r: 0.4, low: false, def: 'test', until: s.w.time + 99 }); };
  side(me.z - 0.82); side(me.z + 0.82);
  s.step(emptyInput());
  const road = makeRoad(s, null);
  road.sync();
  assert.equal(road.open(me.x, me.z, me.x, me.z), false, 'the spot underfoot is closed on the grid');
  assert.equal(DIRS[road.steer(me.x, me.z, 5, 0)].x, 1);
  assert.equal(road.steer(me.x + 3, me.z, 0, 0), STAY);
  s.level.wall({ x: me.x + 4.2, z: me.z - 5, x2: me.x + 4.2, z2: me.z + 5, r: 0.4, low: false, def: 'test', until: s.w.time + 99 });
  s.step(emptyInput());
  road.sync();
  assert.equal(road.steer(me.x + 3.2, me.z, 5, 0), STAY);
});
