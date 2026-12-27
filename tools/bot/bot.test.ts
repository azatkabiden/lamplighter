// The player itself: what it sees, how it walks, presses and misses.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { hypot } from '../../src/core/math.ts';
import { makeRng } from '../../src/core/rng.ts';
import { data } from '../../src/data/index.ts';
import { makeBot } from './bot.ts';
import { makeEyes, tileOf } from './eyes.ts';
import { makePlay, playAll } from './play.ts';
import { readRecord } from './record.ts';
import { begin, options, readPlan } from './scene.ts';
import { skills } from './skill.ts';
import { makeWalk } from './walk.ts';
import { DIRS } from './words.ts';
import type { Sim } from '../../src/core/api.ts';
import type { Actor } from '../../src/core/types.ts';
import { HERO } from '../../src/data/rules.ts';
import type { Eyes } from './eyes.ts';
import { makeFight } from './fight.ts';
import { parse, world } from '../balance/build.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

/** Empty arena with one foe at (dx, dz) from the hero. */
function meet(dx: number, dz: number, seed = 1): { s: Sim; foe: Actor; eyes: Eyes } {
  const s = begin(plan(`scene=test seed=${seed}`), options()), me = s.hero.actor();
  const foe = s.ai.spawn('rotling', me.x + dx, me.z + dz);
  return { s, foe, eyes: makeEyes(s, skills.medium, makeRng(1, 'bot'), null) };
}

test('eyes: a foe off screen, in the dark, hidden or underground is not seen', () => {
  const sees = (dx: number, dz: number, change: (s: Sim, a: Actor) => void = () => {}): boolean => { const { s, foe, eyes } = meet(dx, dz); change(s, foe); eyes.look(); return eyes.live.includes(foe) || eyes.foes.has(foe.id); };
  assert.ok(sees(5, 0) && sees(0, -10) && sees(0, 6));
  assert.ok(!sees(25, 0) && !sees(0, 12) && !sees(0, -19));
  assert.ok(!sees(5, 0, (_s, a) => { a.hidden = true; }) && !sees(5, 0, (_s, a) => { a.layer = 'under'; }));
  const dark = (s: Sim): void => { s.w.env.dark = true; };
  assert.ok(!sees(0, -HERO.light - 1, dark) && sees(0, -HERO.light - 1) && sees(2, 0, dark));
});

test('road: the bot knows only cells that were on screen', () => {
  const s = begin(plan('scene=4-1 seed=1'), options()), eyes = makeEyes(s, skills.medium, makeRng(1, 'bot'), null), me = s.hero.actor();
  eyes.look();
  const known = [...eyes.road.known.keys()].filter((c) => eyes.road.known[c]).map((c) => eyes.road.at(c)), pieces = s.w.mod.level.seen.map((i) => s.map.pieces[i]);
  assert.ok(known.length > 100 && known.length < eyes.road.known.length / 2, `${known.length} of ${eyes.road.known.length}`);
  for (const c of known) assert.ok(hypot(c.x - me.x, c.z - me.z) < 24 || pieces.some((p) => hypot(c.x - p.x, c.z - p.z) < (p.w + p.d) / 2 + 1), `(${c.x}, ${c.z})`);
});

test('scouting: two far goals do not interrupt each other', () => {
  for (let seed = 1; seed < 4; seed++) {
    const s = begin(plan(`scene=4-1 seed=${seed}`), options()), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null), me = s.hero.actor(), { road } = eyes;
    road.known.fill(1);
    s.w.time = 100;
    road.flood(me);
    const cells = [...road.reached()].map((c) => ({ ...road.at(c), far: road.far(c) }));
    for (const c of cells) eyes.looked.set(tileOf(c.x, c.z), 100);
    // Two places unexplored: one nearby, the other farthest.
    const far = cells.at(-1)!;
    for (const c of [cells.find((it) => it.far > 12)!, far]) eyes.looked.delete(tileOf(c.x, c.z));
    const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() }), pace = 5.2 / 60, end = 120 + (far.far / 5.2) * 2;
    let left = Infinity;
    while (s.w.time < end && left > 9) {
      s.w.time += 1 / 60;
      const d = DIRS[walk.act()?.dir ?? 4], x = me.x + d.x * pace, z = me.z + d.z * pace;
      if (road.open(me.x, me.z, x, z)) { me.x = x; me.z = z; }
      left = Math.min(left, hypot(me.x - far.x, me.z - far.z));
    }
    assert.ok(left <= 9, `seed ${seed}: ${left.toFixed(0)} m of ${far.far.toFixed(0)} left to the far spot`);
  }
});

test('platform: does not sit forever in a dark tram, moves on after 6 s', () => {
  const s = begin(plan('scene=5-1 seed=9'), options()), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null), me = s.hero.actor(), deck = s.w.platforms[0];
  eyes.road.known.fill(1);
  s.place(me, deck.x, deck.z);
  me.platform = deck.id;
  eyes.things.clear();
  eyes.things.set(deck.id, { id: deck.id, def: deck.def, x: deck.x, z: deck.z, r: 0, kind: 'ride' });
  const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() }), end = s.w.time + 8;
  walk.act();
  assert.equal(walk.goal(), `ride${deck.id}`);
  while (s.w.time < end && walk.goal() === `ride${deck.id}`) { s.w.time += 1 / 60; walk.act(); }
  assert.ok(s.w.time < end, 'still waiting');
});

test('skills: a weak one is slower, less attentive and misses more, a strong one also not without misses', () => {
  const kinds = ['weak', 'medium', 'strong'] as const;
  const measure = (kind: (typeof kinds)[number]): { miss: number; late: number; blind: number } => {
    let miss = 0, late = 0, blind = 0, n = 0;
    const { s, foe } = meet(6, 0), rng = makeRng(7, 'bot'), eyes = makeEyes(s, skills[kind], rng, null), fight = makeFight(s, eyes, skills[kind], rng);
    eyes.look();
    for (let i = 0; i < 300; i++) { const a = fight.act([foe])!; miss += hypot(a.aim.x - foe.x, a.aim.z - foe.z) / 300; }
    // A circle is drawn underfoot: how soon the bot notices it.
    for (let i = 0; i < 300; i++) {
      const me = s.hero.actor(), from = (s.w.time = i * 5), hitAt = from + 3;
      s.addZone({ def: 'warn', owner: foe.id, team: 'foe', x: me.x, z: me.z, shape: { kind: 'circle', r: 2 }, hitAt, until: hitAt + 0.5 });
      while (s.w.time < from + 1 && !eyes.threatened()) { s.w.time += 1 / 60; eyes.look(); }
      if (eyes.threatened()) { late += s.w.time - from; n++; } else blind++;
      s.w.zones.length = 0;
      eyes.look();
    }
    return { miss, late: late / n, blind: blind / 300 };
  };
  const [weak, medium, strong] = kinds.map(measure), row = JSON.stringify([weak, medium, strong]);
  assert.ok(weak.miss > medium.miss * 1.4 && medium.miss > strong.miss * 1.4 && strong.miss > 0.02, row);
  assert.ok(weak.late > medium.late * 1.2 && medium.late > strong.late * 1.2 && strong.late > 0.15, row);
  assert.ok(weak.blind > 0.2 && medium.blind > 0.03 && medium.blind < weak.blind && strong.blind < medium.blind, row);
});

test('hands: presses in any second no more than human', () => {
  for (const [bot, most] of [['weak', 4], ['medium', 6], ['strong', 8]] as const) {
    const it = readRecord(playAll(plan(`scene=test bot=${bot} seed=2 min=1.5`), true).record), at: number[] = [];
    let n = 0, peak = 0, all = 0, held = new Set<string>();
    for (const { input } of it.turns) {
      const now = new Set([...Object.entries(input.held).filter(([, v]) => v).map(([k]) => k)]);
      for (const b of new Set([...input.pressed, ...[...now].filter((k) => !held.has(k))])) { at.push(n); all++; void b; }
      held = now;
      while (at.length && at[0] <= n - 60) at.shift();
      peak = Math.max(peak, at.length);
      n++;
    }
    assert.ok(peak <= most && all > 20, `${bot}: ${peak} presses per second, limit ${most}, total ${all}`);
  }
});

test('an average one on a level: shoots, hits, opens chests and stashes, reads notes', () => {
  const n: Record<string, number> = {};
  // Note and stash aren't taken every time, so three runs together.
  for (const seed of [2, 3, 5]) {
    const p = makePlay(plan(`scene=1-1 bot=medium seed=${seed}`)), me = p.game.s.w.hero.id;
    while (p.step()) for (const e of p.game.events) {
      const key = e.type === 'shot' && e.owner === me ? 'shot' : e.type === 'swing' && e.actor === me ? 'swing' : e.type === 'secret' ? 'stash' : e.type === 'pickup' ? `picked up ${e.kind}` : e.type === 'prop' && e.state !== 'idle' ? `prop ${e.def}` : '';
      if (key) n[key] = (n[key] ?? 0) + 1;
    }
  }
  for (const [key, least] of [['shot', 30], ['swing', 100], ['prop chest', 2], ['prop note', 1], ['picked up note', 1], ['stash', 1], ['picked up item', 2]] as const) assert.ok(n[key] >= least, `${key}: ${JSON.stringify(n)}`);
});

test('bot does not know foe or boss names', () => {
  for (const file of ['bot', 'fight', 'walk', 'eyes', 'road', 'menu', 'skill', 'hooligan']) {
    const code = readFileSync(new URL(`./${file}.ts`, import.meta.url), 'utf8');
    for (const id of [...Object.keys(data.foes), ...Object.keys(data.bosses), ...Object.keys(data.guards)]) assert.ok(!code.includes(`'${id}'`), `${file}: ${id}`);
    assert.ok(!/\.action\??\.(t|windup|total)|\brestUntil\b.*a\.|ai\.state/.test(code), `${file} reads a foe's intent`);
  }
});

test('camp: command not let through, but the bot goes on anyway', () => {
  const s = begin(plan('scene=camp seed=7'), options()), bot = makeBot('weak', 7, { diff: 'dusk', until: 15 });
  let picks = 0;
  for (let i = 0; i < 60 * 90 && !s.w.mod.campaign.away; i++) {
    const turn = bot.turn(s, []);
    // like a newcomer from app/story: the tutorial doesn't allow charm choice yet
    for (const o of turn.ops) if (o.op === 'command') if (o.c.type === 'charmPick') picks++; else s.command(o.c);
    s.step(turn.input);
  }
  assert.ok(picks > 0 && picks <= 60, `${picks}`);
  assert.ok(s.w.mod.campaign.away, 'standing in camp');
});

test('cage lift after fights: the bot remembers it but first takes all on this shore', () => {
  const s = begin(plan('scene=test'), options()), me = s.hero.actor(), rng = makeRng(1, 'bot'), eyes = makeEyes(s, skills.medium, rng, null);
  const deck = s.level.platform({ def: 'mines.cage', path: [{ x: me.x + 4, z: me.z }, { x: me.x - 4, z: me.z }], speed: 5, moving: false, closed: false });
  eyes.road.known.fill(1);
  const goal = (done: number, drop: boolean): string => {
    deck.data.done = done;
    eyes.look();
    eyes.things.delete(9999);
    if (drop) eyes.things.set(9999, { id: 9999, def: 'embers', x: me.x, z: me.z + 9, r: 0, kind: 'drop' });
    const walk = makeWalk(s, eyes, skills.medium, rng, { skip: new Map(), fails: new Map(), ask: new Map() });
    walk.act();
    return walk.goal();
  };
  assert.equal(goal(1, false), `ride${deck.id}`);
  assert.equal(goal(1, true), 'drop9999');
});

test('Blizzard: waits past the field edge, enters in the window and hits; reaches with any of eight families', () => {
  for (const family of Object.keys(data.melee)) {
    const s = world(parse(`${family} bow cloak`), { power: 57, diff: 'night', rarity: 'rare', seed: 3, walls: true }), me = s.hero.actor(), bot = makeBot('medium', 3, { diff: 'night', until: 15 });
    const at = s.nav.nearest(8, 0, 0.8), foe = s.ai.spawn('blizzard', at.x, at.z);
    foe.maxHp = foe.hp = foe.maxHp * 3;
    foe.ai.state = 'chase';
    let lost = 0, swings = 0, hits = 0, n = 0, events: Sim['events'] = [];
    for (; n < 90 * 60 && !foe.dead; n++) {
      // No arrows: otherwise it stands past the edge shooting half the fight.
      s.w.hero.ammo = 0;
      s.step(bot.turn(s, events).input);
      events = [...s.events];
      for (const e of events) {
        if (e.type === 'hit' && e.target === me.id) { lost += e.amount / me.maxHp; me.hp = me.maxHp; }
        if (e.type === 'hit' && e.target === foe.id && e.tag === family) hits++;
        if (e.type === 'touch' && e.actor === me.id && e.id === family) swings++;
      }
    }
    const say = `${family}: ${(n / 60).toFixed(0)} s, lost ${lost.toFixed(2)}, hit ${hits} of ${swings}`;
    assert.ok(foe.dead, say);
    // The field hangs 3.5 s of 6.7 and takes 4% per second: standing in it costs more than 2% per second of fight.
    assert.ok(lost / (n / 60) < 0.012, say);
    assert.ok(swings >= 5 && hits / swings > 0.85, say);
  }
});

test('the boss does not weaken and a prop is behind a wall nearby: the bot does not go to it and keeps hitting', () => {
  const s = world(parse('sword bow cloak'), { power: 10, diff: 'dusk', rarity: 'common', seed: 3, walls: true }), me = s.hero.actor(), bot = makeBot('medium', 3, { diff: 'dusk', until: 1 });
  const foe = s.ai.spawn('antlerback', me.x + 2, me.z), it = s.level.prop('city.window', me.x - 5, me.z, { r: 0.5 });
  foe.rank = 'boss'; foe.tempo = 0;
  for (const [x, z, x2, z2] of [[-2, -2, 2, -2], [-2, 2, 2, 2], [-2, -2, -2, 2], [2, -2, 2, 2]]) s.level.wall({ x: it.x + x, z: it.z + z, x2: it.x + x2, z2: it.z + z2, r: 0.3, low: false, def: 'test', until: 1e9 });
  let n = 0, events: Sim['events'] = [];
  for (let k = 0; k < 40 * 60; k++) {
    foe.hp = foe.maxHp; me.hp = me.maxHp; s.w.hero.ammo = s.w.hero.flash = 0;
    s.step(bot.turn(s, events).input);
    events = [...s.events];
    if (k > 15 * 60) n += events.filter((e) => e.type === 'touch' && e.actor === me.id).length;
  }
  assert.ok(n > 25, `${n} swings`);
});
