// Whole runs: level, arenas, campaign, camp, hooligan.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hypot } from '../../src/core/math.ts';
import { fingerprint } from '../../src/sim/sim.ts';
import { table, trace } from './campaign.ts';
import { covered, written } from './cover.ts';
import type { Found } from './guard.ts';
import { goTo, open } from './follow.ts';
import { makePlay, playAll } from './play.ts';
import { readRecord } from './record.ts';
import { equipped, options, readPlan, saves } from './scene.ts';
import { homeRun } from '../../src/sim/campaign/index.ts';
import { createSim } from '../../src/sim/sim.ts';

const plan = (text: string): ReturnType<typeof readPlan> => readPlan(text.split(' '));

test('an average one passes a level, the same seed and record give the same game, the record is small', () => {
  const text = 'scene=1-1 bot=medium seed=3', a = playAll(plan(text), true), b = open(text), c = open(a.record);
  assert.ok(a.win && !a.found, JSON.stringify(a.found));
  assert.ok(a.seconds > 180 && a.kills > 40, `${a.seconds} s, ${a.kills} killed`);
  goTo(b, 1e9);
  goTo(c, 1e9);
  assert.equal(b.game.steps, a.steps);
  assert.equal(fingerprint(b.game.s), fingerprint(c.game.s));
  assert.ok(a.record.length < 12000, `${a.record.length} characters`);
});

test('arena, bosses, raft and cage lift', () => {
  for (const scene of ['test', 'boss.toad', 'boss.snuffer', 'raft', 'lift']) { const r = playAll(plan(`scene=${scene} seed=1 min=15`)); assert.ok(r.win && !r.found, `${scene}: ${JSON.stringify(r.found)}`); }
});

test('campaign: two beacons via camp, items equipped, embers spent', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=3'));
  const used = new Set<string>();
  while (p.step()) for (const e of p.game.events) if (e.type === 'embers' && e.amount < 0) used.add(e.why);
  const { profile } = p.game.s.w;
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(profile.beacons.dusk === 3 && p.result.runs.at(-1)!.power > 5);
  assert.ok(used.has('upgrade'), [...used].join());
});

test('campaign in a row: a line per level, save intact across transitions, a finding does not cut the run', () => {
  const t = trace(plan('scene=campaign seed=2 until=2'));
  assert.deepEqual([t.rows.map((r) => r.level), t.saves, t.found], [['1-1', '1-2'], [], []]);
  assert.ok(t.rows.every((r) => r.tries >= 1 && r.minutes > 1 && r.items.common + r.items.rare + r.items.legendary > 0));
  assert.match(table([t]), /\| 1-2 \| 4 \|/);
  // The watchdog notices planted embers, and the run goes to the end.
  const found: Found[] = [], p = makePlay(plan('scene=1-1 seed=1 min=20 fault=embers:100'), null, '', found);
  while (p.step());
  assert.ok(p.result.win && !p.result.found);
  assert.deepEqual(found.map((f) => f.kind), ['embers']);
});

test('camp: an ordinary bot walks to the residents, the hooligan pauses and changes the clock', () => {
  const p = makePlay(plan('scene=campaign seed=2 until=2'));
  const near = new Set<string>();
  while (p.step()) { const { s } = p.game, me = s.hero.actor(); if (s.w.run.kind === 'camp') for (const spot of s.map.spots) if (hypot(spot.x - me.x, spot.z - me.z) < 3) near.add(spot.id); }
  assert.ok(p.result.win && !p.result.found, JSON.stringify(p.result.found));
  assert.ok(near.size > 2, `came near ${[...near].join()}`);
  const met = new Set<string>();
  for (const seed of [1, 2, 3]) { const r = playAll(plan(`scene=campaign bot=hooligan seed=${seed} min=2`)); assert.equal(r.found, null, JSON.stringify(r.found)); for (const v of [...r.met.app, ...r.met['commands']]) met.add(v); }
  for (const id of ['pause', 'hide', 'reload', 'clock', 'no fine-tuning']) assert.ok(met.has(id), `hooligan did not do: ${id}, did ${[...met].join()}`);
});

test('hooligan: a minute on every spot', () => {
  for (const scene of ['campaign', '3-1', 'boss.toad']) { const r = playAll(plan(`scene=${scene} bot=hooligan seed=4 min=1.5`)); assert.ok(!r.found && r.seconds >= 90, JSON.stringify(r.found)); }
});

test('hooligan sends nearly all commands', () => {
  const sent = new Set<string>();
  for (const seed of [1, 2]) for (const t of readRecord(playAll(plan(`scene=camp bot=hooligan seed=${seed} min=1`), true).record).turns) for (const o of t.ops) if (o.op === 'command') sent.add(o.c.type);
  assert.ok(sent.size > 22, [...sent].join());
});

test('in menu and camp no more than two actions per second', () => {
  const at: number[] = [];
  let peak = 0, all = 0, n = 0;
  for (const t of readRecord(playAll(plan('scene=campaign seed=2 until=2'), true).record).turns) {
    for (const o of t.ops) if (o.op === 'command') { at.push(n); all++; }
    n++;
    while (at.length && at[0] <= n - 60) at.shift();
    peak = Math.max(peak, at.length);
  }
  assert.ok(peak <= 2 && all > 15, `${peak} actions per second, ${all} total`);
});

test('summary names what was not met', () => {
  const text = covered([{ met: { 'artifacts': ['bell'], 'app': ['pause'] } }]);
  assert.match(text, /artifacts: 1 of \d+, never happened: /);
  assert.ok(!/artifacts:[^\n]*\bbell\b/.test(text));
  assert.match(text, /app: 1 of 4, never happened: reload, hide, no fine-tuning/);
  assert.match(text, /commands: 0 of \d+, never happened: equip,/);
  // Bots couldn't meet what's not in the game yet: a legendary without behavior is named separately, not among misses.
  const bare = covered([], written().map((c) => c && { ...c, perks: Object.fromEntries(Object.entries(c.perks ?? {}).filter(([id]) => id !== 'legend.forge')) }));
  assert.match(bare, /legendaries: [^\n]*; not in the game yet: [^\n]*\bforge\b/);
  assert.ok(!/legendaries: [^\n;]*\bforge\b/.test(bare));
  assert.ok(!text.includes("the watchdog doesn't know"));
  assert.match(covered([{ met: { 'no table': ['new.hit'] } }]), /the watchdog doesn't know the strength of hits: new\.hit/);
});

test('with progress after the finale: Abyss descent to death and three daily trials with the chest', () => {
  // Camp itself opens everything due for fifteen beacons.
  const p = equipped(45, 15, 'dusk', 1), s = createSim(homeRun(p, { difficulty: 'dusk', power: 45 }, 1), p, options());
  saves.set('probe', JSON.stringify(s.w.profile));
  const down = trace(plan('scene=abyss save=probe seed=1'));
  assert.ok(down.result.win, JSON.stringify(down.found));
  assert.deepEqual([down.found, down.saves, down.result.runs.map((r) => r.over)], [[], [], ['lost']]);
  const day = trace(plan('scene=trial save=probe seed=1'));
  assert.ok(day.result.win, JSON.stringify(day.found));
  assert.deepEqual([day.found, day.saves, day.result.runs.length], [[], [], 3]);
  assert.ok((JSON.parse(day.profile) as typeof p).parts.trials!.chests.length === 0);
  assert.throws(() => makePlay(plan('scene=abyss')), /No progress/);
});
